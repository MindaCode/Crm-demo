import type { Currency } from '@/types';

/**
 * Utilidades de formateo compartidas por toda la aplicación.
 * Locale es-PE por defecto (mercado primario de Minda Code).
 */

/**
 * Formatea un monto en la moneda del tenant.
 * @example formatMoney(1500.5, 'PEN') → "S/ 1,500.50"
 */
export function formatMoney(monto: number, currency: Currency = 'PEN'): string {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(monto);
}

/** Formatea una fecha ISO a "12 jun 2026". */
export function formatDate(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('es-PE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

/** Formatea una fecha ISO a "12 jun 2026, 14:30". */
export function formatDateTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('es-PE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

/** Devuelve la fecha en formato ISO corto YYYY-MM-DD (siempre UTC). */
export function toISODate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Calcula la edad en años a partir de una fecha de nacimiento ISO.
 * @returns null si la fecha es inválida.
 */
export function calcularEdad(fechaNacimiento: string): number | null {
  const nacimiento = new Date(fechaNacimiento);
  if (isNaN(nacimiento.getTime())) return null;
  const hoy = new Date();
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const m = hoy.getMonth() - nacimiento.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nacimiento.getDate())) edad--;
  return edad;
}

/**
 * Días que faltan para el próximo cumpleaños (0 = hoy).
 * Usado para la alerta de cumpleaños próximo (≤ 7 días).
 */
export function diasParaCumple(fechaNacimiento: string): number | null {
  const nacimiento = new Date(fechaNacimiento + 'T00:00:00');
  if (isNaN(nacimiento.getTime())) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const cumple = new Date(hoy.getFullYear(), nacimiento.getMonth(), nacimiento.getDate());
  if (cumple < hoy) cumple.setFullYear(hoy.getFullYear() + 1);
  return Math.round((cumple.getTime() - hoy.getTime()) / 86_400_000);
}

/**
 * Obtiene las iniciales de un nombre (máx. 2 letras) para el Avatar.
 * @example getIniciales("María Pérez") → "MP"
 */
export function getIniciales(nombre: string): string {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}

/**
 * Color determinístico a partir del hash de un string.
 * Usado por Avatar para colorear iniciales de forma estable.
 */
export function colorPorHash(texto: string): string {
  const paleta = [
    '#6366f1', '#8b5cf6', '#06b6d4', '#10b981',
    '#3b82f6', '#a855f7', '#14b8a6', '#0ea5e9',
  ];
  let hash = 0;
  for (let i = 0; i < texto.length; i++) {
    hash = (hash * 31 + texto.charCodeAt(i)) >>> 0;
  }
  // El módulo garantiza índice válido dentro de la paleta
  return paleta[hash % paleta.length] as string;
}

/**
 * Resuelve variables dinámicas de un mensaje de marketing.
 * Variables soportadas: {{nombre}}, {{puntos}}.
 */
export function resolverVariables(
  mensaje: string,
  datos: { nombre: string; puntos: number }
): string {
  return mensaje
    .replaceAll('{{nombre}}', datos.nombre)
    .replaceAll('{{puntos}}', String(datos.puntos));
}

/** Genera y descarga un CSV en el navegador a partir de filas tabulares. */
export function descargarCsv(nombreArchivo: string, filas: Record<string, unknown>[]): void {
  if (filas.length === 0) return;
  const cabeceras = Object.keys(filas[0] as object);
  const escapar = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const lineas = [
    cabeceras.map(escapar).join(','),
    ...filas.map((f) => cabeceras.map((c) => escapar(f[c])).join(',')),
  ];
  // BOM UTF-8 para que Excel abra acentos correctamente
  const blob = new Blob(['﻿' + lineas.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  a.click();
  URL.revokeObjectURL(url);
}
