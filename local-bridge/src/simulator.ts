import { TELEMETRY_SCHEMA_VERSION, type TelemetryMessage } from "../../lib/telemetry/schema";

/**
 * SIMULATED Race Telemetry CLI.
 *
 * Clearly marks every packet with `source: { kind: "simulator", simulated: true }`.
 * Used for local development and UI/OBS testing when the game / Hachimi is not running.
 */
async function postToBridge(bridgeUrl: string, msg: TelemetryMessage) {
  const res = await fetch(`${bridgeUrl.replace(/\/$/, "")}/telemetry`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(msg),
  });
  if (!res.ok) {
    throw new Error(`Bridge rejected ${msg.type}: HTTP ${res.status} ${await res.text()}`);
  }
}

async function main() {
  const bridgeUrl = process.env.BRIDGE_URL || "http://127.0.0.1:47821";
  const runnerCount = Math.min(18, Math.max(2, Number(process.env.RUNNER_COUNT || 6)));
  const sessionId = `sim-cli-${Date.now()}`;
  const raceKey = `sim-race-${Date.now()}`;
  const source = { kind: "simulator" as const, version: "cli-1.0", simulated: true };

  let seq = 0;
  const env = () => ({
    schemaVersion: TELEMETRY_SCHEMA_VERSION,
    source,
    sessionId,
    seq: seq++,
    sentAtMs: Date.now(),
  });

  const gates = Array.from({ length: runnerCount }, (_, i) => i + 1);
  console.log(`[simulator] Streaming SIMULATED ${runnerCount}-runner race to ${bridgeUrl}...`);

  await postToBridge(bridgeUrl, { ...env(), type: "heartbeat", unavailableFields: [] });
  await postToBridge(bridgeUrl, {
    ...env(),
    type: "race_detected",
    raceKey,
    courseDistance: 2400,
    runners: gates.map((g) => ({
      gate: g,
      charaName: `Sim Uma #${g}`,
      trainerName: `Sim Trainer #${g}`,
    })),
  });

  console.log("[simulator] Race detected. Confirm mapping in /admin/race-control; starting in 3s...");
  await new Promise((r) => setTimeout(r, 3000));

  const distances = new Map(gates.map((g) => [g, 0]));
  for (let tick = 1; tick <= 6; tick++) {
    for (const g of gates) {
      distances.set(g, (distances.get(g) ?? 0) + 350 + ((g * 37 + tick * 19) % 90));
    }
    const sorted = [...gates].sort((a, b) => (distances.get(b) ?? 0) - (distances.get(a) ?? 0));
    await postToBridge(bridgeUrl, {
      ...env(),
      type: "frame",
      raceKey,
      runners: gates.map((g) => ({
        gate: g,
        distance: distances.get(g),
        speed: 19.5 + (g % 3) * 0.4,
        hp: Math.max(100, 1200 - tick * 140),
        phase: tick < 2 ? "start" : tick < 4 ? "middle" : tick < 6 ? "end" : "last",
        curOrder: sorted.indexOf(g) + 1,
      })),
    });
    await new Promise((r) => setTimeout(r, 400));
  }

  const finalOrder = [...gates].sort((a, b) => (distances.get(b) ?? 0) - (distances.get(a) ?? 0));
  for (let i = 0; i < finalOrder.length; i++) {
    await postToBridge(bridgeUrl, {
      ...env(),
      type: "runner_finished",
      raceKey,
      gate: finalOrder[i],
      curOrder: i + 1,
    });
  }
  await postToBridge(bridgeUrl, { ...env(), type: "race_ended", raceKey, finishOrder: finalOrder });
  console.log(`[simulator] Done. Simulated finish order: ${finalOrder.join(", ")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
