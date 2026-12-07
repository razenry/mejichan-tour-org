package engine

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"umamusume-integration-installer/internal/detector"
	"umamusume-integration-installer/internal/manifest"
)

type ProgressFunc func(percent int, message string)

type InstallReceipt struct {
	InstallerVersion string `json:"installerVersion"`
	ComponentID      string `json:"componentId"`
	ComponentVersion string `json:"componentVersion"`
	TargetFileName   string `json:"targetFileName"`
	SHA256           string `json:"sha256"`
	BackupPath       string `json:"backupPath,omitempty"`
	InstalledAtUTC   string `json:"installedAtUtc"`
}

const receiptFileName = ".uma-integration-receipt.json"

func DefaultStateDir() string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		base = os.TempDir()
	}
	return filepath.Join(base, "UmaMusumeIntegrationInstaller")
}

func AppendLog(stateDir, line string) {
	if stateDir == "" {
		stateDir = DefaultStateDir()
	}
	_ = os.MkdirAll(stateDir, 0o755)
	logPath := filepath.Join(stateDir, "install.log")
	f, err := os.OpenFile(logPath, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		return
	}
	defer f.Close()
	_, _ = fmt.Fprintf(f, "[%s] %s\r\n", time.Now().Format(time.RFC3339), line)
}

func FindSourcePayload(exeDir string, targetName string) string {
	candidates := []string{
		filepath.Join(exeDir, "payload", targetName),
		filepath.Join(exeDir, targetName),
		filepath.Join(exeDir, "payload", "hachimi.dll"),
		filepath.Join(exeDir, "..", "payload", targetName),
	}
	for _, c := range candidates {
		if info, err := os.Stat(c); err == nil && !info.IsDir() {
			return c
		}
	}
	return ""
}

func copyFileAtomic(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()

	tmp := dst + ".tmp"
	out, err := os.OpenFile(tmp, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		_ = os.Remove(tmp)
		return err
	}
	if err := out.Sync(); err != nil {
		out.Close()
		_ = os.Remove(tmp)
		return err
	}
	if err := out.Close(); err != nil {
		_ = os.Remove(tmp)
		return err
	}

	if err := os.Rename(tmp, dst); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return nil
}

func backupExisting(targetPath, backupDir string) (string, error) {
	if _, err := os.Stat(targetPath); errors.Is(err, os.ErrNotExist) {
		return "", nil
	}
	if err := os.MkdirAll(backupDir, 0o755); err != nil {
		return "", err
	}
	backupFile := filepath.Join(backupDir, fmt.Sprintf("%s.%s.bak", filepath.Base(targetPath), time.Now().UTC().Format("20060102T150405Z")))
	if err := copyFileAtomic(targetPath, backupFile); err != nil {
		return "", err
	}
	return backupFile, nil
}

func InstallOrRepair(
	gameDir string,
	sourceDllPath string,
	m *manifest.Manifest,
	stateDir string,
	allowBackup bool,
	progress ProgressFunc,
) (*InstallReceipt, error) {
	if stateDir == "" {
		stateDir = DefaultStateDir()
	}
	report := func(pct int, msg string) {
		AppendLog(stateDir, msg)
		if progress != nil {
			progress(pct, msg)
		}
	}

	report(10, "Memvalidasi direktori game Uma Musume...")
	if ok, reason := detector.ValidateGameDirectory(gameDir); !ok {
		return nil, fmt.Errorf("direktori game tidak valid: %s", reason)
	}

	if strings.TrimSpace(sourceDllPath) == "" {
		return nil, fmt.Errorf("paket DLL sumber tidak ditemukan di folder payload")
	}

	report(25, "Memverifikasi integritas SHA-256 paket DLL terhadap manifest resmi...")
	matched, actualHash, err := manifest.VerifyFileSHA256(sourceDllPath, m.Component.SHA256)
	if err != nil {
		return nil, fmt.Errorf("gagal membaca file DLL sumber: %w", err)
	}
	if !matched {
		return nil, fmt.Errorf("verifikasi SHA-256 GAGAL! Diharapkan %s, ditemukan %s", m.Component.SHA256, actualHash)
	}
	report(40, fmt.Sprintf("Checksum SHA-256 cocok: %s", actualHash))

	targetPath := filepath.Join(gameDir, m.Component.TargetFileName)
	backupDir := filepath.Join(stateDir, "backups")
	var backupPath string

	if allowBackup {
		report(55, "Membuat backup file lama (jika ada)...")
		backupPath, err = backupExisting(targetPath, backupDir)
		if err != nil {
			return nil, fmt.Errorf("gagal membuat backup: %w", err)
		}
		if backupPath != "" {
			report(60, fmt.Sprintf("Backup tersimpan di: %s", backupPath))
		}
	}

	report(75, fmt.Sprintf("Memasang %s ke direktori game...", m.Component.TargetFileName))
	if err := copyFileAtomic(sourceDllPath, targetPath); err != nil {
		// Automatic rollback if write fails
		if backupPath != "" {
			_ = copyFileAtomic(backupPath, targetPath)
			report(75, "Rollback otomatis berhasil dijalankan dari backup.")
		}
		return nil, fmt.Errorf("gagal menyalin DLL (pastikan game sedang ditutup): %w", err)
	}

	report(90, "Memvalidasi hasil pemasangan...")
	postMatch, postHash, err := manifest.VerifyFileSHA256(targetPath, m.Component.SHA256)
	if err != nil || !postMatch {
		if backupPath != "" {
			_ = copyFileAtomic(backupPath, targetPath)
		} else {
			_ = os.Remove(targetPath)
		}
		return nil, fmt.Errorf("validasi pasca-instalasi gagal (hash=%s); perubahan telah di-rollback", postHash)
	}

	receiptPath := filepath.Join(gameDir, receiptFileName)
	if backupPath == "" {
		if prevRaw, err := os.ReadFile(receiptPath); err == nil {
			var prev InstallReceipt
			if json.Unmarshal(prevRaw, &prev) == nil && prev.BackupPath != "" {
				backupPath = prev.BackupPath
			}
		}
	}

	receipt := &InstallReceipt{
		InstallerVersion: m.Version,
		ComponentID:      m.Component.ID,
		ComponentVersion: m.Component.Version,
		TargetFileName:   m.Component.TargetFileName,
		SHA256:           postHash,
		BackupPath:       backupPath,
		InstalledAtUTC:   time.Now().UTC().Format(time.RFC3339),
	}
	if raw, err := json.MarshalIndent(receipt, "", "  "); err == nil {
		_ = os.WriteFile(receiptPath, raw, 0o644)
	}

	report(100, "Instalasi selesai dan terverifikasi!")
	return receipt, nil
}

func Uninstall(gameDir string, m *manifest.Manifest, stateDir string, progress ProgressFunc) error {
	if stateDir == "" {
		stateDir = DefaultStateDir()
	}
	report := func(pct int, msg string) {
		AppendLog(stateDir, msg)
		if progress != nil {
			progress(pct, msg)
		}
	}

	report(15, "Memvalidasi direktori game sebelum uninstall...")
	if ok, reason := detector.ValidateGameDirectory(gameDir); !ok {
		return fmt.Errorf("direktori game tidak valid: %s", reason)
	}

	receiptPath := filepath.Join(gameDir, receiptFileName)
	var receipt InstallReceipt
	if raw, err := os.ReadFile(receiptPath); err == nil {
		_ = json.Unmarshal(raw, &receipt)
	}

	targetPath := filepath.Join(gameDir, m.Component.TargetFileName)
	if _, err := os.Stat(targetPath); err == nil {
		matched, actualHash, _ := manifest.VerifyFileSHA256(targetPath, m.Component.SHA256)
		// Safety guardrail: only remove file if it matches our manifest OR receipt hash (never delete unknown game files)
		if !matched && (receipt.SHA256 == "" || !strings.EqualFold(actualHash, receipt.SHA256)) {
			return fmt.Errorf("file %s tidak cocok dengan hash integrasi yang terdaftar; dibatalkan demi keamanan", m.Component.TargetFileName)
		}

		report(55, fmt.Sprintf("Menghapus %s...", m.Component.TargetFileName))
		if err := os.Remove(targetPath); err != nil {
			return fmt.Errorf("gagal menghapus %s (pastikan game ditutup): %w", m.Component.TargetFileName, err)
		}
	}

	if receipt.BackupPath != "" {
		if _, err := os.Stat(receipt.BackupPath); err == nil {
			report(80, "Mengembalikan file backup sebelumnya...")
			if err := copyFileAtomic(receipt.BackupPath, targetPath); err != nil {
				return fmt.Errorf("gagal memulihkan backup: %w", err)
			}
		}
	}

	_ = os.Remove(receiptPath)
	report(100, "Uninstall selesai dengan aman.")
	return nil
}
