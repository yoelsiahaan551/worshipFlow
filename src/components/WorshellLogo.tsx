import React from 'react';

interface WorshellLogoProps {
  className?: string;
}

/**
 * Worshell Multimedia App Icon:
 * Warm amber-to-orange rounded squircle containing a luminous white-gold double-chevron "W"
 * crowned with a radiant 4-pointed star.
 */
export const WorshellLogo: React.FC<WorshellLogoProps> = ({ className = 'h-9 w-9' }) => {
  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Worshell Logo"
    >
      <defs>
        <linearGradient id="ws-bg" x1="12" y1="8" x2="116" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFB000" />
          <stop offset="52%" stopColor="#FF7A00" />
          <stop offset="100%" stopColor="#ED4700" />
        </linearGradient>
        <linearGradient id="ws-rim" x1="64" y1="2" x2="64" y2="126" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE082" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#FF9E22" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#D83B00" stopOpacity="0.65" />
        </linearGradient>
        <linearGradient id="ws-white-gold" x1="64" y1="26" x2="64" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#FFF8E1" />
          <stop offset="100%" stopColor="#FFE09E" />
        </linearGradient>
        <radialGradient id="ws-star-fill" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#FFFBE8" />
          <stop offset="100%" stopColor="#FFE082" />
        </radialGradient>
        <filter id="ws-mark-shadow" x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.8" floodColor="#B53200" floodOpacity="0.55" />
        </filter>
      </defs>

      {/* Rounded Squircle Background */}
      <rect
        x="3"
        y="3"
        width="122"
        height="122"
        rx="28"
        fill="url(#ws-bg)"
        stroke="url(#ws-rim)"
        strokeWidth="2.5"
      />

      {/* Luminous White-Gold Double-Chevron W + 4-Pointed Star */}
      <g transform="translate(4, 15)" filter="url(#ws-mark-shadow)">
        {/* Left outer W arm */}
        <polygon
          points="7,31 18,31 41,79 54,55 59,66 44,93 36,93"
          fill="url(#ws-white-gold)"
          stroke="#FFA71A"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Left inner parallel ribbon */}
        <polygon
          points="19,21 30,21 47,57 42,67"
          fill="url(#ws-white-gold)"
          stroke="#FFA71A"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Right outer W arm */}
        <polygon
          points="113,31 102,31 79,79 66,55 61,66 76,93 84,93"
          fill="url(#ws-white-gold)"
          stroke="#FFA71A"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Right inner parallel ribbon */}
        <polygon
          points="101,21 90,21 73,57 78,67"
          fill="url(#ws-white-gold)"
          stroke="#FFA71A"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Radiant 4-pointed star */}
        <path
          d="M60 6 C61.8 22 65.5 28.5 81 32 C65.5 35.5 61.8 42 60 58 C58.2 42 54.5 35.5 39 32 C54.5 28.5 58.2 22 60 6 Z"
          fill="url(#ws-star-fill)"
          stroke="#FFA71A"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
};
