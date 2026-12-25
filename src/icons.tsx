import type { Kind } from './types';
const paths = {
  check: 'M4.5 12.5l5 5 10-11',
  bang: 'M12 4L2.8 20h18.4L12 4zM12 10v4.5M12 17.4v.1',
  todo: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7.5V12l3 2',
  ask: 'M9 9.2a3 3 0 115 2.2c-1 .9-2 1.4-2 2.8M12 17.4v.1M12 21a9 9 0 100-18 9 9 0 000 18z',
  go: 'M20.5 3.5L3.5 10.7l7 2.8 2.8 7 7.2-17z',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  circle: 'M12 21a9 9 0 100-18 9 9 0 000 18z',
  note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8.5 8.500h7M8.500 12h4',
  sheet: 'M4 4h16v16H4zM4 9.500h16M4 14.700h16M10 9.500V20',
  close: 'M6 6l12 12M18 6L6 18',
  now: 'M12 21s7-6.2 7-11.5A7 7 0 005 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5z',
  days: 'M4 6h16v14H4zM4 10.500h16M8.500 3.500V8M15.500 3.500V8',
  ticket: 'M3 7h18v3.500a1.800 1.800 0 000 3.500V17H3v-3a1.800 1.800 0 000-3.500zM14.500 7v10',
  city: 'M4 20V9l5-3v14M9 20V4h6v16M15 20v-9h5v9M2.500 20h19',
  share: 'M12 15V3.500M8 7l4-3.500L16 7M7 10.500H5V21h14V10.500h-2',
  more: 'M12 5v.1M12 12v.1M12 19v.1',
  plus: 'M4 4h16v16H4zM12 8v8M8 12h8',
  phone: 'M5 4h4l1.500 5-2.300 1.500a12 12 0 005.300 5.300L15 13.500l5 1.500v4a1.500 1.500 0 01-1.600 1.500C10.500 20 4 13.500 3.500 5.600A1.500 1.500 0 015 4z',
  travel: 'M5 19L19 5M9 5h10v10',
  food: 'M7 3v7M4.500 3v4.500a2.500 2.500 0 005 0V3M7 10v11M17 21v-7M17 14c-2.500 0-3-2-3-5s1.500-6 3-6z',
  sight: 'M3 8h4l1.500-2.500h7L17 8h4v11.500H3zM12 17a3.500 3.500 0 100-7 3.500 3.500 0 000 7z',
  nightlife: 'M4.500 4h15L12 12.500zM12 12.500V20M8 20h8M7.500 7.500h9',
  stay: 'M3 19V6M3 15.500h18V19M21 15.500V12a2.500 2.500 0 00-2.500-2.500H10v6M6.500 12.500a1.500 1.500 0 100-3 1.500 1.500 0 000 3z',
  market: 'M12 3v18M5 7.500l14 9M19 7.500l-14 9',
  key: 'M12 21a8 8 0 100-16 8 8 0 000 16zM12 9v4.500l2.500 1.500M4 5.500L6.500 3.500M20 5.500l-2.500-2',
  plane: 'M21 3.500c-1-1-2.500-.7-3.500.3L14 7.300 5 5 3.500 6.500l7 4-3.500 3.500-3-.5L3 14.500l4 2.500 2.500 4 1-1-.5-3 3.500-3.500 4 7L19 19l-2.300-9 3.500-3.500c1-1 1.700-2 .8-3z',
  train: 'M6 4h12v12H6zM6 11h12M8.500 20l1.500-4M15.500 20L14 16M9 13.700v.1M15 13.700v.1',
} as const;
export type IconName = keyof typeof paths;
export const Icon = ({ n, s = 20 }: { n: IconName; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d={paths[n]} />
  </svg>
);
export const kindIcon = (k: Kind): IconName => k;
