import React from 'react';

const base = (className = 'w-5 h-5') => ({
  className,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
});

export const IconHome = ({ className }) => (
  <svg {...base(className)}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V20h14V9.5" />
  </svg>
);

export const IconSpark = ({ className }) => (
  <svg {...base(className)}>
    <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2Z" />
  </svg>
);

export const IconDumbbell = ({ className }) => (
  <svg {...base(className)}>
    <path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" />
  </svg>
);

export const IconCheckCircle = ({ className }) => (
  <svg {...base(className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8.5 12.2 2.4 2.4 4.8-5" />
  </svg>
);

export const IconCheck = ({ className }) => (
  <svg {...base(className)}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

export const IconChart = ({ className }) => (
  <svg {...base(className)}>
    <path d="M4 19h16M7 16v-5M12 16V8M17 16v-3" />
  </svg>
);

export const IconLeaf = ({ className }) => (
  <svg {...base(className)}>
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
  </svg>
);

export const IconUser = ({ className }) => (
  <svg {...base(className)}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
  </svg>
);

export const IconMic = ({ className }) => (
  <svg {...base(className)}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v3M8 21h8" />
  </svg>
);

export const IconStop = ({ className }) => (
  <svg {...base(className)}>
    <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" />
  </svg>
);

export const IconVolume = ({ className }) => (
  <svg {...base(className)}>
    <path d="M11 5 6 9H3v6h3l5 4V5Z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
  </svg>
);

export const IconSend = ({ className }) => (
  <svg {...base(className)}>
    <path d="m22 2-7 20-4-9-9-4Z" />
    <path d="M22 2 11 13" />
  </svg>
);

export const IconPlus = ({ className }) => (
  <svg {...base(className)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconMinus = ({ className }) => (
  <svg {...base(className)}>
    <path d="M5 12h14" />
  </svg>
);

export const IconTrash = ({ className }) => (
  <svg {...base(className)}>
    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5" />
  </svg>
);

export const IconFlame = ({ className }) => (
  <svg {...base(className)}>
    <path d="M12 22c4 0 7-3 7-7 0-4.2-3.2-7-5-11-1 3-3 4.5-4.5 5.5C8 10.6 5 12.6 5 15c0 4 3 7 7 7Z" />
  </svg>
);

export const IconDroplet = ({ className }) => (
  <svg {...base(className)}>
    <path d="M12 3s6 6.8 6 11a6 6 0 1 1-12 0c0-4.2 6-11 6-11Z" />
  </svg>
);

export const IconFootsteps = ({ className }) => (
  <svg {...base(className)}>
    <path d="M8 14v-3a3 3 0 0 1 3-3M16 17v-3a3 3 0 0 0-3-3" />
    <circle cx="9" cy="18" r="2.2" />
    <circle cx="15" cy="6" r="2.2" />
  </svg>
);

export const IconMoon = ({ className }) => (
  <svg {...base(className)}>
    <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.7 6.7 0 0 0 10.5 10.5Z" />
  </svg>
);

export const IconShield = ({ className }) => (
  <svg {...base(className)}>
    <path d="M12 3 4.5 6v6c0 4.6 3.2 7.8 7.5 9 4.3-1.2 7.5-4.4 7.5-9V6L12 3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const IconClock = ({ className }) => (
  <svg {...base(className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export const IconX = ({ className }) => (
  <svg {...base(className)}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export const IconMenu = ({ className }) => (
  <svg {...base(className)}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);

export const IconLoader = ({ className }) => (
  <svg {...base(`${className || 'w-5 h-5'} animate-spin`)}>
    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
  </svg>
);

export const IconArrowRight = ({ className }) => (
  <svg {...base(className)}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const IconHeartbeat = ({ className }) => (
  <svg {...base(className)}>
    <path d="M3 12h4l2.5-6 4 12 2.5-6H21" />
  </svg>
);

export function HabitIcon({ type, className = 'w-5 h-5' }) {
  switch (type) {
    case 'workout':
      return <IconDumbbell className={className} />;
    case 'walking':
      return <IconFootsteps className={className} />;
    case 'hydration':
      return <IconDroplet className={className} />;
    case 'sleep':
      return <IconMoon className={className} />;
    case 'nutrition':
      return <IconLeaf className={className} />;
    case 'mobility':
      return <IconHeartbeat className={className} />;
    default:
      return <IconCheckCircle className={className} />;
  }
}
