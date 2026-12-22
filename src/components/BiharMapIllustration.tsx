import React from 'react';

interface BiharMapIllustrationProps {
  className?: string;
}

/**
 * Clean, stylized vector silhouette of Bihar state with Patna capital marker.
 * Uses deep navy, royal blue and yellow/gold accents matching Scheme 2U brand identity.
 */
export const BiharMapIllustration: React.FC<BiharMapIllustrationProps> = ({ className = 'w-28 h-20' }) => {
  return (
    <div className={`relative select-none ${className}`} aria-label="Bihar map illustration">
      <svg
        viewBox="0 0 280 185"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_10px_24px_rgba(250,204,21,0.22)]"
        role="img"
        aria-label="Map of Bihar state with Patna capital marker"
      >
        <defs>
          <linearGradient id="biharFill" x1="20" y1="20" x2="260" y2="170" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#0E2A6E" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#071535" stopOpacity="0.98" />
          </linearGradient>
          <linearGradient id="biharStroke" x1="0" y1="0" x2="280" y2="185" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FACC15" />
            <stop offset="50%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>

        {/* Stylized Authentic Bihar Silhouette */}
        <path
          d="M42 36 L58 24 L78 28 L92 18 L112 24 L132 22 L152 28 L174 26 L194 34 L214 30 L232 38 L244 48 L254 64 L250 82 L262 94 L256 112 L240 120 L230 132 L212 134 L198 144 L178 146 L160 156 L142 152 L124 158 L104 154 L88 162 L68 158 L50 152 L34 142 L26 126 L18 112 L24 94 L16 78 L26 62 L38 52 Z"
          fill="url(#biharFill)"
          stroke="url(#biharStroke)"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />

        {/* Ganga river dividing North & South Bihar subtly */}
        <path
          d="M20 96 C62 84, 96 98, 134 90 C172 82, 206 94, 254 88"
          stroke="#60A5FA"
          strokeOpacity="0.55"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="4 4"
        />

        {/* Subtle regional network lines */}
        <path
          d="M90 42 L134 90 L196 58 M62 132 L134 90 L188 128 M134 90 L134 38"
          stroke="#93C5FD"
          strokeOpacity="0.22"
          strokeWidth="1.1"
        />

        {/* Regional city markers */}
        <circle cx="84" cy="48" r="2.6" fill="#93C5FD" fillOpacity="0.7" />
        <circle cx="196" cy="58" r="2.6" fill="#93C5FD" fillOpacity="0.7" />
        <circle cx="188" cy="128" r="2.6" fill="#93C5FD" fillOpacity="0.7" />
        <circle cx="72" cy="134" r="2.6" fill="#93C5FD" fillOpacity="0.7" />
        <circle cx="152" cy="60" r="2.4" fill="#FDE047" fillOpacity="0.8" />

        {/* Patna Capital Highlight */}
        <circle cx="122" cy="96" r="10" fill="#FACC15" fillOpacity="0.24" />
        <circle cx="122" cy="96" r="4.8" fill="#FACC15" stroke="#FFFFFF" strokeWidth="1.5" />

        {/* Labels */}
        <text
          x="133"
          y="100"
          fill="#FDE047"
          fontSize="11"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          PATNA
        </text>
        <text
          x="140"
          y="138"
          textAnchor="middle"
          fill="#FFFFFF"
          fillOpacity="0.92"
          fontSize="15"
          fontWeight="800"
          letterSpacing="3.5"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          BIHAR
        </text>
      </svg>
    </div>
  );
};
