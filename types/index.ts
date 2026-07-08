/**
 * Tipos TypeScript del dominio — Minda CRM White-Label.
 * Fuente única de verdad para el frontend. Reflejan el schema Prisma
 * pero usan tipos serializables (string para fechas/decimales) porque
 * viajan por JSON entre API Routes y componentes cliente.
 */

// ------------------------------------------------------------
// ENUMS (espejo de los enums de Prisma/PostgreSQL)
// ------------------------------------------------------------

export type Rol = 'ADMIN' | 'STAFF' | 'VIEWER';
export type TipoVisita = 'VISITA' | 'COMPRA' | 'SERVICIO';
export type CanalEnvio = 'EMAIL' | 'SMS' | 'WHATSAPP';
export type EstadoEnvio = 'PENDIENTE' | 'ENVIADO' | 'FALLIDO';
export type EstadoReserva = 'PENDIENTE' | 'CONFIRMADA' | 'CANCELADA' | 'COMPLETADA';
export type ZonaMesa = 'INTERIOR' | 'TERRAZA' | 'BARRA';
export type EstadoCita = 'PENDIENTE' | 'CONFIRMADA' | 'CANCELADA' | 'COMPLETADA';

/** Identificadores de los módulos activables del producto. */
export type ModuleId = 'fidelizacion' | 'marketing' | 'reservas' | 'agenda';

/** Monedas soportadas para el formateo de montos. */
export type Currency = 'PEN' | 'USD';

// ------------------------------------------------------------
// WHITE-LABEL
// ------------------------------------------------------------

/** Configuración de marca y módulos del tenant (tabla tenant_config). */
export interface TenantConfig {
  id: string;
  brandName: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  sidebarBg: string;
  currency: Currency;
  activeModules: ModuleId[];
}

// ------------------------------------------------------------
// USUARIOS
// ------------------------------------------------------------

/** Usuario staff del negocio. */
export interface User {
  id: string;
  email: string;
  nombre: string;
  role: Rol;
}

// ------------------------------------------------------------
// NÚCLEO CRM
// ------------------------------------------------------------

/** Etiqueta de segmentación con estilo visual. */
export interface Tag {
  id: string;
  nombre: string;
  color: string;
  icono: string | null;
}

/** Cliente final del negocio (fila de la lista). */
export interface Cliente {
  id: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  /** Fecha ISO (YYYY-MM-DD) o null. */
  fechaNacimiento: string | null;
  metadata: Record<string, unknown> | null;
  puntosAcumulados: number;
  /** LTV serializado como número (decimal en DB). */
  ltv: number;
  createdAt: string;
  tags: Tag[];
  /** Fecha ISO de la última visita registrada, si existe. */
  ultimaVisita: string | null;
}

/** Evento de historial del cliente. */
export interface Visita {
  id: string;
  clienteId: string;
  fecha: string;
  monto: number;
  notas: string | null;
  tipo: TipoVisita;
}

/** Nota del staff sobre un cliente. */
export interface NotaCliente {
  id: string;
  clienteId: string;
  contenido: string;
  createdAt: string;
  autor: Pick<User, 'id' | 'nombre'>;
}

/** Cliente con todas sus relaciones (vista de perfil). */
export interface ClienteDetalle extends Cliente {
  notas: NotaCliente[];
  canjes: CanjeRecompensa[];
  preferencia: PreferenciaRestaurante | null;
}

// ------------------------------------------------------------
// FIDELIZACIÓN
// ------------------------------------------------------------

/** Configuración del programa de puntos. */
export interface SistemaRecompensa {
  id: string;
  puntosPorCompra: number;
  umbralCanje: number;
  descripcionRecompensa: string;
  activo: boolean;
}

/** Registro de canje de puntos. */
export interface CanjeRecompensa {
  id: string;
  clienteId: string;
  puntosCanjeados: number;
  fecha: string;
  descripcion: string;
}

// ------------------------------------------------------------
// MARKETING
// ------------------------------------------------------------

/** Template de promoción/campaña. */
export interface Promocion {
  id: string;
  titulo: string;
  mensaje: string;
  tipo: CanalEnvio;
  segmentoTags: string[];
  createdAt: string;
  /** Total de envíos realizados (agregado por la API). */
  totalEnvios?: number;
}

/** Log de envío individual. */
export interface PromocionEnvio {
  id: string;
  promocionId: string;
  clienteId: string;
  enviadoEn: string;
  estado: EstadoEnvio;
}

// ------------------------------------------------------------
// MÓDULO RESTAURANTE
// ------------------------------------------------------------

/** Mesa física del restaurante. */
export interface Mesa {
  id: string;
  numero: number;
  capacidad: number;
  zona: ZonaMesa;
  disponible: boolean;
}

/** Reserva de mesa. */
export interface Reserva {
  id: string;
  clienteId: string;
  cliente: Pick<Cliente, 'id' | 'nombre' | 'telefono'>;
  /** Fecha ISO (YYYY-MM-DD). */
  fecha: string;
  /** Hora "HH:mm" en formato 24h. */
  hora: string;
  numPersonas: number;
  mesaId: string | null;
  mesa: Mesa | null;
  estado: EstadoReserva;
  notasEspeciales: string | null;
}

/** Preferencias gastronómicas del cliente. */
export interface PreferenciaRestaurante {
  id: string;
  clienteId: string;
  platosFavoritos: string[];
  bebidasFavoritas: string[];
  alergenos: string[];
  restriccionesDieteticas: string[];
}

// ------------------------------------------------------------
// MÓDULO AGENDA / SERVICIOS
// ------------------------------------------------------------

/** Servicio del catálogo. */
export interface ServicioCatalogo {
  id: string;
  nombre: string;
  duracionMinutos: number;
  precioBase: number;
  descripcion: string | null;
  activo: boolean;
}

/** Cita agendada. */
export interface Cita {
  id: string;
  clienteId: string;
  cliente: Pick<Cliente, 'id' | 'nombre'>;
  staffId: string;
  staff: Pick<User, 'id' | 'nombre'>;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  servicioId: string | null;
  servicioNombre: string;
  estado: EstadoCita;
  precio: number;
  notas: string | null;
}

// ------------------------------------------------------------
// ANALYTICS
// ------------------------------------------------------------

/** Punto del gráfico de retención mensual. */
export interface RetencionMes {
  /** Etiqueta legible del mes, ej. "Ene 2026". */
  mes: string;
  /** Clientes con 2 o más visitas en ese mes. */
  clientesRetenidos: number;
}

/** Celda del heatmap de afluencia. */
export interface AfluenciaCelda {
  /** Día de la semana 0 (domingo) a 6 (sábado). */
  dia: number;
  /** Franja horaria de 2 horas: 0 = 00–02h ... 11 = 22–24h. */
  franja: number;
  visitas: number;
}

/** Fila del top de clientes por LTV. */
export interface TopClienteLtv {
  id: string;
  nombre: string;
  ltv: number;
}

/** Respuesta completa del endpoint /api/analytics. */
export interface AnalyticsData {
  kpis: {
    clientesTotales: number;
    nuevosEsteMes: number;
    visitasHoy: number;
    ingresosDelMes: number;
    /** Ticket promedio de los últimos 30 días. */
    ticketPromedio: number;
    /** % de clientes activos del mes con 2+ visitas. */
    tasaRetencion: number;
  };
  /** Variaciones % reales vs periodo anterior (null si no hay base). */
  tendencias: {
    ingresos: number | null;
    nuevos: number | null;
    visitas: number | null;
    ticket: number | null;
  };
  /** Métricas del programa de lealtad calculadas de datos reales. */
  lealtad: {
    conPuntos: number;
    canjeadosMes: number;
    listosParaCanje: number;
    promedioPuntos: number;
  };
  retencion: RetencionMes[];
  afluencia: AfluenciaCelda[];
  topLtv: TopClienteLtv[];
  /** Ingresos por día (rango 30d) o por semana (90/180d). */
  ingresosSerie: PuntoIngresos[];
  /** Altas y clientes activos por mes (6 meses; 12 si el rango es 180d). */
  crecimientoSerie: PuntoCrecimiento[];
  /** Distribución real de clientes por tag (incluye "Sin etiqueta"). */
  tagsDist: TagDistribucion[];
}

/** Punto de la serie de ingresos del dashboard. */
export interface PuntoIngresos {
  etiqueta: string;
  ingresos: number;
}

/** Punto del gráfico de crecimiento mensual. */
export interface PuntoCrecimiento {
  mes: string;
  /** Clientes dados de alta en el mes. */
  nuevos: number;
  /** Clientes con al menos una visita en el mes. */
  activos: number;
}

/** Porción del donut de segmentación por tags. */
export interface TagDistribucion {
  nombre: string;
  cantidad: number;
  color: string;
}

// ------------------------------------------------------------
// INTELIGENCIA DE CLIENTES (Radar)
// ------------------------------------------------------------

/** Segmento RFM automático calculado por el motor de insights. */
export type SegmentoCliente =
  | 'CAMPEON'
  | 'LEAL'
  | 'PROMETEDOR'
  | 'NUEVO'
  | 'EN_RIESGO'
  | 'DORMIDO'
  | 'OCASIONAL';

/** Lectura de comportamiento de un cliente individual. */
export interface InsightCliente {
  clienteId: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  segmento: SegmentoCliente;
  totalVisitas: number;
  ltv: number;
  /** Cada cuántos días suele venir (mediana personal), o null si no hay patrón. */
  cadenciaDias: number | null;
  /** Días transcurridos desde su última visita. */
  diasSinVenir: number | null;
  /** Probabilidad de fuga 0–100 según su propia cadencia. */
  riesgo: number;
  /** Mejor momento para contactarlo, ej. "los viernes por la noche". */
  mejorMomento: string | null;
  /** Explicación en lenguaje natural de por qué está en este segmento. */
  explicacion: string;
}

/** Cumpleaños dentro de los próximos días. */
export interface CumpleProximo {
  clienteId: string;
  nombre: string;
  telefono: string | null;
  fecha: string;
  dias: number;
  edad: number | null;
}

/** Estado del negocio HOY (franja superior del dashboard). */
export interface PulsoHoy {
  visitasHoy: number;
  reservasHoy: number;
  proximaReserva: string | null;
  citasHoy: number;
  proximaCita: string | null;
  clientesEnRiesgo: number;
  /** Valor histórico (LTV) que está en juego en los clientes en riesgo. */
  ltvEnRiesgo: number;
}

/** Respuesta de GET /api/insights. */
export interface RadarData {
  generadoEn: string;
  segmentos: { segmento: SegmentoCliente; total: number; ltvTotal: number }[];
  /** Clientes que conviene contactar ya, ordenados por prioridad. */
  prioridades: InsightCliente[];
  cumpleanos: CumpleProximo[];
  pulso: PulsoHoy;
  /** Lectura semanal del negocio en frases (calculada, no inventada). */
  narrativa: string[];
}

/** Respuesta de GET /api/insights?clienteId= (perfil individual). */
export interface InsightClienteDetalle extends InsightCliente {
  /** Fechas ISO de todas sus visitas (para el heatmap del perfil). */
  fechasVisitas: string[];
  /** Mensaje sugerido de reactivación/contacto según su segmento. */
  sugerenciaMensaje: string;
}

// ------------------------------------------------------------
// ASISTENTE (copiloto del negocio)
// ------------------------------------------------------------

/**
 * Acción ejecutable propuesta por el asistente. El panel de chat la
 * ejecuta contra los endpoints existentes del CRM (con su gate demo/DB),
 * de modo que el asistente nunca muta datos directamente.
 */
export type AccionAsistente =
  | { tipo: 'link'; etiqueta: string; href: string }
  | {
      tipo: 'reactivar';
      etiqueta: string;
      envios: { clienteId: string; nombre: string; mensaje: string; canal: CanalEnvio }[];
    }
  | {
      tipo: 'campana';
      etiqueta: string;
      payload: { titulo: string; mensaje: string; tipo: CanalEnvio; segmentoTags: string[] };
    };

/** Respuesta de POST /api/asistente. */
export interface RespuestaAsistente {
  /** Texto en markdown-lite: **negritas**, saltos de línea y viñetas "• ". */
  respuesta: string;
  acciones?: AccionAsistente[];
  /** Sugerencias de siguiente pregunta (chips bajo la respuesta). */
  sugerencias?: string[];
}

// ------------------------------------------------------------
// API GENÉRICOS
// ------------------------------------------------------------

/** Envoltorio estándar de respuesta paginada de las API Routes. */
export interface Paginated<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Envoltorio estándar de error de las API Routes. */
export interface ApiError {
  error: string;
  detalles?: unknown;
}
