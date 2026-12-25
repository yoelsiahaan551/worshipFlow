import React from 'react';

interface WorshellLogoProps {
  className?: string;
}

/**
 * Custom Worshell Multimedia emblem:
 * Glowing golden-orange double-chevron "W" ribbon crowned with a radiant 4-pointed star.
 */
export const WorshellLogo: React.FC<WorshellLogoProps> = ({ className = 'h-9 w-11' }) => {
  return (
    <svg
      viewBox="0 0 120 98"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Worshell Logo"
    >
      <defs>
        <linearGradient id="ws-ribbon-main" x1="60" y1="18" x2="60" y2="94" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD23F" />
          <stop offset="45%" stopColor="#FF9614" />
          <stop offset="100%" stopColor="#EE4B00" />
        </linearGradient>
        <linearGradient id="ws-ribbon-inner" x1="60" y1="16" x2="60" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFDC5E" />
          <stop offset="60%" stopColor="#FF9B1A" />
          <stop offset="100%" stopColor="#F55B00" />
        </linearGradient>
        <linearGradient id="ws-fold-shadow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C83400" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#FF7A00" stopOpacity="0.1" />
        </linearGradient>
        <radialGradient id="ws-star-core" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="38%" stopColor="#FFF7C2" />
          <stop offset="72%" stopColor="#FFC233" />
          <stop offset="100%" stopColor="#FF7A00" />
        </radialGradient>
        <filter id="ws-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g filter="url(#ws-glow)">
        {/* LEFT OUTER W ARM */}
        <polygon
          points="7,31 18,31 41,79 54,55 59,66 44,93 36,93"
          fill="url(#ws-ribbon-main)"
        />
        {/* Subtle bottom bevel highlight/fold on left outer V */}
        <polygon
          points="36,93 41,79 44,93"
          fill="url(#ws-fold-shadow)"
        />

        {/* LEFT INNER PARALLEL RIBBON */}
        <polygon
          points="19,21 30,21 47,57 42,67"
          fill="url(#ws-ribbon-inner)"
        />

        {/* RIGHT OUTER W ARM (exact mirror across x = 60) */}
        <polygon
          points="113,31 102,31 79,79 66,55 61,66 76,93 84,93"
          fill="url(#ws-ribbon-main)"
        />
        {/* Subtle bottom bevel highlight/fold on right outer V */}
        <polygon
          points="84,93 79,79 76,93"
          fill="url(#ws-fold-shadow)"
        />

        {/* RIGHT INNER PARALLEL RIBBON (exact mirror) */}
        <polygon
          points="101,21 90,21 73,57 78,67"
          fill="url(#ws-ribbon-inner)"
        />

        {/* RADIANT 4-POINTED STAR / CROSS AT TOP CENTER */}
        <path
          d="M60 6 C61.8 22 65.5 28.5 81 32 C65.5 35.5 61.8 42 60 58 C58.2 42 54.5 35.5 39 32 C54.5 28.5 58.2 22 60 6 Z"
          fill="url(#ws-star-core)"
          stroke="#FFA01C"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
};
