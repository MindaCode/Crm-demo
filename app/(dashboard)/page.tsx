'use client';

import { useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon, type IconName } from '@/components/layout/Icons';
import { RetentionChart } from '@/components/analytics/RetentionChart';
import { PeakHoursChart } from '@/components/analytics/PeakHoursChart';
import { LTVChart } from '@/components/analytics/LTVChart';
import { RevenueChart } from '@/components/analytics/RevenueChart';
import { GrowthChart } from '@/components/analytics/GrowthChart';
import { TagsDistChart } from '@/components/analytics/TagsDistChart';
import { useAnalytics, type AnalyticsRange } from '@/hooks/useAnalytics';
import { useRadar } from '@/hooks/useInsights';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { formatMoney } from '@/lib/utils/formatters';

const RANGOS: { valor: AnalyticsRange; etiqueta: string }[] = [
  { valor: '30d', etiqueta: '30 días' },
  { valor: '90d', etiqueta: '90 días' },
  { valor: '180d', etiqueta: '180 días' },
];

/** Saludo según la hora local del negocio. */
function saludo(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function KpiCard({
  titulo, valor, icono, tendencia, tendenciaLabel, destacado = false, color = 'var(--color-brand-primary)',
}: {
  titulo: string; valor: string; icono: IconName;
  tendencia?: number | null; tendenciaLabel?: string; destacado?: boolean; color?: string;
}) {
  return (
    <Card variant={destacado ? 'highlighted' : 'default'}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-content-secondary">{titulo}</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-tight text-content-primary">{valor}</p>
          {tendencia !== null && tendencia !== undefined ? (
            <p className={clsx('mt-1 flex items-center gap-1 text-[11px] font-medium',
              tendencia >= 0 ? 'text-emerald-500' : 'text-red-400')}>
              <span>{tendencia >= 0 ? '↑' : '↓'} {Math.abs(tendencia)}%</span>
              {tendenciaLabel && <span className="font-normal text-content-secondary">{tendenciaLabel}</span>}
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-content-secondary">—</p>
          )}
        </div>
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`, color }}
        >
          <Icon name={icono} />
        </span>
      </div>
    </Card>
  );
}

function PulsoChip({ icono, valor, label, detalle }: { icono: IconName; valor: string; label: string; detalle?: string | null }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2 backdrop-blur-sm">
      <Icon name={icono} className="h-4 w-4 text-white/70" />
      <div className="min-w-0">
        <p className="text-sm font-bold leading-none text-white tabular-nums">
          {valor} <span className="text-[11px] font-medium text-white/70">{label}</span>
        </p>
        {detalle && <p className="mt-0.5 truncate text-[10px] leading-none text-white/60">{detalle}</p>}
      </div>
    </div>
  );
}

function MiniMetric({ label, valor, sub, color }: { label: string; valor: string; sub: string; color: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-line/60 bg-surface p-4 shadow-[var(--shadow-sm)]">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
        <p className="text-xs font-medium text-content-secondary">{label}</p>
      </div>
      <p className="text-xl font-bold tabular-nums tracking-tight text-content-primary">{valor}</p>
      <p className="text-xs text-content-secondary">{sub}</p>
    </div>
  );
}

export default function DashboardPage() {
  const { config } = useTenantConfig();
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const { data, loading, error } = useAnalytics(range);
  const { data: radar } = useRadar();

  const fechaLarga = new Intl.DateTimeFormat('es-PE', {
    weekday: 'long', day: 'numeric', month: 'long',
  }).format(new Date());

  return (
    <div className="space-y-6">

      {/* Banda de bienvenida con el pulso de HOY (datos vivos, no decoración) */}
      <div
        className="relative overflow-hidden rounded-2xl p-5 text-white sm:p-6"
        style={{ background: `linear-gradient(130deg, var(--color-brand-primary), var(--color-brand-secondary) 75%)` }}
      >
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium capitalize text-white/60">{fechaLarga}</p>
            <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
              {saludo()} — así va {config.brandName} hoy
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {radar ? (
              <>
                <PulsoChip icono="users" valor={String(radar.pulso.visitasHoy)} label="visitas hoy" />
                <PulsoChip icono="calendar-check" valor={String(radar.pulso.reservasHoy)} label="reservas" detalle={radar.pulso.proximaReserva} />
                <PulsoChip icono="calendar-clock" valor={String(radar.pulso.citasHoy)} label="citas" detalle={radar.pulso.proximaCita} />
                {radar.cumpleanos.filter((c) => c.dias <= 7).length > 0 && (
                  <PulsoChip icono="cake" valor={String(radar.cumpleanos.filter((c) => c.dias <= 7).length)} label="cumpleaños esta semana" />
                )}
              </>
            ) : (
              <div className="h-9 w-64 animate-pulse rounded-xl bg-white/10" />
            )}
          </div>
        </div>
        {/* Textura sutil de puntos (nada de burbujas genéricas) */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.15]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
            maskImage: 'linear-gradient(115deg, transparent 35%, black 90%)',
            WebkitMaskImage: 'linear-gradient(115deg, transparent 35%, black 90%)',
          }}
        />
      </div>

      {/* Cabecera + selector de rango */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-content-primary">Dashboard</h1>
          <p className="mt-0.5 text-xs text-content-secondary">Todos los indicadores se calculan de tus datos — nada es decorativo</p>
        </div>
        <div className="flex gap-1 rounded-full border border-line/60 bg-surface p-1 shadow-[var(--shadow-xs)]">
          {RANGOS.map((r) => (
            <button key={r.valor} type="button" onClick={() => setRange(r.valor)} aria-pressed={range === r.valor}
              className={clsx('rounded-full px-4 py-1.5 text-xs font-medium transition-all duration-150',
                range === r.valor
                  ? 'bg-brand-primary text-white shadow-[var(--shadow-sm)]'
                  : 'text-content-secondary hover:text-content-primary')}>
              {r.etiqueta}
            </button>
          ))}
        </div>
      </div>

      {error && <Card><p className="text-sm text-red-500">{error}</p></Card>}

      {/* KPIs principales — con tendencias reales vs periodo anterior */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-content-secondary">Métricas principales</h2>
        {loading || !data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <KpiCard titulo="Clientes totales" valor={data.kpis.clientesTotales.toLocaleString('es-PE')} icono="users" tendencia={data.tendencias.nuevos} tendenciaLabel="nuevos vs mes ant." />
            <KpiCard titulo="Nuevos este mes" valor={data.kpis.nuevosEsteMes.toLocaleString('es-PE')} icono="plus" tendencia={data.tendencias.nuevos} tendenciaLabel="vs mes ant." color="#8b5cf6" />
            <KpiCard titulo="Visitas hoy" valor={data.kpis.visitasHoy.toLocaleString('es-PE')} icono="calendar-check" tendencia={data.tendencias.visitas} tendenciaLabel={`vs ${new Intl.DateTimeFormat('es-PE', { weekday: 'long' }).format(new Date())} pasado`} color="#0ea5e9" />
            <KpiCard titulo="Ingresos del mes" valor={formatMoney(data.kpis.ingresosDelMes, config.currency)} icono="trend-up" tendencia={data.tendencias.ingresos} tendenciaLabel="vs mes ant." destacado />
            <KpiCard titulo="Ticket promedio" valor={formatMoney(data.kpis.ticketPromedio, config.currency)} icono="sparkles" tendencia={data.tendencias.ticket} tendenciaLabel="vs mes ant." color="#10b981" />
            <KpiCard titulo="Tasa retención" valor={`${data.kpis.tasaRetencion} %`} icono="users" tendencia={null} tendenciaLabel="clientes que repiten en 30d" color="var(--color-brand-accent)" />
          </div>
        )}
      </section>

      {/* Lectura de la semana + Radar */}
      {radar && (radar.narrativa.length > 0 || radar.prioridades.length > 0) && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {radar.narrativa.length > 0 && (
            <Card>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold tracking-tight text-content-primary">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary">
                  <Icon name="sparkles" className="h-4 w-4" />
                </span>
                Lectura de la semana
              </h3>
              <ul className="space-y-2.5">
                {radar.narrativa.map((frase, i) => (
                  <li key={i} className="flex gap-2.5 text-xs leading-relaxed text-content-primary">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-accent" />
                    {frase}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-content-primary">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-500/10 text-orange-500">
                  <Icon name="radar" className="h-4 w-4" />
                </span>
                Radar: clientes enfriándose
              </h3>
              <Link href="/radar" className="text-xs font-medium text-brand-primary hover:underline">
                Ver radar completo →
              </Link>
            </div>
            {radar.prioridades.length === 0 ? (
              <p className="text-xs text-content-secondary">Nadie fuera de su ritmo habitual esta semana 🎉</p>
            ) : (
              <ul className="divide-y divide-line/50">
                {radar.prioridades.slice(0, 4).map((p) => (
                  <li key={p.clienteId} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <Link href={`/clientes/${p.clienteId}`} className="block truncate text-xs font-semibold text-content-primary hover:text-brand-primary">
                        {p.nombre}
                      </Link>
                      <p className="truncate text-[11px] text-content-secondary">{p.explicacion}</p>
                    </div>
                    <span className={clsx('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums',
                      p.riesgo >= 75 ? 'bg-red-500/10 text-red-500' : 'bg-orange-500/10 text-orange-500')}>
                      {p.riesgo}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      )}

      {/* Tendencia de ingresos — granularidad según el rango elegido */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-content-secondary">Ingresos</h2>
        {loading || !data ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          // key={range} remonta el gráfico → la animación de dibujo se
          // reproduce completa cada vez que cambia el rango
          <RevenueChart
            key={range}
            data={data.ingresosSerie}
            descripcion={
              range === '30d' ? 'últimos 30 días, por día'
              : range === '90d' ? 'últimas 13 semanas'
              : 'últimas 26 semanas'
            }
          />
        )}
      </section>

      {/* Crecimiento + Retención */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-content-secondary">Crecimiento & Retención</h2>
        {loading || !data ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Skeleton className="h-72 w-full" /><Skeleton className="h-72 w-full" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <GrowthChart key={range} data={data.crecimientoSerie} />
            <RetentionChart key={`ret-${range}`} data={data.retencion} />
          </div>
        )}
      </section>

      {/* Segmentación + LTV */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-content-secondary">Segmentación & Valor de cliente</h2>
        {loading || !data ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Skeleton className="h-72 w-full" /><Skeleton className="h-72 w-full" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <TagsDistChart data={data.tagsDist} /><LTVChart data={data.topLtv} />
          </div>
        )}
      </section>

      {/* Afluencia horaria */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-content-secondary">Afluencia horaria</h2>
        {loading || !data ? <Skeleton className="h-56 w-full" /> : <PeakHoursChart data={data.afluencia} />}
      </section>

      {/* Programa de lealtad — calculado, no inventado */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-content-secondary">Programa de lealtad</h2>
        {loading || !data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MiniMetric label="Clientes con puntos" valor={data.lealtad.conPuntos.toLocaleString('es-PE')} sub={`${data.kpis.clientesTotales ? Math.round((data.lealtad.conPuntos / data.kpis.clientesTotales) * 100) : 0}% del total`} color="var(--color-brand-primary)" />
            <MiniMetric label="Puntos canjeados" valor={data.lealtad.canjeadosMes.toLocaleString('es-PE')} sub="últimos 30 días" color="#10b981" />
            <MiniMetric label="Listos para canjear" valor={data.lealtad.listosParaCanje.toLocaleString('es-PE')} sub="superan el umbral del programa" color="var(--color-brand-accent)" />
            <MiniMetric label="Promedio por cliente" valor={`${data.lealtad.promedioPuntos.toLocaleString('es-PE')} pts`} sub="media de puntos activos" color="#8b5cf6" />
          </div>
        )}
      </section>

    </div>
  );
}
