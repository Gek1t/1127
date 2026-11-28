export interface OpeningParallaxState {
  progress: number; // 0..1 within the opening scroll window
  stageOpacity: number;
  stageScale: number;
  copyShiftY: number;
  visualShiftY: number;
  glowShiftY: number;
}

export type RevealEdge = "below" | "above";

export type RevealDecision =
  | { action: "reveal" }
  | { action: "reset"; edge: RevealEdge }
  | { action: "keep" };

export interface BidirectionalRevealThresholds {
  enterRatio?: number;
  topEnterRatio?: number;
  resetBufferPx?: number;
}

export interface BidirectionalRevealConfig extends BidirectionalRevealThresholds {
  root: HTMLElement;
  motionClass: string;
  revealSelector: string;
  revealedAttr: string;
  delayVar?: string;
  fixedDelayAttr?: string;
}

/**
 * Computes normalized document scroll progress in [0, 1].
 */
export function computeScrollProgress(
  scrollY: number,
  scrollHeight: number,
  viewportHeight: number,
): number {
  const scrollable = Math.max(0, scrollHeight - viewportHeight);
  if (scrollable <= 0) return 0;
  return Math.max(0, Math.min(1, scrollY / scrollable));
}

/**
 * Computes subtle, continuous scroll-linked parallax and depth recession
 * for a full-viewport opening stage as the user scrolls down into below-fold content.
 */
export function computeOpeningParallax(
  scrollY: number,
  distancePx = 460,
  reducedMotion = false,
): OpeningParallaxState {
  if (reducedMotion || distancePx <= 0) {
    return {
      progress: 0,
      stageOpacity: 1,
      stageScale: 1,
      copyShiftY: 0,
      visualShiftY: 0,
      glowShiftY: 0,
    };
  }

  const raw = Math.max(0, Math.min(1, scrollY / distancePx));
  // Smooth ease-out curve for tactile deceleration
  const eased = 1 - Math.pow(1 - raw, 2.2);

  return {
    progress: raw,
    stageOpacity: Number((1 - eased * 0.58).toFixed(3)),
    stageScale: Number((1 - eased * 0.036).toFixed(4)),
    copyShiftY: Number((-eased * 22).toFixed(2)),
    visualShiftY: Number((-eased * 34).toFixed(2)),
    glowShiftY: Number((eased * 44).toFixed(2)),
  };
}

/**
 * Hysteresis-guarded bidirectional scroll reveal state machine.
 *
 * - Reveals elements once they enter the active viewport band.
 * - Keeps elements stable near viewport boundaries to prevent jitter/flicker.
 * - Silently resets elements ONLY once completely off-screen beyond `resetBufferPx`,
 *   recording whether they exited "above" or "below" so re-entry glides naturally
 *   along the user's current scroll direction.
 */
export function evaluateBidirectionalReveal(
  rectTop: number,
  rectBottom: number,
  viewportHeight: number,
  currentlyRevealed: boolean,
  options?: BidirectionalRevealThresholds,
): RevealDecision {
  if (viewportHeight <= 0) {
    return currentlyRevealed ? { action: "keep" } : { action: "reveal" };
  }

  const enterRatio = options?.enterRatio ?? 0.94;
  const topEnterRatio = options?.topEnterRatio ?? 0.04;
  const resetBufferPx = options?.resetBufferPx ?? 24;

  const inView =
    rectTop <= viewportHeight * enterRatio &&
    rectBottom >= viewportHeight * topEnterRatio;

  if (inView) {
    return currentlyRevealed ? { action: "keep" } : { action: "reveal" };
  }

  if (rectTop > viewportHeight + resetBufferPx) {
    return { action: "reset", edge: "below" };
  }

  if (rectBottom < -resetBufferPx) {
    return { action: "reset", edge: "above" };
  }

  return { action: "keep" };
}

/**
 * Binds a shared 60fps bidirectional scroll-reveal observer to a container.
 * Supports smooth re-entry both when scrolling down (upward glide) and scrolling
 * back up (downward glide), with full `prefers-reduced-motion` fallback.
 */
export function bindBidirectionalReveal(config: BidirectionalRevealConfig): () => void {
  const {
    root,
    motionClass,
    revealSelector,
    revealedAttr,
    delayVar,
    fixedDelayAttr,
    enterRatio = 0.94,
    topEnterRatio = 0.04,
    resetBufferPx = 24,
  } = config;

  if (typeof window === "undefined") {
    return () => {};
  }

  const targets = Array.from(root.querySelectorAll<HTMLElement>(revealSelector));
  if (targets.length === 0) {
    return () => {};
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) {
    for (const el of targets) {
      el.setAttribute(revealedAttr, "true");
      el.removeAttribute("data-reveal-edge");
    }
    return () => {};
  }

  root.classList.add(motionClass);

  let rafId = 0;
  let lastScrollY = window.scrollY;
  const thresholds: BidirectionalRevealThresholds = {
    enterRatio,
    topEnterRatio,
    resetBufferPx,
  };

  const syncTargets = () => {
    rafId = 0;
    const vh = window.innerHeight;
    const currentY = window.scrollY;
    const scrollingUp = currentY < lastScrollY;
    lastScrollY = currentY;

    const toReveal: Array<{ el: HTMLElement; top: number; bottom: number }> = [];

    for (const el of targets) {
      const rect = el.getBoundingClientRect();
      const isRevealed = el.getAttribute(revealedAttr) === "true";
      const decision = evaluateBidirectionalReveal(
        rect.top,
        rect.bottom,
        vh,
        isRevealed,
        thresholds,
      );

      if (decision.action === "reveal") {
        toReveal.push({ el, top: rect.top, bottom: rect.bottom });
      } else if (decision.action === "reset") {
        if (isRevealed) {
          el.setAttribute(revealedAttr, "false");
        }
        if (el.getAttribute("data-reveal-edge") !== decision.edge) {
          el.setAttribute("data-reveal-edge", decision.edge);
        }
      }
    }

    if (toReveal.length > 0) {
      if (delayVar) {
        toReveal.sort((a, b) => (scrollingUp ? b.bottom - a.bottom : a.top - b.top));
      }
      toReveal.forEach(({ el }, idx) => {
        if (delayVar && (!fixedDelayAttr || !el.hasAttribute(fixedDelayAttr))) {
          el.style.setProperty(delayVar, `${Math.min(idx * 55, 220)}ms`);
        }
        el.setAttribute(revealedAttr, "true");
      });
    }
  };

  const scheduleSync = () => {
    if (!rafId) {
      rafId = window.requestAnimationFrame(syncTargets);
    }
  };

  let observer: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(scheduleSync, {
      rootMargin: "40px 0px 40px 0px",
      threshold: [0, 0.05],
    });
    for (const el of targets) {
      observer.observe(el);
    }
  }

  syncTargets();
  window.addEventListener("scroll", scheduleSync, { passive: true });
  window.addEventListener("resize", scheduleSync, { passive: true });

  return () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    observer?.disconnect();
    window.removeEventListener("scroll", scheduleSync);
    window.removeEventListener("resize", scheduleSync);
    root.classList.remove(motionClass);
  };
}
