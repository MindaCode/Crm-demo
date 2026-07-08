import type { Config } from 'tailwindcss';

/**
 * Configuración de Tailwind para el sistema White-Label.
 *
 * Toda la paleta de marca apunta a variables CSS inyectadas en runtime
 * por el ThemeProvider (lib/theme/provider.tsx). Los componentes deben
 * usar EXCLUSIVAMENTE estas clases (bg-brand-primary, text-brand-accent,
 * bg-sidebar-bg...) — nunca colores Tailwind hardcodeados.
 */
const config: Config = {
  // Modo oscuro controlado por clase `.dark` en <html>
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
    './hooks/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        // Titulares y cifras (Space Grotesk); el cuerpo sigue en Inter
        display: ['var(--font-display)', 'var(--font-inter)', 'sans-serif'],
      },
      colors: {
        brand: {
          primary: 'var(--color-brand-primary)',
          secondary: 'var(--color-brand-secondary)',
          accent: 'var(--color-brand-accent)',
        },
        sidebar: {
          bg: 'var(--color-sidebar-bg)',
        },
        // Superficies y texto neutrales que reaccionan al modo oscuro
        surface: {
          DEFAULT: 'var(--color-surface)',
          muted: 'var(--color-surface-muted)',
        },
        content: {
          primary: 'var(--color-text-primary)',
          secondary: 'var(--color-text-secondary)',
        },
        line: 'var(--color-border)',
      },
      // Animación sutil para el PointsBadge al sumar puntos
      keyframes: {
        'points-pop': {
          '0%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.25)' },
          '100%': { transform: 'scale(1)' },
        },
        'fade-in-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'points-pop': 'points-pop 0.45s ease-in-out',
        'fade-in-up': 'fade-in-up 0.25s ease-out',
      },
    },
  },
  plugins: [],
};

export default config;
