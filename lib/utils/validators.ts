import { z } from 'zod';

/**
 * Esquemas de validación Zod compartidos entre API Routes y formularios.
 * Mensajes de error en español para mostrarse directamente en la UI.
 */

const HORA_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const FECHA_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const COLOR_HEX_REGEX = /^#([0-9A-Fa-f]{6})$/;

/** Validación de creación/edición de cliente. */
export const clienteSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres'),
  telefono: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{5,19}$/, 'Teléfono inválido')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  email: z
    .string()
    .trim()
    .email('Email inválido')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  fechaNacimiento: z
    .string()
    .regex(FECHA_ISO_REGEX, 'Fecha inválida (YYYY-MM-DD)')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  tagIds: z.array(z.string().uuid()).optional(),
  metadata: z.record(z.unknown()).optional(),
});

/** Actualización parcial de cliente (PATCH). */
export const clientePatchSchema = clienteSchema.partial();

/** Validación de registro de visita/compra. */
export const visitaSchema = z.object({
  clienteId: z.string().uuid('Cliente inválido'),
  monto: z.coerce.number().min(0, 'El monto no puede ser negativo'),
  tipo: z.enum(['VISITA', 'COMPRA', 'SERVICIO']),
  notas: z.string().trim().max(500).optional(),
});

/** Validación de nota de staff. */
export const notaSchema = z.object({
  clienteId: z.string().uuid(),
  contenido: z.string().trim().min(1, 'La nota no puede estar vacía').max(2000),
});

/** Validación de tag. */
export const tagSchema = z.object({
  nombre: z.string().trim().min(2, 'Mínimo 2 caracteres').max(30),
  color: z.string().regex(COLOR_HEX_REGEX, 'Color hexadecimal inválido'),
  icono: z.string().trim().max(40).optional(),
});

/** Validación de promoción de marketing. */
export const promocionSchema = z.object({
  titulo: z.string().trim().min(3, 'Título demasiado corto').max(120),
  mensaje: z.string().trim().min(10, 'El mensaje debe tener al menos 10 caracteres').max(2000),
  tipo: z.enum(['EMAIL', 'SMS', 'WHATSAPP']),
  segmentoTags: z.array(z.string()).default([]),
});

/** Validación de configuración del sistema de recompensas. */
export const recompensaSchema = z.object({
  puntosPorCompra: z.coerce.number().min(0, 'Debe ser ≥ 0'),
  umbralCanje: z.coerce.number().int().min(1, 'Debe ser ≥ 1'),
  descripcionRecompensa: z.string().trim().min(3).max(200),
});

/** Validación de canje de puntos. */
export const canjeSchema = z.object({
  clienteId: z.string().uuid(),
  puntos: z.coerce.number().int().min(1, 'Debe canjear al menos 1 punto'),
  descripcion: z.string().trim().min(3).max(200),
});

/** Validación de reserva (módulo restaurante). */
export const reservaSchema = z.object({
  clienteId: z.string().uuid('Selecciona un cliente'),
  fecha: z.string().regex(FECHA_ISO_REGEX, 'Fecha inválida'),
  hora: z.string().regex(HORA_REGEX, 'Hora inválida (HH:mm)'),
  numPersonas: z.coerce.number().int().min(1, 'Mínimo 1 persona').max(50),
  mesaId: z.string().uuid().optional().nullable(),
  notasEspeciales: z.string().trim().max(500).optional(),
  estado: z.enum(['PENDIENTE', 'CONFIRMADA', 'CANCELADA', 'COMPLETADA']).optional(),
});

/** Validación de preferencias de restaurante. */
export const preferenciaSchema = z.object({
  clienteId: z.string().uuid(),
  platosFavoritos: z.array(z.string().trim().min(1)).default([]),
  bebidasFavoritas: z.array(z.string().trim().min(1)).default([]),
  alergenos: z.array(z.string().trim().min(1)).default([]),
  restriccionesDieteticas: z.array(z.string().trim().min(1)).default([]),
});

/** Validación de cita (módulo agenda). */
export const citaSchema = z
  .object({
    clienteId: z.string().uuid('Selecciona un cliente'),
    staffId: z.string().uuid('Selecciona un miembro del staff'),
    fecha: z.string().regex(FECHA_ISO_REGEX, 'Fecha inválida'),
    horaInicio: z.string().regex(HORA_REGEX, 'Hora inválida'),
    horaFin: z.string().regex(HORA_REGEX, 'Hora inválida'),
    servicioId: z.string().uuid().optional().nullable(),
    servicioNombre: z.string().trim().min(2),
    precio: z.coerce.number().min(0),
    notas: z.string().trim().max(500).optional(),
    estado: z.enum(['PENDIENTE', 'CONFIRMADA', 'CANCELADA', 'COMPLETADA']).optional(),
  })
  .refine((c) => c.horaInicio < c.horaFin, {
    message: 'La hora de fin debe ser posterior a la de inicio',
    path: ['horaFin'],
  });

/** Validación de servicio del catálogo. */
export const servicioSchema = z.object({
  nombre: z.string().trim().min(2, 'Mínimo 2 caracteres').max(120),
  duracionMinutos: z.coerce.number().int().min(5, 'Mínimo 5 minutos').max(600),
  precioBase: z.coerce.number().min(0),
  descripcion: z.string().trim().max(500).optional(),
  activo: z.boolean().optional(),
});

/** Validación de la configuración White-Label. */
export const tenantConfigSchema = z.object({
  brandName: z.string().trim().min(2, 'Mínimo 2 caracteres').max(60),
  logoUrl: z.string().url('URL inválida').nullable().optional(),
  primaryColor: z.string().regex(COLOR_HEX_REGEX, 'Color inválido'),
  secondaryColor: z.string().regex(COLOR_HEX_REGEX, 'Color inválido'),
  accentColor: z.string().regex(COLOR_HEX_REGEX, 'Color inválido'),
  sidebarBg: z.string().regex(COLOR_HEX_REGEX, 'Color inválido'),
  currency: z.enum(['PEN', 'USD']),
  activeModules: z.array(z.enum(['fidelizacion', 'marketing', 'reservas', 'agenda'])),
});

/** Validación del formulario de login. */
export const loginSchema = z.object({
  email: z.string().trim().email('Ingresa un email válido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
});
