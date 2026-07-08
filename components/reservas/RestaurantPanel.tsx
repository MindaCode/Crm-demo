'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import type { PreferenciaRestaurante } from '@/types';

/**
 * Panel de preferencias gastronómicas del cliente (módulo restaurante).
 * - Platos/bebidas favoritas: listas libres (chips).
 * - Alérgenos: multi-select con lista predefinida + entrada libre.
 * - Restricciones dietéticas: opciones predefinidas.
 */
export interface RestaurantPanelProps {
  clienteId: string;
  preferencia: PreferenciaRestaurante | null;
  onSaved: () => void;
  readonly?: boolean;
}

const ALERGENOS_COMUNES = [
  'Gluten', 'Lácteos', 'Huevo', 'Maní', 'Frutos secos',
  'Mariscos', 'Pescado', 'Soya', 'Ajonjolí',
];

const RESTRICCIONES = ['Vegano', 'Vegetariano', 'Sin gluten', 'Halal', 'Kosher', 'Otro'];

/** Editor de lista de chips con input para agregar items. */
function ChipListEditor({
  items,
  onChange,
  placeholder,
  color,
  disabled,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
  color: string;
  disabled?: boolean;
}) {
  const [nuevo, setNuevo] = useState('');

  function agregar() {
    const valor = nuevo.trim();
    if (!valor || items.includes(valor)) return;
    onChange([...items, valor]);
    setNuevo('');
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {items.length === 0 && <span className="text-xs text-content-secondary">—</span>}
        {items.map((item) => (
          <Badge key={item} color={color} onRemove={disabled ? undefined : () => onChange(items.filter((i) => i !== item))}>
            {item}
          </Badge>
        ))}
      </div>
      {!disabled && (
        <div className="flex gap-2">
          <Input
            placeholder={placeholder}
            value={nuevo}
            onChange={(e) => setNuevo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                agregar();
              }
            }}
          />
          <Button type="button" size="sm" variant="secondary" className="self-center" onClick={agregar}>
            Agregar
          </Button>
        </div>
      )}
    </div>
  );
}

export function RestaurantPanel({ clienteId, preferencia, onSaved, readonly = false }: RestaurantPanelProps) {
  const { toast } = useToast();
  const [platos, setPlatos] = useState<string[]>(preferencia?.platosFavoritos ?? []);
  const [bebidas, setBebidas] = useState<string[]>(preferencia?.bebidasFavoritas ?? []);
  const [alergenos, setAlergenos] = useState<string[]>(preferencia?.alergenos ?? []);
  const [restricciones, setRestricciones] = useState<string[]>(
    preferencia?.restriccionesDieteticas ?? []
  );
  const [guardando, setGuardando] = useState(false);

  function toggle(lista: string[], setLista: (v: string[]) => void, valor: string) {
    setLista(lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor]);
  }

  async function guardar() {
    setGuardando(true);
    try {
      const res = await fetch('/api/preferencias', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clienteId,
          platosFavoritos: platos,
          bebidasFavoritas: bebidas,
          alergenos,
          restriccionesDieteticas: restricciones,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al guardar');
      toast('Preferencias guardadas', 'success');
      onSaved();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error al guardar', 'error');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card title="Preferencias de restaurante">
      <div className="space-y-4">
        {/* Alerta visible de alérgenos para el staff de cocina */}
        {alergenos.length > 0 && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-400">
            ⚠ Alérgenos: {alergenos.join(', ')}
          </p>
        )}

        <div>
          <p className="mb-1 text-xs font-medium text-content-secondary">Platos favoritos</p>
          <ChipListEditor
            items={platos}
            onChange={setPlatos}
            placeholder="Ej. Lomo saltado"
            color="#10B981"
            disabled={readonly}
          />
        </div>

        <div>
          <p className="mb-1 text-xs font-medium text-content-secondary">Bebidas favoritas</p>
          <ChipListEditor
            items={bebidas}
            onChange={setBebidas}
            placeholder="Ej. Chicha morada"
            color="#0EA5E9"
            disabled={readonly}
          />
        </div>

        {/* Alérgenos: predefinidos + libres */}
        <div>
          <p className="mb-2 text-xs font-medium text-content-secondary">Alérgenos</p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {ALERGENOS_COMUNES.map((a) => {
              const activo = alergenos.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  disabled={readonly}
                  onClick={() => toggle(alergenos, setAlergenos, a)}
                  aria-pressed={activo}
                  className="rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors"
                  style={
                    activo
                      ? { backgroundColor: '#EF4444', borderColor: '#EF4444', color: '#fff' }
                      : { borderColor: '#EF4444', color: '#EF4444' }
                  }
                >
                  {a}
                </button>
              );
            })}
          </div>
          {/* Alérgenos libres (no presentes en la lista predefinida) */}
          <ChipListEditor
            items={alergenos.filter((a) => !ALERGENOS_COMUNES.includes(a))}
            onChange={(libres) =>
              setAlergenos([...alergenos.filter((a) => ALERGENOS_COMUNES.includes(a)), ...libres])
            }
            placeholder="Otro alérgeno..."
            color="#EF4444"
            disabled={readonly}
          />
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-content-secondary">Restricciones dietéticas</p>
          <div className="flex flex-wrap gap-1.5">
            {RESTRICCIONES.map((r) => {
              const activo = restricciones.includes(r);
              return (
                <button
                  key={r}
                  type="button"
                  disabled={readonly}
                  onClick={() => toggle(restricciones, setRestricciones, r)}
                  aria-pressed={activo}
                  className="rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors"
                  style={
                    activo
                      ? { backgroundColor: '#8B5CF6', borderColor: '#8B5CF6', color: '#fff' }
                      : { borderColor: '#8B5CF6', color: '#8B5CF6' }
                  }
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>

        {!readonly && (
          <div className="flex justify-end">
            <Button loading={guardando} onClick={guardar}>
              Guardar preferencias
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
