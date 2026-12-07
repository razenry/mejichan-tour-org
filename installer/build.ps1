$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$DistDir = Join-Path $Root "dist"
$PublicDownloads = Join-Path (Split-Path -Parent $Root) "public\downloads"

New-Item -ItemType Directory -Path $DistDir -Force | Out-Null
New-Item -ItemType Directory -Path $PublicDownloads -Force | Out-Null

Set-Location $Root
Write-Host "[installer] Running Go unit tests..."
go test -v ./...
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$OutExe = Join-Path $DistDir "UmaMusumeIntegrationInstaller.exe"
Write-Host "[installer] Building Windows native GUI executable..."
$env:GOOS = "windows"
$env:GOARCH = "amd64"
$env:CGO_ENABLED = "0"
go build -ldflags="-H windowsgui -s -w" -o $OutExe ./cmd/installer
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Copy manifest & executable to public/downloads for dashboard distribution
Copy-Item -Path (Join-Path $Root "internal\manifest\manifest.json") -Destination (Join-Path $PublicDownloads "installer-manifest.json") -Force
Copy-Item -Path $OutExe -Destination (Join-Path $PublicDownloads "UmaMusumeIntegrationInstaller.exe") -Force

$exeHash = (Get-FileHash -Path $OutExe -Algorithm SHA256).Hash
"$exeHash  UmaMusumeIntegrationInstaller.exe" | Out-File -FilePath (Join-Path $PublicDownloads "UmaMusumeIntegrationInstaller.exe.sha256") -Encoding ascii

Write-Host "[installer] Built successfully: $OutExe"
Write-Host "[installer] Executable SHA-256: $exeHash"
