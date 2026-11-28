"use client";

import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BeaconId, buildGlobeLines, buildOrbitGeometry } from "./orbital-math";
import {
  GLOBE_CRUISE_YAW_RAD_PER_SEC,
  computeIgnitionYawVelocity,
} from "./editorial-intro-motion";
import {
  BEACON_HOVER_TILT,
  BEACON_PORTAL_META,
} from "./editorial-globe-transition";
import type { GlobePortalLaunch } from "./globe-dive-portal";

export type BeaconTarget = BeaconId;

const BEACON_LAYOUT: Record<
  BeaconTarget,
  {
    labelX: number;
    labelY: number;
    elbowX: number;
    elbowY: number;
    align: "left" | "right";
  }
> = {
  mcm: {
    labelX: 16,
    labelY: 56,
    elbowX: 132,
    elbowY: 56,
    align: "left",
  },
  projects: {
    labelX: 546,
    labelY: 56,
    elbowX: 432,
    elbowY: 56,
    align: "right",
  },
  recruitment: {
    labelX: 546,
    labelY: 326,
    elbowX: 446,
    elbowY: 326,
    align: "right",
  },
};

export default function EditorialOrbitalGlobe({
  onNavigate,
  onStartPortalDive,
  portalActive = false,
  stageRef,
  introStartRef,
}: {
  onNavigate: (view: BeaconTarget) => void;
  onStartPortalDive?: (launch: GlobePortalLaunch) => void;
  portalActive?: boolean;
  stageRef?: RefObject<HTMLDivElement | null>;
  introStartRef?: RefObject<number | null>;
}) {
  const localRef = useRef<HTMLDivElement>(null);

  const [yaw, setYaw] = useState(0.42);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [hovered, setHovered] = useState<BeaconTarget | null>(null);

  const yawRef = useRef(0.42);
  const tiltRef = useRef({ x: 0, y: 0 });
  const hoveredRef = useRef<BeaconTarget | null>(null);
  const targetTilt = useRef({ x: 0, y: 0 });
  const reducedMotion = useRef(false);
  const scrollTilt = useRef(0);
  const portalActiveRef = useRef(portalActive);

  useEffect(() => {
    portalActiveRef.current = portalActive;
  }, [portalActive]);

  const onNavigateRef = useRef(onNavigate);
  const onStartPortalDiveRef = useRef(onStartPortalDive);
  useEffect(() => {
    onNavigateRef.current = onNavigate;
    onStartPortalDiveRef.current = onStartPortalDive;
  }, [onNavigate, onStartPortalDive]);

  const setHoveredBeacon = useCallback((id: BeaconTarget | null) => {
    hoveredRef.current = id;
    setHovered(id);
  }, []);

  const triggerBeaconNavigation = useCallback((id: BeaconTarget) => {
    if (portalActiveRef.current) return;
    if (reducedMotion.current || !onStartPortalDiveRef.current) {
      onNavigateRef.current(id);
      return;
    }

    const stageEl = localRef.current;
    if (!stageEl) {
      onNavigateRef.current(id);
      return;
    }

    const rect = stageEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      onNavigateRef.current(id);
      return;
    }

    onStartPortalDiveRef.current({
      target: id,
      originRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
      initialYaw: yawRef.current,
      initialTilt: { ...tiltRef.current },
    });
  }, []);

  useEffect(() => {
    reducedMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reducedMotion.current) return;

    const handleScroll = () => {
      const progress = Math.max(0, Math.min(1, window.scrollY / 520));
      scrollTilt.current = progress * 0.45;
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden || portalActiveRef.current) {
        last = now;
        return;
      }

      const introStart = introStartRef?.current ?? null;
      const inIntro = introStart !== null && now - introStart < 2000;
      const elapsed = now - last;
      // Run at ~60fps during opening ignition/docking, then calm ~25fps cruise
      if (elapsed < (inIntro ? 16 : 40)) return;
      const dt = Math.min(elapsed / 1000, 0.1);
      last = now;

      const yawVelocity =
        introStart !== null
          ? computeIgnitionYawVelocity(now - introStart)
          : GLOBE_CRUISE_YAW_RAD_PER_SEC;

      setYaw((prev) => {
        const next = (prev + dt * yawVelocity) % (Math.PI * 2);
        yawRef.current = next;
        return next;
      });
      setTilt((prev) => {
        const hoverBias =
          !inIntro && hoveredRef.current
            ? BEACON_HOVER_TILT[hoveredRef.current]
            : null;
        const goalX = inIntro
          ? 0
          : hoverBias
            ? hoverBias.x * 0.72 + targetTilt.current.x * 0.28
            : targetTilt.current.x;
        const goalY =
          (inIntro
            ? 0
            : hoverBias
              ? hoverBias.y * 0.72 + targetTilt.current.y * 0.28
              : targetTilt.current.y) + scrollTilt.current;
        const nx = prev.x + (goalX - prev.x) * Math.min(1, dt * 6);
        const ny = prev.y + (goalY - prev.y) * Math.min(1, dt * 6);
        if (Math.abs(nx - prev.x) < 0.0005 && Math.abs(ny - prev.y) < 0.0005) {
          return prev;
        }
        const nextTilt = { x: nx, y: ny };
        tiltRef.current = nextTilt;
        return nextTilt;
      });
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.cancelAnimationFrame(rafId);
    };
  }, [introStartRef]);

  const cx = 282;
  const cy = 196;
  const radius = 128;

  const pitchRad = 0.24 + tilt.y * 0.16;

  const globeLines = useMemo(
    () => buildGlobeLines(cx, cy, radius, yaw, pitchRad),
    [yaw, pitchRad],
  );
  const orbit = useMemo(
    () => buildOrbitGeometry(cx, cy, radius, tilt.x, tilt.y),
    [tilt.x, tilt.y],
  );

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const el = localRef.current;
    if (reducedMotion.current || !el || portalActiveRef.current) return;
    const rect = el.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    targetTilt.current = {
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    };
  };

  const handlePointerLeave = () => {
    if (portalActiveRef.current) return;
    targetTilt.current = { x: 0, y: 0 };
    setHoveredBeacon(null);
  };

  const px = orbit.prismPoint.x;
  const py = orbit.prismPoint.y;

  const setContainerNode = (node: HTMLDivElement | null) => {
    localRef.current = node;
    if (stageRef) {
      stageRef.current = node;
    }
  };

  return (
    <div
      ref={setContainerNode}
      className={`ed-globe-stage${portalActive ? " is-portal-handoff" : ""}`}
      data-testid="editorial-orbital-globe"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="ed-globe-rotor">
        <svg
          viewBox="0 0 564 392"
          className="ed-globe-svg"
          role="img"
          aria-label="物联网社交互式三维经纬地球与光学棱镜轨道"
        >
          <defs>
            <radialGradient id="ed-globe-core" cx="42%" cy="34%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
              <stop offset="58%" stopColor="#F5F4EE" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#E6EDF8" stopOpacity="0.22" />
            </radialGradient>
            <linearGradient id="ed-prism-facet-a" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#DBEAFE" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.65" />
            </linearGradient>
            <linearGradient id="ed-prism-facet-b" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#E0E7FF" stopOpacity="0.88" />
              <stop offset="60%" stopColor="#F8FAFC" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#BFDBFE" stopOpacity="0.72" />
            </linearGradient>
            <filter id="ed-prism-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Back half of tilted double-line cobalt orbital ring */}
          <path
            className="ed-globe-orbit-line ed-globe-orbit-back-outer"
            pathLength={1}
            d={orbit.outerBackPath}
            fill="none"
            stroke="#0F5BD6"
            strokeOpacity="0.34"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            className="ed-globe-orbit-line ed-globe-orbit-back-inner"
            pathLength={1}
            d={orbit.innerBackPath}
            fill="none"
            stroke="#0F5BD6"
            strokeOpacity="0.22"
            strokeWidth="1.05"
            strokeLinecap="round"
          />

          {/* Subtle paper-white sculptural sphere backdrop */}
          <circle
            className="ed-globe-core-disc"
            cx={cx}
            cy={cy}
            r={radius}
            fill="url(#ed-globe-core)"
          />

          {/* Back hemisphere meridians & parallels (soft architectural depth) */}
          <g className="ed-globe-meridians ed-globe-meridians-back" fill="none">
            {globeLines.map((line) => (
              <path
                key={`${line.id}-back`}
                d={line.backPath}
                stroke={line.accent ? "#0F5BD6" : "#121417"}
                strokeOpacity={line.accent ? "0.14" : "0.1"}
                strokeWidth={line.accent ? "0.95" : "0.75"}
              />
            ))}
          </g>

          {/* Subtle optical calibration hairline pulse shown during opening ignition */}
          <circle
            className="ed-globe-ignition-ring"
            cx={cx}
            cy={cy}
            r={radius + 12}
            fill="none"
            stroke="#0F5BD6"
            strokeWidth="0.9"
            strokeDasharray="3 5"
            aria-hidden="true"
          />

          {/* Outer crisp meridian silhouette */}
          <circle
            className="ed-globe-silhouette"
            pathLength={1}
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="#0F5BD6"
            strokeOpacity="0.78"
            strokeWidth="1.35"
          />

          {/* Front hemisphere meridians & parallels (razor-sharp ink & cobalt) */}
          <g className="ed-globe-meridians ed-globe-meridians-front" fill="none">
            {globeLines.map((line) => (
              <path
                key={`${line.id}-front`}
                d={line.frontPath}
                stroke={line.accent ? "#0F5BD6" : "#121417"}
                strokeOpacity={line.accent ? "0.52" : "0.34"}
                strokeWidth={line.accent ? "1.1" : "0.85"}
              />
            ))}
          </g>

          {/* Front half of tilted double-line cobalt orbital ring */}
          <path
            className="ed-globe-orbit-line ed-globe-orbit-front-outer"
            pathLength={1}
            d={orbit.outerFrontPath}
            fill="none"
            stroke="#0F5BD6"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            className="ed-globe-orbit-line ed-globe-orbit-front-inner"
            pathLength={1}
            d={orbit.innerFrontPath}
            fill="none"
            stroke="#0F5BD6"
            strokeOpacity="0.72"
            strokeWidth="1.25"
            strokeLinecap="round"
          />

          {/* Jewel-like 5-color optical spectrum dispersion along the front orbital arc */}
          <g
            className="ed-globe-prism-spectrum"
            filter="url(#ed-prism-glow)"
            strokeLinecap="round"
            fill="none"
          >
            {orbit.prismSegments.map((seg, idx) => (
              <path
                key={seg.color}
                className="ed-globe-prism-band"
                style={{ ["--prism-idx" as string]: idx }}
                pathLength={1}
                d={seg.path}
                stroke={seg.color}
                strokeWidth="4.2"
              />
            ))}
          </g>

          {/* Faceted optical quartz prism refracting light along the orbital edge */}
          <g
            className="ed-globe-prism-crystal"
            transform={`translate(${px}, ${py}) rotate(${orbit.prismAngleDeg})`}
            aria-hidden="true"
          >
            <polygon
              points="0,-16 14,10 -12,12"
              fill="url(#ed-prism-facet-a)"
              stroke="#0F5BD6"
              strokeOpacity="0.45"
              strokeWidth="0.9"
            />
            <polygon
              points="0,-16 14,10 2,5"
              fill="url(#ed-prism-facet-b)"
              stroke="#FFFFFF"
              strokeOpacity="0.85"
              strokeWidth="0.7"
            />
            <line
              x1="0"
              y1="-16"
              x2="2"
              y2="5"
              stroke="#0F5BD6"
              strokeOpacity="0.32"
              strokeWidth="0.8"
            />
            <line
              x1="2"
              y1="5"
              x2="-12"
              y2="12"
              stroke="#0F5BD6"
              strokeOpacity="0.28"
              strokeWidth="0.7"
            />
          </g>

          {/* Crisp hairline leader pointers connecting globe nodes to live club portals */}
          {orbit.beacons.map((beacon, idx) => {
            const layout = BEACON_LAYOUT[beacon.id];
            const isHot = hovered === beacon.id;
            const lineEndX =
              layout.align === "left" ? layout.elbowX - 24 : layout.elbowX + 24;
            return (
              <g
                key={beacon.id}
                className="ed-globe-beacon-group"
                style={{ ["--beacon-idx" as string]: idx }}
                aria-hidden="true"
              >
                <polyline
                  className="ed-globe-leader"
                  pathLength={1}
                  points={`${beacon.x},${beacon.y} ${layout.elbowX},${layout.elbowY} ${lineEndX},${layout.elbowY}`}
                  fill="none"
                  stroke={isHot ? "#0F5BD6" : "#121417"}
                  strokeOpacity={isHot ? "0.88" : "0.34"}
                  strokeWidth={isHot ? "1.35" : "0.95"}
                />
                <circle
                  className="ed-globe-node-hit"
                  cx={beacon.x}
                  cy={beacon.y}
                  r="14"
                  fill="transparent"
                  onMouseEnter={() => {
                    if (!portalActiveRef.current) setHoveredBeacon(beacon.id);
                  }}
                  onMouseLeave={() => {
                    if (!portalActiveRef.current) setHoveredBeacon(null);
                  }}
                  onClick={() => triggerBeaconNavigation(beacon.id)}
                />
                <circle
                  className="ed-globe-node"
                  cx={beacon.x}
                  cy={beacon.y}
                  r={isHot ? "5.2" : "3.8"}
                  fill="#F7F6F2"
                  stroke={isHot ? "#0F5BD6" : "#121417"}
                  strokeWidth={isHot ? "2" : "1.35"}
                />
              </g>
            );
          })}
        </svg>

        {/* Whisper-quiet optical calibration bar shown exclusively while globe ignites in viewport center */}
        <div className="ed-globe-ignition-caption" aria-hidden="true">
          <span className="ed-globe-ignition-track">
            <span className="ed-globe-ignition-fill" />
          </span>
          <span className="ed-globe-ignition-label">IOT COMPETE CLUB · XJTLU</span>
        </div>

        {/* Accessible native button overlays aligned cleanly to the 3 hairline pointers */}
        {(["mcm", "projects", "recruitment"] as BeaconTarget[]).map((id, idx) => {
          const meta = BEACON_PORTAL_META[id];
          return (
            <button
              key={id}
              type="button"
              style={{ ["--beacon-idx" as string]: idx }}
              className={`ed-globe-pointer ed-globe-pointer-${id}${hovered === id ? " active" : ""}`}
              onMouseEnter={() => {
                if (!portalActiveRef.current) setHoveredBeacon(id);
              }}
              onMouseLeave={() => {
                if (!portalActiveRef.current) setHoveredBeacon(null);
              }}
              onFocus={() => {
                if (!portalActiveRef.current) setHoveredBeacon(id);
              }}
              onBlur={() => {
                if (!portalActiveRef.current) setHoveredBeacon(null);
              }}
              onClick={() => triggerBeaconNavigation(id)}
            >
              <strong>{meta.label}</strong>
              <span>{meta.detail}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
