# Windows Integration Installer Architecture

## Pemilihan Teknologi: Go 1.26 (`windows/amd64`) + Native Win32 GUI
Alasan teknis pemilihan **Go** dibanding .NET / Electron:
1. **Zero Runtime Dependency:** Menghasilkan satu binary Windows native (`~2.7 MB`) yang berjalan langsung di Windows 10/11 tanpa mewajibkan pengguna menginstal .NET Runtime, Node.js, atau WebView2.
2. **Kompilasi Cepat & Reproducible:** `CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build` selesai dalam hitungan detik dan mudah diaudit.
3. **Native Win32 Controls:** Menggunakan `user32.dll`, `comctl32.dll`, `shell32.dll`, dan `advapi32.dll` untuk dialog Browse Folder, Progress Bar, Registry detection, dan MessageBox konfirmasi.

## Struktur Modul (`installer/`)
- `internal/manifest`: Embedded JSON manifest + verifikasi checksum SHA-256.
- `internal/detector`: Auto-detect Steam via Registry & `libraryfolders.vdf`, validasi `UmamusumePrettyDerby.exe` & `_Data`, pengecekan VC++ 2015–2022 x64 via Registry.
- `internal/engine`: Atomic copy (`*.tmp` → rename), backup otomatis, rollback otomatis jika gagal, Receipt tracking (`.uma-integration-receipt.json`), Repair, Uninstall aman, dan log ke `%LOCALAPPDATA%\UmaMusumeIntegrationInstaller\install.log`.
- `internal/ui`: Native Win32 GUI window (`Install`, `Repair`, `Uninstall`, `Open Application`).
- `cmd/installer`: Entrypoint GUI + mode CLI (`--version`, `--verify-manifest`, `--check <dir>`).
