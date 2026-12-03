"use client";

import { useEffect, useRef, useState } from "react";

export type TransitionStyle = "fade" | "fade-slide" | "scale" | "reveal" | "blur";
export type AnimationIntensity = "subtle" | "normal" | "expressive";

interface OverlayTransitionWrapperProps {
  /** Changing this key triggers a smooth exit → swap → entrance transition */
  transitionKey: string;
  enabled?: boolean;
  reducedMotion?: boolean;
  styleType?: TransitionStyle;
  durationMs?: number;
  intensity?: AnimationIntensity;
  children: React.ReactNode;
}

/**
 * Reusable OBS overlay transition lifecycle controller:
 * 1. Keeps content live with zero stale flash.
 * 2. When transitionKey changes, runs a short exit animation, swaps to the latest
 *    children, then runs the entrance animation.
 * 3. Cleans up all timers safely and falls back immediately to instant swap when
 *    animations are disabled or reduced motion is active — never leaves a blank screen.
 */
export function OverlayTransitionWrapper({
  transitionKey,
  enabled = true,
  reducedMotion = false,
  styleType = "fade-slide",
  durationMs = 420,
  intensity = "normal",
  children,
}: OverlayTransitionWrapperProps) {
  const [renderedKey, setRenderedKey] = useState(transitionKey);
  const [renderedChildren, setRenderedChildren] = useState<React.ReactNode>(children);
  const [phase, setPhase] = useState<"enter" | "exit" | "idle">("enter");

  const latestChildrenRef = useRef(children);
  useEffect(() => {
    latestChildrenRef.current = children;
  }, [children]);

  const shouldAnimate = enabled && !reducedMotion;
  const safeDuration = Math.max(150, Math.min(1200, durationMs));
  const exitDuration = Math.max(120, Math.round(safeDuration * 0.55));

  // Keep same-key live updates instant without re-triggering exit/enter
  useEffect(() => {
    if (transitionKey === renderedKey) {
      queueMicrotask(() => setRenderedChildren(children));
    }
  }, [children, transitionKey, renderedKey]);

  // Handle overlay scene swap lifecycle
  useEffect(() => {
    if (transitionKey === renderedKey) return;

    if (!shouldAnimate) {
      queueMicrotask(() => {
        setRenderedKey(transitionKey);
        setRenderedChildren(latestChildrenRef.current);
        setPhase("idle");
      });
      return;
    }

    queueMicrotask(() => setPhase("exit"));

    const swapTimer = setTimeout(() => {
      setRenderedKey(transitionKey);
      setRenderedChildren(latestChildrenRef.current);
      setPhase("enter");
    }, exitDuration);

    return () => {
      clearTimeout(swapTimer);
    };
  }, [transitionKey, renderedKey, shouldAnimate, exitDuration]);

  const distPx = intensity === "subtle" ? "8px" : intensity === "expressive" ? "26px" : "16px";
  const scaleFrom = intensity === "subtle" ? "0.985" : intensity === "expressive" ? "0.93" : "0.96";

  const animClass = !shouldAnimate
    ? ""
    : phase === "exit"
    ? `uma-anim-exit-${styleType}`
    : phase === "enter"
    ? `uma-anim-enter-${styleType}`
    : "";

  return (
    <div
      data-animations={shouldAnimate ? "on" : "off"}
      className={animClass}
      style={
        {
          "--uma-dur": `${phase === "exit" ? exitDuration : safeDuration}ms`,
          "--uma-dist": distPx,
          "--uma-scale": scaleFrom,
        } as React.CSSProperties
      }
    >
      {renderedChildren}
    </div>
  );
}
