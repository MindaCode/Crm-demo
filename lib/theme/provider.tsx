'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { TenantConfig } from '@/types';

/**
 * ThemeProvider dinámico White-Label.
 *
 * 1. Recibe la configuración inicial del tenant (cargada en el server
 *    layout para evitar "flash" de colores por defecto) o la obtiene
 *    de /api/config si no se proporcionó.
 * 2. Inyecta las variables CSS de marca en :root.
 * 3. Expone useTheme() con { config, updateTheme, refresh }.
 */

/** Valores por defecto mientras carga la configuración real. */
const DEFAULT_CONFIG: TenantConfig = {
  id: '',
  brandName: 'Minda CRM',
  logoUrl: null,
  primaryColor: '#0f766e',
  secondaryColor: '#134e4a',
  accentColor: '#f59e0b',
  sidebarBg: '#0c1210',
  currency: 'PEN',
  activeModules: ['fidelizacion', 'marketing'],
};

interface ThemeContextValue {
  /** Configuración White-Label vigente. */
  config: TenantConfig;
  /** ¿Sigue cargando la configuración inicial? */
  loading: boolean;
  /**
   * Aplica cambios de tema en memoria y CSS al instante (preview live).
   * NO persiste: la persistencia la hace el panel de configuración
   * vía PATCH /api/config y luego llama a updateTheme con la respuesta.
   */
  updateTheme: (partial: Partial<TenantConfig>) => void;
  /** Vuelve a leer la configuración desde la API. */
  refresh: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Inyecta las variables CSS de marca en el elemento raíz del documento. */
function aplicarVariablesCss(config: TenantConfig): void {
  const root = document.documentElement;
  root.style.setProperty('--color-brand-primary', config.primaryColor);
  root.style.setProperty('--color-brand-secondary', config.secondaryColor);
  root.style.setProperty('--color-brand-accent', config.accentColor);
  root.style.setProperty('--color-sidebar-bg', config.sidebarBg);
}

export function ThemeProvider({
  children,
  initialConfig,
}: {
  children: ReactNode;
  /** Config precargada en el servidor (opcional, evita un fetch). */
  initialConfig?: TenantConfig;
}) {
  const [config, setConfig] = useState<TenantConfig>(initialConfig ?? DEFAULT_CONFIG);
  const [loading, setLoading] = useState(!initialConfig);

  /** Lee la configuración del tenant desde la API. */
  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/config', { cache: 'no-store' });
      if (!res.ok) return;
      const data: TenantConfig = await res.json();
      setConfig(data);
    } finally {
      setLoading(false);
    }
  }, []);

  // Carga inicial solo si el server no proporcionó la config.
  useEffect(() => {
    if (!initialConfig) void refresh();
  }, [initialConfig, refresh]);

  // Cada cambio de config re-inyecta las variables CSS y el título.
  useEffect(() => {
    aplicarVariablesCss(config);
    document.title = config.brandName;
  }, [config]);

  const updateTheme = useCallback((partial: Partial<TenantConfig>) => {
    setConfig((prev) => ({ ...prev, ...partial }));
  }, []);

  return (
    <ThemeContext.Provider value={{ config, loading, updateTheme, refresh }}>
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * Hook de acceso al tema White-Label.
 * @throws Error si se usa fuera del ThemeProvider.
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme debe usarse dentro de <ThemeProvider>');
  }
  return ctx;
}
