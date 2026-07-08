'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { formatMoney } from '@/lib/utils/formatters';
import type { TopClienteLtv } from '@/types';

/**
 * Top 10 clientes por LTV: BarChart horizontal de Recharts
 * con montos formateados en la moneda del tenant (PEN/USD).
 */
export function LTVChart({ data }: { data: TopClienteLtv[] }) {
  const { config } = useTenantConfig();

  return (
    <Card title="Top 10 clientes por LTV">
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" horizontal={false} />
            <XAxis
              type="number"
              tickFormatter={(v: number) => formatMoney(v, config.currency)}
              tick={{ fontSize: 10, fill: 'var(--color-text-secondary)' }}
            />
            <YAxis
              type="category"
              dataKey="nombre"
              width={110}
              tick={{ fontSize: 11, fill: 'var(--color-text-primary)' }}
            />
            <Tooltip
              formatter={(value) => [formatMoney(Number(value ?? 0), config.currency), 'LTV']}
              contentStyle={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Bar
              dataKey="ltv"
              fill="var(--color-brand-primary)"
              radius={[0, 6, 6, 0]}
              barSize={18}
              isAnimationActive
              animationDuration={800}
              animationEasing="ease-out"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
