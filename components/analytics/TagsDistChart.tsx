'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Card } from '@/components/ui/Card';
import type { TagDistribucion } from '@/types';

/**
 * Donut de segmentación calculado de los tags reales del negocio
 * (los colores son los de cada tag). "Sin etiqueta" agrupa al resto.
 */
export function TagsDistChart({ data }: { data: TagDistribucion[] }) {
  const total = data.reduce((s, d) => s + d.cantidad, 0);

  return (
    <Card title="Segmentación de clientes">
      <div className="flex items-center gap-6">
        {/* Donut */}
        <div className="h-52 w-52 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius="58%"
                outerRadius="80%"
                dataKey="cantidad"
                nameKey="nombre"
                strokeWidth={2}
                stroke="var(--color-surface)"
                isAnimationActive
                animationDuration={800}
                animationEasing="ease-out"
              >
                {data.map((entry) => (
                  <Cell key={entry.nombre} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v, name) => [`${Number(v)} clientes`, name]}
                contentStyle={{
                  backgroundColor: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Leyenda con porcentajes */}
        <div className="flex flex-1 flex-col gap-3">
          {data.map((d) => {
            const pct = total > 0 ? ((d.cantidad / total) * 100).toFixed(1) : '0.0';
            return (
              <div key={d.nombre} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: d.color }}
                  />
                  <span className="truncate text-sm text-content-primary">{d.nombre}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-semibold tabular-nums text-content-primary">
                    {d.cantidad.toLocaleString('es-PE')}
                  </span>
                  <span className="w-10 text-right text-xs tabular-nums text-content-secondary">{pct}%</span>
                </div>
              </div>
            );
          })}
          <div className="mt-1 border-t border-line/60 pt-2 flex justify-between text-xs text-content-secondary">
            <span>Total</span>
            <span className="font-semibold tabular-nums text-content-primary">{total.toLocaleString('es-PE')}</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
