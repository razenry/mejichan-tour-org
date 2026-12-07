package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"

	"umamusume-integration-installer/internal/detector"
	"umamusume-integration-installer/internal/manifest"
	"umamusume-integration-installer/internal/ui"
)

func main() {
	showVersion := flag.Bool("version", false, "Print installer version and exit")
	verifyManifest := flag.Bool("verify-manifest", false, "Validate embedded component manifest and exit")
	checkDir := flag.String("check", "", "Run non-interactive detection against a game directory and print JSON")
	flag.Parse()

	m, err := manifest.LoadEmbedded()
	if err != nil {
		fmt.Fprintf(os.Stderr, "Manifest error: %v\n", err)
		os.Exit(1)
	}

	if *showVersion {
		fmt.Printf("%s v%s (component=%s %s sha256=%s)\n", m.InstallerName, m.Version, m.Component.ID, m.Component.Version, m.Component.SHA256)
		return
	}

	if *verifyManifest {
		out, _ := json.MarshalIndent(m, "", "  ")
		fmt.Println(string(out))
		return
	}

	if *checkDir != "" {
		res := detector.Inspect(*checkDir, m)
		out, _ := json.MarshalIndent(res, "", "  ")
		fmt.Println(string(out))
		return
	}

	if err := ui.RunGUI(m); err != nil {
		fmt.Fprintf(os.Stderr, "GUI error: %v\n", err)
		os.Exit(1)
	}
}
