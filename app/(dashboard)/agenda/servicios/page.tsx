'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table, type Column } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import { Icon } from '@/components/layout/Icons';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { formatMoney } from '@/lib/utils/formatters';
import { servicioSchema } from '@/lib/utils/validators';
import type { ServicioCatalogo } from '@/types';

/**
 * CRUD del catálogo de servicios (módulo agenda).
 * Crear, editar, activar/desactivar y eliminar (soft) servicios.
 */
export default function ServiciosPage() {
  const { config } = useTenantConfig();
  const { toast } = useToast();
  const [servicios, setServicios] = useState<ServicioCatalogo[]>([]);
  const [loading, setLoading] = useState(true);

  // Estado del modal de creación/edición
  const [editando, setEditando] = useState<ServicioCatalogo | null>(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [nombre, setNombre] = useState('');
  const [duracion, setDuracion] = useState('30');
  const [precio, setPrecio] = useState('0');
  const [descripcion, setDescripcion] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    const res = await fetch('/api/servicios', { cache: 'no-store' });
    if (res.ok) setServicios(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  /** Abre el modal en modo creación o edición. */
  function abrirModal(servicio?: ServicioCatalogo) {
    setEditando(servicio ?? null);
    setNombre(servicio?.nombre ?? '');
    setDuracion(String(servicio?.duracionMinutos ?? 30));
    setPrecio(String(servicio?.precioBase ?? 0));
    setDescripcion(servicio?.descripcion ?? '');
    setModalAbierto(true);
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const parsed = servicioSchema.safeParse({
      nombre,
      duracionMinutos: Number(duracion),
      precioBase: Number(precio),
      descripcion: descripcion || undefined,
    });
    if (!parsed.success) {
      toast(Object.values(parsed.error.flatten().fieldErrors)[0]?.[0] ?? 'Datos inválidos', 'error');
      return;
    }

    setGuardando(true);
    try {
      const url = editando ? `/api/servicios/${editando.id}` : '/api/servicios';
      const res = await fetch(url, {
        method: editando ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al guardar');
      toast(editando ? 'Servicio actualizado' : 'Servicio creado', 'success');
      setModalAbierto(false);
      await cargar();
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Error al guardar', 'error');
    } finally {
      setGuardando(false);
    }
  }

  /** Alterna el estado activo/inactivo del servicio. */
  async function toggleActivo(servicio: ServicioCatalogo) {
    const res = await fetch(`/api/servicios/${servicio.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activo: !servicio.activo }),
    });
    if (res.ok) {
      await cargar();
    } else {
      toast('No se pudo cambiar el estado', 'error');
    }
  }

  const columnas: Column<ServicioCatalogo>[] = [
    {
      key: 'nombre',
      header: 'Nombre',
      cell: (s) => <span className="font-medium text-content-primary">{s.nombre}</span>,
    },
    { key: 'duracion', header: 'Duración', cell: (s) => `${s.duracionMinutos} min` },
    {
      key: 'precio',
      header: 'Precio',
      className: 'text-right',
      cell: (s) => (
        <span className="font-semibold text-brand-primary">
          {formatMoney(s.precioBase, config.currency)}
        </span>
      ),
    },
    {
      key: 'estado',
      header: 'Estado',
      cell: (s) => (
        <button
          type="button"
          onClick={() => toggleActivo(s)}
          aria-pressed={s.activo}
          className={
            s.activo
              ? 'rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700'
              : 'rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium text-content-secondary'
          }
        >
          {s.activo ? 'Activo' : 'Inactivo'}
        </button>
      ),
    },
    {
      key: 'acciones',
      header: '',
      className: 'text-right',
      cell: (s) => (
        <Button size="sm" variant="ghost" onClick={() => abrirModal(s)}>
          <Icon name="edit" className="h-4 w-4" />
          Editar
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-content-primary">Catálogo de servicios</h1>
        <Button onClick={() => abrirModal()}>
          <Icon name="plus" className="h-4 w-4" />
          Nuevo servicio
        </Button>
      </div>

      <Table
        columns={columnas}
        rows={servicios}
        rowKey={(s) => s.id}
        loading={loading}
        emptyMessage="Aún no hay servicios en el catálogo"
      />

      <Modal
        open={modalAbierto}
        onClose={() => setModalAbierto(false)}
        title={editando ? 'Editar servicio' : 'Nuevo servicio'}
      >
        <form onSubmit={guardar} className="space-y-5">
          <Input label="Nombre *" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <div className="grid grid-cols-2 gap-5">
            <Input
              label="Duración (minutos) *"
              type="number"
              min="5"
              max="600"
              value={duracion}
              onChange={(e) => setDuracion(e.target.value)}
            />
            <Input
              label="Precio base *"
              type="number"
              min="0"
              step="0.01"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
            />
          </div>
          <Textarea
            label="Descripción"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalAbierto(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={guardando}>
              {editando ? 'Guardar cambios' : 'Crear servicio'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
