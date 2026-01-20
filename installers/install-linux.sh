#!/bin/bash

# Equine Oracle Edge Deployment - Linux Installer
# Supports Ubuntu 20.04+, Debian 11+, CentOS 8+
# Run with: sudo bash install-linux.sh

set -e

# ============================================================================
# Configuration
# ============================================================================

INSTALL_PATH="${INSTALL_PATH:-/opt/equine-oracle}"
DATA_PATH="${DATA_PATH:-/var/lib/equine-oracle}"
APP_NAME="Equine Oracle Edge"
VERSION="1.0.0"
DOWNLOAD_URL="https://github.com/low-k3YLTD/equine-oracle-backend/releases/download/v1.0.0"
GPU_SUPPORT="${GPU_SUPPORT:-false}"
SKIP_DOCKER="${SKIP_DOCKER:-false}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# ============================================================================
# Functions
# ============================================================================

print_header() {
    echo -e "\n${GREEN}========================================${NC}"
    echo -e "${GREEN}$1${NC}"
    echo -e "${GREEN}========================================${NC}\n"
}

print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

check_root() {
    if [[ $EUID -ne 0 ]]; then
        print_error "This script must be run as root (use: sudo bash install-linux.sh)"
        exit 1
    fi
}

detect_distro() {
    if [ -f /etc/os-release ]; then
        . /etc/os-release
        OS=$ID
        VERSION_ID=$VERSION_ID
    else
        print_error "Cannot detect Linux distribution"
        exit 1
    fi
    
    print_info "Detected: $OS $VERSION_ID"
}

install_prerequisites() {
    print_header "Installing Prerequisites"

    case $OS in
        ubuntu|debian)
            print_info "Updating package manager..."
            apt-get update
            apt-get upgrade -y
            
            print_info "Installing dependencies..."
            apt-get install -y \
                curl \
                wget \
                git \
                build-essential \
                python3.11 \
                python3.11-dev \
                python3-pip \
                nodejs \
                npm \
                sqlite3 \
                libsqlite3-dev \
                ca-certificates
            
            if [ "$GPU_SUPPORT" = "true" ]; then
                print_info "Installing CUDA support..."
                apt-get install -y \
                    nvidia-driver-535 \
                    nvidia-utils \
                    cuda-toolkit-12-2
            fi
            ;;
            
        centos|rhel|fedora)
            print_info "Installing dependencies..."
            yum install -y \
                curl \
                wget \
                git \
                gcc \
                gcc-c++ \
                make \
                python3.11 \
                python3.11-devel \
                nodejs \
                npm \
                sqlite \
                sqlite-devel
            
            if [ "$GPU_SUPPORT" = "true" ]; then
                print_info "Installing CUDA support..."
                yum install -y \
                    nvidia-driver-latest \
                    nvidia-utils \
                    cuda-toolkit-12.2
            fi
            ;;
            
        *)
            print_error "Unsupported distribution: $OS"
            exit 1
            ;;
    esac
    
    print_success "Prerequisites installed"
}

install_docker() {
    if [ "$SKIP_DOCKER" = "true" ]; then
        print_info "Skipping Docker installation"
        return
    fi
    
    print_header "Installing Docker"
    
    if command -v docker &> /dev/null; then
        print_success "Docker already installed: $(docker --version)"
        return
    fi
    
    print_info "Installing Docker..."
    
    case $OS in
        ubuntu|debian)
            curl -fsSL https://get.docker.com -o get-docker.sh
            sh get-docker.sh
            rm get-docker.sh
            ;;
        centos|rhel|fedora)
            yum install -y docker
            systemctl start docker
            systemctl enable docker
            ;;
    esac
    
    print_success "Docker installed"
    
    # Add current user to docker group
    if [ -n "$SUDO_USER" ]; then
        usermod -aG docker $SUDO_USER
        print_info "Added $SUDO_USER to docker group"
    fi
}

create_directories() {
    print_header "Creating Directories"
    
    directories=(
        "$INSTALL_PATH"
        "$INSTALL_PATH/bin"
        "$INSTALL_PATH/models/quantized"
        "$DATA_PATH/database"
        "$DATA_PATH/backups"
        "$DATA_PATH/logs"
        "$DATA_PATH/cache"
    )
    
    for dir in "${directories[@]}"; do
        if [ ! -d "$dir" ]; then
            mkdir -p "$dir"
            print_success "Created directory: $dir"
        else
            print_info "Directory already exists: $dir"
        fi
    done
    
    # Set permissions
    chown -R nobody:nogroup "$DATA_PATH"
    chmod -R 755 "$DATA_PATH"
}

download_application() {
    print_header "Downloading Application"
    
    print_info "Downloading Equine Oracle Edge v$VERSION..."
    
    cd /tmp
    
    # Detect architecture
    ARCH=$(uname -m)
    case $ARCH in
        x86_64)
            ARCH="x64"
            ;;
        aarch64)
            ARCH="arm64"
            ;;
        *)
            print_error "Unsupported architecture: $ARCH"
            exit 1
            ;;
    esac
    
    FILE="equine-oracle-edge-linux-${ARCH}-${VERSION}.tar.gz"
    URL="$DOWNLOAD_URL/$FILE"
    
    print_info "Downloading from: $URL"
    wget -q --show-progress "$URL" -O "$FILE"
    
    print_info "Extracting to $INSTALL_PATH..."
    tar -xzf "$FILE" -C "$INSTALL_PATH"
    rm "$FILE"
    
    print_success "Downloaded and extracted: $FILE"
}

install_dependencies() {
    print_header "Installing Dependencies"
    
    print_info "Installing Node.js dependencies..."
    cd "$INSTALL_PATH"
    npm install --production
    
    print_info "Installing Python dependencies..."
    pip3 install --upgrade pip
    pip3 install -r "$INSTALL_PATH/requirements.txt"
    
    if [ -f "$INSTALL_PATH/edge/requirements.txt" ]; then
        pip3 install -r "$INSTALL_PATH/edge/requirements.txt"
    fi
    
    print_success "Dependencies installed"
}

setup_database() {
    print_header "Setting Up Database"
    
    print_info "Initializing SQLite database..."
    
    DB_PATH="$DATA_PATH/database/equine_oracle.db"
    SCHEMA_PATH="$INSTALL_PATH/edge/sqlite_schema.sql"
    
    if [ -f "$SCHEMA_PATH" ]; then
        sqlite3 "$DB_PATH" < "$SCHEMA_PATH"
        print_success "Database initialized: $DB_PATH"
    else
        print_error "Schema file not found: $SCHEMA_PATH"
        exit 1
    fi
    
    # Set permissions
    chown nobody:nogroup "$DB_PATH"
    chmod 644 "$DB_PATH"
}

create_systemd_service() {
    print_header "Creating Systemd Service"
    
    print_info "Creating equine-oracle.service..."
    
    cat > /etc/systemd/system/equine-oracle.service << EOF
[Unit]
Description=Equine Oracle Edge Service
After=network.target

[Service]
Type=simple
User=nobody
Group=nogroup
WorkingDirectory=$INSTALL_PATH
Environment="PATH=$INSTALL_PATH/bin:/usr/local/bin:/usr/bin"
Environment="EQUINE_ORACLE_HOME=$INSTALL_PATH"
Environment="EQUINE_ORACLE_DATA=$DATA_PATH"
Environment="DATABASE_PATH=$DATA_PATH/database/equine_oracle.db"
Environment="BACKUP_DIR=$DATA_PATH/backups"
Environment="MODEL_DIR=$INSTALL_PATH/models/quantized"
Environment="LOG_LEVEL=info"
EOF

    if [ "$GPU_SUPPORT" = "true" ]; then
        cat >> /etc/systemd/system/equine-oracle.service << EOF
Environment="ONNXRUNTIME_EXECUTION_PROVIDERS=CUDAExecutionProvider,CPUExecutionProvider"
EOF
    else
        cat >> /etc/systemd/system/equine-oracle.service << EOF
Environment="ONNXRUNTIME_EXECUTION_PROVIDERS=CPUExecutionProvider"
EOF
    fi

    cat >> /etc/systemd/system/equine-oracle.service << EOF

ExecStart=$INSTALL_PATH/bin/equine-oracle
Restart=on-failure
RestartSec=10
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

    systemctl daemon-reload
    systemctl enable equine-oracle
    systemctl start equine-oracle
    
    print_success "Service created and started"
}

create_environment_variables() {
    print_header "Creating Environment Variables"
    
    print_info "Setting environment variables..."
    
    cat > /etc/profile.d/equine-oracle.sh << EOF
export EQUINE_ORACLE_HOME="$INSTALL_PATH"
export EQUINE_ORACLE_DATA="$DATA_PATH"
export DATABASE_PATH="$DATA_PATH/database/equine_oracle.db"
export BACKUP_DIR="$DATA_PATH/backups"
export MODEL_DIR="$INSTALL_PATH/models/quantized"
EOF

    if [ "$GPU_SUPPORT" = "true" ]; then
        echo 'export ONNXRUNTIME_EXECUTION_PROVIDERS="CUDAExecutionProvider,CPUExecutionProvider"' >> /etc/profile.d/equine-oracle.sh
    else
        echo 'export ONNXRUNTIME_EXECUTION_PROVIDERS="CPUExecutionProvider"' >> /etc/profile.d/equine-oracle.sh
    fi
    
    chmod 644 /etc/profile.d/equine-oracle.sh
    source /etc/profile.d/equine-oracle.sh
    
    print_success "Environment variables set"
}

show_post_install_info() {
    print_header "Installation Complete"
    
    print_success "Equine Oracle Edge has been successfully installed!"
    
    echo ""
    echo -e "${YELLOW}Installation Details:${NC}"
    echo "  Install Path: $INSTALL_PATH"
    echo "  Data Path: $DATA_PATH"
    echo "  GPU Support: $GPU_SUPPORT"
    echo ""
    echo -e "${YELLOW}Quick Start:${NC}"
    echo "  1. Start service: systemctl start equine-oracle"
    echo "  2. Access web interface: http://localhost:3000"
    echo "  3. API available at: http://localhost:8000"
    echo ""
    echo -e "${YELLOW}Useful Commands:${NC}"
    echo "  Start Service:    systemctl start equine-oracle"
    echo "  Stop Service:     systemctl stop equine-oracle"
    echo "  View Status:      systemctl status equine-oracle"
    echo "  View Logs:        journalctl -u equine-oracle -f"
    echo "  Database:         sqlite3 $DATA_PATH/database/equine_oracle.db"
    echo ""
    echo -e "${YELLOW}Documentation:${NC}"
    echo "  https://github.com/low-k3YLTD/equine-oracle-backend/wiki"
    echo ""
}

# ============================================================================
# Main Installation Flow
# ============================================================================

print_header "Equine Oracle Edge Installer v$VERSION"

# Check for root
check_root

# Detect distribution
detect_distro

# Install prerequisites
install_prerequisites

# Install Docker (optional)
install_docker

# Create directories
create_directories

# Download application
download_application

# Install dependencies
install_dependencies

# Setup database
setup_database

# Create systemd service
create_systemd_service

# Create environment variables
create_environment_variables

# Show post-install info
show_post_install_info

print_success "Installation completed successfully!"
