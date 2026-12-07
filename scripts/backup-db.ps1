param(
  [string]$BackupDir = ".\backups",
  [string]$ContainerName = "tour-org-postgres",
  [string]$PgUser = "tour_org",
  [string]$PgDb = "tour_org_dev",
  [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null

$stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$sqlFile = Join-Path $BackupDir "${PgDb}_${stamp}.sql"
$gzFile = "${sqlFile}.gz"

Write-Host "[backup] Dumping database '$PgDb' from container '$ContainerName'..."
docker exec $ContainerName pg_dump -U $PgUser -d $PgDb --no-owner --no-acl | Out-File -FilePath $sqlFile -Encoding utf8

if (-not (Test-Path $sqlFile) -or (Get-Item $sqlFile).Length -eq 0) {
  throw "Backup dump is empty!"
}

# Compress to .gz using .NET GZipStream
$inStream = [System.IO.File]::OpenRead($sqlFile)
$outStream = [System.IO.File]::Create($gzFile)
$gzip = New-Object System.IO.Compression.GZipStream($outStream, [System.IO.Compression.CompressionMode]::Compress)
$inStream.CopyTo($gzip)
$gzip.Close()
$outStream.Close()
$inStream.Close()
Remove-Item $sqlFile -Force

$hash = (Get-FileHash -Path $gzFile -Algorithm SHA256).Hash
"$hash  $(Split-Path $gzFile -Leaf)" | Out-File -FilePath "${gzFile}.sha256" -Encoding ascii

Write-Host "[backup] Created: $gzFile"
Write-Host "[backup] SHA-256: $hash"

$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "${PgDb}_*.sql.gz*" | Where-Object { $_.LastWriteTime -lt $cutoff } | Remove-Item -Force
Write-Host "[backup] Retention pruning complete ($RetentionDays days)."
