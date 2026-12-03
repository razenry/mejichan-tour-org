"use client";

import type { UmaAptitudesDTO, UmaStatsDTO } from "@/lib/useOverlayRealtime";

const APTITUDE_GRADES = ["", "S", "A", "B", "C", "D", "E", "F", "G"] as const;

interface UmaStatsAptitudeEditorProps {
  aptitudes: UmaAptitudesDTO;
  stats: UmaStatsDTO;
  onChangeAptitudes: (next: UmaAptitudesDTO) => void;
  onChangeStats: (next: UmaStatsDTO) => void;
}

export function UmaStatsAptitudeEditor({
  aptitudes,
  stats,
  onChangeAptitudes,
  onChangeStats,
}: UmaStatsAptitudeEditorProps) {
  const parseNum = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
  };

  return (
    <div className="space-y-4 pt-3 border-t border-[var(--theme-border)]">
      {/* Rank, Score & Popularity */}
      <div className="space-y-1.5">
        <span
          className="text-[11px] font-black uppercase tracking-wider block"
          style={{ color: "var(--theme-primary-deep)" }}
        >
          Rating &amp; Popularity (Opsional)
        </span>
        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label
              className="text-[10px] font-bold uppercase block mb-1"
              style={{ color: "var(--theme-text-muted)" }}
            >
              Rank (ex: UF1)
            </label>
            <input
              type="text"
              maxLength={12}
              placeholder="UF1"
              value={stats.rank || ""}
              onChange={(e) => onChangeStats({ ...stats, rank: e.target.value || null })}
              className="w-full px-2.5 py-1.5 rounded-lg text-xs font-bold uppercase"
              style={{
                backgroundColor: "var(--theme-surface-muted)",
                border: "1px solid var(--theme-border)",
              }}
            />
          </div>

          <div>
            <label
              className="text-[10px] font-bold uppercase block mb-1"
              style={{ color: "var(--theme-text-muted)" }}
            >
              Score (ex: 24370)
            </label>
            <input
              type="number"
              min={0}
              max={999999}
              placeholder="24370"
              value={stats.score ?? ""}
              onChange={(e) => onChangeStats({ ...stats, score: parseNum(e.target.value) })}
              className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold"
              style={{
                backgroundColor: "var(--theme-surface-muted)",
                border: "1px solid var(--theme-border)",
              }}
            />
          </div>

          <div>
            <label
              className="text-[10px] font-bold uppercase block mb-1"
              style={{ color: "var(--theme-text-muted)" }}
            >
              Popular # (1–18)
            </label>
            <input
              type="number"
              min={1}
              max={18}
              placeholder="1"
              value={stats.popularity ?? ""}
              onChange={(e) => onChangeStats({ ...stats, popularity: parseNum(e.target.value) })}
              className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold"
              style={{
                backgroundColor: "var(--theme-surface-muted)",
                border: "1px solid var(--theme-border)",
              }}
            />
          </div>
        </div>
      </div>

      {/* Aptitudes (Surface / Distance / Style) */}
      <div className="space-y-1.5">
        <span
          className="text-[11px] font-black uppercase tracking-wider block"
          style={{ color: "var(--theme-primary-deep)" }}
        >
          Aptitude (Surface · Distance · Style)
        </span>
        <div className="grid grid-cols-3 gap-2.5">
          {(
            [
              { key: "surface", label: "Surface" },
              { key: "distance", label: "Distance" },
              { key: "style", label: "Style" },
            ] as const
          ).map((item) => (
            <div key={item.key}>
              <label
                className="text-[10px] font-bold uppercase block mb-1"
                style={{ color: "var(--theme-text-muted)" }}
              >
                {item.label}
              </label>
              <select
                value={aptitudes[item.key] || ""}
                onChange={(e) =>
                  onChangeAptitudes({
                    ...aptitudes,
                    [item.key]: e.target.value || null,
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-lg text-xs font-black"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                {APTITUDE_GRADES.map((g) => (
                  <option key={g || "none"} value={g}>
                    {g || "—"}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* 5 Core Stats (Speed / Stamina / Power / Guts / Wisdom) */}
      <div className="space-y-1.5">
        <span
          className="text-[11px] font-black uppercase tracking-wider block"
          style={{ color: "var(--theme-primary-deep)" }}
        >
          Uma Stats (Speed · Stamina · Power · Guts · Wisdom)
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {(
            [
              { key: "speed", label: "Speed", ph: "1600" },
              { key: "stamina", label: "Stamina", ph: "825" },
              { key: "power", label: "Power", ph: "1240" },
              { key: "guts", label: "Guts", ph: "733" },
              { key: "wisdom", label: "Wisdom", ph: "932" },
            ] as const
          ).map((st) => (
            <div key={st.key}>
              <label
                className="text-[10px] font-bold uppercase block mb-1"
                style={{ color: "var(--theme-text-muted)" }}
              >
                {st.label}
              </label>
              <input
                type="number"
                min={0}
                max={3000}
                placeholder={st.ph}
                value={stats[st.key] ?? ""}
                onChange={(e) =>
                  onChangeStats({
                    ...stats,
                    [st.key]: parseNum(e.target.value),
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  border: "1px solid var(--theme-border)",
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
