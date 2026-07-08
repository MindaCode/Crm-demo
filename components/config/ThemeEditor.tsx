'use client';

import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/Input';
import type { TenantConfig } from '@/types';

/**
 * Editor de colores de marca con preview live.
 * Cada cambio se propaga inmediatamente al ThemeProvider (el padre
 * llama a updateTheme), de modo que sidebar y botones reaccionan
 * en vivo sin guardar todavía.
 */
export interface ThemeEditorProps {
  config: TenantConfig;
  onChange: (partial: Partial<TenantConfig>) => void;
}

/** Campo de color con input nativo + valor hex editable. */
function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (color: string) => void;
}) {
  // Estado local: permite teclear valores intermedios; solo se
  // propagan al tema los hex completos válidos (#RRGGBB).
  const [texto, setTexto] = useState(value);

  useEffect(() => {
    setTexto(value);
  }, [value]);

  return (
    <div className="flex items-center gap-3">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="h-9 w-12 cursor-pointer rounded-md border border-line bg-surface p-0.5"
      />
      <div className="flex-1">
        <Input
          label={label}
          value={texto}
          onChange={(e) => {
            const v = e.target.value;
            setTexto(v);
            if (/^#[0-9A-Fa-f]{6}$/.test(v)) onChange(v);
          }}
        />
      </div>
    </div>
  );
}

export function ThemeEditor({ config, onChange }: ThemeEditorProps) {
  return (
    <div className="space-y-4">
      <ColorField
        label="Color primario"
        value={config.primaryColor}
        onChange={(c) => onChange({ primaryColor: c })}
      />
      <ColorField
        label="Color secundario"
        value={config.secondaryColor}
        onChange={(c) => onChange({ secondaryColor: c })}
      />
      <ColorField
        label="Color de acento"
        value={config.accentColor}
        onChange={(c) => onChange({ accentColor: c })}
      />
      <ColorField
        label="Fondo del sidebar"
        value={config.sidebarBg}
        onChange={(c) => onChange({ sidebarBg: c })}
      />

      {/* Preview en vivo de los colores aplicados */}
      <div className="rounded-lg border border-line p-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-content-secondary">
          Preview
        </p>
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-brand-primary px-3 py-1.5 text-xs font-medium text-white">
            Primario
          </span>
          <span className="rounded-md bg-brand-secondary px-3 py-1.5 text-xs font-medium text-white">
            Secundario
          </span>
          <span className="rounded-md bg-brand-accent px-3 py-1.5 text-xs font-medium text-white">
            Acento
          </span>
          <span className="rounded-md bg-sidebar-bg px-3 py-1.5 text-xs font-medium text-white">
            Sidebar
          </span>
        </div>
      </div>
    </div>
  );
}
