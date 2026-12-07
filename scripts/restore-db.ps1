param(
  [Parameter(Mandatory=$true)][string]$BackupFile,
  [string]$ContainerName = "tour-org-postgres",
  [string]$PgUser = "tour_org",
  [string]$PgDb = "tour_org_dev",
  [switch]$Force
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $BackupFile)) {
  throw "Backup file not found: $BackupFile"
}

$shaFile = "${BackupFile}.sha256"
if (Test-Path $shaFile) {
  $expected = ((Get-Content $shaFile -TotalCount 1) -split '\s+')[0].Trim()
  $actual = (Get-FileHash -Path $BackupFile -Algorithm SHA256).Hash
  if ($expected -ne $actual) {
    throw "SHA-256 verification failed! Expected $expected, got $actual"
  }
  Write-Host "[restore] SHA-256 verified OK: $actual"
}

if (-not $Force) {
  $ans = Read-Host "Type RESTORE to restore '$BackupFile' into '$PgDb'"
  if ($ans -ne "RESTORE") {
    Write-Host "[restore] Aborted."
    exit 1
  }
}

$tmpSql = [System.IO.Path]::GetTempFileName()
try {
  $inStream = [System.IO.File]::OpenRead((Resolve-Path $BackupFile).Path)
  $gzip = New-Object System.IO.Compression.GZipStream($inStream, [System.IO.Compression.CompressionMode]::Decompress)
  $outStream = [System.IO.File]::Create($tmpSql)
  $gzip.CopyTo($outStream)
  $outStream.Close()
  $gzip.Close()
  $inStream.Close()

  Get-Content -Raw $tmpSql | docker exec -i $ContainerName psql -v ON_ERROR_STOP=1 -U $PgUser -d $PgDb
  Write-Host "[restore] Database restored cleanly."
} finally {
  Remove-Item $tmpSql -Force -ErrorAction SilentlyContinue
}
