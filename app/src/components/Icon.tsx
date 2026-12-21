import type { CSSProperties } from 'react';

export type IconName =
  | 'path'
  | 'levels'
  | 'mic'
  | 'review'
  | 'dojo'
  | 'progress'
  | 'settings'
  | 'help'
  | 'close'
  | 'lock'
  | 'check'
  | 'heart'
  | 'flame'
  | 'star'
  | 'play'
  | 'arrowRight'
  | 'arrowLeft'
  | 'chevronRight'
  | 'volume'
  | 'volumeOff'
  | 'trophy'
  | 'book'
  | 'clock'
  | 'target'
  | 'reset'
  | 'keyboard'
  | 'bolt'
  | 'pairs'
  | 'headphones'
  | 'home'
  | 'leaf'
  | 'info'
  | 'user'
  | 'logout'
  | 'cloud'
  | 'cloudOff'
  | 'anime'
  | 'subtitles'
  | 'trash'
  | 'upload'
  | 'eye'
  | 'eyeOff'
  | 'plus';

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  filled?: boolean;
  style?: CSSProperties;
}

export function Icon({ name, size = 20, className, filled = false, style }: IconProps) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    style,
    'aria-hidden': true,
    focusable: false,
  };

  switch (name) {
    case 'path':
      return (
        <svg {...props}>
          <path d="M3.5 6.5 9 3.5l6 3 5.5-3v14l-5.5 3-6-3-5.5 3z" />
          <path d="M9 3.5v14M15 6.5v14" />
        </svg>
      );
    case 'levels':
      return (
        <svg {...props}>
          <path d="M3.5 20h4.2v-4.2h4.2v-4.2h4.2V7.4h4.4" />
          <path d="M3.5 20h17" />
          <path d="M16.3 4.6 20.5 7.4l-4.2 2.8" />
        </svg>
      );
    case 'mic':
      return (
        <svg {...props}>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
        </svg>
      );
    case 'review':
      return (
        <svg {...props}>
          <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
          <path d="M3.5 4.5v4.5H8" />
          <path d="M12 8v4.3l2.8 1.7" />
        </svg>
      );
    case 'dojo':
      return (
        <svg {...props}>
          <path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11.5H12z" />
        </svg>
      );
    case 'progress':
      return (
        <svg {...props}>
          <path d="M4 20V11M10 20V5M16 20v-6M22 20H2" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...props}>
          <path d="M4 6h9M18 6h2M4 12h2M11 12h9M4 18h7M16 18h4" />
          <circle cx="15.5" cy="6" r="2.2" />
          <circle cx="8.5" cy="12" r="2.2" />
          <circle cx="13.5" cy="18" r="2.2" />
        </svg>
      );
    case 'help':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.4 9.2a2.8 2.8 0 1 1 4.4 2.3c-1.1.8-1.8 1.3-1.8 2.6" />
          <circle cx="12" cy="17.2" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'close':
      return (
        <svg {...props}>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...props}>
          <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
          <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
          <circle cx="12" cy="15.5" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'check':
      return (
        <svg {...props}>
          <path d="m5 12.5 4.5 4.5L19.5 6.5" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...props} fill={filled ? 'currentColor' : 'none'}>
          <path d="M12 20.2S4 15.4 4 9.6A4.4 4.4 0 0 1 12 6.9a4.4 4.4 0 0 1 8 2.7c0 5.8-8 10.6-8 10.6z" />
        </svg>
      );
    case 'flame':
      return (
        <svg {...props} fill={filled ? 'currentColor' : 'none'}>
          <path d="M12 2.8c.8 3.2 4.5 4.8 4.5 9.3a4.5 4.5 0 0 1-9 0c0-1.6.6-2.9 1.5-4.1.3 1.5 1.2 2 2 2 0-2.4-.5-4.6 1-7.2z" />
          <path d="M12 21c-2.3 0-3.8-1.5-3.8-3.4 0-1.8 1.3-2.7 2.2-4 .5 1.1 1.4 1.4 1.4 1.4.9 1.1 1.8 1.8 1.8 2.8 0 1.8-1.2 3.2-1.6 3.2z" />
        </svg>
      );
    case 'star':
      return (
        <svg {...props} fill={filled ? 'currentColor' : 'none'}>
          <path d="m12 3.2 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
        </svg>
      );
    case 'play':
      return (
        <svg {...props} fill="currentColor" stroke="none">
          <path d="M7 4.8v14.4a1 1 0 0 0 1.5.8l11-7.2a1 1 0 0 0 0-1.6l-11-7.2A1 1 0 0 0 7 4.8z" />
        </svg>
      );
    case 'arrowRight':
      return (
        <svg {...props}>
          <path d="M4 12h16M14 6l6 6-6 6" />
        </svg>
      );
    case 'arrowLeft':
      return (
        <svg {...props}>
          <path d="M20 12H4M10 6l-6 6 6 6" />
        </svg>
      );
    case 'chevronRight':
      return (
        <svg {...props}>
          <path d="m9 5 7 7-7 7" />
        </svg>
      );
    case 'volume':
      return (
        <svg {...props}>
          <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
          <path d="M15.5 9a4.3 4.3 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11" />
        </svg>
      );
    case 'volumeOff':
      return (
        <svg {...props}>
          <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
          <path d="m16 9.5 5 5M21 9.5l-5 5" />
        </svg>
      );
    case 'trophy':
      return (
        <svg {...props}>
          <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
          <path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11M12 14v4M8.5 20.5h7M9.5 18h5" />
        </svg>
      );
    case 'book':
      return (
        <svg {...props}>
          <path d="M12 6.5C10.4 5 7.9 4.5 4 4.8v13.4c3.9-.3 6.4.2 8 1.7 1.6-1.5 4.1-2 8-1.7V4.8c-3.9-.3-6.4.2-8 1.7z" />
          <path d="M12 6.5V20" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.2 2" />
        </svg>
      );
    case 'target':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="4.5" />
          <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'reset':
      return (
        <svg {...props}>
          <path d="M4 12a8 8 0 1 0 2.4-5.7" />
          <path d="M4 4.5V9h4.5" />
        </svg>
      );
    case 'keyboard':
      return (
        <svg {...props}>
          <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
          <path d="M6.5 10h.01M10.2 10h.01M13.9 10h.01M17.6 10h.01M8 14h8" />
        </svg>
      );
    case 'bolt':
      return (
        <svg {...props}>
          <path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11.5H12z" />
        </svg>
      );
    case 'pairs':
      return (
        <svg {...props}>
          <rect x="3" y="5" width="9.5" height="12" rx="2" />
          <rect x="11.5" y="8" width="9.5" height="12" rx="2" fill="var(--paper, #fbf7ec)" />
          <path d="M15.5 12.5h2M15.5 15.5h4" />
        </svg>
      );
    case 'headphones':
      return (
        <svg {...props}>
          <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
          <rect x="3" y="13.5" width="4.5" height="6.5" rx="2" />
          <rect x="16.5" y="13.5" width="4.5" height="6.5" rx="2" />
        </svg>
      );
    case 'home':
      return (
        <svg {...props}>
          <path d="m3.5 11.5 8.5-7.5 8.5 7.5" />
          <path d="M5.5 10v9.5h13V10M10 19.5v-5.5h4v5.5" />
        </svg>
      );
    case 'leaf':
      return (
        <svg {...props}>
          <path d="M5 19c0-8 5.5-13 15-13 0 9-5 14-13 14" />
          <path d="M5 19c3-5 7-8 11-10" />
        </svg>
      );
    case 'info':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5.5" />
          <circle cx="12" cy="7.8" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'user':
      return (
        <svg {...props}>
          <circle cx="12" cy="8.2" r="3.7" />
          <path d="M4.8 20c.7-3.6 3.5-5.5 7.2-5.5s6.5 1.9 7.2 5.5" />
        </svg>
      );
    case 'logout':
      return (
        <svg {...props}>
          <path d="M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10" />
          <path d="M14.5 8 19 12l-4.5 4M9 12h10" />
        </svg>
      );
    case 'cloud':
      return (
        <svg {...props}>
          <path d="M7.2 18.5h10a4 4 0 0 0 .8-7.9A6 6 0 0 0 6.4 9.6a4.5 4.5 0 0 0 .8 8.9z" />
          <path d="m9.5 13 2 2 3.5-3.7" />
        </svg>
      );
    case 'cloudOff':
      return (
        <svg {...props}>
          <path d="M7.2 18.5h10a4 4 0 0 0 2.1-1l-12.7-8.6a4.5 4.5 0 0 0 .6 9.6z" />
          <path d="M6.3 6.5A6 6 0 0 1 18 10.6a4 4 0 0 1 2.7 3.4M3.5 3.5l17 17" />
        </svg>
      );
    case 'anime':
      return (
        <svg {...props}>
          <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
          <path d="M3.5 9.5h17M8 5l-2 4.5M13 5l-2 4.5M18 5l-2 4.5" />
          <path d="m10.5 12.8 3.8 2.2-3.8 2.2z" />
        </svg>
      );
    case 'subtitles':
      return (
        <svg {...props}>
          <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
          <path d="M6.5 11h5M13.8 11h3.7M6.5 14.5h3.2M11.8 14.5h5.7" />
        </svg>
      );
    case 'trash':
      return (
        <svg {...props}>
          <path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12a1.8 1.8 0 0 0 1.8 1.7h5.8a1.8 1.8 0 0 0 1.8-1.7l.8-12" />
          <path d="M10 11v5.5M14 11v5.5" />
        </svg>
      );
    case 'upload':
      return (
        <svg {...props}>
          <path d="M12 16V4.5M7.5 9 12 4.5 16.5 9" />
          <path d="M4.5 15.5v2.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2.5" />
        </svg>
      );
    case 'eye':
      return (
        <svg {...props}>
          <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z" />
          <circle cx="12" cy="12" r="2.8" />
        </svg>
      );
    case 'eyeOff':
      return (
        <svg {...props}>
          <path d="M4.5 8.2C3.2 9.5 2.5 12 2.5 12s3.5 6.2 9.5 6.2c1.7 0 3.2-.5 4.5-1.2M9.3 6.2A9.8 9.8 0 0 1 12 5.8c6 0 9.5 6.2 9.5 6.2a15 15 0 0 1-2.3 3" />
          <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3.5 3.5l17 17" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...props}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
  }
}
