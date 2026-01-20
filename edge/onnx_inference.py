"""
ONNX Runtime Inference Engine for Equine Oracle Edge Deployment

Provides optimized inference using ONNX Runtime with INT8 quantized models.
Supports batching, caching, and performance monitoring.

Usage:
    from onnx_inference import ONNXInferenceEngine
    
    engine = ONNXInferenceEngine(model_dir='models/quantized')
    predictions = engine.predict(race_data)
"""

import os
import numpy as np
import pandas as pd
from pathlib import Path
from typing import Dict, List, Tuple, Any, Optional
import logging
import time
import json
from dataclasses import dataclass, asdict
from collections import defaultdict
import threading

try:
    import onnxruntime as rt
except ImportError:
    print("Error: onnxruntime not installed. Install with: pip install onnxruntime")
    rt = None

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@dataclass
class InferenceConfig:
    """Configuration for ONNX inference"""
    model_dir: str = "models/quantized"
    execution_provider: str = "CPUExecutionProvider"  # or "CUDAExecutionProvider"
    batch_size: int = 32
    enable_caching: bool = True
    cache_size: int = 10000
    enable_profiling: bool = True
    num_threads: int = 4


@dataclass
class InferenceResult:
    """Result from model inference"""
    model_name: str
    predictions: np.ndarray
    confidence: np.ndarray
    inference_time_ms: float
    batch_size: int


class ONNXInferenceEngine:
    """Optimized inference engine using ONNX Runtime"""
    
    def __init__(self, config: InferenceConfig):
        self.config = config
        self.models = {}
        self.sessions = {}
        self.cache = {} if config.enable_caching else None
        self.stats = defaultdict(lambda: {'calls': 0, 'total_time': 0, 'cache_hits': 0})
        self.lock = threading.Lock()
        
        # Set ONNX Runtime options
        self._setup_onnx_runtime()
        
        # Load models
        self._load_models()
        
        logger.info(f"ONNX Inference Engine initialized with {len(self.sessions)} models")
    
    def _setup_onnx_runtime(self):
        """Configure ONNX Runtime for optimal performance"""
        if rt is None:
            logger.error("ONNX Runtime not available")
            return
        
        logger.info(f"Setting up ONNX Runtime with {self.config.execution_provider}")
        
        # Set session options
        self.session_options = rt.SessionOptions()
        self.session_options.graph_optimization_level = rt.GraphOptimizationLevel.ORT_ENABLE_ALL
        self.session_options.intra_op_num_threads = self.config.num_threads
        self.session_options.inter_op_num_threads = self.config.num_threads
        
        # Enable profiling if requested
        if self.config.enable_profiling:
            self.session_options.enable_profiling = True
    
    def _load_models(self):
        """Load all ONNX models from directory"""
        model_dir = Path(self.config.model_dir)
        
        if not model_dir.exists():
            logger.error(f"Model directory not found: {model_dir}")
            return
        
        onnx_files = list(model_dir.glob('*_int8.onnx'))
        logger.info(f"Found {len(onnx_files)} ONNX models")
        
        for model_path in onnx_files:
            model_name = model_path.stem.replace('_int8', '')
            
            try:
                logger.info(f"Loading model: {model_name}")
                
                session = rt.InferenceSession(
                    str(model_path),
                    sess_options=self.session_options,
                    providers=[self.config.execution_provider]
                )
                
                self.sessions[model_name] = session
                
                # Get model input/output info
                input_name = session.get_inputs()[0].name
                output_name = session.get_outputs()[0].name
                
                self.models[model_name] = {
                    'path': str(model_path),
                    'input_name': input_name,
                    'output_name': output_name,
                    'size_mb': model_path.stat().st_size / (1024 * 1024)
                }
                
                logger.info(f"  ✓ Loaded: {model_name} ({self.models[model_name]['size_mb']:.2f}MB)")
            
            except Exception as e:
                logger.error(f"Error loading model {model_name}: {e}")
    
    def predict_single(self, model_name: str, features: np.ndarray) -> InferenceResult:
        """Run inference on single model"""
        if model_name not in self.sessions:
            raise ValueError(f"Model not found: {model_name}")
        
        # Check cache
        if self.config.enable_caching:
            cache_key = self._get_cache_key(features)
            if cache_key in self.cache:
                self.stats[model_name]['cache_hits'] += 1
                cached_result = self.cache[cache_key]
                logger.debug(f"Cache hit for {model_name}")
                return cached_result
        
        # Run inference
        session = self.sessions[model_name]
        input_name = self.models[model_name]['input_name']
        output_name = self.models[model_name]['output_name']
        
        # Ensure features are float32
        features = features.astype(np.float32)
        
        start_time = time.time()
        
        try:
            output = session.run(
                [output_name],
                {input_name: features}
            )
            
            inference_time = (time.time() - start_time) * 1000  # Convert to ms
            
            predictions = output[0]
            
            # Calculate confidence (assume output is probability or score)
            if len(predictions.shape) > 1 and predictions.shape[1] > 1:
                confidence = np.max(predictions, axis=1)
            else:
                confidence = np.abs(predictions).flatten()
            
            result = InferenceResult(
                model_name=model_name,
                predictions=predictions,
                confidence=confidence,
                inference_time_ms=inference_time,
                batch_size=len(features) if len(features.shape) > 1 else 1
            )
            
            # Cache result
            if self.config.enable_caching and len(self.cache) < self.config.cache_size:
                cache_key = self._get_cache_key(features)
                self.cache[cache_key] = result
            
            # Update stats
            self.stats[model_name]['calls'] += 1
            self.stats[model_name]['total_time'] += inference_time
            
            return result
        
        except Exception as e:
            logger.error(f"Inference error for {model_name}: {e}")
            raise
    
    def predict_ensemble(self, features: np.ndarray) -> Dict[str, Any]:
        """Run ensemble prediction across all models"""
        logger.info(f"Running ensemble prediction on {len(self.sessions)} models")
        
        results = {}
        all_predictions = []
        total_time = 0
        
        for model_name in self.sessions.keys():
            try:
                result = self.predict_single(model_name, features)
                results[model_name] = asdict(result)
                all_predictions.append(result.predictions)
                total_time += result.inference_time_ms
            
            except Exception as e:
                logger.error(f"Error in ensemble prediction for {model_name}: {e}")
        
        # Combine predictions
        ensemble_prediction = self._combine_predictions(all_predictions)
        
        return {
            'ensemble_prediction': ensemble_prediction,
            'individual_results': results,
            'total_inference_time_ms': total_time,
            'average_inference_time_ms': total_time / len(results) if results else 0,
            'models_used': len(results)
        }
    
    def predict_batch(self, model_name: str, features_list: List[np.ndarray]) -> List[InferenceResult]:
        """Run inference on batch of samples"""
        results = []
        
        for i in range(0, len(features_list), self.config.batch_size):
            batch = features_list[i:i + self.config.batch_size]
            batch_array = np.array(batch, dtype=np.float32)
            
            result = self.predict_single(model_name, batch_array)
            results.append(result)
        
        return results
    
    def _combine_predictions(self, predictions: List[np.ndarray]) -> np.ndarray:
        """Combine predictions from multiple models"""
        # Simple averaging for now
        # In production, use weighted ensemble or meta-learner
        
        predictions = np.array(predictions)
        
        # Handle different output shapes
        if len(predictions.shape) == 3:
            # Multiple models, multiple samples, multiple outputs
            ensemble = np.mean(predictions, axis=0)
        elif len(predictions.shape) == 2:
            # Multiple models, single output dimension
            ensemble = np.mean(predictions, axis=0)
        else:
            ensemble = predictions[0]
        
        return ensemble
    
    def _get_cache_key(self, features: np.ndarray) -> str:
        """Generate cache key from features"""
        # Use hash of features for caching
        return str(hash(features.tobytes()))
    
    def get_stats(self) -> Dict[str, Any]:
        """Get inference statistics"""
        stats = {}
        
        for model_name, model_stats in self.stats.items():
            if model_stats['calls'] > 0:
                avg_time = model_stats['total_time'] / model_stats['calls']
                cache_hit_rate = model_stats['cache_hits'] / model_stats['calls'] if self.config.enable_caching else 0
                
                stats[model_name] = {
                    'calls': model_stats['calls'],
                    'total_time_ms': model_stats['total_time'],
                    'average_time_ms': avg_time,
                    'cache_hits': model_stats['cache_hits'],
                    'cache_hit_rate': cache_hit_rate,
                    'model_size_mb': self.models[model_name]['size_mb']
                }
        
        return stats
    
    def print_stats(self):
        """Print inference statistics"""
        stats = self.get_stats()
        
        logger.info("\n=== ONNX Inference Statistics ===")
        logger.info(f"Models loaded: {len(self.sessions)}")
        logger.info(f"Execution provider: {self.config.execution_provider}")
        logger.info(f"Caching enabled: {self.config.enable_caching}")
        
        total_size = sum(m['size_mb'] for m in self.models.values())
        logger.info(f"Total model size: {total_size:.2f}MB\n")
        
        for model_name, model_stats in stats.items():
            logger.info(f"{model_name}:")
            logger.info(f"  Calls: {model_stats['calls']}")
            logger.info(f"  Avg Time: {model_stats['average_time_ms']:.2f}ms")
            logger.info(f"  Total Time: {model_stats['total_time_ms']:.2f}ms")
            if self.config.enable_caching:
                logger.info(f"  Cache Hit Rate: {model_stats['cache_hit_rate']:.2%}")
            logger.info(f"  Model Size: {model_stats['model_size_mb']:.2f}MB")
    
    def save_stats(self, output_path: str):
        """Save statistics to JSON"""
        stats = self.get_stats()
        
        output = {
            'timestamp': pd.Timestamp.now().isoformat(),
            'config': asdict(self.config),
            'models': self.models,
            'statistics': stats,
            'total_model_size_mb': sum(m['size_mb'] for m in self.models.values())
        }
        
        with open(output_path, 'w') as f:
            json.dump(output, f, indent=2)
        
        logger.info(f"Statistics saved to {output_path}")


def benchmark_inference(engine: ONNXInferenceEngine, num_samples: int = 100):
    """Benchmark inference performance"""
    logger.info(f"\n=== Benchmarking Inference ({num_samples} samples) ===")
    
    # Generate random features
    features = np.random.randn(num_samples, 120).astype(np.float32)
    
    # Benchmark each model
    for model_name in engine.sessions.keys():
        start_time = time.time()
        
        for i in range(num_samples):
            engine.predict_single(model_name, features[i:i+1])
        
        elapsed_time = (time.time() - start_time) * 1000
        avg_time = elapsed_time / num_samples
        throughput = num_samples / (elapsed_time / 1000)
        
        logger.info(f"{model_name}:")
        logger.info(f"  Total Time: {elapsed_time:.2f}ms")
        logger.info(f"  Avg Time: {avg_time:.2f}ms")
        logger.info(f"  Throughput: {throughput:.0f} samples/sec")
    
    # Benchmark ensemble
    logger.info("\nEnsemble Prediction:")
    start_time = time.time()
    
    for i in range(num_samples):
        engine.predict_ensemble(features[i:i+1])
    
    elapsed_time = (time.time() - start_time) * 1000
    avg_time = elapsed_time / num_samples
    throughput = num_samples / (elapsed_time / 1000)
    
    logger.info(f"  Total Time: {elapsed_time:.2f}ms")
    logger.info(f"  Avg Time: {avg_time:.2f}ms")
    logger.info(f"  Throughput: {throughput:.0f} samples/sec")


def main():
    """Main entry point"""
    import argparse
    
    parser = argparse.ArgumentParser(description='ONNX Runtime inference engine')
    parser.add_argument('--model-dir', default='models/quantized', help='Model directory')
    parser.add_argument('--provider', default='CPUExecutionProvider', help='Execution provider')
    parser.add_argument('--benchmark', action='store_true', help='Run benchmarks')
    parser.add_argument('--samples', type=int, default=100, help='Benchmark samples')
    
    args = parser.parse_args()
    
    config = InferenceConfig(
        model_dir=args.model_dir,
        execution_provider=args.provider
    )
    
    engine = ONNXInferenceEngine(config)
    
    if args.benchmark:
        benchmark_inference(engine, args.samples)
    
    engine.print_stats()
    engine.save_stats('inference_stats.json')


if __name__ == '__main__':
    main()
