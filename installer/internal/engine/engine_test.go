package engine

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"umamusume-integration-installer/internal/detector"
	"umamusume-integration-installer/internal/manifest"
)

func setupMockGameDir(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "UmamusumePrettyDerby.exe"), []byte("MOCK_EXE"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(dir, "UmamusumePrettyDerby_Data"), 0o755); err != nil {
		t.Fatal(err)
	}
	return dir
}

func TestInstallRepairUninstallAndRollback(t *testing.T) {
	gameDir := setupMockGameDir(t)
	stateDir := t.TempDir()
	payloadDir := t.TempDir()

	// Create mock verified DLL payload and compute exact SHA-256
	dllBytes := []byte("MOCK_VERIFIED_HACHIMI_EDGE_WINHTTP_DLL_PAYLOAD_V1")
	srcDll := filepath.Join(payloadDir, "winhttp.dll")
	if err := os.WriteFile(srcDll, dllBytes, 0o644); err != nil {
		t.Fatal(err)
	}
	expectedHash, err := manifest.ComputeFileSHA256(srcDll)
	if err != nil {
		t.Fatal(err)
	}

	m := &manifest.Manifest{
		ManifestVersion: 1,
		InstallerName:   "Uma Musume Integration Installer",
		Version:         "1.0.0",
		Component: manifest.ComponentSpec{
			ID:             "hachimi-telemetry-dll",
			Name:           "Hachimi-Edge Telemetry Integration",
			Version:        "0.34.2-mejichan",
			TargetFileName: "winhttp.dll",
			SHA256:         expectedHash,
		},
	}

	// 1. Validate game directory detection
	if ok, _ := detector.ValidateGameDirectory(gameDir); !ok {
		t.Fatalf("expected mock game directory to be valid")
	}
	if ok, _ := detector.ValidateGameDirectory(t.TempDir()); ok {
		t.Fatalf("expected empty directory to fail validation")
	}

	// 2. Place a pre-existing original winhttp.dll to test backup & restore
	originalBytes := []byte("ORIGINAL_USER_WINHTTP_BEFORE_INSTALL")
	targetDll := filepath.Join(gameDir, "winhttp.dll")
	if err := os.WriteFile(targetDll, originalBytes, 0o644); err != nil {
		t.Fatal(err)
	}

	// 3. Reject tampered payload before touching target
	tamperedSrc := filepath.Join(payloadDir, "tampered.dll")
	_ = os.WriteFile(tamperedSrc, []byte("TAMPERED_UNTRUSTED_BYTES"), 0o644)
	if _, err := InstallOrRepair(gameDir, tamperedSrc, m, stateDir, true, nil); err == nil {
		t.Fatalf("expected SHA-256 verification to reject tampered DLL")
	}

	// 4. Clean install with backup
	receipt, err := InstallOrRepair(gameDir, srcDll, m, stateDir, true, nil)
	if err != nil {
		t.Fatalf("Install failed: %v", err)
	}
	if !strings.EqualFold(receipt.SHA256, expectedHash) {
		t.Fatalf("receipt hash mismatch: got %s want %s", receipt.SHA256, expectedHash)
	}
	if receipt.BackupPath == "" {
		t.Fatalf("expected backup file to be created")
	}

	inspected := detector.Inspect(gameDir, m)
	if inspected.InstallState != detector.StateUpToDate {
		t.Fatalf("expected INSTALLED_UP_TO_DATE, got %s", inspected.InstallState)
	}

	// 5. Repair restores cleanly after simulated corruption
	_ = os.WriteFile(targetDll, []byte("CORRUPTED"), 0o644)
	if _, err := InstallOrRepair(gameDir, srcDll, m, stateDir, false, nil); err != nil {
		t.Fatalf("Repair failed: %v", err)
	}
	if ok, _, _ := manifest.VerifyFileSHA256(targetDll, expectedHash); !ok {
		t.Fatalf("expected repaired DLL to match manifest SHA-256")
	}

	// 6. Uninstall removes integration DLL and restores original backup
	if err := Uninstall(gameDir, m, stateDir, nil); err != nil {
		t.Fatalf("Uninstall failed: %v", err)
	}
	restored, err := os.ReadFile(targetDll)
	if err != nil {
		t.Fatalf("expected original backup to be restored: %v", err)
	}
	if string(restored) != string(originalBytes) {
		t.Fatalf("restored bytes mismatch: got %q want %q", string(restored), string(originalBytes))
	}

	// 7. Verify installation log exists
	if _, err := os.Stat(filepath.Join(stateDir, "install.log")); err != nil {
		t.Fatalf("expected install.log to exist: %v", err)
	}
}
