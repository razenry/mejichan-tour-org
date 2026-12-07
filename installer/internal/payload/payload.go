package payload

import (
	"bytes"
	"compress/gzip"
	_ "embed"
	"fmt"
	"io"
	"os"
	"path/filepath"
)

//go:embed winhttp.dll.gz
var embeddedWinHttpGz []byte

// HasEmbedded reports whether an official compressed DLL payload was bundled into this executable.
func HasEmbedded() bool {
	return len(embeddedWinHttpGz) > 100
}

// ExtractEmbedded decompresses the bundled official DLL payload to a temporary file
// inside targetDir and returns its path. Caller must verify SHA-256 against manifest
// and remove the temporary file after use.
func ExtractEmbedded(targetDir string) (string, error) {
	if !HasEmbedded() {
		return "", fmt.Errorf("paket DLL belum disematkan dalam executable ini")
	}
	if err := os.MkdirAll(targetDir, 0o755); err != nil {
		return "", err
	}

	gz, err := gzip.NewReader(bytes.NewReader(embeddedWinHttpGz))
	if err != nil {
		return "", fmt.Errorf("gagal membuka arsip DLL tertanam: %w", err)
	}
	defer gz.Close()

	outPath := filepath.Join(targetDir, "winhttp.extracted.dll")
	out, err := os.OpenFile(outPath, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o644)
	if err != nil {
		return "", err
	}
	if _, err := io.Copy(out, gz); err != nil {
		out.Close()
		_ = os.Remove(outPath)
		return "", err
	}
	if err := out.Close(); err != nil {
		_ = os.Remove(outPath)
		return "", err
	}
	return outPath, nil
}
