"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { RUNNING_STYLE_OPTIONS, normalizeRunningStyle } from "@/lib/overlayLayout";
import { getProvenanceBadge } from "@/components/admin/SkillManagerModal";
import { UmaStatsAptitudeEditor } from "@/components/admin/UmaStatsAptitudeEditor";
import type {
  SpotlightSkillDTO,
  UmaAptitudesDTO,
  UmaStatsDTO,
} from "@/lib/useOverlayRealtime";
import {
  Search,
  Save,
  Star,
  Trash2,
  ArrowUp,
  ArrowDown,
  Plus,
  BookOpen,
  CheckCircle2,
  Loader2,
  User,
  Sparkles,
} from "lucide-react";

export interface UmaProfileDTO {
  id: string;
  outfitId: number | null;
  titleEn?: string | null;
  outfitName?: string | null;
  thumbImg?: string | null;
  renderImg?: string | null;
  runningStyle?: string | null;
  description?: string | null;
  trainerPlayerId?: string | null;
  trainerSubtitle?: string | null;
  umaAptitudes?: UmaAptitudesDTO | null;
  umaStats?: UmaStatsDTO | null;
  character: {
    id: string;
    charaId: number;
    nameEn: string;
    nameJp: string;
    thumbImg: string;
    detailImg?: string | null;
    colorMain?: string | null;
    slogan?: string | null;
    profile?: string | null;
  };
  trainerPlayer?: {
    id: string;
    name: string;
    teamMembers?: Array<{ team: { id: string; name: string; color: string } }>;
  } | null;
  outfitSkills: Array<{
    id: string;
    skillId: string;
    customDescription?: string | null;
    displayOrder: number;
    isHighlighted: boolean;
    skill: SpotlightSkillDTO;
  }>;
  completeness: {
    score: number;
    hasPortrait: boolean;
    hasRunningStyle: boolean;
    hasDescription: boolean;
    hasTrainer: boolean;
    hasSkills: boolean;
  };
}

interface UmaProfileEditorPanelProps {
  players: Array<{ id: string; name: string; teamName: string }>;
  skillLibrary: SpotlightSkillDTO[];
  onOpenSkillManager: () => void;
  onProfileSaved: () => void;
  flash: (msg: string) => void;
}

export function UmaProfileEditorPanel({
  players,
  skillLibrary,
  onOpenSkillManager,
  onProfileSaved,
  flash,
}: UmaProfileEditorPanelProps) {
  const [profiles, setProfiles] = useState<UmaProfileDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [saving, setSaving] = useState(false);
  const [skillSearch, setSkillSearch] = useState("");

  const [draft, setDraft] = useState<{
    runningStyle: string;
    description: string;
    trainerPlayerId: string;
    trainerSubtitle: string;
    umaAptitudes: UmaAptitudesDTO;
    umaStats: UmaStatsDTO;
    skills: Array<{
      skillId: string;
      skill: SpotlightSkillDTO;
      customDescription: string;
      isHighlighted: boolean;
    }>;
  } | null>(null);

  const loadProfiles = useCallback(async (q?: string) => {
    setLoading(true);
    try {
      const url = q ? `/api/profiles?q=${encodeURIComponent(q)}` : "/api/profiles";
      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        const list: UmaProfileDTO[] = json.data || [];
        setProfiles(list);
        setSelectedId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0]?.id || ""));
      }
    } catch (err) {
      console.error("Failed to load Uma profiles:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadProfiles(search.trim());
    }, 180);
    return () => clearTimeout(timer);
  }, [search, loadProfiles]);

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === selectedId) || null,
    [profiles, selectedId]
  );

  useEffect(() => {
    queueMicrotask(() => {
      if (!selectedProfile) {
        setDraft(null);
        return;
      }
      setDraft({
        runningStyle: selectedProfile.runningStyle || "",
        description: selectedProfile.description || "",
        trainerPlayerId: selectedProfile.trainerPlayerId || "",
        trainerSubtitle: selectedProfile.trainerSubtitle || "",
        umaAptitudes: selectedProfile.umaAptitudes || {},
        umaStats: selectedProfile.umaStats || {},
        skills: (selectedProfile.outfitSkills || []).map((s) => ({
          skillId: s.skillId,
          skill: s.skill,
          customDescription: s.customDescription || "",
          isHighlighted: s.isHighlighted,
        })),
      });
    });
  }, [selectedProfile]);

  const filteredSkills = useMemo(() => {
    const assigned = new Set(draft?.skills.map((s) => s.skillId) || []);
    const q = skillSearch.trim().toLowerCase();
    return skillLibrary
      .filter((s) => !assigned.has(s.id))
      .filter(
        (s) =>
          !q ||
          s.nameEn.toLowerCase().includes(q) ||
          (s.nameJp || "").toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [skillLibrary, draft, skillSearch]);

  const handleSave = async () => {
    if (!selectedProfile || !draft) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/profiles/${selectedProfile.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          runningStyle: draft.runningStyle || null,
          description: draft.description || null,
          trainerPlayerId: draft.trainerPlayerId || null,
          trainerSubtitle: draft.trainerSubtitle || null,
          umaAptitudes: draft.umaAptitudes,
          umaStats: draft.umaStats,
          skills: draft.skills.map((s, idx) => ({
            skillId: s.skillId,
            customDescription: s.customDescription || null,
            displayOrder: idx,
            isHighlighted: s.isHighlighted,
          })),
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setProfiles((prev) => prev.map((p) => (p.id === json.data.id ? json.data : p)));
        onProfileSaved();
        flash("Uma Profile saved — Spotlight updated automatically");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* LEFT: Canonical Uma Profile Catalog */}
      <div className="xl:col-span-4 space-y-3">
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black font-display text-[var(--text-primary)]">
                Uma Profiles ({profiles.length})
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Single source of truth for character outfits, skills &amp; trainers.
              </p>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search character or outfit..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--text-primary)] outline-none focus:border-[var(--primary-deep)]"
            />
          </div>

          {loading ? (
            <div className="py-8 flex items-center justify-center text-xs text-[var(--text-muted)] gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading profiles...
            </div>
          ) : profiles.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              No Uma outfits cached yet. Add an Uma in Spotlight or Match Control to populate the catalog.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
              {profiles.map((p) => {
                const isSelected = p.id === selectedId;
                const outfitLabel = p.outfitName || p.titleEn || "Original";
                const thumb = p.thumbImg || p.character.thumbImg;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`uma-card-hover w-full text-left p-2.5 rounded-xl border transition-all flex items-center gap-2.5 ${
                      isSelected
                        ? "bg-[var(--secondary)] border-[var(--primary-deep)]"
                        : "bg-[var(--surface-muted)] border-[var(--border)] hover:border-[var(--primary)]"
                    }`}
                  >
                    <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-[var(--border)] bg-white">
                      {thumb ? (
                        <Image src={thumb} alt={p.character.nameEn} fill sizes="40px" className="object-cover" />
                      ) : (
                        <Sparkles className="w-4 h-4 m-auto text-[var(--text-muted)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                        {p.character.nameEn}
                      </p>
                      <p className="text-[11px] text-[var(--primary-deep)] font-semibold truncate">
                        {outfitLabel}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-[var(--text-muted)]">
                        <span>{p.outfitSkills.length} skills</span>
                        <span>·</span>
                        <span
                          className={
                            p.completeness.score >= 80
                              ? "text-[var(--primary-deep)] font-bold"
                              : "text-amber-600 font-semibold"
                          }
                        >
                          {p.completeness.score}% complete
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Canonical Profile Details, Trainer & Skills Editor */}
      <div className="xl:col-span-8">
        {!selectedProfile || !draft ? (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-10 text-center text-xs text-[var(--text-muted)]">
            Select an Uma Profile on the left to manage its canonical running style, trainer, and skills.
          </div>
        ) : (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5 space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--surface-muted)] shrink-0">
                  <Image
                    src={selectedProfile.thumbImg || selectedProfile.character.thumbImg}
                    alt={selectedProfile.character.nameEn}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-black font-display text-[var(--text-primary)] truncate">
                    {selectedProfile.character.nameEn}
                  </h2>
                  <p className="text-xs font-bold text-[var(--primary-deep)] truncate">
                    {selectedProfile.outfitName || selectedProfile.titleEn || "Original Variant"}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--secondary)] text-[var(--primary-deep)]">
                      <CheckCircle2 className="w-3 h-3" />
                      Profile Completeness: {selectedProfile.completeness.score}%
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-[var(--primary-deep)] text-white hover:opacity-95 disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save Uma Profile
              </button>
            </div>

            {/* Running Style & Description */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Running Style
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {RUNNING_STYLE_OPTIONS.map((opt) => {
                    const active = draft.runningStyle === opt.value;
                    const badge = normalizeRunningStyle(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setDraft((d) =>
                            d ? { ...d, runningStyle: active ? "" : opt.value } : d
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-all"
                        style={
                          active && badge
                            ? {
                                backgroundColor: badge.bg,
                                color: badge.text,
                                border: `1.5px solid ${badge.border}`,
                              }
                            : {
                                backgroundColor: "var(--surface-muted)",
                                color: "var(--text-secondary)",
                                border: "1px solid var(--border)",
                              }
                        }
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Canonical Trainer / Player
                </label>
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-[var(--primary-deep)] shrink-0" />
                  <select
                    value={draft.trainerPlayerId}
                    onChange={(e) =>
                      setDraft((d) => (d ? { ...d, trainerPlayerId: e.target.value } : d))
                    }
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--text-primary)]"
                  >
                    <option value="">No linked trainer</option>
                    {players.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.name} ({pl.teamName})
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={draft.trainerSubtitle}
                  onChange={(e) =>
                    setDraft((d) => (d ? { ...d, trainerSubtitle: e.target.value } : d))
                  }
                  placeholder="Optional trainer subtitle (e.g. Group A Ace)"
                  className="w-full px-3 py-1.5 rounded-xl text-xs bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                Profile Bio / Showcase Description
              </label>
              <textarea
                rows={2}
                value={draft.description}
                onChange={(e) =>
                  setDraft((d) => (d ? { ...d, description: e.target.value } : d))
                }
                placeholder={
                  selectedProfile.character.slogan || "Optional character/outfit introduction..."
                }
                className="w-full px-3 py-2 rounded-xl text-xs bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--text-primary)]"
              />
            </div>

            {/* Canonical Aptitude & Stats Editor */}
            <UmaStatsAptitudeEditor
              aptitudes={draft.umaAptitudes}
              stats={draft.umaStats}
              onChangeAptitudes={(next) =>
                setDraft((d) => (d ? { ...d, umaAptitudes: next } : d))
              }
              onChangeStats={(next) =>
                setDraft((d) => (d ? { ...d, umaStats: next } : d))
              }
            />

            {/* Canonical Skills Assignment (OutfitSkill) */}
            <div className="space-y-3 pt-2 border-t border-[var(--border)]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-deep)]">
                    Assigned Skills for This Outfit ({draft.skills.length})
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Stored on this Uma outfit variant — automatically displayed in Spotlight.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenSkillManager}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--secondary)] text-[var(--primary-deep)] border border-[var(--primary)]"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Skill Library &amp; Import
                </button>
              </div>

              {/* Assigned skills list */}
              {draft.skills.length > 0 && (
                <div className="space-y-2">
                  {draft.skills.map((item, idx) => {
                    const prov = getProvenanceBadge(
                      item.skill.provenance,
                      item.skill.verificationStatus
                    );
                    return (
                      <div
                        key={item.skillId}
                        className="p-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-extrabold text-[var(--text-primary)]">
                              {item.skill.nameEn}
                            </span>
                            <span
                              className="px-1.5 py-0.5 rounded text-[9px] font-bold"
                              style={{
                                backgroundColor: prov.provStyle.bg,
                                color: prov.provStyle.color,
                                border: `1px solid ${prov.provStyle.border}`,
                              }}
                            >
                              {prov.provLabel}
                            </span>
                          </div>
                          {item.skill.description && (
                            <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                              {item.skill.description}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            title="Highlight skill"
                            onClick={() =>
                              setDraft((d) =>
                                d
                                  ? {
                                      ...d,
                                      skills: d.skills.map((s, i) =>
                                        i === idx ? { ...s, isHighlighted: !s.isHighlighted } : s
                                      ),
                                    }
                                  : d
                              )
                            }
                            className={`p-1.5 rounded-lg border ${
                              item.isHighlighted
                                ? "bg-amber-50 border-amber-400 text-amber-600"
                                : "border-[var(--border)] text-[var(--text-muted)]"
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" fill={item.isHighlighted ? "#F59E0B" : "none"} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              setDraft((d) => {
                                if (!d || idx === 0) return d;
                                const next = [...d.skills];
                                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                return { ...d, skills: next };
                              })
                            }
                            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--text-muted)] disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draft.skills.length - 1}
                            onClick={() =>
                              setDraft((d) => {
                                if (!d || idx >= d.skills.length - 1) return d;
                                const next = [...d.skills];
                                [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                return { ...d, skills: next };
                              })
                            }
                            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--text-muted)] disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((d) =>
                                d
                                  ? { ...d, skills: d.skills.filter((_, i) => i !== idx) }
                                  : d
                              )
                            }
                            className="p-1.5 rounded-lg border border-[var(--border)] text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Quick search & assign from library */}
              <div className="space-y-2">
                <input
                  type="text"
                  value={skillSearch}
                  onChange={(e) => setSkillSearch(e.target.value)}
                  placeholder="Search skill library to assign to this outfit..."
                  className="w-full px-3 py-2 rounded-xl text-xs bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--text-primary)]"
                />
                {filteredSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {filteredSkills.map((sk) => (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() =>
                          setDraft((d) =>
                            d
                              ? {
                                  ...d,
                                  skills: [
                                    ...d.skills,
                                    {
                                      skillId: sk.id,
                                      skill: sk,
                                      customDescription: "",
                                      isHighlighted: false,
                                    },
                                  ],
                                }
                              : d
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--surface-muted)] border border-[var(--border)] hover:border-[var(--primary-deep)] text-[var(--text-primary)]"
                      >
                        <Plus className="w-3 h-3 text-[var(--primary-deep)]" />
                        {sk.nameEn}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
