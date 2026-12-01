"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import {
  Search,
  X,
  Loader2,
  AlertCircle,
  Check,
  ChevronRight,
  Shirt,
  User,
} from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";

interface CharacterSummary {
  id: number;
  name_en: string;
  name_jp: string;
  thumb_img: string;
  color_main?: string;
  color_sub?: string;
  height?: number | null;
  category_label_en?: string;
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
  runningStyle?: number;
}

interface UmaSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (charaId: number, outfitId?: number) => Promise<void>;
  playerName: string;
  slotNumber: number;
  currentUmaName?: string;
}

export function UmaSearchModal({
  isOpen,
  onClose,
  onSelect,
  playerName,
  slotNumber,
  currentUmaName,
}: UmaSearchModalProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CharacterSummary[]>([]);
  const [loadingCharacters, setLoadingCharacters] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedChar, setSelectedChar] = useState<CharacterSummary | null>(null);
  const [outfits, setOutfits] = useState<OutfitVariant[]>([]);
  const [loadingOutfits, setLoadingOutfits] = useState(false);
  const [selectedOutfit, setSelectedOutfit] = useState<OutfitVariant | null>(null);

  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const fetchSearch = async () => {
      setLoadingCharacters(true);
      setError(null);
      try {
        const res = await fetch(`/api/uma/search?q=${encodeURIComponent(query)}`);
        const json = await res.json();
        if (isMounted) {
          if (json.success) {
            setResults(json.data || []);
          } else {
            setError(json.error || "Failed to search characters");
          }
        }
      } catch {
        if (isMounted) {
          setError("Network error connecting to Umapyoi.net service.");
        }
      } finally {
        if (isMounted) setLoadingCharacters(false);
      }
    };

    const timeout = setTimeout(fetchSearch, query ? 250 : 0);
    return () => {
      isMounted = false;
      clearTimeout(timeout);
    };
  }, [query, isOpen]);

  useEffect(() => {
    if (!selectedChar) {
      queueMicrotask(() => {
        setOutfits([]);
        setSelectedOutfit(null);
      });
      return;
    }

    let isMounted = true;
    const fetchOutfits = async () => {
      setLoadingOutfits(true);
      try {
        const res = await fetch(`/api/uma/outfits?charaId=${selectedChar.id}`);
        const json = await res.json();
        if (isMounted && json.success && Array.isArray(json.data)) {
          setOutfits(json.data);
          if (json.data.length > 0) {
            setSelectedOutfit(json.data[0]);
          }
        }
      } catch (err) {
        console.error("Failed to fetch outfits:", err);
      } finally {
        if (isMounted) setLoadingOutfits(false);
      }
    };

    void fetchOutfits();
    return () => {
      isMounted = false;
    };
  }, [selectedChar]);

  if (!isOpen) return null;

  const handleConfirmAssign = async () => {
    if (!selectedChar) return;
    setAssigning(true);
    try {
      await onSelect(selectedChar.id, selectedOutfit?.outfitId);
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to assign Uma";
      setError(message);
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden"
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
          <div>
            <div className="flex items-center gap-2">
              <span
                className="px-2 py-0.5 text-[10px] font-extrabold rounded uppercase font-display tracking-wider"
                style={{
                  backgroundColor: "var(--theme-primary-deep)",
                  color: "var(--theme-primary-fg)",
                }}
              >
                Uma {slotNumber}
              </span>
              <h2 className="text-base font-black font-display">
                Select Character &amp; Outfit for{" "}
                <span style={{ color: "var(--theme-primary-deep)" }}>{playerName}</span>
              </h2>
            </div>
            <p className="text-xs mt-0.5" style={{ color: "var(--theme-text-muted)" }}>
              Choose the exact outfit or alternate version used by this player in this match.
            </p>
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

        {/* Current Uma indicator */}
        {currentUmaName && (
          <div
            className="px-6 py-2 text-xs flex items-center justify-between"
            style={{
              backgroundColor: "var(--theme-surface-muted)",
              borderBottom: "1px solid var(--theme-border)",
            }}
          >
            <span>
              Currently selected: <strong>{currentUmaName}</strong>
            </span>
            <span className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
              Selecting a new variant will replace this player&apos;s Uma
            </span>
          </div>
        )}

        {/* Error notice */}
        {error && (
          <div
            className="px-6 py-2 text-xs flex items-center gap-2 font-semibold"
            style={{
              backgroundColor: "#FEF2F2",
              borderBottom: "1px solid #FECACA",
              color: "#B91C1C",
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Main 2-Column Workflow */}
        <div
          className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12"
          style={{ borderColor: "var(--theme-border)" }}
        >
          {/* Left Column: Search & Characters */}
          <div
            className="md:col-span-6 flex flex-col min-h-0"
            style={{
              backgroundColor: "var(--theme-surface-muted)",
              borderRight: "1px solid var(--theme-border)",
            }}
          >
            <div className="p-4" style={{ borderBottom: "1px solid var(--theme-border)" }}>
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: "var(--theme-text-muted)" }}
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Uma by English or Japanese name..."
                  className="w-full pl-9 pr-8 py-2 rounded-lg text-xs font-semibold focus:outline-none"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                    color: "var(--theme-text)",
                  }}
                  autoFocus
                />
                {loadingCharacters && results.length > 0 && (
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin absolute right-8 top-1/2 -translate-y-1/2"
                    style={{ color: "var(--theme-primary-deep)" }}
                    aria-label="Memperbarui hasil pencarian"
                  />
                )}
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
              {loadingCharacters && results.length === 0 ? (
                <div role="status" aria-busy="true" className="space-y-1.5">
                  <span
                    className="text-[11px] font-bold block px-1 pb-1"
                    style={{ color: "var(--theme-text-muted)" }}
                  >
                    Mencari karakter Uma…
                  </span>
                  {Array.from({ length: 7 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-2.5 p-2">
                      <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-3 w-1/2" />
                        <Skeleton className="h-2.5 w-1/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : results.length === 0 ? (
                <div
                  className="text-center py-16 text-xs"
                  style={{ color: "var(--theme-text-muted)" }}
                >
                  No Uma Musume found matching &quot;{query}&quot;
                </div>
              ) : (
                results.map((char) => {
                  const isSelected = selectedChar?.id === char.id;
                  return (
                    <button
                      type="button"
                      key={char.id}
                      onClick={() => setSelectedChar(char)}
                      className="w-full flex items-center justify-between p-2 rounded-xl text-left transition-all cursor-pointer"
                      style={{
                        backgroundColor: isSelected
                          ? "var(--theme-secondary)"
                          : "var(--theme-surface)",
                        border: isSelected
                          ? "1.5px solid var(--theme-primary-deep)"
                          : "1px solid var(--theme-border)",
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 relative"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          <Image
                            src={char.thumb_img}
                            alt={char.name_en}
                            width={40}
                            height={40}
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

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: char.color_main || "#7BCB9A" }}
                        />
                        <ChevronRight
                          className="w-4 h-4"
                          style={{
                            color: isSelected
                              ? "var(--theme-primary-deep)"
                              : "var(--theme-text-muted)",
                          }}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Outfits & Preview */}
          <div className="md:col-span-6 flex flex-col min-h-0 p-5 justify-between">
            {selectedChar ? (
              <div className="space-y-4 flex-1 flex flex-col min-h-0">
                <div
                  className="flex items-center justify-between pb-3"
                  style={{ borderBottom: "1px solid var(--theme-border)" }}
                >
                  <div>
                    <span
                      className="text-[10px] font-extrabold uppercase tracking-wider block"
                      style={{ color: "var(--theme-primary-deep)" }}
                    >
                      Selected Character
                    </span>
                    <h3 className="text-base font-black font-display">{selectedChar.name_en}</h3>
                    <p className="text-xs" style={{ color: "var(--theme-text-muted)" }}>
                      {selectedChar.name_jp}
                    </p>
                  </div>

                  <div
                    className="w-12 h-12 rounded-full overflow-hidden relative"
                    style={{ border: "2px solid var(--theme-primary)" }}
                  >
                    <Image
                      src={selectedChar.thumb_img}
                      alt={selectedChar.name_en}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>
                </div>

                {/* Outfit Variants */}
                <div className="flex-1 flex flex-col min-h-0 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Shirt className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
                      <span className="text-xs font-extrabold uppercase tracking-wider font-display">
                        Available Outfits ({outfits.length})
                      </span>
                    </div>
                    <span className="text-[10px]" style={{ color: "var(--theme-text-muted)" }}>
                      Select exact variant
                    </span>
                  </div>

                  {loadingOutfits ? (
                    <div role="status" aria-busy="true" className="space-y-2">
                      <span
                        className="text-[11px] font-bold block"
                        style={{ color: "var(--theme-text-muted)" }}
                      >
                        Memuat varian outfit…
                      </span>
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-14 w-full" />
                      ))}
                    </div>
                  ) : outfits.length === 0 ? (
                    <div
                      className="text-xs italic py-4 text-center"
                      style={{ color: "var(--theme-text-muted)" }}
                    >
                      Original outfit will be assigned automatically.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 max-h-52 overflow-y-auto pr-1">
                      {outfits.map((outfit) => {
                        const isOutfitActive = selectedOutfit?.outfitId === outfit.outfitId;
                        return (
                          <button
                            type="button"
                            key={outfit.outfitId}
                            onClick={() => setSelectedOutfit(outfit)}
                            className="flex items-center justify-between p-2.5 rounded-xl text-left transition-all cursor-pointer"
                            style={{
                              backgroundColor: isOutfitActive
                                ? "var(--theme-secondary)"
                                : "var(--theme-surface-muted)",
                              border: isOutfitActive
                                ? "1.5px solid var(--theme-primary-deep)"
                                : "1px solid var(--theme-border)",
                            }}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className="w-9 h-9 rounded-lg overflow-hidden flex-shrink-0 relative"
                                style={{ border: "1px solid var(--theme-border)" }}
                              >
                                <Image
                                  src={outfit.thumbImg}
                                  alt={outfit.titleEn}
                                  width={36}
                                  height={36}
                                  className="w-full h-full object-cover"
                                />
                              </div>

                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate font-display">
                                  {outfit.titleEn}
                                </div>
                                <div
                                  className="text-[10px] font-semibold truncate"
                                  style={{ color: "var(--theme-primary-deep)" }}
                                >
                                  {outfit.outfitName || "Costume Variant"}
                                </div>
                              </div>
                            </div>

                            {isOutfitActive && (
                              <Check
                                className="w-4 h-4 flex-shrink-0 mr-1"
                                style={{ color: "var(--theme-primary-deep)" }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Selected Preview */}
                {selectedOutfit && (
                  <div
                    className="p-3 rounded-xl flex items-center gap-3"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <div
                      className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 relative"
                      style={{ border: "1.5px solid var(--theme-primary)" }}
                    >
                      <Image
                        src={selectedOutfit.thumbImg}
                        alt={selectedOutfit.titleEn}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <span
                        className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider"
                        style={{
                          backgroundColor: "var(--theme-secondary)",
                          color: "var(--theme-primary-deep)",
                        }}
                      >
                        {selectedOutfit.outfitName || "Selected Outfit"}
                      </span>
                      <h4 className="text-xs font-black font-display truncate mt-1">
                        {selectedOutfit.titleEn}
                      </h4>
                      <p
                        className="text-[10px] truncate"
                        style={{ color: "var(--theme-text-muted)" }}
                      >
                        {selectedOutfit.titleJp}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div
                className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-2"
                style={{ color: "var(--theme-text-muted)" }}
              >
                <User className="w-10 h-10 opacity-40" />
                <p className="text-xs font-bold">No Uma Musume character selected yet</p>
                <p className="text-[11px] max-w-xs">
                  Choose a character on the left to inspect its available outfits and alternate variants.
                </p>
              </div>
            )}

            {/* Footer */}
            <div
              className="pt-4 mt-4 flex items-center justify-between"
              style={{ borderTop: "1px solid var(--theme-border)" }}
            >
              <span className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                {selectedChar ? "Ready to assign to player" : "Select a character first"}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                    color: "var(--theme-text)",
                  }}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleConfirmAssign}
                  disabled={!selectedChar || assigning}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: "var(--theme-primary-deep)",
                    color: "var(--theme-primary-fg)",
                  }}
                >
                  {assigning ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>
                    {selectedOutfit
                      ? `Assign [${selectedOutfit.outfitName || "Outfit"}]`
                      : "Assign Character"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
