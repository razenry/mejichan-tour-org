//go:build windows

package ui

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"unsafe"

	"umamusume-integration-installer/internal/detector"
	"umamusume-integration-installer/internal/engine"
	"umamusume-integration-installer/internal/manifest"
	"umamusume-integration-installer/internal/payload"
)

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	kernel32 = syscall.NewLazyDLL("kernel32.dll")
	gdi32    = syscall.NewLazyDLL("gdi32.dll")
	comctl32 = syscall.NewLazyDLL("comctl32.dll")
	shell32  = syscall.NewLazyDLL("shell32.dll")
	ole32    = syscall.NewLazyDLL("ole32.dll")

	procRegisterClassExW        = user32.NewProc("RegisterClassExW")
	procCreateWindowExW         = user32.NewProc("CreateWindowExW")
	procDefWindowProcW          = user32.NewProc("DefWindowProcW")
	procGetMessageW             = user32.NewProc("GetMessageW")
	procTranslateMessage        = user32.NewProc("TranslateMessage")
	procDispatchMessageW        = user32.NewProc("DispatchMessageW")
	procPostQuitMessage         = user32.NewProc("PostQuitMessage")
	procShowWindow              = user32.NewProc("ShowWindow")
	procUpdateWindow            = user32.NewProc("UpdateWindow")
	procSendMessageW            = user32.NewProc("SendMessageW")
	procSetWindowTextW          = user32.NewProc("SetWindowTextW")
	procGetWindowTextW          = user32.NewProc("GetWindowTextW")
	procGetWindowTextLengthW    = user32.NewProc("GetWindowTextLengthW")
	procMessageBoxW             = user32.NewProc("MessageBoxW")
	procLoadCursorW             = user32.NewProc("LoadCursorW")
	procGetSystemMetrics        = user32.NewProc("GetSystemMetrics")
	procGetModuleHandleW        = kernel32.NewProc("GetModuleHandleW")
	procCreateFontW             = gdi32.NewProc("CreateFontW")
	procInitCommonControlsEx    = comctl32.NewProc("InitCommonControlsEx")
	procSHBrowseForFolderW      = shell32.NewProc("SHBrowseForFolderW")
	procSHGetPathFromIDListW    = shell32.NewProc("SHGetPathFromIDListW")
	procShellExecuteW           = shell32.NewProc("ShellExecuteW")
	procCoTaskMemFree           = ole32.NewProc("CoTaskMemFree")
)

const (
	wsOverlappedWindow = 0x00CF0000
	wsMaximizeBox      = 0x00010000
	wsThickFrame       = 0x00040000
	wsVisible          = 0x10000000
	wsChild            = 0x40000000
	wsTabStop          = 0x00010000
	wsVScroll          = 0x00200000
	wsBorder           = 0x00800000
	wsExClientEdge     = 0x00000200

	bsAutoCheckBox  = 0x00000003
	bsDefPushButton = 0x00000001
	ssNoPrefix      = 0x00000080
	esMultiline     = 0x0004
	esAutoVScroll  = 0x0040
	esReadOnly     = 0x0800

	wmDestroy  = 0x0002
	wmCommand  = 0x0111
	wmSetFont  = 0x0030
	bmGetCheck = 0x00F0
	bmSetCheck = 0x00F1
	bstChecked = 1
	pbmSetPos  = 0x0402
	emSetSel   = 0x00B1
	emReplaceSel = 0x00C2

	mbOK              = 0x00000000
	mbYesNo           = 0x00000004
	mbIconInformation = 0x00000040
	mbIconWarning     = 0x00000030
	mbIconError       = 0x00000010
	idYes             = 6

	swShow    = 5
	colorWindow = 5
	idcArrow  = 32512
	smCXScreen = 0
	smCYScreen = 1
)

const (
	idEditDir    = 101
	idBtnBrowse  = 102
	idBtnDetect  = 103
	idChkDll     = 104
	idChkVCRedist = 105
	idChkBackup  = 106
	idBtnInstall = 107
	idBtnRepair  = 108
	idBtnUninst  = 109
	idBtnOpenApp = 110
)

type wndClassEx struct {
	cbSize        uint32
	style         uint32
	lpfnWndProc   uintptr
	cbClsExtra    int32
	cbWndExtra    int32
	hInstance     uintptr
	hIcon         uintptr
	hCursor       uintptr
	hbrBackground uintptr
	lpszMenuName  *uint16
	lpszClassName *uint16
	hIconSm       uintptr
}

type msgStruct struct {
	hwnd    uintptr
	message uint32
	wParam  uintptr
	lParam  uintptr
	time    uint32
	pt      struct{ x, y int32 }
}

type initCommonControlsExStruct struct {
	dwSize uint32
	dwICC  uint32
}

type browseInfoW struct {
	hwndOwner      uintptr
	pidlRoot       uintptr
	pszDisplayName *uint16
	lpszTitle      *uint16
	ulFlags        uint32
	lpfn           uintptr
	lParam         uintptr
	iImage         int32
}

type appWindow struct {
	hwnd       uintptr
	hStatus    uintptr
	hDirEdit   uintptr
	hChkDll    uintptr
	hChkVC     uintptr
	hChkBackup uintptr
	hProgress  uintptr
	hLog       uintptr
	manifest   *manifest.Manifest
	exeDir     string
	stateDir   string
}

var activeApp *appWindow

func utf16Ptr(s string) *uint16 {
	p, _ := syscall.UTF16PtrFromString(s)
	return p
}

func setText(hwnd uintptr, s string) {
	procSetWindowTextW.Call(hwnd, uintptr(unsafe.Pointer(utf16Ptr(s))))
}

func getText(hwnd uintptr) string {
	n, _, _ := procGetWindowTextLengthW.Call(hwnd)
	if n == 0 {
		return ""
	}
	buf := make([]uint16, n+1)
	procGetWindowTextW.Call(hwnd, uintptr(unsafe.Pointer(&buf[0])), n+1)
	return syscall.UTF16ToString(buf)
}

func isChecked(hwnd uintptr) bool {
	ret, _, _ := procSendMessageW.Call(hwnd, bmGetCheck, 0, 0)
	return ret == bstChecked
}

func (a *appWindow) appendLogLine(line string) {
	if a.hLog == 0 {
		return
	}
	curLen, _, _ := procGetWindowTextLengthW.Call(a.hLog)
	procSendMessageW.Call(a.hLog, emSetSel, curLen, curLen)
	procSendMessageW.Call(a.hLog, emReplaceSel, 0, uintptr(unsafe.Pointer(utf16Ptr(line+"\r\n"))))
}

func (a *appWindow) setProgress(pct int) {
	if a.hProgress != 0 {
		procSendMessageW.Call(a.hProgress, pbmSetPos, uintptr(pct), 0)
	}
}

func (a *appWindow) refreshStatus() {
	dir := strings.TrimSpace(getText(a.hDirEdit))
	res := detector.Inspect(dir, a.manifest)
	if dir == "" && res.GameDir != "" {
		setText(a.hDirEdit, res.GameDir)
	}

	vcLabel := "Tidak ditemukan"
	if res.VCRedistPresent {
		vcLabel = "Terpasang (" + res.VCRedistVersion + ")"
	}

	var statusStr string
	switch {
	case !res.GameDirValid:
		statusStr = fmt.Sprintf("Status: Direktori belum valid (%s) | VC++ x64: %s", res.ValidationNote, vcLabel)
	case res.InstallState == detector.StateUpToDate:
		statusStr = fmt.Sprintf("Status: TERPASANG (v%s, SHA-256 Terverifikasi) | VC++ x64: %s", a.manifest.Component.Version, vcLabel)
	case res.InstallState == detector.StateDifferentHash:
		statusStr = fmt.Sprintf("Status: Versi berbeda / perlu Repair | VC++ x64: %s", vcLabel)
	default:
		statusStr = fmt.Sprintf("Status: Siap Dipasang | VC++ x64: %s", vcLabel)
	}
	setText(a.hStatus, statusStr)
	a.appendLogLine(statusStr)
}

func (a *appWindow) browseFolder() {
	title := utf16Ptr("Pilih folder instalasi Umamusume Pretty Derby")
	displayBuf := make([]uint16, 260)
	bi := browseInfoW{
		hwndOwner:      a.hwnd,
		pszDisplayName: &displayBuf[0],
		lpszTitle:      title,
		ulFlags:        0x00000041, // BIF_RETURNONLYFSDIRS | BIF_NEWDIALOGSTYLE
	}
	pidl, _, _ := procSHBrowseForFolderW.Call(uintptr(unsafe.Pointer(&bi)))
	if pidl != 0 {
		defer procCoTaskMemFree.Call(pidl)
		pathBuf := make([]uint16, 260)
		ok, _, _ := procSHGetPathFromIDListW.Call(pidl, uintptr(unsafe.Pointer(&pathBuf[0])))
		if ok != 0 {
			setText(a.hDirEdit, syscall.UTF16ToString(pathBuf))
			a.refreshStatus()
		}
	}
}

func (a *appWindow) runInstall(isRepair bool) {
	if !isChecked(a.hChkDll) {
		procMessageBoxW.Call(a.hwnd, uintptr(unsafe.Pointer(utf16Ptr("Centang komponen DLL integrasi terlebih dahulu."))), uintptr(unsafe.Pointer(utf16Ptr(a.manifest.InstallerName))), mbOK|mbIconWarning)
		return
	}

	dir := strings.TrimSpace(getText(a.hDirEdit))
	verb := "memasang"
	if isRepair {
		verb = "memperbaiki (Repair)"
	}

	confirmText := fmt.Sprintf(
		"Anda akan %s %s (%s) ke:\r\n%s\r\n\r\nBackup file lama akan dibuat otomatis sebelum perubahan. Lanjutkan?",
		verb, a.manifest.Component.Name, a.manifest.Component.Version, dir,
	)
	ans, _, _ := procMessageBoxW.Call(a.hwnd, uintptr(unsafe.Pointer(utf16Ptr(confirmText))), uintptr(unsafe.Pointer(utf16Ptr("Konfirmasi Instalasi"))), mbYesNo|mbIconInformation)
	if ans != idYes {
		a.appendLogLine("Operasi dibatalkan oleh pengguna.")
		return
	}

	src := engine.FindSourcePayload(a.exeDir, a.manifest.Component.TargetFileName)
	var cleanupExtracted string
	if src == "" && payload.HasEmbedded() {
		a.appendLogLine("Mengekstrak paket DLL terverifikasi dari installer mandiri...")
		extracted, err := payload.ExtractEmbedded(filepath.Join(a.stateDir, "tmp"))
		if err != nil {
			a.appendLogLine("ERROR: " + err.Error())
			procMessageBoxW.Call(a.hwnd, uintptr(unsafe.Pointer(utf16Ptr(err.Error()))), uintptr(unsafe.Pointer(utf16Ptr("Instalasi Gagal"))), mbOK|mbIconError)
			return
		}
		src = extracted
		cleanupExtracted = extracted
	}
	if cleanupExtracted != "" {
		defer os.Remove(cleanupExtracted)
	}

	a.setProgress(5)
	receipt, err := engine.InstallOrRepair(
		dir,
		src,
		a.manifest,
		a.stateDir,
		isChecked(a.hChkBackup),
		func(pct int, msg string) {
			a.setProgress(pct)
			a.appendLogLine(msg)
		},
	)
	if err != nil {
		a.setProgress(0)
		a.appendLogLine("ERROR: " + err.Error())
		procMessageBoxW.Call(a.hwnd, uintptr(unsafe.Pointer(utf16Ptr(err.Error()))), uintptr(unsafe.Pointer(utf16Ptr("Instalasi Gagal"))), mbOK|mbIconError)
		return
	}

	a.appendLogLine("SHA-256 terpasang: " + receipt.SHA256)
	a.refreshStatus()
	procMessageBoxW.Call(a.hwnd, uintptr(unsafe.Pointer(utf16Ptr("Komponen integrasi berhasil dipasang dan terverifikasi SHA-256!"))), uintptr(unsafe.Pointer(utf16Ptr("Berhasil"))), mbOK|mbIconInformation)
}

func (a *appWindow) runUninstall() {
	dir := strings.TrimSpace(getText(a.hDirEdit))
	ans, _, _ := procMessageBoxW.Call(
		a.hwnd,
		uintptr(unsafe.Pointer(utf16Ptr("Hapus komponen integrasi Uma Musume dari direktori game dan kembalikan backup jika ada?"))),
		uintptr(unsafe.Pointer(utf16Ptr("Konfirmasi Uninstall"))),
		mbYesNo|mbIconWarning,
	)
	if ans != idYes {
		return
	}

	err := engine.Uninstall(dir, a.manifest, a.stateDir, func(pct int, msg string) {
		a.setProgress(pct)
		a.appendLogLine(msg)
	})
	if err != nil {
		a.setProgress(0)
		a.appendLogLine("ERROR: " + err.Error())
		procMessageBoxW.Call(a.hwnd, uintptr(unsafe.Pointer(utf16Ptr(err.Error()))), uintptr(unsafe.Pointer(utf16Ptr("Uninstall Gagal"))), mbOK|mbIconError)
		return
	}
	a.refreshStatus()
	procMessageBoxW.Call(a.hwnd, uintptr(unsafe.Pointer(utf16Ptr("Uninstall selesai dengan aman."))), uintptr(unsafe.Pointer(utf16Ptr("Selesai"))), mbOK|mbIconInformation)
}

func (a *appWindow) openDashboard() {
	url := a.manifest.DashboardDefaultURL
	if url == "" {
		url = "http://127.0.0.1:3000/admin/race-control"
	}
	procShellExecuteW.Call(a.hwnd, uintptr(unsafe.Pointer(utf16Ptr("open"))), uintptr(unsafe.Pointer(utf16Ptr(url))), 0, 0, swShow)
}

func wndProc(hwnd uintptr, msg uint32, wParam, lParam uintptr) uintptr {
	switch msg {
	case wmCommand:
		if activeApp != nil {
			ctrlID := uint16(wParam & 0xFFFF)
			switch ctrlID {
			case idBtnBrowse:
				activeApp.browseFolder()
			case idBtnDetect:
				setText(activeApp.hDirEdit, detector.AutoDetectGameDirectory())
				activeApp.refreshStatus()
			case idBtnInstall:
				activeApp.runInstall(false)
			case idBtnRepair:
				activeApp.runInstall(true)
			case idBtnUninst:
				activeApp.runUninstall()
			case idBtnOpenApp:
				activeApp.openDashboard()
			}
		}
		return 0
	case wmDestroy:
		procPostQuitMessage.Call(0)
		return 0
	}
	ret, _, _ := procDefWindowProcW.Call(hwnd, uintptr(msg), wParam, lParam)
	return ret
}

func RunGUI(m *manifest.Manifest) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()

	icc := initCommonControlsExStruct{dwSize: uint32(unsafe.Sizeof(initCommonControlsExStruct{})), dwICC: 0x0000FFFF}
	procInitCommonControlsEx.Call(uintptr(unsafe.Pointer(&icc)))

	hInst, _, _ := procGetModuleHandleW.Call(0)
	className := utf16Ptr("UmaMusumeIntegrationInstallerWnd")
	cursor, _, _ := procLoadCursorW.Call(0, idcArrow)

	wc := wndClassEx{
		cbSize:        uint32(unsafe.Sizeof(wndClassEx{})),
		lpfnWndProc:   syscall.NewCallback(wndProc),
		hInstance:     hInst,
		hCursor:       cursor,
		hbrBackground: colorWindow + 1,
		lpszClassName: className,
	}
	procRegisterClassExW.Call(uintptr(unsafe.Pointer(&wc)))

	winW, winH := int32(660), int32(540)
	scrW, _, _ := procGetSystemMetrics.Call(smCXScreen)
	scrH, _, _ := procGetSystemMetrics.Call(smCYScreen)
	posX := (int32(scrW) - winW) / 2
	posY := (int32(scrH) - winH) / 2

	style := uintptr(wsOverlappedWindow &^ wsMaximizeBox &^ wsThickFrame)
	hwnd, _, _ := procCreateWindowExW.Call(
		0,
		uintptr(unsafe.Pointer(className)),
		uintptr(unsafe.Pointer(utf16Ptr(fmt.Sprintf("%s v%s", m.InstallerName, m.Version)))),
		style,
		uintptr(posX), uintptr(posY), uintptr(winW), uintptr(winH),
		0, 0, hInst, 0,
	)

	hFont, _, _ := procCreateFontW.Call(uintptr(uint32(^uint32(14)+1)), 0, 0, 0, 400, 0, 0, 0, 1, 0, 0, 0, 0, uintptr(unsafe.Pointer(utf16Ptr("Segoe UI"))))
	hBoldFont, _, _ := procCreateFontW.Call(uintptr(uint32(^uint32(18)+1)), 0, 0, 0, 700, 0, 0, 0, 1, 0, 0, 0, 0, uintptr(unsafe.Pointer(utf16Ptr("Segoe UI"))))

	createCtrl := func(cls, text string, exStyle, st uint32, x, y, w, h int32, id uintptr, font uintptr) uintptr {
		ctl, _, _ := procCreateWindowExW.Call(
			uintptr(exStyle),
			uintptr(unsafe.Pointer(utf16Ptr(cls))),
			uintptr(unsafe.Pointer(utf16Ptr(text))),
			uintptr(wsChild|wsVisible|st),
			uintptr(x), uintptr(y), uintptr(w), uintptr(h),
			hwnd, id, hInst, 0,
		)
		if font != 0 {
			procSendMessageW.Call(ctl, wmSetFont, font, 1)
		}
		return ctl
	}

	exePath, _ := os.Executable()
	app := &appWindow{
		hwnd:     hwnd,
		manifest: m,
		exeDir:   filepath.Dir(exePath),
		stateDir: engine.DefaultStateDir(),
	}
	activeApp = app

	// Header & Version Info (SS_NOPREFIX keeps '&' literal instead of underline mnemonic)
	createCtrl("STATIC", fmt.Sprintf("★ %s", m.InstallerName), 0, ssNoPrefix, 20, 16, 610, 28, 0, hBoldFont)
	createCtrl("STATIC", fmt.Sprintf("Versi %s (%s) — Pemasangan DLL Terverifikasi SHA-256 + Backup & Rollback Otomatis", m.Version, m.ReleasedAt), 0, ssNoPrefix, 20, 46, 610, 20, 0, hFont)
	app.hStatus = createCtrl("STATIC", "Status: Memeriksa instalasi game...", 0, ssNoPrefix, 20, 74, 610, 22, 0, hFont)

	// Game Directory Selector
	createCtrl("STATIC", "Direktori Instalasi Uma Musume (Steam / Custom):", 0, ssNoPrefix, 20, 106, 400, 20, 0, hFont)
	app.hDirEdit = createCtrl("EDIT", "", wsExClientEdge, wsTabStop, 20, 128, 430, 26, idEditDir, hFont)
	createCtrl("BUTTON", "Browse...", 0, wsTabStop, 458, 128, 82, 26, idBtnBrowse, hFont)
	createCtrl("BUTTON", "Deteksi", 0, wsTabStop, 548, 128, 82, 26, idBtnDetect, hFont)

	// Component Checkboxes
	createCtrl("STATIC", "Komponen & Pemeriksaan:", 0, ssNoPrefix, 20, 166, 300, 20, 0, hFont)
	app.hChkDll = createCtrl("BUTTON", fmt.Sprintf("%s (%s)", m.Component.Name, m.Component.Version), 0, bsAutoCheckBox|wsTabStop, 28, 190, 580, 22, idChkDll, hFont)
	app.hChkVC = createCtrl("BUTTON", "Periksa Microsoft Visual C++ 2015-2022 Redistributable (x64)", 0, bsAutoCheckBox|wsTabStop, 28, 214, 580, 22, idChkVCRedist, hFont)
	app.hChkBackup = createCtrl("BUTTON", "Backup otomatis file lama sebelum pemasangan (disarankan)", 0, bsAutoCheckBox|wsTabStop, 28, 238, 580, 22, idChkBackup, hFont)
	procSendMessageW.Call(app.hChkDll, bmSetCheck, bstChecked, 0)
	procSendMessageW.Call(app.hChkVC, bmSetCheck, bstChecked, 0)
	procSendMessageW.Call(app.hChkBackup, bmSetCheck, bstChecked, 0)

	// Progress Bar & Log Console
	app.hProgress = createCtrl("msctls_progress32", "", 0, 0, 20, 272, 610, 20, 0, 0)
	createCtrl("STATIC", "Log Instalasi:", 0, 0, 20, 300, 200, 20, 0, hFont)
	app.hLog = createCtrl("EDIT", "", wsExClientEdge, esMultiline|esAutoVScroll|esReadOnly|wsVScroll|wsBorder, 20, 322, 610, 120, 0, hFont)

	// Action Buttons
	createCtrl("BUTTON", "Install", 0, bsDefPushButton|wsTabStop, 20, 456, 130, 34, idBtnInstall, hFont)
	createCtrl("BUTTON", "Repair", 0, wsTabStop, 162, 456, 120, 34, idBtnRepair, hFont)
	createCtrl("BUTTON", "Uninstall", 0, wsTabStop, 294, 456, 120, 34, idBtnUninst, hFont)
	createCtrl("BUTTON", "Open Application", 0, wsTabStop, 460, 456, 170, 34, idBtnOpenApp, hFont)

	app.appendLogLine(fmt.Sprintf("%s v%s siap digunakan.", m.InstallerName, m.Version))
	app.refreshStatus()

	procShowWindow.Call(hwnd, swShow)
	procUpdateWindow.Call(hwnd)

	var mMsg msgStruct
	for {
		ret, _, _ := procGetMessageW.Call(uintptr(unsafe.Pointer(&mMsg)), 0, 0, 0)
		if int32(ret) <= 0 {
			break
		}
		procTranslateMessage.Call(uintptr(unsafe.Pointer(&mMsg)))
		procDispatchMessageW.Call(uintptr(unsafe.Pointer(&mMsg)))
	}
	return nil
}
