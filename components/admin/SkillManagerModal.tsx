"use client";

import { useCallback, useEffect, useState } from "react";
import type { SpotlightSkillDTO } from "@/lib/useOverlayRealtime";
import {
  BookOpen,
  Plus,
  Search,
  Trash2,
  Edit2,
  X,
  Check,
  ShieldCheck,
  ShieldAlert,
  Download,
  Loader2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface SkillManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSkillsChanged?: () => void;
}

const EMPTY_FORM = {
  nameEn: "",
  nameJp: "",
  description: "",
  activationCondition: "",
  effectDescription: "",
  duration: "",
  category: "",
  skillType: "",
  verificationStatus: "unverified" as "verified" | "unverified",
};

export function getProvenanceBadge(provenance: string, verificationStatus: string) {
  const provLabel =
    provenance === "imported"
      ? "Imported"
      : provenance === "corrected"
      ? "Corrected"
      : "Manual";
  const provStyle =
    provenance === "imported"
      ? { bg: "#DBEAFE", color: "#1E40AF", border: "#93C5FD" }
      : provenance === "corrected"
      ? { bg: "#FEF3C7", color: "#92400E", border: "#FCD34D" }
      : { bg: "var(--theme-secondary)", color: "var(--theme-primary-deep)", border: "var(--theme-primary)" };

  const isVerified = verificationStatus === "verified";
  return { provLabel, provStyle, isVerified };
}

export function SkillManagerModal({
  isOpen,
  onClose,
  onSkillsChanged,
}: SkillManagerModalProps) {
  const [skills, setSkills] = useState<SpotlightSkillDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Optional importer
  const [showImport, setShowImport] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importJson, setImportJson] = useState("");
  const [importing, setImporting] = useState(false);

  const loadSkills = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/skills?q=${encodeURIComponent(query)}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success) setSkills(json.data || []);
    } catch {
      setError("Failed to load skill library.");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => {
      void loadSkills();
    }, query ? 200 : 0);
    return () => clearTimeout(t);
  }, [isOpen, query, loadSkills]);

  if (!isOpen) return null;

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nameEn.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const url = editingId ? `/api/skills/${editingId}` : "/api/skills";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Failed to save skill.");
        return;
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await loadSkills();
      onSkillsChanged?.();
      flash(editingId ? "Skill updated." : "Skill created.");
    } catch {
      setError("Network error while saving skill.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this skill from the library?")) return;
    try {
      await fetch(`/api/skills/${id}`, { method: "DELETE" });
      await loadSkills();
      onSkillsChanged?.();
      flash("Skill deleted.");
    } catch {
      setError("Failed to delete skill.");
    }
  };

  const handleToggleVerified = async (skill: SpotlightSkillDTO) => {
    const nextStatus = skill.verificationStatus === "verified" ? "unverified" : "verified";
    try {
      await fetch(`/api/skills/${skill.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verificationStatus: nextStatus }),
      });
      await loadSkills();
      onSkillsChanged?.();
    } catch {
      setError("Failed to update verification status.");
    }
  };

  const handleImport = async () => {
    setImporting(true);
    setError(null);
    try {
      let payload: Record<string, unknown> = { sourceName: "newmamusume" };
      if (importJson.trim()) {
        const parsed = JSON.parse(importJson);
        const arr = Array.isArray(parsed) ? parsed : parsed?.data || parsed?.skills;
        if (!Array.isArray(arr)) {
          setError("JSON must be an array of skill objects.");
          return;
        }
        payload = { sourceName: "newmamusume", rawItems: arr };
      } else if (importUrl.trim()) {
        payload = { sourceName: "newmamusume", endpointUrl: importUrl.trim() };
      } else {
        setError("Enter a self-hosted NewmaMusumeAPI URL or paste JSON.");
        return;
      }

      const res = await fetch("/api/skills/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Import failed. Existing skills remain safe.");
        return;
      }
      setImportJson("");
      setImportUrl("");
      await loadSkills();
      onSkillsChanged?.();
      flash(
        `Imported ${json.data.importedCount} skill(s) (${json.data.skippedCount} skipped).`
      );
    } catch {
      setError("Invalid JSON or unreachable endpoint. Existing skills remain intact.");
    } finally {
      setImporting(false);
    }
  };

  const handleSeedDataset = async () => {
    setImporting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/skills/seed", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Failed to load built-in skill dataset.");
        return;
      }
      await loadSkills();
      onSkillsChanged?.();
      setNotice(
        `Built-in dataset loaded: ${json.data.created} added, ${json.data.updated} updated (${json.data.total} total skills).`
      );
    } catch {
      setError("Network error while loading built-in skill dataset.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
      <div
        className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden"
        style={{
          backgroundColor: "var(--theme-surface)",
          border: "1.5px solid var(--theme-border)",
          color: "var(--theme-text)",
        }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 flex items-center justify-between"
          style={{
            backgroundColor: "var(--theme-secondary)",
            borderBottom: "1px solid var(--theme-border)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: "var(--theme-primary-deep)",
                color: "var(--theme-primary-fg)",
              }}
            >
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black font-display">Uma Skill Library &amp; Provenance</h2>
              <p className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                Create, edit, verify, or optionally import skills from a self-hosted NewmaMusumeAPI endpoint. Manual skills always work offline.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={importing}
              onClick={() => void handleSeedDataset()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: "var(--theme-primary-deep)",
                color: "var(--theme-primary-fg)",
              }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{importing ? "Loading..." : "Load Built-in Dataset"}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg cursor-pointer"
              style={{ color: "var(--theme-text-muted)" }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {(error || notice) && (
          <div
            className="px-6 py-2 text-xs font-bold"
            style={
              error
                ? { backgroundColor: "#FEF2F2", color: "#B91C1C", borderBottom: "1px solid #FECACA" }
                : {
                    backgroundColor: "var(--theme-secondary)",
                    color: "var(--theme-primary-deep)",
                    borderBottom: "1px solid var(--theme-border)",
                  }
            }
          >
            {error || notice}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Manual Create / Edit Form + Optional Importer */}
          <div
            className="lg:col-span-5 p-4 overflow-y-auto space-y-4"
            style={{
              backgroundColor: "var(--theme-surface-muted)",
              borderRight: "1px solid var(--theme-border)",
            }}
          >
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider font-display">
                  {editingId ? "Edit Skill" : "Add Manual Skill"}
                </h3>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setForm(EMPTY_FORM);
                    }}
                    className="text-[11px] font-bold cursor-pointer"
                    style={{ color: "var(--theme-text-muted)" }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <input
                type="text"
                required
                placeholder="Skill Name (EN) * e.g. Professor of Curvature"
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg text-xs font-semibold"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                }}
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Japanese Name (optional)"
                  value={form.nameJp}
                  onChange={(e) => setForm({ ...form, nameJp: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg text-xs"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
                <input
                  type="text"
                  placeholder="Type (e.g. Unique, Gold, Speed)"
                  value={form.skillType}
                  onChange={(e) => setForm({ ...form, skillType: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg text-xs"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
              </div>

              <textarea
                rows={2}
                placeholder="Short description shown on Spotlight overlay..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg text-xs"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                }}
              />

              <input
                type="text"
                placeholder="Activation condition (optional)"
                value={form.activationCondition}
                onChange={(e) => setForm({ ...form, activationCondition: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg text-xs"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                }}
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Effect (optional)"
                  value={form.effectDescription}
                  onChange={(e) => setForm({ ...form, effectDescription: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg text-xs"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
                <select
                  value={form.verificationStatus}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      verificationStatus: e.target.value as "verified" | "unverified",
                    })
                  }
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <option value="unverified">Unverified</option>
                  <option value="verified">Verified</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: "var(--theme-primary-deep)",
                  color: "var(--theme-primary-fg)",
                }}
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : editingId ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>{editingId ? "Update Skill" : "Save Manual Skill"}</span>
              </button>
            </form>

            {/* Optional Self-Hosted NewmaMusumeAPI / JSON Import */}
            <div
              className="rounded-xl p-3 space-y-2.5"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1px solid var(--theme-border)",
              }}
            >
              <button
                type="button"
                onClick={() => setShowImport((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-bold cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
                  <span>Optional: Import from NewmaMusumeAPI / JSON</span>
                </span>
                {showImport ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showImport && (
                <div className="space-y-2 pt-1">
                  <p className="text-[10px]" style={{ color: "var(--theme-text-muted)" }}>
                    Imports into your local database as <strong>Imported · Unverified</strong>. Existing manually corrected skills are never overwritten.
                  </p>
                  <input
                    type="url"
                    placeholder="Self-hosted URL e.g. http://localhost:5000/api/TerumiSimpleSkillData"
                    value={importUrl}
                    onChange={(e) => setImportUrl(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  />
                  <textarea
                    rows={3}
                    placeholder='Or paste JSON array: [{"id": 1001, "name_en": "...", "description": "..."}]'
                    value={importJson}
                    onChange={(e) => setImportJson(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg text-[11px] font-mono"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  />
                  <button
                    type="button"
                    disabled={importing}
                    onClick={handleImport}
                    className="w-full py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: "var(--theme-secondary)",
                      color: "var(--theme-primary-deep)",
                      border: "1px solid var(--theme-primary)",
                    }}
                  >
                    {importing ? "Importing..." : "Run Safe Import"}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: Searchable Skill List */}
          <div className="lg:col-span-7 p-4 flex flex-col min-h-0 space-y-3">
            <div className="relative">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: "var(--theme-text-muted)" }}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search skills in library..."
                className="w-full pl-9 pr-3 py-2 rounded-lg text-xs font-semibold focus:outline-none"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  border: "1px solid var(--theme-border)",
                }}
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {loading && skills.length === 0 ? (
                <div className="py-12 text-center text-xs" style={{ color: "var(--theme-text-muted)" }}>
                  Loading skills...
                </div>
              ) : skills.length === 0 ? (
                <div
                  className="py-12 text-center text-xs rounded-xl"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px dashed var(--theme-border)",
                    color: "var(--theme-text-muted)",
                  }}
                >
                  Belum ada skill di library. Tambahkan skill manual di form sebelah kiri.
                </div>
              ) : (
                skills.map((sk) => {
                  const badge = getProvenanceBadge(sk.provenance, sk.verificationStatus);
                  return (
                    <div
                      key={sk.id}
                      className="p-3 rounded-xl flex items-start justify-between gap-3"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px solid var(--theme-border)",
                      }}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-extrabold font-display">{sk.nameEn}</span>
                          {sk.skillType && (
                            <span
                              className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase"
                              style={{
                                backgroundColor: "var(--theme-surface)",
                                border: "1px solid var(--theme-border)",
                              }}
                            >
                              {sk.skillType}
                            </span>
                          )}
                          <span
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor: badge.provStyle.bg,
                              color: badge.provStyle.color,
                              border: `1px solid ${badge.provStyle.border}`,
                            }}
                          >
                            {badge.provLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleVerified(sk)}
                            className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer"
                            style={
                              badge.isVerified
                                ? { backgroundColor: "#DCFCE7", color: "#166534" }
                                : { backgroundColor: "#F3F4F6", color: "#4B5563" }
                            }
                            title="Click to toggle Verified / Unverified"
                          >
                            {badge.isVerified ? (
                              <>
                                <ShieldCheck className="w-2.5 h-2.5" /> Verified
                              </>
                            ) : (
                              <>
                                <ShieldAlert className="w-2.5 h-2.5" /> Unverified
                              </>
                            )}
                          </button>
                        </div>

                        {sk.description && (
                          <p className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                            {sk.description}
                          </p>
                        )}
                        {sk.activationCondition && (
                          <p className="text-[10px]" style={{ color: "var(--theme-primary-deep)" }}>
                            Condition: {sk.activationCondition}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(sk.id);
                            setForm({
                              nameEn: sk.nameEn,
                              nameJp: sk.nameJp || "",
                              description: sk.description || "",
                              activationCondition: sk.activationCondition || "",
                              effectDescription: sk.effectDescription || "",
                              duration: sk.duration || "",
                              category: sk.category || "",
                              skillType: sk.skillType || "",
                              verificationStatus:
                                sk.verificationStatus === "verified" ? "verified" : "unverified",
                            });
                          }}
                          className="p-1.5 rounded-lg cursor-pointer"
                          style={{
                            backgroundColor: "var(--theme-surface)",
                            border: "1px solid var(--theme-border)",
                            color: "var(--theme-primary-deep)",
                          }}
                          title="Edit Skill"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(sk.id)}
                          className="p-1.5 rounded-lg cursor-pointer"
                          style={{
                            backgroundColor: "var(--theme-surface)",
                            border: "1px solid var(--theme-border)",
                            color: "var(--theme-coral)",
                          }}
                          title="Delete Skill"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
