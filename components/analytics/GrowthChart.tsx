'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/Card';
import type { PuntoCrecimiento } from '@/types';

/**
 * Crecimiento mensual calculado de los datos: altas del mes vs.
 * clientes con al menos una visita. 6 meses (rangos 30/90d) o
 * 12 meses (180d), con animación al cambiar de rango.
 */
export function GrowthChart({ data }: { data: PuntoCrecimiento[] }) {
  const barSize = data.length > 6 ? 14 : 22;

  return (
    <Card title={`Crecimiento mensual de clientes (${data.length} meses)`}>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
            <XAxis
              dataKey="mes"
              tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
            />
            <YAxis
              tick={{ fontSize: 10, fill: 'var(--color-text-secondary)' }}
              width={42}
              allowDecimals={false}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-border)', fillOpacity: 0.25 }}
              contentStyle={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 10,
                fontSize: 12,
              }}
            />
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
            />
            <Bar
              dataKey="activos"
              name="Clientes activos"
              fill="var(--color-brand-primary)"
              fillOpacity={0.22}
              radius={[4, 4, 0, 0]}
              barSize={barSize}
              isAnimationActive
              animationDuration={800}
              animationEasing="ease-out"
            />
            <Bar
              dataKey="nuevos"
              name="Nuevos en el mes"
              fill="var(--color-brand-primary)"
              radius={[4, 4, 0, 0]}
              barSize={barSize}
              isAnimationActive
              animationDuration={800}
              animationBegin={150}
              animationEasing="ease-out"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
