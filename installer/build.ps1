param(
  [string]$SourceDll = "C:\Users\SIMA\2026\rea\Hachimi-Edge\target\release\hachimi.dll"
)

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$DistDir = Join-Path $Root "dist"
$PublicDownloads = Join-Path (Split-Path -Parent $Root) "public\downloads"
$EmbeddedGz = Join-Path $Root "internal\payload\winhttp.dll.gz"

New-Item -ItemType Directory -Path $DistDir -Force | Out-Null
New-Item -ItemType Directory -Path $PublicDownloads -Force | Out-Null
New-Item -ItemType Directory -Path (Split-Path -Parent $EmbeddedGz) -Force | Out-Null

# Bundle official verified winhttp.dll (gzip-compressed) directly inside the standalone .exe
if (-not (Test-Path $SourceDll)) {
  throw "Official source DLL not found at: $SourceDll"
}

$manifestJson = Get-Content -Raw (Join-Path $Root "internal\manifest\manifest.json") | ConvertFrom-Json
$expectedSha = $manifestJson.component.sha256
$actualSha = (Get-FileHash -Path $SourceDll -Algorithm SHA256).Hash
if ($actualSha -ne $expectedSha) {
  throw "Source DLL SHA-256 mismatch! Expected $expectedSha, got $actualSha"
}
Write-Host "[installer] Verified official DLL SHA-256: $actualSha"

Write-Host "[installer] Compressing official DLL into self-contained embedded payload..."
$inStream = [System.IO.File]::OpenRead($SourceDll)
$outStream = [System.IO.File]::Create($EmbeddedGz)
$gzip = New-Object System.IO.Compression.GZipStream($outStream, [System.IO.Compression.CompressionLevel]::Optimal)
$inStream.CopyTo($gzip)
$gzip.Close()
$outStream.Close()
$inStream.Close()
Write-Host ("[installer] Embedded payload size: {0:N2} MB" -f ((Get-Item $EmbeddedGz).Length / 1MB))

Set-Location $Root
Write-Host "[installer] Running Go unit tests..."
go test -v ./...
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$OutExe = Join-Path $DistDir "UmaMusumeIntegrationInstaller.exe"
Write-Host "[installer] Building self-contained Windows native GUI executable..."
$env:GOOS = "windows"
$env:GOARCH = "amd64"
$env:CGO_ENABLED = "0"
go build -ldflags="-H windowsgui -s -w" -o $OutExe ./cmd/installer
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Copy manifest & self-contained executable to public/downloads for dashboard distribution
Copy-Item -Path (Join-Path $Root "internal\manifest\manifest.json") -Destination (Join-Path $PublicDownloads "installer-manifest.json") -Force
Copy-Item -Path $OutExe -Destination (Join-Path $PublicDownloads "UmaMusumeIntegrationInstaller.exe") -Force

$exeHash = (Get-FileHash -Path $OutExe -Algorithm SHA256).Hash
"$exeHash  UmaMusumeIntegrationInstaller.exe" | Out-File -FilePath (Join-Path $PublicDownloads "UmaMusumeIntegrationInstaller.exe.sha256") -Encoding ascii

Write-Host ("[installer] Built successfully: {0} ({1:N2} MB)" -f $OutExe, ((Get-Item $OutExe).Length / 1MB))
Write-Host "[installer] Executable SHA-256: $exeHash"
