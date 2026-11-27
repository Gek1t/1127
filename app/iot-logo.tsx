import { useState } from "react";

const REAL_LOGO_SRC =
  "/assets/aistudio/Weixin_Image_20261126190553_11760_251_dc041fcc.png";

export default function IotClubLogo({
  variant = "light",
  height = 38,
}: {
  variant?: "light" | "dark";
  height?: number;
}) {
  const [failed, setFailed] = useState(false);

  if (!failed) {
    return (
      <span
        className={`ed-logo-frame ${variant === "dark" ? "ed-logo-dark" : "ed-logo-light"}`}
        style={{ height }}
      >
        <img
          src={REAL_LOGO_SRC}
          alt="IOT COMPETE CLUB 物联网社标志"
          height={height}
          className="ed-logo-img"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  // Crisp vector fallback preserving the exact real Logo geometry & colors
  const stem = variant === "dark" ? "#F7F6F2" : "#121417";
  const cobalt = "#0B6AD5";
  const width = Math.round((height * 168) / 84);

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 168 84"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="ic-vector-logo"
      aria-hidden="true"
    >
      <path
        d="M 134 19 C 158 17, 165 26, 152 40"
        stroke={cobalt}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M 44 41 C 14 52, 6 64, 18 70"
        stroke={cobalt}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <rect x="42" y="14" width="14" height="52" rx="1" fill={stem} />
      <g stroke={cobalt} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="82" cy="44" r="18" />
        <ellipse cx="82" cy="44" rx="9.2" ry="18" />
        <line x1="82" y1="26" x2="82" y2="62" />
        <line x1="64.2" y1="44" x2="99.8" y2="44" />
        <path d="M 66.5 34.8 Q 82 38.6 97.5 34.8" />
        <path d="M 66.5 53.2 Q 82 49.4 97.5 53.2" />
      </g>
      <path d="M 96 14 H 138 V 25.5 H 124 V 66 H 110 V 25.5 H 96 Z" fill={stem} />
      <path
        d="M 152 40 C 132 57, 66 74, 24 72 C 16 71.5, 13.5 69.2, 18 70"
        stroke={cobalt}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path d="M 18 70 C 21 71.3, 25 72, 29 72.1" stroke="#E52521" strokeWidth="4" strokeLinecap="round" />
      <path d="M 29 72.1 C 33 72.2, 37 72, 41 71.6" stroke="#F58220" strokeWidth="4" strokeLinecap="round" />
      <path d="M 41 71.6 C 45 71.2, 49 70.7, 53 70" stroke="#FCD116" strokeWidth="4" strokeLinecap="round" />
      <path d="M 53 70 C 57 69.3, 61 68.4, 65 67.4" stroke="#18A957" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
