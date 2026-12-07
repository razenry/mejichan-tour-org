import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const DEFAULT_MANIFEST = {
  manifestVersion: 1,
  installerName: "Uma Musume Integration Installer",
  executableName: "UmaMusumeIntegrationInstaller.exe",
  version: "1.1.0",
  releasedAt: "2026-12-07",
  downloadUrl: "/downloads/UmaMusumeIntegrationInstaller.exe",
  supportedPlatforms: ["Windows 10 (64-bit)", "Windows 11 (64-bit)"],
  supportedGameDistribution: ["Steam (UmamusumePrettyDerby.exe)"],
  components: [
    {
      id: "hachimi-telemetry-dll",
      name: "Hachimi-Edge Telemetry Integration (winhttp.dll)",
      version: "0.34.2-mejichan-direct",
      targetRelativePath: "winhttp.dll",
      sha256: "E2A11AB09C5A8CE1521A2CFC654258FC01BD20B998B210108058A13BE07A3147",
      required: true,
    },
  ],
  dependencies: [
    {
      id: "vcredist-x64",
      name: "Microsoft Visual C++ 2015-2022 Redistributable (x64)",
      officialUrl: "https://aka.ms/vs/17/release/vc_redist.x64.exe",
      required: true,
    },
  ],
  securityPolicy: {
    noDllInjection: true,
    noAntiCheatBypass: true,
    backupBeforeModify: true,
    sha256Verified: true,
    containsSecrets: false,
  },
};

/**
 * Public read-only verifiable installer manifest.
 * Strictly contains NO passwords, tokens, session data, or database details.
 */
export async function GET() {
  const setting = await prisma.systemSetting
    .findUnique({ where: { id: "global" } })
    .catch(() => null);

  const customManifest =
    setting?.installerManifestJson &&
    typeof setting.installerManifestJson === "object" &&
    !Array.isArray(setting.installerManifestJson)
      ? (setting.installerManifestJson as Record<string, unknown>)
      : {};

  return NextResponse.json({
    success: true,
    manifest: {
      ...DEFAULT_MANIFEST,
      ...customManifest,
      version: setting?.installerLatestVersion || DEFAULT_MANIFEST.version,
    },
  });
}
