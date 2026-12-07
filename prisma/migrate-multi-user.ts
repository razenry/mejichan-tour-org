/**
 * Idempotent multi-user migration & bootstrap backfill script.
 * Safe to run repeatedly on existing single-tenant databases:
 *  1. Ensures global SystemSetting ("global") exists.
 *  2. Creates or preserves the bootstrap SUPER_ADMIN account.
 *  3. Ensures every User has an isolated UserConfig row with defaults.
 *  4. Backfills ownerId on any legacy Tournament / Player rows missing ownerId.
 *  5. Generates unique cryptographic overlayAccessKey on any Tournament missing one.
 */
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../lib/security/password";
import { getDefaultUserConfig } from "../lib/security/userConfigDefaults";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = (
    process.env.BOOTSTRAP_ADMIN_EMAIL || "admin@umamusume-league.local"
  ).trim().toLowerCase();
  const adminUsername = (process.env.BOOTSTRAP_ADMIN_USERNAME || "superadmin").trim();
  const adminPassword =
    process.env.BOOTSTRAP_ADMIN_PASSWORD ||
    (process.env.NODE_ENV === "production" ? "" : "AdminOjolCup2026!");

  // 1. Global SystemSetting
  await prisma.systemSetting.upsert({
    where: { id: "global" },
    update: {},
    create: {
      id: "global",
      registrationMode: "OPEN",
      requireEmailVerification: false,
      installerLatestVersion: "1.0.0",
    },
  });

  // 2. Bootstrap SUPER_ADMIN
  let admin = await prisma.user.findFirst({
    where: { OR: [{ email: adminEmail }, { username: adminUsername }, { role: "SUPER_ADMIN" }] },
  });

  if (!admin) {
    if (!adminPassword) {
      throw new Error(
        "BOOTSTRAP_ADMIN_PASSWORD must be set in production when no SUPER_ADMIN account exists.",
      );
    }
    const passwordHash = await hashPassword(adminPassword);
    admin = await prisma.user.create({
      data: {
        username: adminUsername,
        email: adminEmail,
        passwordHash,
        role: "SUPER_ADMIN",
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
      },
    });
    console.log(`[migrate-multi-user] Created bootstrap SUPER_ADMIN: ${admin.username} (${admin.email})`);
  } else {
    console.log(`[migrate-multi-user] Using existing SUPER_ADMIN: ${admin.username} (${admin.email})`);
  }

  // 3. Ensure every user has an isolated UserConfig row
  const usersWithoutConfig = await prisma.user.findMany({
    where: { config: null },
    select: { id: true },
  });
  const defaults = getDefaultUserConfig();
  for (const u of usersWithoutConfig) {
    await prisma.userConfig.create({
      data: {
        userId: u.id,
        overlayTheme: defaults.overlayTheme,
        overlayLayout: defaults.overlayLayout,
        obsSettings: defaults.obsSettings,
        tournamentSettings: defaults.tournamentSettings,
        hachimiConfig: defaults.hachimiConfig,
        racePreferences: defaults.racePreferences,
        resultPreferences: defaults.resultPreferences,
        uiPreferences: defaults.uiPreferences,
      },
    });
  }

  // 4. Backfill ownerId & overlayAccessKey on existing Tournaments
  const tournaments = await prisma.tournament.findMany({
    select: { id: true, ownerId: true, overlayAccessKey: true },
  });
  let backfilledTournaments = 0;
  for (const t of tournaments) {
    if (!t.ownerId || !t.overlayAccessKey) {
      await prisma.tournament.update({
        where: { id: t.id },
        data: {
          ownerId: t.ownerId ?? admin.id,
          overlayAccessKey: t.overlayAccessKey ?? crypto.randomBytes(24).toString("base64url"),
        },
      });
      backfilledTournaments += 1;
    }
  }

  // 5. Backfill ownerId on existing Players
  const playerRes = await prisma.player.updateMany({
    where: { ownerId: null },
    data: { ownerId: admin.id },
  });

  console.log(
    `[migrate-multi-user] Done. Backfilled tournaments=${backfilledTournaments}, players=${playerRes.count}, configs=${usersWithoutConfig.length}.`,
  );
}

main()
  .catch((err) => {
    console.error("[migrate-multi-user] ERROR:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
