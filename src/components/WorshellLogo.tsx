import React, { useId } from 'react';

interface WorshellLogoProps {
  className?: string;
}

/**
 * Worshell Multimedia App Icon:
 * Radiant sky-to-royal blue rounded squircle containing a luminous crisp white double-chevron "W"
 * crowned with a radiant 4-pointed star.
 */
export const WorshellLogo: React.FC<WorshellLogoProps> = ({ className = 'h-9 w-9' }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `ws-bg-${uid}`;
  const rimId = `ws-rim-${uid}`;
  const iceId = `ws-ice-${uid}`;
  const starId = `ws-star-${uid}`;
  const shadowId = `ws-shadow-${uid}`;

  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Worshell Logo"
    >
      <defs>
        <linearGradient id={bgId} x1="12" y1="8" x2="116" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="52%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id={rimId} x1="64" y1="2" x2="64" y2="126" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.65" />
        </linearGradient>
        <linearGradient id={iceId} x1="64" y1="26" x2="64" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#F0F9FF" />
          <stop offset="100%" stopColor="#BAE6FD" />
        </linearGradient>
        <radialGradient id={starId} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#F0F9FF" />
          <stop offset="100%" stopColor="#BAE6FD" />
        </radialGradient>
        <filter id={shadowId} x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.8" floodColor="#075985" floodOpacity="0.55" />
        </filter>
      </defs>

      {/* Rounded Squircle Background */}
      <rect
        x="3"
        y="3"
        width="122"
        height="122"
        rx="28"
        fill={`url(#${bgId})`}
        stroke={`url(#${rimId})`}
        strokeWidth="2.5"
      />

      {/* Luminous White-Ice Double-Chevron W + 4-Pointed Star */}
      <g transform="translate(4, 15)" filter={`url(#${shadowId})`}>
        {/* Left outer W arm */}
        <polygon
          points="7,31 18,31 41,79 54,55 59,66 44,93 36,93"
          fill={`url(#${iceId})`}
          stroke="#0284C7"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Left inner parallel ribbon */}
        <polygon
          points="19,21 30,21 47,57 42,67"
          fill={`url(#${iceId})`}
          stroke="#0284C7"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Right outer W arm */}
        <polygon
          points="113,31 102,31 79,79 66,55 61,66 76,93 84,93"
          fill={`url(#${iceId})`}
          stroke="#0284C7"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Right inner parallel ribbon */}
        <polygon
          points="101,21 90,21 73,57 78,67"
          fill={`url(#${iceId})`}
          stroke="#0284C7"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Radiant 4-pointed star */}
        <path
          d="M60 6 C61.8 22 65.5 28.5 81 32 C65.5 35.5 61.8 42 60 58 C58.2 42 54.5 35.5 39 32 C54.5 28.5 58.2 22 60 6 Z"
          fill={`url(#${starId})`}
          stroke="#0284C7"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
};

interface WorshellAnimatedMarkProps {
  className?: string;
  variant?: 'default' | 'shatter';
}

/**
 * Unboxed luminous cyan-to-royal-blue animated Worshell W + 4-pointed star emblem
 * used for Cloud intro, logout transitions, and Landing Page shatter-assemble splash.
 */
export const WorshellAnimatedMark: React.FC<WorshellAnimatedMarkProps> = ({
  className = 'h-24 w-24',
  variant = 'default',
}) => {
  const isShatter = variant === 'shatter';
  const uid = useId().replace(/:/g, '');
  const wingGradId = `ws-anim-wing-${uid}`;
  const wingInnerId = `ws-anim-inner-${uid}`;
  const starGradId = `ws-anim-star-${uid}`;
  const glowId = `ws-anim-glow-${uid}`;

  return (
    <svg
      viewBox="0 0 128 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Worshell Emblem"
    >
      <defs>
        <linearGradient id={wingGradId} x1="14" y1="18" x2="114" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="45%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={wingInnerId} x1="64" y1="16" x2="64" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5F3FC" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <radialGradient id={starGradId} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="58%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#38BDF8" />
        </radialGradient>
        <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#38BDF8" floodOpacity="0.65" />
        </filter>
      </defs>

      <g transform="translate(4, 6)" filter={`url(#${glowId})`}>
        {/* Left W Wings */}
        <g className={isShatter ? undefined : 'worshell-wing-left'}>
          <polygon
            className={isShatter ? 'ws-shard-lo' : undefined}
            points="7,31 18,31 41,79 54,55 59,66 44,93 36,93"
            fill={`url(#${wingGradId})`}
            stroke="#7DD3FC"
            strokeOpacity="0.45"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <polygon
            className={isShatter ? 'ws-shard-li' : undefined}
            points="19,21 30,21 47,57 42,67"
            fill={`url(#${wingInnerId})`}
            stroke="#BAE6FD"
            strokeOpacity="0.5"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>

        {/* Right W Wings */}
        <g className={isShatter ? undefined : 'worshell-wing-right'}>
          <polygon
            className={isShatter ? 'ws-shard-ro' : undefined}
            points="113,31 102,31 79,79 66,55 61,66 76,93 84,93"
            fill={`url(#${wingGradId})`}
            stroke="#7DD3FC"
            strokeOpacity="0.45"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <polygon
            className={isShatter ? 'ws-shard-ri' : undefined}
            points="101,21 90,21 73,57 78,67"
            fill={`url(#${wingInnerId})`}
            stroke="#BAE6FD"
            strokeOpacity="0.5"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>

        {/* Radiant 4-Pointed Star Crown */}
        <path
          className={isShatter ? 'ws-shard-star' : 'worshell-star-bloom'}
          d="M60 4 C62 21 66 28 83 32 C66 36 62 43 60 60 C58 43 54 36 37 32 C54 28 58 21 60 4 Z"
          fill={`url(#${starGradId})`}
          stroke="#7DD3FC"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
};
