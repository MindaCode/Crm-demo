import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@/styles/globals.css';
import { Inter, Space_Grotesk } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

// Tipografía display para titulares y cifras: le da carácter propio
// al producto frente al Inter-en-todo de los dashboards genéricos.
const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

/**
 * Layout raíz de la aplicación.
 * El título por defecto se sobreescribe en runtime por el ThemeProvider
 * con el nombre de marca del tenant (White-Label).
 */
export const metadata: Metadata = {
  title: 'Minda CRM',
  description: 'CRM Modular White-Label por Minda Code',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className={inter.className}>{children}</body>
    </html>
  );
}
