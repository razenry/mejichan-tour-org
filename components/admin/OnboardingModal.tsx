"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  X,
  Trophy,
  FolderKanban,
  Swords,
  Users,
  UserPlus,
  Sparkles,
  Sliders,
  Eye,
  Radio,
} from "lucide-react";

const ONBOARDING_STORAGE_KEY = "uma-onboarding-v1";

interface OnboardingState {
  dismissed: boolean;
  completedSteps: number[];
  lastStep: number;
}

const STEPS = [
  {
    title: "1. Create a Tournament",
    desc: "Start by creating your tournament with its name, day, stage, and player limit (up to 18 players).",
    href: "/admin/tournaments",
    cta: "Open Tournaments",
    icon: Trophy,
  },
  {
    title: "2. Create Groups",
    desc: "Organize heats or brackets into groups (e.g., Group A, Semifinals, Grand Finals).",
    href: "/admin/tournaments",
    cta: "Manage Groups",
    icon: FolderKanban,
  },
  {
    title: "3. Create Matches",
    desc: "Add matches inside a group and set the racecourse, distance, weather, and track condition.",
    href: "/admin/matches",
    cta: "Open Match Control",
    icon: Swords,
  },
  {
    title: "4. Add Teams or Choose Individual Mode",
    desc: "Add teams with custom colors, or switch to Individual Mode in Overlay Settings if your event is solo.",
    href: "/admin/tournaments",
    cta: "Configure Teams",
    icon: Users,
  },
  {
    title: "5. Register Players",
    desc: "Add trainers/players (up to 18 per match). You can add them in Tournaments or directly in Match Control Section C.",
    href: "/admin/matches?tab=sectionC",
    cta: "Add Players",
    icon: UserPlus,
  },
  {
    title: "6. Select One Uma & Outfit per Player",
    desc: "Each player brings exactly 1 Uma per match. Pick the character, exact outfit variant, gate number, and running style.",
    href: "/admin/matches?tab=sectionC",
    cta: "Assign Uma Lineup",
    icon: Sparkles,
  },
  {
    title: "7. Configure the Overlay",
    desc: "Choose Individual or Team display mode, toggle visible fields, pick Compact/Balanced/Comfortable layout, and customize the OBS theme.",
    href: "/admin/overlay",
    cta: "Overlay Settings",
    icon: Sliders,
  },
  {
    title: "8. Preview the Overlay",
    desc: "Check the live scaled OBS preview for 1920×1080 or 1280×720 to verify layout density and transparent canvas areas.",
    href: "/admin/overlay",
    cta: "Preview Overlay",
    icon: Eye,
  },
  {
    title: "9. Publish to OBS",
    desc: "Click Publish to OBS and copy the Browser Source URL into OBS Studio. Live edits sync automatically.",
    href: "/admin/overlay",
    cta: "Copy OBS URLs",
    icon: Radio,
  },
];

interface OnboardingModalProps {
  forceOpen?: boolean;
  onClose?: () => void;
}

export function OnboardingModal({ forceOpen = false, onClose }: OnboardingModalProps) {
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<OnboardingState>;
        queueMicrotask(() => {
          setCompletedSteps(Array.isArray(parsed.completedSteps) ? parsed.completedSteps : []);
          setStepIndex(typeof parsed.lastStep === "number" ? parsed.lastStep : 0);
          if (!parsed.dismissed) {
            setOpen(true);
          }
        });
      } else {
        queueMicrotask(() => {
          setOpen(true);
        });
      }
    } catch {
      // ignore
    }
  }, []);

  const isVisible = forceOpen || open;

  const persist = (next: OnboardingState) => {
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleDismiss = () => {
    persist({ dismissed: true, completedSteps, lastStep: stepIndex });
    setOpen(false);
    onClose?.();
  };

  const handleStepChange = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(STEPS.length - 1, nextIdx));
    const nextCompleted = completedSteps.includes(stepIndex)
      ? completedSteps
      : [...completedSteps, stepIndex];
    setCompletedSteps(nextCompleted);
    setStepIndex(clamped);
    persist({ dismissed: false, completedSteps: nextCompleted, lastStep: clamped });
  };

  const handleFinish = () => {
    const all = STEPS.map((_, idx) => idx);
    setCompletedSteps(all);
    persist({ dismissed: true, completedSteps: all, lastStep: STEPS.length - 1 });
    setOpen(false);
    onClose?.();
  };

  if (!isVisible) return null;

  const current = STEPS[stepIndex];
  const StepIcon = current.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
      <div
        className="w-full max-w-xl rounded-2xl overflow-hidden shadow-2xl"
        style={{
          backgroundColor: "var(--theme-surface)",
          border: "1.5px solid var(--theme-border)",
          color: "var(--theme-text)",
        }}
      >
        {/* Top bar */}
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
              <h2 className="text-sm font-black font-display">Organizer Quick-Start Guide</h2>
              <p className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                Step {stepIndex + 1} of {STEPS.length} · You can reopen this guide anytime from the header
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ color: "var(--theme-text-muted)" }}
            title="Skip guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step dots */}
        <div className="px-6 pt-4 flex items-center gap-1.5">
          {STEPS.map((s, idx) => {
            const isCurrent = idx === stepIndex;
            const isDone = completedSteps.includes(idx);
            return (
              <button
                key={s.title}
                type="button"
                onClick={() => handleStepChange(idx)}
                className="h-2 flex-1 rounded-full transition-all cursor-pointer"
                style={{
                  backgroundColor: isCurrent
                    ? "var(--theme-primary-deep)"
                    : isDone
                    ? "var(--theme-primary)"
                    : "var(--theme-border)",
                }}
                title={s.title}
              />
            );
          })}
        </div>

        {/* Step Body */}
        <div className="p-6 space-y-4">
          <div
            className="p-5 rounded-xl flex items-start gap-4"
            style={{
              backgroundColor: "var(--theme-surface-muted)",
              border: "1px solid var(--theme-border)",
            }}
          >
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: "var(--theme-secondary)",
                border: "1px solid var(--theme-border)",
                color: "var(--theme-primary-deep)",
              }}
            >
              <StepIcon className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <h3 className="text-base font-black font-display">{current.title}</h3>
              <p className="text-xs leading-relaxed" style={{ color: "var(--theme-text-muted)" }}>
                {current.desc}
              </p>
              <div className="pt-2">
                <Link
                  href={current.href}
                  onClick={handleDismiss}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                    color: "var(--theme-primary-deep)",
                  }}
                >
                  <span>{current.cta}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Step quick list */}
          <div className="grid grid-cols-3 gap-1.5">
            {STEPS.map((s, idx) => {
              const active = idx === stepIndex;
              const done = completedSteps.includes(idx);
              return (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => handleStepChange(idx)}
                  className="px-2.5 py-1.5 rounded-lg text-left text-[11px] font-semibold flex items-center gap-1.5 truncate cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? "var(--theme-secondary)"
                      : "var(--theme-surface)",
                    border: active
                      ? "1px solid var(--theme-primary)"
                      : "1px solid var(--theme-border)",
                    color: active ? "var(--theme-primary-deep)" : "var(--theme-text-muted)",
                  }}
                >
                  <CheckCircle2
                    className="w-3 h-3 shrink-0"
                    style={{
                      color: done || active ? "var(--theme-primary-deep)" : "var(--theme-border)",
                    }}
                  />
                  <span className="truncate">{s.title.replace(/^\d+\.\s*/, "")}</span>
                </button>
              );
            })}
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
          <button
            type="button"
            onClick={handleDismiss}
            className="text-xs font-semibold cursor-pointer"
            style={{ color: "var(--theme-text-muted)" }}
          >
            Skip for now
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => handleStepChange(stepIndex - 1)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-40 cursor-pointer"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1px solid var(--theme-border)",
                color: "var(--theme-text)",
              }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            {stepIndex < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => handleStepChange(stepIndex + 1)}
                className="flex items-center gap-1 px-4 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
                style={{
                  backgroundColor: "var(--theme-primary-deep)",
                  color: "var(--theme-primary-fg)",
                }}
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
                style={{
                  backgroundColor: "var(--theme-primary-deep)",
                  color: "var(--theme-primary-fg)",
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Finish Guide</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
