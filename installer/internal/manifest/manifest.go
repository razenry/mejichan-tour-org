package manifest

import (
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"strings"
)

//go:embed manifest.json
var embeddedManifestBytes []byte

type ComponentSpec struct {
	ID             string `json:"id"`
	Name           string `json:"name"`
	Version        string `json:"version"`
	TargetFileName string `json:"targetFileName"`
	SHA256         string `json:"sha256"`
}

type DependencySpec struct {
	VCRedistX64MinMajor    int    `json:"vcRedistX64MinMajor"`
	VCRedistX64DownloadURL string `json:"vcRedistX64DownloadUrl"`
}

type Manifest struct {
	ManifestVersion     int            `json:"manifestVersion"`
	InstallerName       string         `json:"installerName"`
	Version             string         `json:"version"`
	ReleasedAt          string         `json:"releasedAt"`
	DashboardDefaultURL string         `json:"dashboardDefaultUrl"`
	Component           ComponentSpec  `json:"component"`
	Dependencies        DependencySpec `json:"dependencies"`
}

func LoadEmbedded() (*Manifest, error) {
	var m Manifest
	if err := json.Unmarshal(embeddedManifestBytes, &m); err != nil {
		return nil, fmt.Errorf("parse embedded manifest: %w", err)
	}
	if err := m.Validate(); err != nil {
		return nil, err
	}
	return &m, nil
}

func LoadFromFile(path string) (*Manifest, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("read manifest %s: %w", path, err)
	}
	var m Manifest
	if err := json.Unmarshal(data, &m); err != nil {
		return nil, fmt.Errorf("parse manifest %s: %w", path, err)
	}
	if err := m.Validate(); err != nil {
		return nil, err
	}
	return &m, nil
}

func (m *Manifest) Validate() error {
	if m.ManifestVersion < 1 {
		return fmt.Errorf("invalid manifestVersion: %d", m.ManifestVersion)
	}
	if strings.TrimSpace(m.Component.TargetFileName) == "" {
		return fmt.Errorf("component targetFileName is required")
	}
	if strings.ContainsAny(m.Component.TargetFileName, `/\`) {
		return fmt.Errorf("unsafe component targetFileName: %s", m.Component.TargetFileName)
	}
	if len(strings.TrimSpace(m.Component.SHA256)) != 64 {
		return fmt.Errorf("invalid component sha256 length")
	}
	return nil
}

func ComputeFileSHA256(filePath string) (string, error) {
	f, err := os.Open(filePath)
	if err != nil {
		return "", err
	}
	defer f.Close()

	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return "", err
	}
	return strings.ToUpper(hex.EncodeToString(h.Sum(nil))), nil
}

func VerifyFileSHA256(filePath string, expectedHex string) (bool, string, error) {
	actual, err := ComputeFileSHA256(filePath)
	if err != nil {
		return false, "", err
	}
	return strings.EqualFold(actual, strings.TrimSpace(expectedHex)), actual, nil
}
