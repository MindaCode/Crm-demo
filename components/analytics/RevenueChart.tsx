'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { formatMoney } from '@/lib/utils/formatters';
import type { PuntoIngresos } from '@/types';

/**
 * Tendencia de ingresos calculada del rango seleccionado:
 * por día (30d) o por semana (90/180d). Color de marca del tenant
 * y animación de dibujo al cambiar de rango.
 */
export function RevenueChart({
  data,
  descripcion,
}: {
  data: PuntoIngresos[];
  descripcion: string;
}) {
  const { config } = useTenantConfig();
  const simbolo = config.currency === 'PEN' ? 'S/' : '$';
  // Muestra ~8 etiquetas en el eje X sin apelotonarse
  const intervalo = Math.max(0, Math.ceil(data.length / 8) - 1);

  return (
    <Card title={`Tendencia de ingresos (${descripcion})`}>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-brand-primary)" stopOpacity={0.4} />
                <stop offset="100%" stopColor="var(--color-brand-primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis
              dataKey="etiqueta"
              tick={{ fontSize: 10, fill: 'var(--color-text-secondary)' }}
              interval={intervalo}
            />
            <YAxis
              tickFormatter={(v: number) => (v >= 1000 ? `${simbolo} ${(v / 1000).toFixed(1)}k` : `${simbolo} ${v}`)}
              tick={{ fontSize: 10, fill: 'var(--color-text-secondary)' }}
              width={52}
            />
            <Tooltip
              formatter={(v) => [formatMoney(Number(v ?? 0), config.currency), 'Ingresos']}
              contentStyle={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 10,
                fontSize: 12,
              }}
            />
            <Area
              type="monotone"
              dataKey="ingresos"
              stroke="var(--color-brand-primary)"
              strokeWidth={2.5}
              fill="url(#revenue-fill)"
              dot={false}
              activeDot={{ r: 4, fill: 'var(--color-brand-primary)' }}
              isAnimationActive
              animationDuration={900}
              animationEasing="ease-out"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
