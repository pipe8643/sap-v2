# Script de PowerShell para configurar permisos seguros en Windows
# Ejecutar como Administrador

Write-Host "🔒 Configurando Permisos de Seguridad para Directorio Uploads" -ForegroundColor Green
Write-Host "=========================================================" -ForegroundColor Green

# Función para configurar permisos
function Set-SecurePermissions {
    param(
        [string]$Path,
        [string]$Description
    )
    
    try {
        Write-Host "Configurando permisos para: $Description" -ForegroundColor Yellow
        
        # Remover permisos heredados
        icacls $Path /inheritance:d /T | Out-Null
        
        # Configurar permisos específicos
        # Administradores: Control total
        icacls $Path /grant "Administradores:(OI)(CI)F" /T | Out-Null
        
        # Usuario del servicio: Lectura y escritura
        icacls $Path /grant "NT AUTHORITY\SERVICE:(OI)(CI)M" /T | Out-Null
        
        # Usuario actual: Control total
        icacls $Path /grant "$env:USERNAME:(OI)(CI)F" /T | Out-Null
        
        # Denegar acceso a otros usuarios
        icacls $Path /deny "Everyone:(OI)(CI)M" /T | Out-Null
        
        Write-Host "✅ Permisos configurados correctamente para $Description" -ForegroundColor Green
    }
    catch {
        Write-Host "❌ Error configurando permisos para $Description : $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Función para crear archivo de configuración de IIS
function Create-IISConfig {
    $webConfigContent = @"
<?xml version="1.0" encoding="UTF-8"?>
<configuration>
    <system.webServer>
        <security>
            <requestFiltering>
                <fileExtensions>
                    <add fileExtension=".php" allowed="false" />
                    <add fileExtension=".asp" allowed="false" />
                    <add fileExtension=".aspx" allowed="false" />
                    <add fileExtension=".jsp" allowed="false" />
                    <add fileExtension=".exe" allowed="false" />
                    <add fileExtension=".bat" allowed="false" />
                    <add fileExtension=".cmd" allowed="false" />
                    <add fileExtension=".sh" allowed="false" />
                </fileExtensions>
                <requestLimits maxAllowedContentLength="10485760" />
            </requestFiltering>
        </security>
        <httpHeaders>
            <add name="X-Content-Type-Options" value="nosniff" />
            <add name="X-Frame-Options" value="DENY" />
            <add name="X-XSS-Protection" value="1; mode=block" />
        </httpHeaders>
        <defaultDocument>
            <files>
                <clear />
            </files>
        </defaultDocument>
        <directoryBrowse enabled="false" />
    </system.webServer>
</configuration>
"@

    try {
        $webConfigPath = Join-Path $PSScriptRoot "..\uploads\web.config"
        $webConfigContent | Out-File -FilePath $webConfigPath -Encoding UTF8
        Write-Host "✅ Archivo web.config creado para IIS" -ForegroundColor Green
    }
    catch {
        Write-Host "❌ Error creando web.config: $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Función para validar archivos existentes
function Validate-ExistingFiles {
    $uploadsPath = Join-Path $PSScriptRoot "..\uploads"
    $allowedExtensions = @('.pdf')
    $suspiciousFiles = @()
    
    function Scan-Directory {
        param([string]$Path)
        
        Get-ChildItem -Path $Path -Recurse -File | ForEach-Object {
            $ext = $_.Extension.ToLower()
            if ($allowedExtensions -notcontains $ext) {
                $suspiciousFiles += $_.FullName
            }
        }
    }
    
    try {
        Scan-Directory $uploadsPath
        
        if ($suspiciousFiles.Count -gt 0) {
            Write-Host "⚠️  Archivos sospechosos encontrados:" -ForegroundColor Yellow
            $suspiciousFiles | ForEach-Object { Write-Host "   - $_" -ForegroundColor Red }
        } else {
            Write-Host "✅ Todos los archivos son PDFs válidos" -ForegroundColor Green
        }
    }
    catch {
        Write-Host "❌ Error validando archivos: $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Función para crear script de monitoreo
function Create-MonitoringScript {
    $monitorScript = @"
# Script de monitoreo de seguridad para uploads
# Ejecutar diariamente como tarea programada

`$uploadsPath = "$(Join-Path $PSScriptRoot "..\uploads")"
`$logFile = "$(Join-Path $PSScriptRoot "..\logs\uploads-security.log")"

# Crear directorio de logs si no existe
if (!(Test-Path (Split-Path `$logFile))) {
    New-Item -ItemType Directory -Path (Split-Path `$logFile) -Force | Out-Null
}

# Función para escribir log
function Write-SecurityLog {
    param([string]`$Message)
    `$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    Add-Content -Path `$logFile -Value "`$timestamp - `$Message"
}

# Verificar archivos sospechosos
`$allowedExtensions = @('.pdf')
`$suspiciousFiles = Get-ChildItem -Path `$uploadsPath -Recurse -File | Where-Object { `$allowedExtensions -notcontains `$_.Extension.ToLower() }

if (`$suspiciousFiles.Count -gt 0) {
    Write-SecurityLog "ALERTA: Archivos sospechosos encontrados: `$(`$suspiciousFiles.Count)"
    `$suspiciousFiles | ForEach-Object { Write-SecurityLog "Archivo sospechoso: `$(`$_.FullName)" }
} else {
    Write-SecurityLog "OK: No se encontraron archivos sospechosos"
}

# Verificar permisos
`$acl = Get-Acl `$uploadsPath
`$everyoneAccess = `$acl.Access | Where-Object { `$_.IdentityReference -eq "Everyone" -and `$_.FileSystemRights -match "Modify|FullControl" }

if (`$everyoneAccess) {
    Write-SecurityLog "ALERTA: Permisos excesivos para Everyone detectados"
} else {
    Write-SecurityLog "OK: Permisos configurados correctamente"
}

Write-SecurityLog "Monitoreo completado"
"@

    try {
        $monitorPath = Join-Path $PSScriptRoot "..\scripts\uploads-monitor.ps1"
        $monitorScript | Out-File -FilePath $monitorPath -Encoding UTF8
        Write-Host "✅ Script de monitoreo creado: uploads-monitor.ps1" -ForegroundColor Green
    }
    catch {
        Write-Host "❌ Error creando script de monitoreo: $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Verificar si se ejecuta como administrador
if (-NOT ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole] "Administrator")) {
    Write-Host "❌ Este script debe ejecutarse como Administrador" -ForegroundColor Red
    Write-Host "Haz clic derecho en PowerShell y selecciona 'Ejecutar como administrador'" -ForegroundColor Yellow
    exit 1
}

# Obtener rutas
$uploadsPath = Join-Path $PSScriptRoot "..\uploads"
$evidenciasPath = Join-Path $uploadsPath "evidencias"
$solicitudesPath = Join-Path $uploadsPath "solicitudes"

Write-Host "`n1. Creando directorios necesarios..." -ForegroundColor Cyan
if (!(Test-Path $evidenciasPath)) { New-Item -ItemType Directory -Path $evidenciasPath -Force | Out-Null }
if (!(Test-Path $solicitudesPath)) { New-Item -ItemType Directory -Path $solicitudesPath -Force | Out-Null }

Write-Host "`n2. Configurando permisos de seguridad..." -ForegroundColor Cyan
Set-SecurePermissions -Path $uploadsPath -Description "Directorio uploads principal"
Set-SecurePermissions -Path $evidenciasPath -Description "Directorio evidencias"
Set-SecurePermissions -Path $solicitudesPath -Description "Directorio solicitudes"

Write-Host "`n3. Creando configuración para IIS..." -ForegroundColor Cyan
Create-IISConfig

Write-Host "`n4. Validando archivos existentes..." -ForegroundColor Cyan
Validate-ExistingFiles

Write-Host "`n5. Creando script de monitoreo..." -ForegroundColor Cyan
Create-MonitoringScript

Write-Host "`n✅ Configuración de seguridad completada!" -ForegroundColor Green
Write-Host "`n📋 Próximos pasos:" -ForegroundColor Yellow
Write-Host "   - Configurar tarea programada para ejecutar uploads-monitor.ps1 diariamente" -ForegroundColor White
Write-Host "   - Revisar los permisos configurados" -ForegroundColor White
Write-Host "   - Configurar el servidor web para usar web.config" -ForegroundColor White
Write-Host "   - Monitorear regularmente los logs de seguridad" -ForegroundColor White