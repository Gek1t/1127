"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BeaconId, buildGlobeLines, buildOrbitGeometry } from "./orbital-math";
import {
  GlobeFocusOffset,
  GlobeTransitionFrame,
  computeGlobeFocusOffset,
  sampleGlobeTransitionFrame,
} from "./editorial-globe-transition";

export type GlobePortalLaunch = {
  target: BeaconId;
  originRect: { left: number; top: number; width: number; height: number };
  initialYaw: number;
  initialTilt: { x: number; y: number };
};

export default function GlobeDivePortal({
  launch,
  onSwapView,
  onComplete,
}: {
  launch: GlobePortalLaunch;
  onSwapView: (target: BeaconId) => void;
  onComplete: () => void;
}) {
  const [focusOffset] = useState<GlobeFocusOffset>(() => {
    if (typeof window === "undefined") {
      return { dx: 0, dy: 0, engulfScale: 8.5 };
    }
    return computeGlobeFocusOffset(launch.originRect, {
      width: window.innerWidth,
      height: window.innerHeight,
      headerHeight: 76,
    });
  });

  const [frame, setFrame] = useState<GlobeTransitionFrame>(() =>
    sampleGlobeTransitionFrame(launch.target, 0, {
      engulfScale: focusOffset.engulfScale,
    }),
  );

  const onSwapViewRef = useRef(onSwapView);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onSwapViewRef.current = onSwapView;
    onCompleteRef.current = onComplete;
  }, [onSwapView, onComplete]);

  useEffect(() => {
    const startTime = performance.now();
    let swapped = false;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsedMs = Math.max(0, now - startTime);
      const next = sampleGlobeTransitionFrame(launch.target, elapsedMs, {
        engulfScale: focusOffset.engulfScale,
      });
      setFrame(next);

      if (!swapped && next.shouldSwapView) {
        swapped = true;
        onSwapViewRef.current(launch.target);
      }

      if (next.isComplete) {
        onCompleteRef.current();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [launch, focusOffset.engulfScale]);

  const cx = 282;
  const cy = 196;
  const radius = 128;

  const yaw = launch.initialYaw + frame.yawOffset;
  const pitchRad = 0.24 + launch.initialTilt.y * 0.16 + frame.pitchOffset;
  const rollOffset = frame.rollOffset;

  const shouldRenderGlobe = frame.globeLinesOpacity > 0.005;

  const globeLines = useMemo(
    () =>
      shouldRenderGlobe
        ? buildGlobeLines(cx, cy, radius, yaw, pitchRad, rollOffset)
        : [],
    [shouldRenderGlobe, yaw, pitchRad, rollOffset],
  );

  const orbit = useMemo(
    () =>
      shouldRenderGlobe
        ? buildOrbitGeometry(
            cx,
            cy,
            radius,
            launch.initialTilt.x * (1 - frame.centerProgress * 0.5),
            launch.initialTilt.y * (1 - frame.centerProgress * 0.5),
            {
              orbitAngleOffsetDeg: frame.orbitAngleOffsetDeg,
              prismPhaseOffset: frame.prismPhaseOffset,
              focusBeacon: { id: launch.target, progress: frame.focusPull },
            },
          )
        : null,
    [
      shouldRenderGlobe,
      launch.initialTilt.x,
      launch.initialTilt.y,
      launch.target,
      frame.centerProgress,
      frame.orbitAngleOffsetDeg,
      frame.prismPhaseOffset,
      frame.focusPull,
    ],
  );

  const activeBeacon = orbit?.beacons.find((b) => b.id === launch.target) ?? null;

  const tx = focusOffset.dx * frame.centerProgress;
  const ty = focusOffset.dy * frame.centerProgress;
  const totalScale = frame.totalScale;

  return (
    <div
      className="ed-dive-portal"
      data-testid="globe-dive-portal"
      data-dive-target={launch.target}
      data-dive-phase={frame.shouldSwapView ? "arriving" : "diving"}
      aria-hidden="true"
    >
      {/* Layer 1: Soft radial depth-of-field atmospheric veil while turning */}
      {frame.backdropOpacity > 0.005 && (
        <div
          className="ed-dive-backdrop"
          style={{ opacity: frame.backdropOpacity }}
        />
      )}

      {/* Layer 2: Pixel-exact 3D orbital globe performing rotate-lock -> exponential Google Earth dive */}
      {shouldRenderGlobe && orbit && (
        <div
          className="ed-dive-globe-box"
          style={{
            left: `${launch.originRect.left}px`,
            top: `${launch.originRect.top}px`,
            width: `${launch.originRect.width}px`,
            height: `${launch.originRect.height}px`,
            opacity: frame.globeLinesOpacity,
            transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${totalScale.toFixed(4)})`,
          }}
        >
          <svg
            viewBox="0 0 564 392"
            className="ed-globe-svg"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="ed-dive-globe-core" cx="42%" cy="34%" r="65%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
                <stop offset="58%" stopColor="#F5F4EE" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#E6EDF8" stopOpacity="0.22" />
              </radialGradient>
              <linearGradient
                id="ed-dive-prism-facet-a"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                <stop offset="45%" stopColor="#DBEAFE" stopOpacity="0.82" />
                <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.65" />
              </linearGradient>
              <linearGradient
                id="ed-dive-prism-facet-b"
                x1="0%"
                y1="100%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#E0E7FF" stopOpacity="0.88" />
                <stop offset="60%" stopColor="#F8FAFC" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#BFDBFE" stopOpacity="0.72" />
              </linearGradient>
              <filter
                id="ed-dive-prism-glow"
                x="-40%"
                y="-40%"
                width="180%"
                height="180%"
              >
                <feGaussianBlur stdDeviation="2.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Back half of tilted double-line cobalt orbital ring */}
            <path
              d={orbit.outerBackPath}
              fill="none"
              stroke="#0F5BD6"
              strokeOpacity="0.34"
              strokeWidth={(1.5 * frame.strokeCompensation).toFixed(2)}
              strokeLinecap="round"
            />
            <path
              d={orbit.innerBackPath}
              fill="none"
              stroke="#0F5BD6"
              strokeOpacity="0.22"
              strokeWidth={(1.05 * frame.strokeCompensation).toFixed(2)}
              strokeLinecap="round"
            />

            {/* Sculptural paper-white sphere core */}
            <circle cx={cx} cy={cy} r={radius} fill="url(#ed-dive-globe-core)" />

            {/* Back hemisphere meridians & parallels */}
            <g fill="none">
              {globeLines.map((line) => (
                <path
                  key={`${line.id}-back`}
                  d={line.backPath}
                  stroke={line.accent ? "#0F5BD6" : "#121417"}
                  strokeOpacity={line.accent ? "0.14" : "0.1"}
                  strokeWidth={((line.accent ? 0.95 : 0.75) * frame.strokeCompensation).toFixed(2)}
                />
              ))}
            </g>

            {/* Rotating outer optical calibration ring */}
            {frame.slewRingOpacity > 0.005 && (
              <g
                opacity={frame.slewRingOpacity}
                transform={`rotate(${frame.slewRingAngleDeg} ${cx} ${cy})`}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius + 13}
                  fill="none"
                  stroke="#0F5BD6"
                  strokeWidth={(0.9 * frame.strokeCompensation).toFixed(2)}
                  strokeDasharray="4 6"
                />
                <line
                  x1={cx}
                  y1={cy - radius - 18}
                  x2={cx}
                  y2={cy - radius - 11}
                  stroke="#0F5BD6"
                  strokeWidth={(1.1 * frame.strokeCompensation).toFixed(2)}
                />
                <line
                  x1={cx}
                  y1={cy + radius + 11}
                  x2={cx}
                  y2={cy + radius + 18}
                  stroke="#0F5BD6"
                  strokeWidth={(1.1 * frame.strokeCompensation).toFixed(2)}
                />
                <line
                  x1={cx - radius - 18}
                  y1={cy}
                  x2={cx - radius - 11}
                  y2={cy}
                  stroke="#0F5BD6"
                  strokeWidth={(1.1 * frame.strokeCompensation).toFixed(2)}
                />
                <line
                  x1={cx + radius + 11}
                  y1={cy}
                  x2={cx + radius + 18}
                  y2={cy}
                  stroke="#0F5BD6"
                  strokeWidth={(1.1 * frame.strokeCompensation).toFixed(2)}
                />
              </g>
            )}

            {/* Outer cobalt meridian silhouette */}
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="#0F5BD6"
              strokeOpacity="0.88"
              strokeWidth={(1.45 * frame.strokeCompensation).toFixed(2)}
            />

            {/* Front hemisphere meridians & parallels */}
            <g fill="none">
              {globeLines.map((line) => (
                <path
                  key={`${line.id}-front`}
                  d={line.frontPath}
                  stroke={line.accent ? "#0F5BD6" : "#121417"}
                  strokeOpacity={line.accent ? "0.6" : "0.38"}
                  strokeWidth={((line.accent ? 1.1 : 0.85) * frame.strokeCompensation).toFixed(2)}
                />
              ))}
            </g>

            {/* Front half of tilted double-line cobalt orbital ring */}
            <path
              d={orbit.outerFrontPath}
              fill="none"
              stroke="#0F5BD6"
              strokeWidth={(2.1 * frame.strokeCompensation).toFixed(2)}
              strokeLinecap="round"
            />
            <path
              d={orbit.innerFrontPath}
              fill="none"
              stroke="#0F5BD6"
              strokeOpacity="0.72"
              strokeWidth={(1.25 * frame.strokeCompensation).toFixed(2)}
              strokeLinecap="round"
            />

            {/* 5-color optical spectrum dispersion */}
            <g filter="url(#ed-dive-prism-glow)" strokeLinecap="round" fill="none">
              {orbit.prismSegments.map((seg) => (
                <path
                  key={seg.color}
                  d={seg.path}
                  stroke={seg.color}
                  strokeWidth={(4.6 * frame.strokeCompensation).toFixed(2)}
                />
              ))}
            </g>

            {/* Faceted quartz prism */}
            <g
              transform={`translate(${orbit.prismPoint.x}, ${orbit.prismPoint.y}) rotate(${orbit.prismAngleDeg})`}
            >
              <polygon
                points="0,-16 14,10 -12,12"
                fill="url(#ed-dive-prism-facet-a)"
                stroke="#0F5BD6"
                strokeOpacity="0.45"
                strokeWidth={(0.9 * frame.strokeCompensation).toFixed(2)}
              />
              <polygon
                points="0,-16 14,10 2,5"
                fill="url(#ed-dive-prism-facet-b)"
                stroke="#FFFFFF"
                strokeOpacity="0.85"
                strokeWidth={(0.7 * frame.strokeCompensation).toFixed(2)}
              />
              <line
                x1="0"
                y1="-16"
                x2="2"
                y2="5"
                stroke="#0F5BD6"
                strokeOpacity="0.32"
                strokeWidth={(0.8 * frame.strokeCompensation).toFixed(2)}
              />
              <line
                x1="2"
                y1="5"
                x2="-12"
                y2="12"
                stroke="#0F5BD6"
                strokeOpacity="0.28"
                strokeWidth={(0.7 * frame.strokeCompensation).toFixed(2)}
              />
            </g>

            {/* Locked-on destination pin arcing cleanly into dead-center (cx, cy) + Google Earth LOD approach grid */}
            {activeBeacon && (
              <g>
                {frame.lodOpacity > 0.01 && (
                  <g opacity={frame.lodOpacity}>
                    {/* Ultra-fine Level-of-Detail landing rings & axis ticks revealed only as camera zooms close */}
                    <circle
                      cx={activeBeacon.x}
                      cy={activeBeacon.y}
                      r="34"
                      fill="none"
                      stroke="#0F5BD6"
                      strokeOpacity="0.22"
                      strokeWidth={(0.75 * frame.strokeCompensation).toFixed(2)}
                    />
                    <circle
                      cx={activeBeacon.x}
                      cy={activeBeacon.y}
                      r="56"
                      fill="none"
                      stroke="#0F5BD6"
                      strokeOpacity="0.14"
                      strokeWidth={(0.65 * frame.strokeCompensation).toFixed(2)}
                      strokeDasharray="2 3"
                    />
                    <line
                      x1={activeBeacon.x - 44}
                      y1={activeBeacon.y}
                      x2={activeBeacon.x - 14}
                      y2={activeBeacon.y}
                      stroke="#0F5BD6"
                      strokeOpacity="0.28"
                      strokeWidth={(0.7 * frame.strokeCompensation).toFixed(2)}
                    />
                    <line
                      x1={activeBeacon.x + 14}
                      y1={activeBeacon.y}
                      x2={activeBeacon.x + 44}
                      y2={activeBeacon.y}
                      stroke="#0F5BD6"
                      strokeOpacity="0.28"
                      strokeWidth={(0.7 * frame.strokeCompensation).toFixed(2)}
                    />
                    <line
                      x1={activeBeacon.x}
                      y1={activeBeacon.y - 44}
                      x2={activeBeacon.x}
                      y2={activeBeacon.y - 14}
                      stroke="#0F5BD6"
                      strokeOpacity="0.28"
                      strokeWidth={(0.7 * frame.strokeCompensation).toFixed(2)}
                    />
                    <line
                      x1={activeBeacon.x}
                      y1={activeBeacon.y + 14}
                      x2={activeBeacon.x}
                      y2={activeBeacon.y + 44}
                      stroke="#0F5BD6"
                      strokeOpacity="0.28"
                      strokeWidth={(0.7 * frame.strokeCompensation).toFixed(2)}
                    />
                  </g>
                )}
                <circle
                  cx={activeBeacon.x}
                  cy={activeBeacon.y}
                  r={12 + frame.diveProgress * 12}
                  fill="none"
                  stroke="#0F5BD6"
                  strokeOpacity={(0.55 * (1 - frame.diveProgress * 0.55)).toFixed(3)}
                  strokeWidth={(1.05 * frame.strokeCompensation).toFixed(2)}
                />
                <circle
                  cx={activeBeacon.x}
                  cy={activeBeacon.y}
                  r={21 - frame.focusPull * 4 + frame.diveProgress * 16}
                  fill="none"
                  stroke="#0F5BD6"
                  strokeOpacity={(0.3 * (1 - frame.diveProgress * 0.7)).toFixed(3)}
                  strokeWidth={(0.75 * frame.strokeCompensation).toFixed(2)}
                  strokeDasharray="2.5 4"
                />
                <circle
                  cx={activeBeacon.x}
                  cy={activeBeacon.y}
                  r={Math.max(2.0, 5.2 - frame.diveProgress * 2.8)}
                  fill="#0F5BD6"
                  stroke="#FFFFFF"
                  strokeWidth={(2.0 * frame.strokeCompensation).toFixed(2)}
                />
              </g>
            )}
          </svg>
        </div>
      )}

      {/* Layer 3: Warm alabaster surface wash (#F7F6F2) blooming to 1.0 at swap apex, then dissolving into target UI */}
      {frame.surfaceWashOpacity > 0.004 && (
        <div
          className="ed-dive-wash"
          style={{ opacity: frame.surfaceWashOpacity }}
        />
      )}

      {/* Layer 4: Subtle atmospheric optical aperture ring expanding past viewport edges */}
      {frame.reticleOpacity > 0.01 && (
        <div
          className="ed-dive-horizon-ring"
          style={{
            opacity: (frame.reticleOpacity * 0.42).toFixed(3),
            transform: `translate3d(-50%, -50%, 0) scale(${frame.reticleScale.toFixed(3)})`,
          }}
        />
      )}
    </div>
  );
}
