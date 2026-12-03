"use client";

import { useEffect, useRef, useState } from "react";
import type { AnimationIntensity, TransitionStyle } from "@/lib/animations";

interface OverlayTransitionWrapperProps {
  /** Changing this key triggers a smooth exit → swap → entrance transition */
  transitionKey: string;
  enabled?: boolean;
  idleEnabled?: boolean;
  reducedMotion?: boolean;
  styleType?: TransitionStyle;
  durationMs?: number;
  intensity?: AnimationIntensity;
  children: React.ReactNode;
}

/**
 * Reusable global OBS overlay transition lifecycle controller:
 * 1. Detects current vs requested destination key.
 * 2. Plays exit animation, safely swaps to the latest children, plays entrance animation.
 * 3. Handles rapid switching by cancelling superseded timers without blank frames or stale content.
 * 4. Keeps idle animation state (data-idle) independent from transitions (data-animations).
 */
export function OverlayTransitionWrapper({
  transitionKey,
  enabled = true,
  idleEnabled = true,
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

  const shouldTransition = enabled && !reducedMotion;
  const shouldIdle = idleEnabled && !reducedMotion;
  const safeDuration = Math.max(180, Math.min(1000, durationMs));
  const exitDuration = Math.max(120, Math.round(safeDuration * 0.52));

  // Keep live data updates within the same scene instant
  useEffect(() => {
    if (transitionKey === renderedKey) {
      queueMicrotask(() => setRenderedChildren(children));
    }
  }, [children, transitionKey, renderedKey]);

  // Execute exit → swap → enter lifecycle on scene/slide change
  useEffect(() => {
    if (transitionKey === renderedKey) return;

    if (!shouldTransition) {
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
  }, [transitionKey, renderedKey, shouldTransition, exitDuration]);

  const distPx = intensity === "subtle" ? "10px" : intensity === "expressive" ? "26px" : "16px";
  const scaleFrom = intensity === "subtle" ? "0.985" : intensity === "expressive" ? "0.93" : "0.96";

  const animClass = !shouldTransition
    ? ""
    : phase === "exit"
    ? `uma-anim-exit-${styleType}`
    : phase === "enter"
    ? `uma-anim-enter-${styleType}`
    : "";

  return (
    <div
      data-animations={shouldTransition ? "on" : "off"}
      data-idle={shouldIdle && phase !== "exit" ? "on" : "off"}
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
