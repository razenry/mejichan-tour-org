"use client";

import { useState } from "react";
import { Loader2, X, Check } from "lucide-react";
import { TeamLogoUpload } from "@/components/admin/TeamLogoUpload";

export interface EditableTeam {
  id: string;
  name: string;
  shortName?: string | null;
  color: string;
  logoUrl?: string | null;
}

interface EditTeamModalProps {
  team: EditableTeam | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export function EditTeamModal({ team, onClose, onSaved }: EditTeamModalProps) {
  if (!team) return null;
  return <EditTeamModalInner key={team.id} team={team} onClose={onClose} onSaved={onSaved} />;
}

function EditTeamModalInner({
  team,
  onClose,
  onSaved,
}: {
  team: EditableTeam;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [name, setName] = useState(team.name);
  const [shortName, setShortName] = useState(team.shortName || "");
  const [color, setColor] = useState(team.color || "#246B4B");
  const [logoUrl, setLogoUrl] = useState<string | null>(team.logoUrl || null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Nama tim wajib diisi.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          shortName: shortName.trim() || null,
          color,
          logoUrl: logoUrl || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Gagal menyimpan perubahan tim.");
        return;
      }
      await onSaved();
      onClose();
    } catch {
      setError("Terjadi kesalahan jaringan saat menyimpan tim.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
      <div
        className="w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4"
        style={{
          backgroundColor: "var(--theme-surface)",
          border: "1.5px solid var(--theme-border)",
          color: "var(--theme-text)",
        }}
      >
        <div
          className="flex items-center justify-between pb-3"
          style={{ borderBottom: "1px solid var(--theme-border)" }}
        >
          <div>
            <h3 className="text-base font-black font-display">Edit Team</h3>
            <p className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
              Ubah nama, singkatan, warna, atau file logo tim.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 cursor-pointer"
            style={{ color: "var(--theme-text-muted)" }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div
            className="px-3 py-2 rounded-lg text-xs font-semibold"
            style={{
              backgroundColor: "#FEF2F2",
              border: "1px solid #FECACA",
              color: "#B91C1C",
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1">
              Nama Tim
            </label>
            <input
              type="text"
              required
              maxLength={50}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Team Spica"
              className="w-full px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none"
              style={{
                backgroundColor: "var(--theme-surface-muted)",
                border: "1px solid var(--theme-border)",
              }}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider mb-1">
                Short Tag (Opsional)
              </label>
              <input
                type="text"
                maxLength={12}
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="e.g. SPC"
                className="w-full px-3 py-2 rounded-lg text-xs font-semibold focus:outline-none"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  border: "1px solid var(--theme-border)",
                }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider mb-1">
                Warna Tim
              </label>
              <div
                className="flex items-center justify-between px-3 py-1.5 rounded-lg"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                <span className="text-xs font-mono font-bold uppercase">{color}</span>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-7 h-6 rounded border cursor-pointer bg-transparent"
                />
              </div>
            </div>
          </div>

          <TeamLogoUpload value={logoUrl} onChange={setLogoUrl} />

          <div
            className="flex items-center justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--theme-border)" }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--theme-surface-muted)",
                border: "1px solid var(--theme-border)",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: "var(--theme-primary-deep)",
                color: "var(--theme-primary-fg)",
              }}
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
