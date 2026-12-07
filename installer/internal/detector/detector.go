package detector

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"unsafe"

	"umamusume-integration-installer/internal/manifest"
)

type InstallState string

const (
	StateNotInstalled  InstallState = "NOT_INSTALLED"
	StateUpToDate      InstallState = "INSTALLED_UP_TO_DATE"
	StateDifferentHash InstallState = "INSTALLED_OTHER_OR_OUTDATED"
)

type DetectionResult struct {
	GameDir         string       `json:"gameDir"`
	GameDirValid    bool         `json:"gameDirValid"`
	ValidationNote  string       `json:"validationNote"`
	InstallState    InstallState `json:"installState"`
	InstalledSHA256 string       `json:"installedSha256,omitempty"`
	VCRedistPresent bool         `json:"vcRedistPresent"`
	VCRedistVersion string       `json:"vcRedistVersion,omitempty"`
}

const (
	hkeyCurrentUser  = uintptr(0x80000001)
	hkeyLocalMachine = uintptr(0x80000002)
	keyRead          = uint32(0x20019)
)

var (
	advapi32       = syscall.NewLazyDLL("advapi32.dll")
	regOpenKeyExW  = advapi32.NewProc("RegOpenKeyExW")
	regQueryValueW = advapi32.NewProc("RegQueryValueExW")
	regCloseKey    = advapi32.NewProc("RegCloseKey")
)

func readRegistryString(root uintptr, subKey, valueName string) (string, bool) {
	subKeyPtr, err := syscall.UTF16PtrFromString(subKey)
	if err != nil {
		return "", false
	}
	var hKey uintptr
	ret, _, _ := regOpenKeyExW.Call(root, uintptr(unsafe.Pointer(subKeyPtr)), 0, uintptr(keyRead), uintptr(unsafe.Pointer(&hKey)))
	if ret != 0 {
		return "", false
	}
	defer regCloseKey.Call(hKey)

	valPtr, err := syscall.UTF16PtrFromString(valueName)
	if err != nil {
		return "", false
	}
	var bufLen uint32 = 512
	buf := make([]uint16, bufLen/2)
	var valType uint32
	ret, _, _ = regQueryValueW.Call(
		hKey,
		uintptr(unsafe.Pointer(valPtr)),
		0,
		uintptr(unsafe.Pointer(&valType)),
		uintptr(unsafe.Pointer(&buf[0])),
		uintptr(unsafe.Pointer(&bufLen)),
	)
	if ret != 0 {
		return "", false
	}
	return syscall.UTF16ToString(buf), true
}

func readRegistryDWORD(root uintptr, subKey, valueName string) (uint32, bool) {
	subKeyPtr, err := syscall.UTF16PtrFromString(subKey)
	if err != nil {
		return 0, false
	}
	var hKey uintptr
	ret, _, _ := regOpenKeyExW.Call(root, uintptr(unsafe.Pointer(subKeyPtr)), 0, uintptr(keyRead), uintptr(unsafe.Pointer(&hKey)))
	if ret != 0 {
		return 0, false
	}
	defer regCloseKey.Call(hKey)

	valPtr, err := syscall.UTF16PtrFromString(valueName)
	if err != nil {
		return 0, false
	}
	var out uint32
	var bufLen uint32 = 4
	var valType uint32
	ret, _, _ = regQueryValueW.Call(
		hKey,
		uintptr(unsafe.Pointer(valPtr)),
		0,
		uintptr(unsafe.Pointer(&valType)),
		uintptr(unsafe.Pointer(&out)),
		uintptr(unsafe.Pointer(&bufLen)),
	)
	if ret != 0 {
		return 0, false
	}
	return out, true
}

func ValidateGameDirectory(dir string) (bool, string) {
	clean := strings.TrimSpace(dir)
	if clean == "" {
		return false, "Direktori game belum dipilih."
	}
	info, err := os.Stat(clean)
	if err != nil || !info.IsDir() {
		return false, "Folder tidak ditemukan."
	}

	exePath := filepath.Join(clean, "UmamusumePrettyDerby.exe")
	dataPath := filepath.Join(clean, "UmamusumePrettyDerby_Data")
	if _, err := os.Stat(exePath); err != nil {
		return false, "File UmamusumePrettyDerby.exe tidak ditemukan di folder ini."
	}
	if dInfo, err := os.Stat(dataPath); err != nil || !dInfo.IsDir() {
		return false, "Folder UmamusumePrettyDerby_Data tidak ditemukan."
	}
	return true, "Instalasi Umamusume Pretty Derby (Steam) valid."
}

var vdfPathRe = regexp.MustCompile(`"path"\s+"([^"]+)"`)

func AutoDetectGameDirectory() string {
	candidates := []string{}

	if steamPath, ok := readRegistryString(hkeyCurrentUser, `Software\Valve\Steam`, "SteamPath"); ok && steamPath != "" {
		norm := filepath.FromSlash(steamPath)
		candidates = append(candidates, filepath.Join(norm, "steamapps", "common", "UmamusumePrettyDerby"))

		vdfFile := filepath.Join(norm, "steamapps", "libraryfolders.vdf")
		if raw, err := os.ReadFile(vdfFile); err == nil {
			for _, match := range vdfPathRe.FindAllStringSubmatch(string(raw), -1) {
				if len(match) >= 2 {
					lib := strings.ReplaceAll(match[1], `\\`, `\`)
					candidates = append(candidates, filepath.Join(lib, "steamapps", "common", "UmamusumePrettyDerby"))
				}
			}
		}
	}

	// Standard fallback locations across common Windows drives
	for _, drive := range []string{"C:", "D:", "E:", "F:"} {
		candidates = append(candidates,
			filepath.Join(drive, `\Program Files (x86)\Steam\steamapps\common\UmamusumePrettyDerby`),
			filepath.Join(drive, `\SteamLibrary\steamapps\common\UmamusumePrettyDerby`),
			filepath.Join(drive, `\Games\Steam\steamapps\common\UmamusumePrettyDerby`),
		)
	}

	seen := map[string]bool{}
	for _, c := range candidates {
		key := strings.ToLower(filepath.Clean(c))
		if seen[key] {
			continue
		}
		seen[key] = true
		if ok, _ := ValidateGameDirectory(c); ok {
			return filepath.Clean(c)
		}
	}
	return ""
}

func CheckVCRedistX64() (bool, string) {
	keys := []string{
		`SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64`,
		`SOFTWARE\WOW6432Node\Microsoft\VisualStudio\14.0\VC\Runtimes\x64`,
	}
	for _, k := range keys {
		if installed, ok := readRegistryDWORD(hkeyLocalMachine, k, "Installed"); ok && installed == 1 {
			ver, _ := readRegistryString(hkeyLocalMachine, k, "Version")
			if ver == "" {
				ver = "14.x (x64)"
			}
			return true, ver
		}
	}
	return false, ""
}

func Inspect(gameDir string, m *manifest.Manifest) DetectionResult {
	vcOk, vcVer := CheckVCRedistX64()
	if strings.TrimSpace(gameDir) == "" {
		gameDir = AutoDetectGameDirectory()
	}

	valid, note := ValidateGameDirectory(gameDir)
	res := DetectionResult{
		GameDir:         gameDir,
		GameDirValid:    valid,
		ValidationNote:  note,
		InstallState:    StateNotInstalled,
		VCRedistPresent: vcOk,
		VCRedistVersion: vcVer,
	}

	if !valid || m == nil {
		return res
	}

	targetDll := filepath.Join(gameDir, m.Component.TargetFileName)
	if _, err := os.Stat(targetDll); err == nil {
		match, actual, err := manifest.VerifyFileSHA256(targetDll, m.Component.SHA256)
		if err == nil {
			res.InstalledSHA256 = actual
			if match {
				res.InstallState = StateUpToDate
			} else {
				res.InstallState = StateDifferentHash
			}
		}
	}

	return res
}
