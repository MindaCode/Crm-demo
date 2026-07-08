'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { formatMoney } from '@/lib/utils/formatters';
import type { Cliente, Currency } from '@/types';

// ---------------------------------------------------------------------------
// Tipos internos
// ---------------------------------------------------------------------------

interface LineaItem {
  id: number;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
}

interface FacturaModalProps {
  cliente: Pick<Cliente, 'id' | 'nombre' | 'telefono' | 'email'>;
  brandName?: string;
  currency?: Currency;
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function generarNumero(): string {
  const ts = Date.now().toString().slice(-6);
  return `B-${new Date().getFullYear()}-${ts}`;
}

const IGV_TASA = 0.18;

// ---------------------------------------------------------------------------
// Componente
// ---------------------------------------------------------------------------

export function FacturaModal({
  cliente,
  brandName = 'CRM Fable',
  currency = 'PEN',
  onClose,
}: FacturaModalProps) {
  const [lineas, setLineas] = useState<LineaItem[]>([
    { id: 1, descripcion: '', cantidad: 1, precioUnitario: 0 },
  ]);
  const [incluirIgv, setIncluirIgv] = useState(false);
  const [nota, setNota] = useState('');
  const [numeroDoc] = useState(generarNumero);

  // ── Cálculos ──────────────────────────────────────────────────────────────

  const subtotal = lineas.reduce((s, l) => s + l.cantidad * l.precioUnitario, 0);
  const igv = incluirIgv ? subtotal * IGV_TASA : 0;
  const total = subtotal + igv;

  // ── Mutaciones de líneas ──────────────────────────────────────────────────

  function actualizarLinea(id: number, campo: keyof LineaItem, valor: string | number) {
    setLineas((prev) =>
      prev.map((l) => (l.id === id ? { ...l, [campo]: valor } : l))
    );
  }

  function agregarLinea() {
    setLineas((prev) => [
      ...prev,
      { id: Date.now(), descripcion: '', cantidad: 1, precioUnitario: 0 },
    ]);
  }

  function eliminarLinea(id: number) {
    setLineas((prev) => prev.filter((l) => l.id !== id));
  }

  // ── Imprimir ──────────────────────────────────────────────────────────────

  function imprimir() {
    const lineasFiltradas = lineas.filter((l) => l.descripcion.trim());

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <title>Boleta ${numeroDoc}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 13px; color: #111; padding: 40px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 16px; margin-bottom: 20px; }
    .brand { font-size: 22px; font-weight: 700; }
    .sub { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #555; margin-top: 4px; }
    .meta { text-align: right; font-size: 12px; line-height: 1.8; }
    .cliente { background: #f8f8f8; border: 1px solid #ddd; border-radius: 6px; padding: 12px 16px; margin-bottom: 20px; line-height: 1.7; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th { border-bottom: 2px solid #111; padding: 8px 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #555; font-weight: 600; }
    td { padding: 8px 6px; border-bottom: 1px solid #eee; }
    .right { text-align: right; }
    .totales { margin-left: auto; width: 240px; border-top: 2px solid #111; padding-top: 10px; }
    .total-row { display: flex; justify-content: space-between; padding: 4px 0; color: #444; }
    .total-final { font-weight: 700; font-size: 15px; color: #111; border-top: 1px solid #ccc; margin-top: 6px; padding-top: 6px; }
    .nota { margin-top: 24px; font-size: 12px; color: #555; border-top: 1px dashed #ccc; padding-top: 12px; font-style: italic; }
    .pie { margin-top: 40px; text-align: center; font-size: 11px; color: #999; border-top: 1px solid #eee; padding-top: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">${brandName}</div>
      <div class="sub">COMPROBANTE DE VENTA</div>
    </div>
    <div class="meta">
      <div><strong>N°</strong> ${numeroDoc}</div>
      <div><strong>Fecha:</strong> ${new Date().toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
    </div>
  </div>
  <div class="cliente">
    <div><strong>Cliente:</strong> ${cliente.nombre}</div>
    ${cliente.email ? `<div><strong>Email:</strong> ${cliente.email}</div>` : ''}
    ${cliente.telefono ? `<div><strong>Teléfono:</strong> ${cliente.telefono}</div>` : ''}
  </div>
  <table>
    <thead><tr>
      <th>Descripción</th>
      <th class="right">Cant.</th>
      <th class="right">P. Unit.</th>
      <th class="right">Subtotal</th>
    </tr></thead>
    <tbody>
      ${lineasFiltradas.map((l) => `
        <tr>
          <td>${l.descripcion}</td>
          <td class="right">${l.cantidad}</td>
          <td class="right">${l.precioUnitario.toFixed(2)}</td>
          <td class="right">${(l.cantidad * l.precioUnitario).toFixed(2)}</td>
        </tr>`).join('')}
    </tbody>
  </table>
  <div class="totales">
    <div class="total-row"><span>Subtotal</span><span>${subtotal.toFixed(2)}</span></div>
    ${incluirIgv ? `<div class="total-row"><span>IGV (18%)</span><span>${igv.toFixed(2)}</span></div>` : ''}
    <div class="total-row total-final"><span>TOTAL</span><span>${total.toFixed(2)}</span></div>
  </div>
  ${nota ? `<div class="nota">${nota}</div>` : ''}
  <div class="pie">Documento generado por ${brandName}</div>
  <script>setTimeout(function(){ window.print(); }, 250);</script>
</body>
</html>`;

    const ventana = window.open('', '_blank', 'width=800,height=600');
    if (!ventana) {
      alert('Permite ventanas emergentes para imprimir');
      return;
    }
    ventana.document.write(html);
    ventana.document.close();
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Overlay — sólo visible en pantalla */}
      <div
        className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <div className="w-full max-w-3xl rounded-xl bg-surface shadow-2xl">
          {/* Encabezado del modal */}
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <h2 className="text-base font-semibold text-content-primary">
              Nueva boleta / factura
            </h2>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={onClose}>
                Cancelar
              </Button>
              <Button variant="secondary" size="sm" onClick={imprimir}>
                🖨 Imprimir
              </Button>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Configuración rápida */}
            <div className="flex items-center gap-4 text-sm">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="accent-brand-primary"
                  checked={incluirIgv}
                  onChange={(e) => setIncluirIgv(e.target.checked)}
                />
                <span className="text-content-secondary">Incluir IGV (18%)</span>
              </label>
            </div>

            {/* Tabla de líneas */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-content-secondary">
                    <th className="pb-2 font-medium w-full">Descripción</th>
                    <th className="pb-2 font-medium text-right min-w-[70px]">Cant.</th>
                    <th className="pb-2 font-medium text-right min-w-[100px]">P. Unit.</th>
                    <th className="pb-2 font-medium text-right min-w-[100px]">Subtotal</th>
                    <th className="pb-2 w-8 no-print" />
                  </tr>
                </thead>
                <tbody>
                  {lineas.map((l) => (
                    <tr key={l.id} className="border-b border-line/50">
                      <td className="py-2 pr-2">
                        <input
                          className="w-full rounded border border-line bg-surface px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary"
                          placeholder="Servicio o producto"
                          value={l.descripcion}
                          onChange={(e) => actualizarLinea(l.id, 'descripcion', e.target.value)}
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          min={1}
                          className="w-16 rounded border border-line bg-surface px-2 py-1 text-sm text-right focus:outline-none focus:ring-1 focus:ring-brand-primary"
                          value={l.cantidad}
                          onChange={(e) =>
                            actualizarLinea(l.id, 'cantidad', Math.max(1, Number(e.target.value)))
                          }
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          className="w-24 rounded border border-line bg-surface px-2 py-1 text-sm text-right focus:outline-none focus:ring-1 focus:ring-brand-primary"
                          value={l.precioUnitario}
                          onChange={(e) =>
                            actualizarLinea(l.id, 'precioUnitario', Number(e.target.value))
                          }
                        />
                      </td>
                      <td className="py-2 text-right font-medium text-content-primary">
                        {formatMoney(l.cantidad * l.precioUnitario, currency)}
                      </td>
                      <td className="py-2 pl-2 no-print">
                        <button
                          type="button"
                          aria-label="Eliminar línea"
                          className="text-content-secondary hover:text-red-500"
                          onClick={() => eliminarLinea(l.id)}
                          disabled={lineas.length === 1}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Agregar línea */}
            <button
              type="button"
              onClick={agregarLinea}
              className="no-print text-sm text-brand-primary hover:underline"
            >
              + Agregar línea
            </button>

            {/* Nota opcional */}
            <div>
              <label className="block text-xs font-medium text-content-secondary mb-1">
                Nota (opcional)
              </label>
              <textarea
                rows={2}
                className="w-full rounded border border-line bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary resize-none"
                placeholder="Ej. Gracias por su visita."
                value={nota}
                onChange={(e) => setNota(e.target.value)}
              />
            </div>

            {/* Totales */}
            <div className="ml-auto w-64 space-y-1 text-sm">
              <div className="flex justify-between text-content-secondary">
                <span>Subtotal</span>
                <span>{formatMoney(subtotal, currency)}</span>
              </div>
              {incluirIgv && (
                <div className="flex justify-between text-content-secondary">
                  <span>IGV (18%)</span>
                  <span>{formatMoney(igv, currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-1 font-semibold text-content-primary">
                <span>Total</span>
                <span>{formatMoney(total, currency)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
