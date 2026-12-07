package payload_test

import (
	"os"
	"path/filepath"
	"testing"

	"umamusume-integration-installer/internal/engine"
	"umamusume-integration-installer/internal/manifest"
	"umamusume-integration-installer/internal/payload"
)

func TestEmbeddedPayloadExtractAndInstall(t *testing.T) {
	if !payload.HasEmbedded() {
		t.Fatalf("expected embedded winhttp.dll.gz payload to be present")
	}

	m, err := manifest.LoadEmbedded()
	if err != nil {
		t.Fatalf("LoadEmbedded failed: %v", err)
	}

	tmpDir := t.TempDir()
	extracted, err := payload.ExtractEmbedded(filepath.Join(tmpDir, "extract"))
	if err != nil {
		t.Fatalf("ExtractEmbedded failed: %v", err)
	}
	defer os.Remove(extracted)

	ok, actualSha, err := manifest.VerifyFileSHA256(extracted, m.Component.SHA256)
	if err != nil {
		t.Fatalf("VerifyFileSHA256 failed: %v", err)
	}
	if !ok {
		t.Fatalf("extracted DLL SHA-256 mismatch: expected %s, got %s", m.Component.SHA256, actualSha)
	}

	// Verify end-to-end InstallOrRepair + Uninstall on a mock game directory
	gameDir := filepath.Join(tmpDir, "UmamusumePrettyDerby")
	stateDir := filepath.Join(tmpDir, "state")
	if err := os.MkdirAll(filepath.Join(gameDir, "UmamusumePrettyDerby_Data"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(gameDir, "UmamusumePrettyDerby.exe"), []byte("MZ-mock"), 0o644); err != nil {
		t.Fatal(err)
	}

	receipt, err := engine.InstallOrRepair(gameDir, extracted, m, stateDir, true, nil)
	if err != nil {
		t.Fatalf("InstallOrRepair with embedded payload failed: %v", err)
	}
	if receipt.SHA256 != m.Component.SHA256 {
		t.Fatalf("receipt SHA-256 mismatch: expected %s, got %s", m.Component.SHA256, receipt.SHA256)
	}

	installedPath := filepath.Join(gameDir, m.Component.TargetFileName)
	ok, installedSha, err := manifest.VerifyFileSHA256(installedPath, m.Component.SHA256)
	if err != nil || !ok {
		t.Fatalf("installed target file verification failed: ok=%v sha=%s err=%v", ok, installedSha, err)
	}

	if err := engine.Uninstall(gameDir, m, stateDir, nil); err != nil {
		t.Fatalf("Uninstall failed: %v", err)
	}
	if _, err := os.Stat(installedPath); !os.IsNotExist(err) {
		t.Fatalf("expected installed DLL to be removed after Uninstall")
	}
}
