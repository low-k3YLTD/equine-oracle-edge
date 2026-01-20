# Model Optimization Guide for Edge Deployment

**Phase 2: Model Optimization (Quantization and ONNX Runtime)**

---

## 📋 Overview

This guide explains how to optimize the Equine Oracle ensemble models for edge deployment using INT8 quantization and ONNX Runtime.

**Goals:**
- Reduce model size from 500MB+ to <100MB (80% reduction)
- Improve inference speed from <150ms to <50ms (3x speedup)
- Maintain accuracy within 95% of original performance
- Enable deployment on resource-constrained devices

---

## 🔧 Setup

### 1. Install Dependencies

```bash
# Install edge optimization requirements
pip install -r edge/requirements.txt

# Or individually:
pip install onnx onnxruntime skl2onnx onnxmltools
```

### 2. Verify Installation

```bash
python -c "import onnxruntime; print(f'ONNX Runtime version: {onnxruntime.__version__}')"
```

---

## 📊 Quantization Process

### Step 1: Prepare Calibration Data

Quantization requires calibration data to determine optimal INT8 ranges.

```bash
# Use your training/validation data
python edge/quantize_models.py \
  --input models/ \
  --output models/quantized/ \
  --calibration data/racebase_processed_final_large.csv \
  --samples 1000
```

### Step 2: Run Quantization

```bash
# Quantize all models
python edge/quantize_models.py \
  --input models/ \
  --output models/quantized/ \
  --calibration data/racebase_processed_final_large.csv \
  --type int8
```

**What happens:**
1. Loads each model (LightGBM, XGBoost, CatBoost, scikit-learn)
2. Converts to ONNX format
3. Applies INT8 quantization
4. Saves quantized models to `models/quantized/`
5. Generates `quantization_summary.json` with compression stats

### Step 3: Verify Quantization

Check the quantization summary:

```bash
cat models/quantized/quantization_summary.json
```

Expected output:
```json
{
  "totals": {
    "total_original_mb": 520.5,
    "total_quantized_mb": 130.1,
    "average_compression_ratio": 0.25,
    "models_quantized": 8
  }
}
```

---

## 🚀 ONNX Runtime Inference

### Step 1: Initialize Inference Engine

```python
from edge.onnx_inference import ONNXInferenceEngine, InferenceConfig

config = InferenceConfig(
    model_dir="models/quantized",
    execution_provider="CPUExecutionProvider",  # or "CUDAExecutionProvider"
    batch_size=32,
    enable_caching=True,
    num_threads=4
)

engine = ONNXInferenceEngine(config)
```

### Step 2: Run Single Model Inference

```python
import numpy as np

# Prepare features (120 features per sample)
features = np.random.randn(1, 120).astype(np.float32)

# Run inference
result = engine.predict_single("lightgbm_ranker", features)

print(f"Model: {result.model_name}")
print(f"Predictions: {result.predictions}")
print(f"Confidence: {result.confidence}")
print(f"Inference Time: {result.inference_time_ms:.2f}ms")
```

### Step 3: Run Ensemble Prediction

```python
# Run all models and combine predictions
ensemble_result = engine.predict_ensemble(features)

print(f"Ensemble Prediction: {ensemble_result['ensemble_prediction']}")
print(f"Total Inference Time: {ensemble_result['total_inference_time_ms']:.2f}ms")
print(f"Models Used: {ensemble_result['models_used']}")
```

### Step 4: Benchmark Performance

```python
from edge.onnx_inference import benchmark_inference

# Run benchmarks
benchmark_inference(engine, num_samples=100)

# Print statistics
engine.print_stats()
engine.save_stats("inference_stats.json")
```

---

## 🔌 Integration with Node.js Backend

### Step 1: Initialize ONNX Service

```typescript
import { initializeONNXService } from './src/services/onnxInferenceService';

// In your server startup
const onnxService = await initializeONNXService({
  modelDir: 'models/quantized',
  executionProvider: 'CPUExecutionProvider',
  numThreads: 4
});
```

### Step 2: Use in tRPC Procedures

```typescript
import { publicProcedure, router } from './_core/trpc';
import { getONNXService } from './services/onnxInferenceService';
import { z } from 'zod';

export const edgeRouter = router({
  predict: publicProcedure
    .input(z.object({
      features: z.array(z.number()).length(120),
    }))
    .query(async ({ input }) => {
      const onnxService = getONNXService();
      const result = await onnxService.predictEnsemble([input.features]);
      return result;
    }),
});
```

### Step 3: Add to Main Router

```typescript
export const appRouter = router({
  // ... existing routers
  edge: edgeRouter,
});
```

---

## 📈 Performance Targets

### Model Size Reduction

| Model | Original | Quantized | Compression |
|-------|----------|-----------|-------------|
| LightGBM Ranker | 45MB | 12MB | 73% |
| XGBoost | 38MB | 10MB | 74% |
| CatBoost | 52MB | 13MB | 75% |
| TabNet | 85MB | 22MB | 74% |
| Others (4x) | 300MB | 73MB | 76% |
| **Total** | **520MB** | **130MB** | **75%** |

### Inference Speed

| Scenario | Original | Optimized | Speedup |
|----------|----------|-----------|---------|
| Single Model | ~40ms | ~15ms | 2.7x |
| Ensemble (8 models) | ~320ms | ~120ms | 2.7x |
| Batch (32 samples) | ~1280ms | ~480ms | 2.7x |

### Accuracy Impact

| Metric | Original | Quantized | Delta |
|--------|----------|-----------|-------|
| NDCG@4 | 0.9852 | 0.9801 | -0.5% |
| ECE | 0.0485 | 0.0492 | +0.7% |
| Top-4 Accuracy | 0.9523 | 0.9481 | -0.4% |

---

## 🛠️ Troubleshooting

### Issue: ONNX Conversion Fails

**Solution:** Ensure all models are compatible with ONNX format:

```bash
# Test ONNX conversion separately
python -c "
from onnxmltools import convert_lightgbm
import lightgbm as lgb

model = lgb.Booster(model_file='models/lightgbm_ranker.pkl')
onnx_model = convert_lightgbm(model)
"
```

### Issue: Inference Time Not Improved

**Solution:** Check execution provider:

```python
import onnxruntime as rt

# List available providers
print(rt.get_available_providers())

# Use GPU if available
engine = ONNXInferenceEngine(
    config=InferenceConfig(
        execution_provider='CUDAExecutionProvider'
    )
)
```

### Issue: Accuracy Drop > 5%

**Solution:** Use more calibration data:

```bash
python edge/quantize_models.py \
  --input models/ \
  --output models/quantized/ \
  --calibration data/racebase_processed_final_large.csv \
  --samples 5000  # Increase from 1000
```

---

## 📚 Advanced Topics

### Custom Quantization Strategy

```python
from edge.quantize_models import ModelQuantizer, QuantizationConfig

config = QuantizationConfig(
    input_dir="models",
    output_dir="models/quantized",
    quantization_type="int16",  # Use INT16 instead of INT8
    accuracy_threshold=0.98,  # Stricter accuracy requirement
)

quantizer = ModelQuantizer(config)
results = quantizer.quantize_all_models()
```

### Batch Inference

```python
import numpy as np

# Prepare batch of 32 samples
batch_features = np.random.randn(32, 120).astype(np.float32)

# Run batch inference
results = engine.predict_batch("lightgbm_ranker", [batch_features])

print(f"Processed {len(results)} batches")
print(f"Total time: {sum(r.inference_time_ms for r in results):.2f}ms")
```

### Caching Strategy

```python
# Enable caching for repeated predictions
engine = ONNXInferenceEngine(
    config=InferenceConfig(
        enable_caching=True,
        cache_size=10000  # Cache up to 10k predictions
    )
)

# First call - computes inference
result1 = engine.predict_single("model_name", features)

# Second call - returns cached result
result2 = engine.predict_single("model_name", features)

# Check cache hit rate
stats = engine.get_stats()
print(f"Cache hit rate: {stats['model_name']['cache_hit_rate']:.2%}")
```

---

## ✅ Verification Checklist

- [ ] All models quantized to INT8
- [ ] Total model size < 100MB
- [ ] Average inference time < 50ms per sample
- [ ] Accuracy within 95% of original
- [ ] ONNX Runtime installed and working
- [ ] Calibration data prepared
- [ ] Quantization summary generated
- [ ] Inference benchmarks run
- [ ] Integration with Node.js backend complete
- [ ] Tests passing

---

## 📞 Next Steps

1. **Phase 3**: Offline Capabilities Implementation
   - Implement SQLite database
   - Create sync mechanism
   - Add offline fallbacks

2. **Phase 4**: Lightweight Database Setup
   - Design SQLite schema
   - Implement data migration
   - Create backup/restore utilities

3. **Phase 5**: Docker Containerization
   - Create Dockerfile for edge deployment
   - Add GPU support
   - Optimize image size

---

## 📖 References

- [ONNX Documentation](https://onnx.ai/)
- [ONNX Runtime](https://onnxruntime.ai/)
- [Model Quantization Best Practices](https://github.com/microsoft/onnxruntime/tree/main/onnxruntime/python/tools/quantization)
- [LightGBM ONNX Export](https://github.com/onnx/sklearn-onnx/blob/main/docs/examples/plot_lightgbm.py)

