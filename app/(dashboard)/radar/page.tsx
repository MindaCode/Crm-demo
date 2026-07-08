'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { Icon } from '@/components/layout/Icons';
import { useRadar } from '@/hooks/useInsights';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { formatMoney } from '@/lib/utils/formatters';
import type { CanalEnvio, InsightCliente, SegmentoCliente } from '@/types';

/**
 * Radar de clientes — el diferencial del producto.
 *
 * En lugar de la regla genérica "X días sin venir", el radar compara a
 * cada cliente contra SU PROPIA cadencia de visitas y prioriza a quién
 * contactar hoy, con el mensaje sugerido listo para enviar.
 */

const SEGMENTOS: Record<SegmentoCliente, { label: string; color: string; descripcion: string }> = {
  CAMPEON:    { label: 'Campeones',    color: '#f59e0b', descripcion: 'Vienen seguido y gastan más que el resto.' },
  LEAL:       { label: 'Leales',       color: '#10b981', descripcion: 'Mantienen su ritmo desde hace meses.' },
  PROMETEDOR: { label: 'Prometedores', color: '#0ea5e9', descripcion: 'Están agarrando ritmo de visita.' },
  NUEVO:      { label: 'Nuevos',       color: '#8b5cf6', descripcion: 'Llegaron hace poco: hay que fidelizarlos.' },
  OCASIONAL:  { label: 'Ocasionales',  color: '#64748b', descripcion: 'Todavía sin un patrón claro.' },
  EN_RIESGO:  { label: 'En riesgo',    color: '#f97316', descripcion: 'Rompieron su ritmo habitual de visita.' },
  DORMIDO:    { label: 'Dormidos',     color: '#ef4444', descripcion: 'Hace mucho que no vuelven.' },
};

function colorRiesgo(riesgo: number): string {
  if (riesgo >= 75) return '#ef4444';
  if (riesgo >= 45) return '#f97316';
  return '#f59e0b';
}

export default function RadarPage() {
  const { data, loading, error } = useRadar();
  const { config } = useTenantConfig();
  const { toast } = useToast();

  const [objetivo, setObjetivo] = useState<InsightCliente | null>(null);
  const [contactados, setContactados] = useState<Set<string>>(new Set());

  const horaGenerado = data
    ? new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' }).format(new Date(data.generadoEn))
    : null;

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-content-primary">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
              <Icon name="radar" />
            </span>
            Radar de clientes
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-content-secondary">
            Cada cliente se mide contra <strong>su propia cadencia de visitas</strong>, no contra una
            regla fija. Si alguien que venía cada 8 días lleva 20 sin aparecer, el radar lo detecta
            antes de que se pierda.
          </p>
        </div>
        {horaGenerado && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line/60 bg-surface px-3 py-1 text-[11px] text-content-secondary">
            <Icon name="clock" className="h-3.5 w-3.5" />
            Calculado a las {horaGenerado}
          </span>
        )}
      </div>

      {error && <Card><p className="text-sm text-red-500">{error}</p></Card>}

      {/* Distribución por segmento */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-content-secondary">
          Segmentos automáticos
        </h2>
        {loading || !data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {data.segmentos.map((s) => {
              const meta = SEGMENTOS[s.segmento];
              return (
                <div
                  key={s.segmento}
                  className="rounded-2xl border border-line/60 bg-surface p-3.5 shadow-[var(--shadow-sm)]"
                  style={{ borderTop: `3px solid ${meta.color}` }}
                >
                  <p className="text-[11px] font-semibold" style={{ color: meta.color }}>{meta.label}</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-content-primary">{s.total}</p>
                  <p className="mt-0.5 text-[11px] leading-tight text-content-secondary">{meta.descripcion}</p>
                  {s.ltvTotal > 0 && (
                    <p className="mt-1.5 text-[10px] font-medium text-content-secondary">
                      {formatMoney(s.ltvTotal, config.currency)} históricos
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Prioridades de contacto */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-content-secondary">
            A quién contactar hoy
          </h2>
          {data && data.pulso.ltvEnRiesgo > 0 && (
            <span className="text-[11px] text-content-secondary">
              {formatMoney(data.pulso.ltvEnRiesgo, config.currency)} de valor histórico en juego
            </span>
          )}
        </div>

        {loading || !data ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
          </div>
        ) : data.prioridades.length === 0 ? (
          <Card>
            <p className="text-sm text-content-secondary">
              🎉 Nadie en riesgo por ahora: todos tus clientes están dentro de su ritmo habitual.
            </p>
          </Card>
        ) : (
          <div className="space-y-2">
            {data.prioridades.map((p) => {
              const meta = SEGMENTOS[p.segmento];
              const enviado = contactados.has(p.clienteId);
              return (
                <div
                  key={p.clienteId}
                  className="flex flex-wrap items-center gap-3 rounded-2xl border border-line/60 bg-surface p-4 shadow-[var(--shadow-sm)] transition-shadow hover:shadow-[var(--shadow-md)] sm:flex-nowrap"
                >
                  <Avatar nombre={p.nombre} size="md" />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/clientes/${p.clienteId}`}
                        className="truncate text-sm font-semibold text-content-primary hover:text-brand-primary"
                      >
                        {p.nombre}
                      </Link>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: `${meta.color}1f`, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-content-secondary">{p.explicacion}</p>
                    {p.mejorMomento && (
                      <p className="mt-0.5 text-[11px] text-content-secondary">
                        <Icon name="clock" className="mr-1 inline h-3 w-3" />
                        Suele venir {p.mejorMomento} — buen momento para escribirle.
                      </p>
                    )}
                  </div>

                  {/* Medidor de riesgo */}
                  <div className="w-28 shrink-0">
                    <div className="mb-1 flex items-center justify-between text-[10px]">
                      <span className="text-content-secondary">Riesgo</span>
                      <span className="font-bold tabular-nums" style={{ color: colorRiesgo(p.riesgo) }}>
                        {p.riesgo}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${p.riesgo}%`, backgroundColor: colorRiesgo(p.riesgo) }}
                      />
                    </div>
                    <p className="mt-1 text-right text-[10px] tabular-nums text-content-secondary">
                      LTV {formatMoney(p.ltv, config.currency)}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant={enviado ? 'secondary' : 'primary'}
                    disabled={enviado}
                    onClick={() => setObjetivo(p)}
                    className="shrink-0"
                  >
                    {enviado ? '✓ Contactado' : (<><Icon name="send" className="h-3.5 w-3.5" /> Reactivar</>)}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Cumpleaños próximos */}
      {data && data.cumpleanos.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-content-secondary">
            Cumpleaños en los próximos 14 días
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {data.cumpleanos.map((c) => (
              <div
                key={c.clienteId}
                className="flex items-center gap-3 rounded-2xl border border-line/60 bg-surface p-3 shadow-[var(--shadow-sm)]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-accent/15 text-brand-accent">
                  <Icon name="cake" className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/clientes/${c.clienteId}`}
                    className="block truncate text-xs font-semibold text-content-primary hover:text-brand-primary"
                  >
                    {c.nombre}
                  </Link>
                  <p className="text-[11px] text-content-secondary">
                    {c.dias === 0 ? '¡Hoy!' : c.dias === 1 ? 'Mañana' : `En ${c.dias} días`}
                    {c.edad !== null && ` · cumple ${c.edad + (c.dias === 0 ? 0 : 1)}`}
                  </p>
                </div>
                {c.telefono && (
                  <a
                    href={`https://wa.me/${c.telefono.replace(/\D/g, '')}?text=${encodeURIComponent(
                      `¡Feliz cumpleaños, ${c.nombre.split(' ')[0]}! 🎂 De parte de todo el equipo de ${config.brandName}. Pásate esta semana: tenemos algo para ti.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg p-1.5 text-content-secondary transition-colors hover:bg-surface-muted hover:text-brand-primary"
                    title="Enviar saludo por WhatsApp"
                  >
                    <Icon name="send" className="h-4 w-4" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modal de reactivación */}
      {objetivo && (
        <ReactivarModal
          insight={objetivo}
          marca={config.brandName}
          onClose={() => setObjetivo(null)}
          onEnviado={(id) => {
            setContactados((prev) => new Set(prev).add(id));
            setObjetivo(null);
            toast('Mensaje de reactivación registrado ✓', 'success');
          }}
        />
      )}
    </div>
  );
}

/** Modal con el mensaje sugerido por el motor, editable antes de enviar. */
function ReactivarModal({
  insight,
  marca,
  onClose,
  onEnviado,
}: {
  insight: InsightCliente;
  marca: string;
  onClose: () => void;
  onEnviado: (clienteId: string) => void;
}) {
  const { toast } = useToast();
  const [mensaje, setMensaje] = useState('');
  const [canal, setCanal] = useState<CanalEnvio>('WHATSAPP');
  const [enviando, setEnviando] = useState(false);

  // El mensaje sugerido lo genera el motor en el servidor
  useEffect(() => {
    void fetch(`/api/insights?clienteId=${insight.clienteId}`, { cache: 'no-store' })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((detalle) => {
        if (detalle?.sugerenciaMensaje) setMensaje(detalle.sugerenciaMensaje);
      })
      .catch(() => undefined);
  }, [insight.clienteId]);

  async function enviar() {
    setEnviando(true);
    try {
      const res = await fetch('/api/insights/reactivar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clienteId: insight.clienteId, mensaje, canal }),
      });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error ?? 'No se pudo registrar el envío');
      }
      onEnviado(insight.clienteId);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error al enviar', 'error');
      setEnviando(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={`Reactivar a ${insight.nombre}`} size="md">
      <p className="text-xs text-content-secondary">{insight.explicacion}</p>

      <div className="mt-4 space-y-3">
        <Select
          label="Canal"
          value={canal}
          onChange={(v) => setCanal(v as CanalEnvio)}
          options={[
            { value: 'WHATSAPP', label: 'WhatsApp' },
            { value: 'SMS', label: 'SMS' },
            { value: 'EMAIL', label: 'Email' },
          ]}
        />
        <Textarea
          label="Mensaje (sugerido por el radar, edítalo si quieres)"
          rows={4}
          value={mensaje}
          onChange={(e) => setMensaje(e.target.value)}
          placeholder="Escribiendo sugerencia..."
        />
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button loading={enviando} disabled={mensaje.trim().length < 10} onClick={() => void enviar()}>
          <Icon name="send" className={clsx('h-4 w-4', enviando && 'hidden')} />
          Enviar y registrar
        </Button>
      </div>
    </Modal>
  );
}
