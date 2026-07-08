'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Table, type Column } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import { PromotionForm } from '@/components/fidelizacion/PromotionForm';
import { formatDate } from '@/lib/utils/formatters';
import type { Promocion } from '@/types';

/**
 * Módulo de Marketing: creador de promociones + historial de campañas
 * con acción de envío (despachada por el sender desacoplado).
 */
export default function MarketingPage() {
  const { toast } = useToast();
  const [promociones, setPromociones] = useState<Promocion[]>([]);
  const [loading, setLoading] = useState(true);
  const [enviandoId, setEnviandoId] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const res = await fetch('/api/promociones', { cache: 'no-store' });
    if (res.ok) setPromociones(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  /** Despacha la campaña a su segmento. */
  async function enviar(promocion: Promocion) {
    setEnviandoId(promocion.id);
    try {
      const res = await fetch(`/api/promociones/${promocion.id}/enviar`, { method: 'POST' });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al enviar');
      toast(`Campaña enviada: ${body.enviados} ok, ${body.fallidos} fallidos`, 'success');
      await cargar();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error al enviar', 'error');
    } finally {
      setEnviandoId(null);
    }
  }

  const columnas: Column<Promocion>[] = [
    {
      key: 'titulo',
      header: 'Nombre',
      cell: (p) => <span className="font-medium text-content-primary">{p.titulo}</span>,
    },
    { key: 'fecha', header: 'Fecha', cell: (p) => formatDate(p.createdAt) },
    {
      key: 'canal',
      header: 'Canal',
      cell: (p) => (
        <Badge color={p.tipo === 'WHATSAPP' ? '#10B981' : p.tipo === 'EMAIL' ? '#6366F1' : '#F59E0B'}>
          {p.tipo}
        </Badge>
      ),
    },
    {
      key: 'segmento',
      header: 'Segmento',
      cell: (p) => (p.segmentoTags.length > 0 ? p.segmentoTags.join(', ') : 'Todos'),
    },
    {
      key: 'envios',
      header: 'Destinatarios',
      cell: (p) => p.totalEnvios ?? 0,
    },
    {
      key: 'estado',
      header: 'Estado',
      cell: (p) =>
        (p.totalEnvios ?? 0) > 0 ? (
          <span className="text-xs font-medium text-emerald-600">Enviada</span>
        ) : (
          <span className="text-xs text-content-secondary">Borrador</span>
        ),
    },
    {
      key: 'acciones',
      header: '',
      className: 'text-right',
      cell: (p) => (
        <Button
          size="sm"
          variant="secondary"
          loading={enviandoId === p.id}
          onClick={() => enviar(p)}
        >
          {(p.totalEnvios ?? 0) > 0 ? 'Reenviar' : 'Enviar'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-content-primary">Marketing</h1>

      <PromotionForm onCreated={() => void cargar()} />

      <h2 className="pt-2 text-sm font-semibold text-content-primary">Historial de campañas</h2>
      <Table
        columns={columnas}
        rows={promociones}
        rowKey={(p) => p.id}
        loading={loading}
        emptyMessage="Aún no has creado promociones"
      />
    </div>
  );
}
