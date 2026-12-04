"use client";

import { useState } from "react";
import { useAdminTheme } from "@/components/theme/ThemeProvider";
import {
  THEME_PRESET_LIST,
  type CustomThemeColors,
  type ThemePresetId,
} from "@/lib/themes";
import { Palette, X, Check, RotateCcw, Sparkles } from "lucide-react";

interface ThemeCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CUSTOM_FIELDS: Array<{
  key: keyof CustomThemeColors;
  label: string;
  hint: string;
}> = [
  { key: "primary", label: "Primary Color", hint: "Main brand highlight & badges" },
  { key: "secondary", label: "Secondary Tint", hint: "Subtle section highlight fills" },
  { key: "accent", label: "Accent / Action", hint: "Active links & focus accents" },
  { key: "background", label: "Page Background", hint: "Outer workspace canvas" },
  { key: "surface", label: "Card Surface", hint: "Panels, cards, and modals" },
  { key: "text", label: "Main Text", hint: "Primary readable typography" },
  { key: "border", label: "Border", hint: "Card outlines and dividers" },
];

export function ThemeCustomizerModal({ isOpen, onClose }: ThemeCustomizerModalProps) {
  const {
    presetId,
    customColors,
    tokens,
    previewTheme,
    saveTheme,
    cancelPreview,
    resetTheme,
  } = useAdminTheme();

  const [savedNotice, setSavedNotice] = useState(false);

  if (!isOpen) return null;

  const handleSelectPreset = (id: ThemePresetId) => {
    if (id === "custom") {
      previewTheme("custom", customColors);
    } else {
      const p = THEME_PRESET_LIST.find((t) => t.id === id);
      const nextCustom: CustomThemeColors = p
        ? {
            primary: p.primary,
            secondary: p.secondary,
            accent: p.accent,
            background: p.background,
            surface: p.surface,
            text: p.text,
            border: p.border,
          }
        : customColors;
      previewTheme(id, nextCustom);
    }
  };

  const handleColorChange = (key: keyof CustomThemeColors, value: string) => {
    const next = { ...customColors, [key]: value };
    previewTheme("custom", next);
  };

  const handleSave = () => {
    saveTheme(presetId, customColors);
    setSavedNotice(true);
    setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 450);
  };

  const handleClose = () => {
    cancelPreview();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl"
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
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black font-display">
                Admin Dashboard Theme
              </h2>
              <p className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                Changes apply to the organizer dashboard only. OBS overlay theme &amp; team colors remain independent.
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg transition-colors cursor-pointer"
            style={{ color: "var(--theme-text-muted)" }}
            title="Close and discard unsaved preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Theme Presets */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider font-display">
                Theme Presets
              </span>
              <span className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                Click any preset to live-preview immediately
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {THEME_PRESET_LIST.map((p) => {
                const isActive = presetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p.id)}
                    className="p-3 rounded-xl text-left transition-all cursor-pointer relative"
                    style={{
                      backgroundColor: p.surface,
                      color: p.text,
                      border: isActive
                        ? `2px solid ${p.primaryDeep}`
                        : `1px solid ${p.border}`,
                    }}
                  >
                    {isActive && (
                      <span
                        className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center"
                        style={{
                          backgroundColor: p.primaryDeep,
                          color: p.primaryForeground,
                        }}
                      >
                        <Check className="w-3 h-3" />
                      </span>
                    )}

                    <div className="flex items-center gap-1.5 mb-2">
                      <span
                        className="w-4 h-4 rounded-full border border-black/10"
                        style={{ backgroundColor: p.primary }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/10"
                        style={{ backgroundColor: p.primaryDeep }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/10"
                        style={{ backgroundColor: p.background }}
                      />
                    </div>
                    <div className="text-xs font-extrabold font-display">{p.label}</div>
                    <div className="text-[10px] leading-tight mt-0.5" style={{ color: p.textMuted }}>
                      {p.id === "broadcast-dark" ? "Default theme" : p.description.split(" ").slice(0, 4).join(" ")}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Color Pickers */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
                <span className="text-xs font-extrabold uppercase tracking-wider font-display">
                  Custom Colors
                </span>
              </div>
              {presetId === "custom" && (
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: "var(--theme-secondary)",
                    color: "var(--theme-primary-deep)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  Custom Active
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CUSTOM_FIELDS.map((field) => (
                <label
                  key={field.key}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl cursor-pointer"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold">{field.label}</div>
                    <div className="text-[10px]" style={{ color: "var(--theme-text-muted)" }}>
                      {field.hint}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="text-[10px] font-mono uppercase"
                      style={{ color: "var(--theme-text-muted)" }}
                    >
                      {customColors[field.key]}
                    </span>
                    <input
                      type="color"
                      value={customColors[field.key]}
                      onChange={(e) => handleColorChange(field.key, e.target.value)}
                      className="w-7 h-7 rounded-md border cursor-pointer bg-transparent"
                      style={{ borderColor: "var(--theme-border)" }}
                    />
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Live Component Preview */}
          <div
            className="p-4 rounded-xl space-y-2.5"
            style={{
              backgroundColor: tokens.background,
              border: `1px solid ${tokens.border}`,
              color: tokens.text,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: tokens.textMuted }}>
                Live Preview
              </span>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: tokens.secondary,
                  color: tokens.primaryDeep,
                  border: `1px solid ${tokens.border}`,
                }}
              >
                {tokens.label}
              </span>
            </div>
            <div
              className="p-3 rounded-lg flex items-center justify-between gap-3"
              style={{
                backgroundColor: tokens.surface,
                border: `1px solid ${tokens.border}`,
              }}
            >
              <div>
                <div className="text-xs font-extrabold font-display">Sample Match Card</div>
                <div className="text-[11px]" style={{ color: tokens.textMuted }}>
                  Readable contrast check for headings, captions, and buttons.
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className="px-2.5 py-1 rounded-md text-[11px] font-bold"
                  style={{
                    backgroundColor: tokens.surfaceMuted,
                    color: tokens.text,
                    border: `1px solid ${tokens.border}`,
                  }}
                >
                  Secondary
                </span>
                <span
                  className="px-2.5 py-1 rounded-md text-[11px] font-extrabold"
                  style={{
                    backgroundColor: tokens.primaryDeep,
                    color: tokens.primaryForeground,
                  }}
                >
                  Primary
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-6 py-3.5 flex items-center justify-between gap-3"
          style={{
            backgroundColor: "var(--theme-surface-muted)",
            borderTop: "1px solid var(--theme-border)",
          }}
        >
          <button
            type="button"
            onClick={resetTheme}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors"
            style={{
              backgroundColor: "var(--theme-surface)",
              color: "var(--theme-text-muted)",
              border: "1px solid var(--theme-border)",
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Fresh Green</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: "var(--theme-surface)",
                color: "var(--theme-text)",
                border: "1px solid var(--theme-border)",
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer shadow-xs"
              style={{
                backgroundColor: "var(--theme-primary-deep)",
                color: "var(--theme-primary-fg)",
              }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savedNotice ? "Saved!" : "Save Theme"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
