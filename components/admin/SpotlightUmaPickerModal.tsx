"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  Search,
  X,
  Loader2,
  Check,
  ChevronRight,
  Shirt,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";

interface CharacterSummary {
  id: number;
  name_en: string;
  name_jp: string;
  thumb_img: string;
  color_main?: string;
}

interface OutfitVariant {
  id: string;
  outfitId: number;
  titleEn: string;
  titleJp: string;
  outfitName: string;
  thumbImg: string;
  renderImg?: string | null;
  rarity?: number;
}

export interface SelectedSpotlightPick {
  charaId: number;
  charaName: string;
  outfitId: number;
  outfitName: string;
  thumbImg: string;
}

interface SpotlightUmaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingOutfitIds: number[];
  onConfirm: (picks: SelectedSpotlightPick[]) => Promise<void>;
}

export function SpotlightUmaPickerModal({
  isOpen,
  onClose,
  existingOutfitIds,
  onConfirm,
}: SpotlightUmaPickerModalProps) {
  const [query, setQuery] = useState("");
  const [outfitFilter, setOutfitFilter] = useState("");
  const [results, setResults] = useState<CharacterSummary[]>([]);
  const [loadingChars, setLoadingChars] = useState(false);

  const [selectedChar, setSelectedChar] = useState<CharacterSummary | null>(null);
  const [outfits, setOutfits] = useState<OutfitVariant[]>([]);
  const [loadingOutfits, setLoadingOutfits] = useState(false);

  const [picks, setPicks] = useState<SelectedSpotlightPick[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const run = async () => {
      setLoadingChars(true);
      try {
        const res = await fetch(`/api/uma/search?q=${encodeURIComponent(query)}`);
        const json = await res.json();
        if (active && json.success) {
          setResults(json.data || []);
        }
      } catch {
        if (active) setError("Gagal memuat katalog Uma.");
      } finally {
        if (active) setLoadingChars(false);
      }
    };
    const t = setTimeout(run, query ? 220 : 0);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [query, isOpen]);

  useEffect(() => {
    if (!selectedChar) {
      queueMicrotask(() => setOutfits([]));
      return;
    }
    let active = true;
    const run = async () => {
      setLoadingOutfits(true);
      try {
        const res = await fetch(`/api/uma/outfits?charaId=${selectedChar.id}`);
        const json = await res.json();
        if (active && json.success && Array.isArray(json.data)) {
          setOutfits(json.data);
        }
      } catch {
        if (active) setError("Gagal memuat daftar outfit.");
      } finally {
        if (active) setLoadingOutfits(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [selectedChar]);

  if (!isOpen) return null;

  const existingSet = new Set(existingOutfitIds);

  const togglePick = (char: CharacterSummary, outfit: OutfitVariant) => {
    const safeOutfitId = outfit.outfitId || 0;
    if (safeOutfitId > 0 && existingSet.has(safeOutfitId)) return;
    setPicks((prev) => {
      const exists = prev.some(
        (p) => p.charaId === char.id && p.outfitId === safeOutfitId
      );
      if (exists) {
        return prev.filter(
          (p) => !(p.charaId === char.id && p.outfitId === safeOutfitId)
        );
      }
      return [
        ...prev,
        {
          charaId: char.id,
          charaName: char.name_en,
          outfitId: safeOutfitId,
          outfitName: outfit.outfitName || outfit.titleEn || "Original",
          thumbImg: outfit.thumbImg || char.thumb_img,
        },
      ];
    });
  };

  const filteredOutfits = outfits.filter((o) => {
    const f = outfitFilter.trim().toLowerCase();
    if (!f) return true;
    return (
      (o.outfitName || "").toLowerCase().includes(f) ||
      (o.titleEn || "").toLowerCase().includes(f) ||
      (o.titleJp || "").toLowerCase().includes(f)
    );
  });

  const handleConfirm = async () => {
    if (picks.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(picks);
      setPicks([]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambahkan Uma.");
    } finally {
      setSubmitting(false);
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
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black font-display">
                Select Uma Variants for Spotlight (Multi-Select)
              </h2>
              <p className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                Browse canonical characters, pick one or more specific outfit variants, then add them together.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ color: "var(--theme-text-muted)" }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div
            className="px-6 py-2 text-xs font-semibold"
            style={{
              backgroundColor: "#FEF2F2",
              borderBottom: "1px solid #FECACA",
              color: "#B91C1C",
            }}
          >
            {error}
          </div>
        )}

        {/* Selected Queue Bar */}
        {picks.length > 0 && (
          <div
            className="px-6 py-2.5 flex items-center gap-2 overflow-x-auto"
            style={{
              backgroundColor: "var(--theme-surface-muted)",
              borderBottom: "1px solid var(--theme-border)",
            }}
          >
            <span className="text-[11px] font-extrabold shrink-0" style={{ color: "var(--theme-primary-deep)" }}>
              Selected ({picks.length}):
            </span>
            {picks.map((p) => (
              <span
                key={p.outfitId}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0"
                style={{
                  backgroundColor: "var(--theme-secondary)",
                  border: "1px solid var(--theme-primary)",
                  color: "var(--theme-primary-deep)",
                }}
              >
                <span>
                  {p.charaName} ({p.outfitName})
                </span>
                <button
                  type="button"
                  onClick={() => setPicks((prev) => prev.filter((x) => x.outfitId !== p.outfitId))}
                  className="cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* 2-Column Browser */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
          {/* Left: Character Catalog */}
          <div
            className="md:col-span-5 flex flex-col min-h-0"
            style={{
              backgroundColor: "var(--theme-surface-muted)",
              borderRight: "1px solid var(--theme-border)",
            }}
          >
            <div className="p-3.5" style={{ borderBottom: "1px solid var(--theme-border)" }}>
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: "var(--theme-text-muted)" }}
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search character (e.g. Kitasan Black, Oguri)..."
                  className="w-full pl-9 pr-8 py-2 rounded-lg text-xs font-semibold focus:outline-none"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                  }}
                  autoFocus
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    style={{ color: "var(--theme-text-muted)" }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {loadingChars && results.length === 0 ? (
                <div className="space-y-2">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : results.length === 0 ? (
                <div
                  className="py-12 text-center text-xs"
                  style={{ color: "var(--theme-text-muted)" }}
                >
                  Tidak ada karakter ditemukan.
                </div>
              ) : (
                results.map((char) => {
                  const isActive = selectedChar?.id === char.id;
                  const pickedCount = picks.filter((p) => p.charaId === char.id).length;
                  return (
                    <button
                      type="button"
                      key={char.id}
                      onClick={() => {
                        setSelectedChar(char);
                        setOutfitFilter("");
                      }}
                      className="w-full flex items-center justify-between p-2 rounded-xl text-left cursor-pointer transition-all"
                      style={{
                        backgroundColor: isActive
                          ? "var(--theme-secondary)"
                          : "var(--theme-surface)",
                        border: isActive
                          ? "1.5px solid var(--theme-primary-deep)"
                          : "1px solid var(--theme-border)",
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 relative border border-black/10">
                          <Image
                            src={char.thumb_img}
                            alt={char.name_en}
                            width={36}
                            height={36}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate font-display">
                            {char.name_en}
                          </div>
                          <div
                            className="text-[10px] truncate"
                            style={{ color: "var(--theme-text-muted)" }}
                          >
                            {char.name_jp}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {pickedCount > 0 && (
                          <span
                            className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold"
                            style={{
                              backgroundColor: "var(--theme-primary-deep)",
                              color: "var(--theme-primary-fg)",
                            }}
                          >
                            +{pickedCount}
                          </span>
                        )}
                        <ChevronRight
                          className="w-4 h-4"
                          style={{ color: "var(--theme-text-muted)" }}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Outfit Variants */}
          <div className="md:col-span-7 flex flex-col min-h-0 p-4 space-y-3">
            {selectedChar ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Shirt className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                    <div>
                      <h3 className="text-sm font-black font-display">{selectedChar.name_en}</h3>
                      <p className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                        Click any outfit variant below to add/remove from selection.
                      </p>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={outfitFilter}
                    onChange={(e) => setOutfitFilter(e.target.value)}
                    placeholder="Filter variant..."
                    className="px-2.5 py-1 rounded-lg text-xs w-40 focus:outline-none"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  />
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {loadingOutfits ? (
                    <div className="space-y-2">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <Skeleton key={i} className="h-14 w-full" />
                      ))}
                    </div>
                  ) : filteredOutfits.length === 0 ? (
                    <p
                      className="text-xs text-center py-10"
                      style={{ color: "var(--theme-text-muted)" }}
                    >
                      Tidak ada varian outfit cocok.
                    </p>
                  ) : (
                    filteredOutfits.map((outfit) => {
                      const alreadyInConfig = existingSet.has(outfit.outfitId);
                      const isPicked = picks.some((p) => p.outfitId === outfit.outfitId);
                      return (
                        <button
                          key={outfit.outfitId}
                          type="button"
                          disabled={alreadyInConfig}
                          onClick={() => togglePick(selectedChar, outfit)}
                          className="w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                          style={{
                            backgroundColor:
                              isPicked || alreadyInConfig
                                ? "var(--theme-secondary)"
                                : "var(--theme-surface-muted)",
                            border: isPicked
                              ? "2px solid var(--theme-primary-deep)"
                              : "1px solid var(--theme-border)",
                          }}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 relative border border-black/10 bg-white">
                              <Image
                                src={outfit.thumbImg}
                                alt={outfit.titleEn}
                                width={44}
                                height={44}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold font-display truncate">
                                {outfit.outfitName || outfit.titleEn}
                              </div>
                              <div
                                className="text-[11px] truncate"
                                style={{ color: "var(--theme-text-muted)" }}
                              >
                                {outfit.titleEn}
                              </div>
                            </div>
                          </div>

                          {alreadyInConfig ? (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                              style={{
                                backgroundColor: "var(--theme-surface)",
                                border: "1px solid var(--theme-border)",
                                color: "var(--theme-text-muted)",
                              }}
                            >
                              <CheckCircle2 className="w-3 h-3" /> Already Selected
                            </span>
                          ) : isPicked ? (
                            <span
                              className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: "var(--theme-primary-deep)",
                                color: "var(--theme-primary-fg)",
                              }}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span
                              className="px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0"
                              style={{
                                backgroundColor: "var(--theme-surface)",
                                border: "1px solid var(--theme-border)",
                              }}
                            >
                              Select
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            ) : (
              <div
                className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-2"
                style={{ color: "var(--theme-text-muted)" }}
              >
                <Sparkles className="w-10 h-10 opacity-40" />
                <p className="text-xs font-bold">Pilih karakter Uma di sebelah kiri</p>
                <p className="text-[11px] max-w-xs">
                  Anda dapat memilih beberapa varian outfit sekaligus dari satu atau banyak karakter.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-6 py-3.5 flex items-center justify-between"
          style={{
            backgroundColor: "var(--theme-surface-muted)",
            borderTop: "1px solid var(--theme-border)",
          }}
        >
          <span className="text-xs font-semibold" style={{ color: "var(--theme-text-muted)" }}>
            {picks.length > 0
              ? `${picks.length} Uma variant(s) ready to add`
              : "Select at least 1 outfit variant"}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1px solid var(--theme-border)",
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={picks.length === 0 || submitting}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: "var(--theme-primary-deep)",
                color: "var(--theme-primary-fg)",
              }}
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>Add {picks.length > 0 ? `(${picks.length}) ` : ""}to Spotlight</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
