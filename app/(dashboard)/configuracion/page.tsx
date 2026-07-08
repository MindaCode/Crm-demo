'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { LogoUploader } from '@/components/config/LogoUploader';
import { ThemeEditor } from '@/components/config/ThemeEditor';
import { ModuleToggle } from '@/components/config/ModuleToggle';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import type { Currency, TenantConfig } from '@/types';

/**
 * Panel de Configuración White-Label (solo ADMIN).
 * Todos los cambios se aplican en vivo vía ThemeProvider (preview);
 * "Guardar configuración" los persiste en tenant_config.
 */
export default function ConfiguracionPage() {
  const { config, updateConfig } = useTenantConfig();
  const { toast } = useToast();
  const [guardando, setGuardando] = useState(false);

  /** Aplica un cambio en vivo (preview inmediato en sidebar/UI). */
  function aplicar(partial: Partial<TenantConfig>) {
    updateConfig(partial);
  }

  /** Persiste la configuración completa en la base de datos. */
  async function guardar() {
    setGuardando(true);
    try {
      const res = await fetch('/api/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: config.brandName,
          logoUrl: config.logoUrl,
          primaryColor: config.primaryColor,
          secondaryColor: config.secondaryColor,
          accentColor: config.accentColor,
          sidebarBg: config.sidebarBg,
          currency: config.currency,
          activeModules: config.activeModules,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al guardar');
      // Sincroniza el ThemeProvider con lo persistido
      updateConfig(body as TenantConfig);
      toast('Configuración guardada', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error al guardar', 'error');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-content-primary">Configuración White-Label</h1>
        <Button loading={guardando} onClick={guardar}>
          Guardar configuración
        </Button>
      </div>

      {/* Identidad de marca */}
      <Card title="Identidad de marca">
        <div className="space-y-5">
          <LogoUploader
            logoUrl={config.logoUrl}
            onUploaded={(url) => aplicar({ logoUrl: url })}
          />
          <Input
            label="Nombre del negocio"
            value={config.brandName}
            onChange={(e) => aplicar({ brandName: e.target.value })}
            placeholder="Ej. Restaurante La Huerta"
          />
          <Select
            label="Moneda"
            value={config.currency}
            onChange={(v) => aplicar({ currency: v as Currency })}
            options={[
              { value: 'PEN', label: 'Soles (S/)' },
              { value: 'USD', label: 'Dólares (US$)' },
            ]}
          />
        </div>
      </Card>

      {/* Colores con preview live */}
      <Card title="Colores de marca">
        <ThemeEditor config={config} onChange={aplicar} />
      </Card>

      {/* Módulos activos */}
      <Card title="Módulos del producto">
        <p className="mb-2 text-xs text-content-secondary">
          Al desactivar un módulo, su enlace desaparece del menú al instante. Los datos no se
          eliminan: al reactivarlo, todo vuelve a estar disponible.
        </p>
        <ModuleToggle
          activeModules={config.activeModules}
          onChange={(mods) => aplicar({ activeModules: mods })}
        />
      </Card>

      <div className="flex justify-end">
        <Button loading={guardando} onClick={guardar}>
          Guardar configuración
        </Button>
      </div>
    </div>
  );
}
