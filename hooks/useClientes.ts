'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Cliente, ClienteDetalle, Paginated, Tag } from '@/types';

/**
 * Hooks de datos del módulo Clientes.
 * - useClientes: lista paginada con búsqueda, filtros por tags y orden.
 * - useCliente: detalle completo de un cliente con refetch.
 * - useTags: catálogo de tags con creación.
 */

export interface ClientesQuery {
  q: string;
  tagIds: string[];
  orderBy: 'nombre' | 'ltv' | 'puntos' | 'ultimaVisita' | 'createdAt';
  order: 'asc' | 'desc';
  page: number;
}

export function useClientes(query: ClientesQuery) {
  const [data, setData] = useState<Paginated<Cliente> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchClientes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        q: query.q,
        orderBy: query.orderBy,
        order: query.order,
        page: String(query.page),
        limit: '20',
      });
      if (query.tagIds.length > 0) params.set('tags', query.tagIds.join(','));

      const res = await fetch(`/api/clientes?${params}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Error al cargar clientes');
      setData(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.q, query.tagIds.join(','), query.orderBy, query.order, query.page]);

  useEffect(() => {
    void fetchClientes();
  }, [fetchClientes]);

  return { data, loading, error, refetch: fetchClientes };
}

export function useCliente(id: string) {
  const [cliente, setCliente] = useState<ClienteDetalle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCliente = useCallback(async () => {
    try {
      const res = await fetch(`/api/clientes/${id}`, { cache: 'no-store' });
      if (res.status === 404) throw new Error('Cliente no encontrado');
      if (!res.ok) throw new Error('Error al cargar el cliente');
      setCliente(await res.json());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchCliente();
  }, [fetchCliente]);

  return { cliente, loading, error, refetch: fetchCliente };
}

export function useTags() {
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTags = useCallback(async () => {
    const res = await fetch('/api/tags', { cache: 'no-store' });
    if (res.ok) setTags(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchTags();
  }, [fetchTags]);

  /** Crea un tag y refresca el catálogo. Lanza Error con mensaje legible. */
  const crearTag = useCallback(
    async (nombre: string, color: string): Promise<Tag> => {
      const res = await fetch('/api/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, color }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al crear el tag');
      await fetchTags();
      return body as Tag;
    },
    [fetchTags]
  );

  return { tags, loading, crearTag, refetch: fetchTags };
}
