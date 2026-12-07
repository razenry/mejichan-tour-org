# Uma Musume Integration Installer — Technical Guide

Dokumentasi teknis untuk aplikasi desktop Windows `UmaMusumeIntegrationInstaller.exe` (`installer/`).

## Build dari Source (Developer)
Prasyarat: Go 1.26+ (`windows/amd64`).
```powershell
cd installer
powershell -ExecutionPolicy Bypass -File .\build.ps1
```
Output yang dihasilkan:
- `installer/dist/UmaMusumeIntegrationInstaller.exe`
- `public/downloads/UmaMusumeIntegrationInstaller.exe`
- `public/downloads/UmaMusumeIntegrationInstaller.exe.sha256`
- `public/downloads/installer-manifest.json`

## Mode CLI (Verifikasi Otomatis / Scripting)
```powershell
go run ./cmd/installer --version
go run ./cmd/installer --verify-manifest
go run ./cmd/installer --check "C:\Program Files (x86)\Steam\steamapps\common\UmamusumePrettyDerby"
```

## Prinsip Keamanan
- **Tanpa DLL Injection** dan **tanpa bypass anti-cheat**.
- **Tanpa secret/password/token akun/kredensial DB** yang tertanam di `.exe`.
- **Verifikasi SHA-256 wajib** terhadap manifest resmi sebelum dan sesudah pemasangan.
- **Backup & Rollback otomatis** saat kegagalan penulisan, serta perlindungan Uninstall agar tidak pernah menghapus file yang tidak dikenali.
