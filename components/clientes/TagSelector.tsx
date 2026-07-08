'use client';

import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useTags } from '@/hooks/useClientes';
import type { Tag } from '@/types';

/**
 * Selector de tags con autocompletado.
 * - Muestra los tags asignados como badges removibles.
 * - Input con sugerencias filtradas del catálogo.
 * - "Crear tag" abre un modal con nombre + color.
 */
export interface TagSelectorProps {
  /** Tags actualmente asignados. */
  seleccionados: Tag[];
  /** Notifica el nuevo set completo de tags. */
  onChange: (tags: Tag[]) => void;
  disabled?: boolean;
}

const COLORES_SUGERIDOS = [
  '#6366F1', '#0EA5E9', '#10B981', '#F59E0B',
  '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6',
];

export function TagSelector({ seleccionados, onChange, disabled = false }: TagSelectorProps) {
  const { tags, crearTag } = useTags();
  const { toast } = useToast();
  const [filtro, setFiltro] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoColor, setNuevoColor] = useState<string>(COLORES_SUGERIDOS[0]!);
  const [creando, setCreando] = useState(false);

  // Sugerencias: tags del catálogo no asignados que coinciden con el filtro
  const sugerencias = useMemo(() => {
    const asignados = new Set(seleccionados.map((t) => t.id));
    const q = filtro.trim().toLowerCase();
    return tags
      .filter((t) => !asignados.has(t.id))
      .filter((t) => !q || t.nombre.toLowerCase().includes(q))
      .slice(0, 6);
  }, [tags, seleccionados, filtro]);

  function agregar(tag: Tag) {
    onChange([...seleccionados, tag]);
    setFiltro('');
  }

  function quitar(tagId: string) {
    onChange(seleccionados.filter((t) => t.id !== tagId));
  }

  async function onCrearTag() {
    setCreando(true);
    try {
      const tag = await crearTag(nuevoNombre.trim(), nuevoColor);
      agregar(tag);
      setModalAbierto(false);
      setNuevoNombre('');
      toast(`Tag "${tag.nombre}" creado`, 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error al crear el tag', 'error');
    } finally {
      setCreando(false);
    }
  }

  return (
    <div>
      {/* Tags asignados */}
      <div className="mb-2 flex flex-wrap gap-1.5">
        {seleccionados.length === 0 && (
          <span className="text-xs text-content-secondary">Sin tags asignados</span>
        )}
        {seleccionados.map((tag) => (
          <Badge key={tag.id} color={tag.color} onRemove={disabled ? undefined : () => quitar(tag.id)}>
            {tag.nombre}
          </Badge>
        ))}
      </div>

      {!disabled && (
        <div className="relative">
          <Input
            placeholder="Buscar tag para agregar..."
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          />
          {/* Dropdown de sugerencias */}
          {filtro.trim() !== '' && (
            <div className="absolute z-20 mt-1 w-full rounded-lg border border-line bg-surface p-1 shadow-lg">
              {sugerencias.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => agregar(tag)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-muted"
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tag.color }} />
                  {tag.nombre}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setNuevoNombre(filtro.trim());
                  setModalAbierto(true);
                }}
                className="w-full rounded-md px-2 py-1.5 text-left text-sm font-medium text-brand-primary hover:bg-surface-muted"
              >
                + Crear tag “{filtro.trim()}”
              </button>
            </div>
          )}
        </div>
      )}

      {/* Modal de creación de tag */}
      <Modal open={modalAbierto} onClose={() => setModalAbierto(false)} title="Crear tag nuevo" size="sm">
        <div className="space-y-4">
          <Input
            label="Nombre"
            value={nuevoNombre}
            onChange={(e) => setNuevoNombre(e.target.value)}
            placeholder="Ej. VIP, Frecuente..."
          />
          <div>
            <p className="mb-2 text-xs font-medium text-content-secondary">Color</p>
            <div className="flex gap-2">
              {COLORES_SUGERIDOS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  onClick={() => setNuevoColor(c)}
                  className="h-7 w-7 rounded-full border-2"
                  style={{
                    backgroundColor: c,
                    borderColor: nuevoColor === c ? 'var(--color-text-primary)' : 'transparent',
                  }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalAbierto(false)}>
              Cancelar
            </Button>
            <Button loading={creando} disabled={nuevoNombre.trim().length < 2} onClick={onCrearTag}>
              Crear tag
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
