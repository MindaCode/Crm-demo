'use client';

import { useMemo } from 'react';
import { Card } from '@/components/ui/Card';
import type { AfluenciaCelda } from '@/types';

/**
 * Heatmap de afluencia: grilla SVG 7 (días) × 12 (franjas de 2 horas).
 * La intensidad usa el color de marca con opacidad proporcional al
 * máximo de visitas de la grilla.
 */

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const FRANJAS = Array.from({ length: 12 }, (_, i) => `${String(i * 2).padStart(2, '0')}h`);

const CELDA = 26;
const GAP = 3;
const MARGEN_IZQ = 36;
const MARGEN_SUP = 18;

export function PeakHoursChart({ data }: { data: AfluenciaCelda[] }) {
  // Matriz [dia][franja] → visitas, y máximo para normalizar opacidad
  const { matriz, maximo } = useMemo(() => {
    const m: number[][] = Array.from({ length: 7 }, () => Array(12).fill(0) as number[]);
    let max = 0;
    for (const celda of data) {
      if (celda.dia >= 0 && celda.dia < 7 && celda.franja >= 0 && celda.franja < 12) {
        m[celda.dia]![celda.franja] = celda.visitas;
        if (celda.visitas > max) max = celda.visitas;
      }
    }
    return { matriz: m, maximo: max };
  }, [data]);

  const ancho = MARGEN_IZQ + 12 * (CELDA + GAP);
  const alto = MARGEN_SUP + 7 * (CELDA + GAP);

  return (
    <Card title="Días y horas de mayor afluencia">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${ancho} ${alto}`}
          width={ancho}
          height={alto}
          role="img"
          aria-label="Mapa de calor de visitas por día y hora"
        >
          {/* Etiquetas de franjas horarias (eje X) */}
          {FRANJAS.map((franja, x) => (
            <text
              key={franja}
              x={MARGEN_IZQ + x * (CELDA + GAP) + CELDA / 2}
              y={12}
              textAnchor="middle"
              fontSize={9}
              fill="var(--color-text-secondary)"
            >
              {franja}
            </text>
          ))}

          {/* Filas por día con etiqueta (eje Y) y celdas */}
          {DIAS.map((dia, y) => (
            <g key={dia}>
              <text
                x={MARGEN_IZQ - 6}
                y={MARGEN_SUP + y * (CELDA + GAP) + CELDA / 2 + 3}
                textAnchor="end"
                fontSize={9}
                fill="var(--color-text-secondary)"
              >
                {dia}
              </text>
              {FRANJAS.map((_, x) => {
                const visitas = matriz[y]![x]!;
                // Opacidad mínima 0.06 para que la grilla sea visible
                const opacidad = maximo === 0 ? 0.06 : 0.06 + (visitas / maximo) * 0.94;
                return (
                  <rect
                    key={x}
                    x={MARGEN_IZQ + x * (CELDA + GAP)}
                    y={MARGEN_SUP + y * (CELDA + GAP)}
                    width={CELDA}
                    height={CELDA}
                    rx={4}
                    fill="var(--color-brand-primary)"
                    fillOpacity={opacidad}
                    // Al cambiar de rango, la intensidad transiciona suavemente
                    style={{ transition: 'fill-opacity 700ms ease' }}
                  >
                    <title>{`${dia} ${FRANJAS[x]}–${(x * 2 + 2) % 24}h: ${visitas} visitas`}</title>
                  </rect>
                );
              })}
            </g>
          ))}
        </svg>
      </div>
      <p className="mt-2 text-[11px] text-content-secondary">
        Intensidad proporcional al número de visitas registradas en el rango seleccionado.
      </p>
    </Card>
  );
}
