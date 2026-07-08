'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { ClientInsightCard } from '@/components/clientes/ClientInsightCard';
import { CustomerCard } from '@/components/clientes/CustomerCard';
import { CustomerForm } from '@/components/clientes/CustomerForm';
import { HistoryTimeline } from '@/components/clientes/HistoryTimeline';
import { NotesPanel } from '@/components/clientes/NotesPanel';
import { TagSelector } from '@/components/clientes/TagSelector';
import { RewardsPanel } from '@/components/fidelizacion/RewardsPanel';
import { RestaurantPanel } from '@/components/reservas/RestaurantPanel';
import { ServiceHistory } from '@/components/agenda/ServiceHistory';
import { useCliente } from '@/hooks/useClientes';
import { useModules } from '@/hooks/useModules';
import { FacturaModal } from '@/components/factura/FacturaModal';
import type { Tag } from '@/types';

/**
 * Perfil individual de cliente, organizado en paneles:
 * header, historial, notas, tags, fidelización y paneles de nicho
 * condicionados a los módulos activos del tenant.
 */
export default function PerfilClientePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const { isActive } = useModules();
  const { cliente, loading, error, refetch } = useCliente(params.id);

  const [editando, setEditando] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [factura, setFactura] = useState(false);

  /** Persiste el nuevo set de tags vía PATCH. */
  async function actualizarTags(tags: Tag[]) {
    const res = await fetch(`/api/clientes/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tagIds: tags.map((t) => t.id) }),
    });
    if (res.ok) {
      await refetch();
    } else {
      toast('No se pudieron actualizar los tags', 'error');
    }
  }

  /** Soft delete del cliente con confirmación. */
  async function eliminarCliente() {
    setEliminando(true);
    const res = await fetch(`/api/clientes/${params.id}`, { method: 'DELETE' });
    if (res.ok) {
      toast('Cliente eliminado', 'success');
      router.push('/clientes');
    } else {
      const body = await res.json();
      toast(body.error ?? 'No se pudo eliminar', 'error');
      setEliminando(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (error || !cliente) {
    return (
      <Card>
        <p className="text-sm text-content-secondary">{error ?? 'Cliente no encontrado'}</p>
        <Button variant="secondary" className="mt-3" onClick={() => router.push('/clientes')}>
          Volver a clientes
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Acciones */}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={() => setFactura(true)}>
          🧾 Generar boleta
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setEditando(true)}>
          Editar datos
        </Button>
        <Button variant="danger" size="sm" onClick={() => setConfirmarEliminar(true)}>
          Eliminar
        </Button>
      </div>

      {/* 1. Header con avatar, tags, puntos y LTV */}
      <CustomerCard cliente={cliente} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          {/* 2. Inteligencia: ritmo, riesgo y heatmap de visitas */}
          <ClientInsightCard clienteId={cliente.id} />

          {/* 3. Historial de visitas con infinite scroll */}
          <HistoryTimeline clienteId={cliente.id} onVisitaRegistrada={refetch} />

          {/* 5. Panel de tags */}
          <Card title="Tags del cliente">
            <TagSelector seleccionados={cliente.tags} onChange={(t) => void actualizarTags(t)} />
          </Card>
        </div>

        <div className="space-y-4">
          {/* 4. Notas del staff */}
          <NotesPanel clienteId={cliente.id} notas={cliente.notas} onNotaAgregada={refetch} />

          {/* Fidelización: canje de puntos e historial */}
          {isActive('fidelizacion') && (
            <RewardsPanel
              clienteId={cliente.id}
              puntosDisponibles={cliente.puntosAcumulados}
              canjes={cliente.canjes}
              onCanje={refetch}
            />
          )}

          {/* 6. Paneles condicionales por nicho */}
          {isActive('reservas') && (
            <RestaurantPanel
              clienteId={cliente.id}
              preferencia={cliente.preferencia}
              onSaved={refetch}
            />
          )}
          {isActive('agenda') && <ServiceHistory clienteId={cliente.id} />}
        </div>
      </div>

      {/* Factura / Boleta */}
      {factura && (
        <FacturaModal
          cliente={cliente}
          onClose={() => setFactura(false)}
        />
      )}

      {/* Modal de edición */}
      <Modal open={editando} onClose={() => setEditando(false)} title="Editar cliente" size="lg">
        <CustomerForm
          cliente={cliente}
          onSaved={() => {
            setEditando(false);
            void refetch();
          }}
        />
      </Modal>

      {/* Confirmación de eliminación */}
      <Modal
        open={confirmarEliminar}
        onClose={() => setConfirmarEliminar(false)}
        title="Eliminar cliente"
        size="sm"
      >
        <p className="text-sm text-content-secondary">
          El cliente <strong>{cliente.nombre}</strong> dejará de aparecer en listas y reportes.
          Esta acción se puede revertir desde la base de datos (soft delete).
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmarEliminar(false)}>
            Cancelar
          </Button>
          <Button variant="danger" loading={eliminando} onClick={eliminarCliente}>
            Eliminar
          </Button>
        </div>
      </Modal>
    </div>
  );
}
