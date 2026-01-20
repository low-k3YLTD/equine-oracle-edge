# Equine Oracle Edge Deployment - Windows Installer
# PowerShell Script for Windows 10/11
# Run as Administrator

param(
    [string]$InstallPath = "C:\Program Files\EquineOracle",
    [string]$DataPath = "C:\ProgramData\EquineOracle",
    [switch]$GPU = $false,
    [switch]$SkipDocker = $false
)

# ============================================================================
# Configuration
# ============================================================================

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$AppName = "Equine Oracle Edge"
$Version = "1.0.0"
$DownloadUrl = "https://github.com/low-k3YLTD/equine-oracle-backend/releases/download/v1.0.0"

# ============================================================================
# Functions
# ============================================================================

function Write-Header {
    param([string]$Message)
    Write-Host "`n" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    Write-Host $Message -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
}

function Write-Info {
    param([string]$Message)
    Write-Host "[INFO] $Message" -ForegroundColor Cyan
}

function Write-Success {
    param([string]$Message)
    Write-Host "[SUCCESS] $Message" -ForegroundColor Green
}

function Write-Error {
    param([string]$Message)
    Write-Host "[ERROR] $Message" -ForegroundColor Red
}

function Test-Administrator {
    $currentUser = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($currentUser)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Install-Prerequisites {
    Write-Header "Installing Prerequisites"

    # Check for Node.js
    Write-Info "Checking for Node.js..."
    $nodeVersion = node --version 2>$null
    if ($nodeVersion) {
        Write-Success "Node.js $nodeVersion found"
    } else {
        Write-Info "Installing Node.js..."
        $nodeUrl = "https://nodejs.org/dist/v20.0.0/node-v20.0.0-x64.msi"
        $nodeMsi = "$env:TEMP\node-installer.msi"
        
        Invoke-WebRequest -Uri $nodeUrl -OutFile $nodeMsi -UseBasicParsing
        Start-Process -FilePath "msiexec.exe" -ArgumentList "/i $nodeMsi /quiet" -Wait
        Remove-Item $nodeMsi
        
        Write-Success "Node.js installed"
    }

    # Check for Python
    Write-Info "Checking for Python..."
    $pythonVersion = python --version 2>$null
    if ($pythonVersion) {
        Write-Success "Python $pythonVersion found"
    } else {
        Write-Info "Installing Python..."
        $pythonUrl = "https://www.python.org/ftp/python/3.11.0/python-3.11.0-amd64.exe"
        $pythonExe = "$env:TEMP\python-installer.exe"
        
        Invoke-WebRequest -Uri $pythonUrl -OutFile $pythonExe -UseBasicParsing
        Start-Process -FilePath $pythonExe -ArgumentList "/quiet PrependPath=1" -Wait
        Remove-Item $pythonExe
        
        Write-Success "Python installed"
    }

    # Check for Docker (optional)
    if (-not $SkipDocker) {
        Write-Info "Checking for Docker..."
        $dockerVersion = docker --version 2>$null
        if ($dockerVersion) {
            Write-Success "Docker $dockerVersion found"
        } else {
            Write-Info "Docker not found. Skipping Docker installation."
            Write-Info "To use Docker, download Docker Desktop from https://www.docker.com/products/docker-desktop"
        }
    }

    # Check for SQLite
    Write-Info "Checking for SQLite..."
    $sqliteVersion = sqlite3 --version 2>$null
    if ($sqliteVersion) {
        Write-Success "SQLite found"
    } else {
        Write-Info "Installing SQLite..."
        $sqliteUrl = "https://www.sqlite.org/2024/sqlite-tools-win32-x86-3450000.zip"
        $sqliteZip = "$env:TEMP\sqlite.zip"
        
        Invoke-WebRequest -Uri $sqliteUrl -OutFile $sqliteZip -UseBasicParsing
        Expand-Archive -Path $sqliteZip -DestinationPath "$InstallPath\bin"
        Remove-Item $sqliteZip
        
        Write-Success "SQLite installed"
    }
}

function Create-Directories {
    Write-Header "Creating Directories"

    $directories = @(
        $InstallPath,
        "$InstallPath\bin",
        "$InstallPath\models\quantized",
        "$DataPath\database",
        "$DataPath\backups",
        "$DataPath\logs",
        "$DataPath\cache"
    )

    foreach ($dir in $directories) {
        if (-not (Test-Path $dir)) {
            New-Item -ItemType Directory -Path $dir -Force | Out-Null
            Write-Success "Created directory: $dir"
        } else {
            Write-Info "Directory already exists: $dir"
        }
    }
}

function Download-Application {
    Write-Header "Downloading Application"

    Write-Info "Downloading Equine Oracle Edge v$Version..."
    
    $files = @(
        "equine-oracle-edge-windows-$Version.zip"
    )

    foreach ($file in $files) {
        $url = "$DownloadUrl/$file"
        $destination = "$env:TEMP\$file"
        
        Write-Info "Downloading $file..."
        Invoke-WebRequest -Uri $url -OutFile $destination -UseBasicParsing
        
        Write-Info "Extracting to $InstallPath..."
        Expand-Archive -Path $destination -DestinationPath $InstallPath -Force
        Remove-Item $destination
        
        Write-Success "Downloaded and extracted: $file"
    }
}

function Install-Dependencies {
    Write-Header "Installing Dependencies"

    Write-Info "Installing Node.js dependencies..."
    Push-Location $InstallPath
    npm install --production
    Pop-Location
    
    Write-Info "Installing Python dependencies..."
    pip install --upgrade pip
    pip install -r "$InstallPath\requirements.txt"
    
    Write-Success "Dependencies installed"
}

function Setup-Database {
    Write-Header "Setting Up Database"

    Write-Info "Initializing SQLite database..."
    
    $dbPath = "$DataPath\database\equine_oracle.db"
    $schemaPath = "$InstallPath\edge\sqlite_schema.sql"
    
    if (Test-Path $schemaPath) {
        sqlite3 $dbPath < $schemaPath
        Write-Success "Database initialized: $dbPath"
    } else {
        Write-Error "Schema file not found: $schemaPath"
    }
}

function Create-Shortcuts {
    Write-Header "Creating Shortcuts"

    $desktopPath = [Environment]::GetFolderPath("Desktop")
    $startMenuPath = [Environment]::GetFolderPath("StartMenu")
    
    # Desktop shortcut
    $shortcutPath = "$desktopPath\Equine Oracle.lnk"
    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut($shortcutPath)
    $shortcut.TargetPath = "$InstallPath\bin\equine-oracle.exe"
    $shortcut.WorkingDirectory = $InstallPath
    $shortcut.IconLocation = "$InstallPath\assets\icon.ico"
    $shortcut.Save()
    
    Write-Success "Created desktop shortcut"
    
    # Start Menu shortcut
    $startMenuShortcut = "$startMenuPath\Equine Oracle.lnk"
    $shortcut = $shell.CreateShortcut($startMenuShortcut)
    $shortcut.TargetPath = "$InstallPath\bin\equine-oracle.exe"
    $shortcut.WorkingDirectory = $InstallPath
    $shortcut.Save()
    
    Write-Success "Created Start Menu shortcut"
}

function Create-Service {
    Write-Header "Creating Windows Service"

    Write-Info "Creating Equine Oracle service..."
    
    $serviceName = "EquineOracleEdge"
    $displayName = "Equine Oracle Edge"
    $description = "Equine Oracle Edge Deployment Service"
    $exePath = "$InstallPath\bin\equine-oracle.exe"
    
    # Create service
    New-Service -Name $serviceName `
                -DisplayName $displayName `
                -Description $description `
                -BinaryPathName $exePath `
                -StartupType Automatic | Out-Null
    
    Write-Success "Service created: $serviceName"
    
    # Start service
    Start-Service -Name $serviceName
    Write-Success "Service started"
}

function Create-EnvironmentVariables {
    Write-Header "Creating Environment Variables"

    Write-Info "Setting environment variables..."
    
    [Environment]::SetEnvironmentVariable("EQUINE_ORACLE_HOME", $InstallPath, "Machine")
    [Environment]::SetEnvironmentVariable("EQUINE_ORACLE_DATA", $DataPath, "Machine")
    [Environment]::SetEnvironmentVariable("DATABASE_PATH", "$DataPath\database\equine_oracle.db", "Machine")
    [Environment]::SetEnvironmentVariable("BACKUP_DIR", "$DataPath\backups", "Machine")
    [Environment]::SetEnvironmentVariable("MODEL_DIR", "$InstallPath\models\quantized", "Machine")
    
    if ($GPU) {
        [Environment]::SetEnvironmentVariable("ONNXRUNTIME_EXECUTION_PROVIDERS", "CUDAExecutionProvider,CPUExecutionProvider", "Machine")
    } else {
        [Environment]::SetEnvironmentVariable("ONNXRUNTIME_EXECUTION_PROVIDERS", "CPUExecutionProvider", "Machine")
    }
    
    Write-Success "Environment variables set"
}

function Show-PostInstallInfo {
    Write-Header "Installation Complete"
    
    Write-Success "Equine Oracle Edge has been successfully installed!"
    Write-Host ""
    Write-Host "Installation Details:" -ForegroundColor Yellow
    Write-Host "  Install Path: $InstallPath"
    Write-Host "  Data Path: $DataPath"
    Write-Host "  GPU Support: $GPU"
    Write-Host ""
    Write-Host "Quick Start:" -ForegroundColor Yellow
    Write-Host "  1. Open 'Equine Oracle' from Start Menu or Desktop"
    Write-Host "  2. Access the web interface at http://localhost:3000"
    Write-Host "  3. API available at http://localhost:8000"
    Write-Host ""
    Write-Host "Useful Commands:" -ForegroundColor Yellow
    Write-Host "  Start Service:   net start EquineOracleEdge"
    Write-Host "  Stop Service:    net stop EquineOracleEdge"
    Write-Host "  View Logs:       Get-Content '$DataPath\logs\equine-oracle.log' -Tail 100"
    Write-Host "  Database:        sqlite3 '$DataPath\database\equine_oracle.db'"
    Write-Host ""
    Write-Host "Documentation:" -ForegroundColor Yellow
    Write-Host "  https://github.com/low-k3YLTD/equine-oracle-backend/wiki"
    Write-Host ""
}

# ============================================================================
# Main Installation Flow
# ============================================================================

Write-Header "Equine Oracle Edge Installer v$Version"

# Check for administrator privileges
if (-not (Test-Administrator)) {
    Write-Error "This script must be run as Administrator"
    exit 1
}

try {
    # Install prerequisites
    Install-Prerequisites
    
    # Create directories
    Create-Directories
    
    # Download application
    Download-Application
    
    # Install dependencies
    Install-Dependencies
    
    # Setup database
    Setup-Database
    
    # Create shortcuts
    Create-Shortcuts
    
    # Create service
    Create-Service
    
    # Create environment variables
    Create-EnvironmentVariables
    
    # Show post-install info
    Show-PostInstallInfo
    
    Write-Success "Installation completed successfully!"
    
} catch {
    Write-Error "Installation failed: $_"
    exit 1
}
