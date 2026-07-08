'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Table, type Column } from '@/components/ui/Table';
import { Input } from '@/components/ui/Input';
import { Icon } from '@/components/layout/Icons';
import { useClientes, useTags, type ClientesQuery } from '@/hooks/useClientes';
import { useDebounce } from '@/hooks/useDebounce';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { descargarCsv, formatDate, formatMoney } from '@/lib/utils/formatters';
import type { Cliente } from '@/types';

/**
 * Lista de clientes: tabla paginada (20/página) con búsqueda en tiempo
 * real (debounce 300 ms), filtros multi-select por tags, ordenamiento
 * por columna y exportación a CSV.
 */
export default function ClientesPage() {
  const router = useRouter();
  const { config } = useTenantConfig();
  const { tags } = useTags();

  const [busqueda, setBusqueda] = useState('');
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [orderBy, setOrderBy] = useState<ClientesQuery['orderBy']>('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const q = useDebounce(busqueda, 300);

  const query = useMemo<ClientesQuery>(
    () => ({ q, tagIds, orderBy, order, page }),
    [q, tagIds, orderBy, order, page]
  );
  const { data, loading } = useClientes(query);

  /** Alterna un tag del filtro multi-select y resetea la página. */
  function toggleTag(id: string) {
    setTagIds((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
    setPage(1);
  }

  /** Ordena por columna: repetir clic invierte la dirección. */
  function onSort(key: string) {
    const k = key as ClientesQuery['orderBy'];
    if (orderBy === k) {
      setOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setOrderBy(k);
      setOrder('desc');
    }
    setPage(1);
  }

  /** Exporta la página visible a CSV. */
  function exportarCsv() {
    if (!data) return;
    descargarCsv(
      `clientes-${new Date().toISOString().slice(0, 10)}.csv`,
      data.data.map((c) => ({
        Nombre: c.nombre,
        Teléfono: c.telefono ?? '',
        Email: c.email ?? '',
        Tags: c.tags.map((t) => t.nombre).join(' | '),
        Puntos: c.puntosAcumulados,
        LTV: c.ltv,
        'Última visita': c.ultimaVisita ? formatDate(c.ultimaVisita) : '',
      }))
    );
  }

  const columnas: Column<Cliente>[] = [
    {
      key: 'nombre',
      header: 'Nombre',
      sortable: true,
      cell: (c) => <span className="font-medium text-content-primary">{c.nombre}</span>,
    },
    { key: 'telefono', header: 'Teléfono', cell: (c) => c.telefono ?? '—' },
    {
      key: 'tags',
      header: 'Tags',
      cell: (c) => (
        <span className="flex flex-wrap gap-1">
          {c.tags.map((t) => (
            <Badge key={t.id} color={t.color}>
              {t.nombre}
            </Badge>
          ))}
        </span>
      ),
    },
    { key: 'puntos', header: 'Puntos', sortable: true, cell: (c) => c.puntosAcumulados },
    {
      key: 'ltv',
      header: 'LTV',
      sortable: true,
      className: 'text-right',
      cell: (c) => (
        <span className="font-semibold text-brand-primary">
          {formatMoney(c.ltv, config.currency)}
        </span>
      ),
    },
    {
      key: 'ultimaVisita',
      header: 'Última visita',
      sortable: true,
      cell: (c) => (c.ultimaVisita ? formatDate(c.ultimaVisita) : '—'),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-content-primary">Clientes</h1>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={exportarCsv} disabled={!data || data.data.length === 0}>
            <Icon name="download" className="h-4 w-4" />
            Exportar CSV
          </Button>
          <Link href="/clientes/nuevo">
            <Button>
              <Icon name="plus" className="h-4 w-4" />
              Nuevo cliente
            </Button>
          </Link>
        </div>
      </div>

      {/* Búsqueda + filtros por tag */}
      <div className="space-y-3">
        <div className="max-w-md">
          <Input
            placeholder="Buscar por nombre, email o teléfono..."
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value);
              setPage(1);
            }}
            iconLeft={<Icon name="search" className="h-4 w-4" />}
          />
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-content-secondary">Filtrar por tag:</span>
            {tags.map((tag) => {
              const activo = tagIds.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(tag.id)}
                  aria-pressed={activo}
                  className="rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors"
                  style={
                    activo
                      ? { backgroundColor: tag.color, borderColor: tag.color, color: '#fff' }
                      : { borderColor: tag.color, color: tag.color }
                  }
                >
                  {tag.nombre}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <Table
        columns={columnas}
        rows={data?.data ?? []}
        rowKey={(c) => c.id}
        loading={loading}
        sortBy={orderBy}
        sortDir={order}
        onSort={onSort}
        onRowClick={(c) => router.push(`/clientes/${c.id}`)}
        emptyMessage="No se encontraron clientes con esos criterios"
      />

      {/* Paginación */}
      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-content-secondary">
            {data.total} clientes · página {data.page} de {data.totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Anterior
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Siguiente
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
