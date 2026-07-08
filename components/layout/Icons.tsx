import clsx from 'clsx';

/**
 * Set de iconos SVG inline del sistema (trazo 1.5, estilo outline).
 * Centralizar los paths evita dependencias de librerías de iconos y
 * permite que el sidebar/registro de módulos refieran iconos por nombre.
 */

export type IconName =
  | 'dashboard'
  | 'users'
  | 'gift'
  | 'megaphone'
  | 'calendar-check'
  | 'calendar-clock'
  | 'settings'
  | 'menu'
  | 'close'
  | 'logout'
  | 'search'
  | 'plus'
  | 'chevron-left'
  | 'chevron-right'
  | 'moon'
  | 'sun'
  | 'trash'
  | 'edit'
  | 'download'
  | 'radar'
  | 'sparkles'
  | 'cake'
  | 'send'
  | 'clock'
  | 'trend-up'
  | 'command';

/** Paths de cada icono (viewBox 0 0 24 24, stroke currentColor). */
const PATHS: Record<IconName, string> = {
  dashboard: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  users:
    'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75',
  gift: 'M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z',
  megaphone: 'M3 11l18-8v18L3 13v-2zM7 13.5V19a2 2 0 002 2h1a2 2 0 002-2v-4',
  'calendar-check': 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zM9 16l2 2 4-4',
  'calendar-clock': 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zM12 14v3l2 1',
  settings:
    'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33h.01a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51h.01a1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82v.01a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z',
  menu: 'M3 12h18M3 6h18M3 18h18',
  close: 'M18 6L6 18M6 6l12 12',
  logout: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9',
  search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.35-4.35',
  plus: 'M12 5v14M5 12h14',
  'chevron-left': 'M15 18l-6-6 6-6',
  'chevron-right': 'M9 18l6-6-6-6',
  moon: 'M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z',
  sun: 'M12 17a5 5 0 100-10 5 5 0 000 10zM12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42',
  trash: 'M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M10 11v6M14 11v6',
  edit: 'M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z',
  download: 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3',
  radar:
    'M19.07 4.93A10 10 0 006.99 3.34M4 6h.01M2.29 9.62a10 10 0 1019.02-1.27M16.24 7.76a6 6 0 10-8.01 8.91M12 18h.01M17.99 11.66a6 6 0 01-2.22 5.01M12 12m-2 0a2 2 0 104 0 2 2 0 10-4 0M13.41 10.59l5.66-5.66',
  sparkles:
    'M9.94 15.5a2 2 0 00-1.44-1.44l-6.13-1.58a.5.5 0 010-.96l6.13-1.58A2 2 0 009.94 8.5l1.58-6.14a.5.5 0 01.96 0l1.58 6.14a2 2 0 001.44 1.44l6.13 1.58a.5.5 0 010 .96l-6.13 1.58a2 2 0 00-1.44 1.44l-1.58 6.13a.5.5 0 01-.96 0zM20 3v4M22 5h-4M4 17v2M5 18H3',
  cake:
    'M20 21v-8a2 2 0 00-2-2H6a2 2 0 00-2 2v8M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01',
  send: 'M14.54 21.69a.5.5 0 00.93-.03l6.5-19a.5.5 0 00-.63-.63l-19 6.5a.5.5 0 00-.03.93l7.93 3.18a2 2 0 011.12 1.11zM21.85 2.15L10.91 13.09',
  clock: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2',
  'trend-up': 'M22 7l-8.5 8.5-5-5L2 17M16 7h6v6',
  command: 'M15 6v12a3 3 0 103-3H6a3 3 0 103 3V6a3 3 0 10-3 3h12a3 3 0 10-3-3',
};

export interface IconProps {
  name: IconName;
  className?: string;
}

/** Icono SVG del sistema. Hereda el color del texto (currentColor). */
export function Icon({ name, className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={clsx('h-5 w-5 shrink-0', className)}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
