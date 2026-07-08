import { randomUUID } from 'crypto';
import {
  construirEstadoDemo,
  fechaLocalISO,
  type CitaDemo,
  type ClienteDemo,
  type EstadoDemo,
  type ReservaDemo,
} from './seed';
import { horaAMinutos, VENTANA_RESERVA_MIN } from '@/lib/reservas/disponibilidad';
import { mesesPorRango, serieCrecimiento, serieIngresos, serieRetencion } from '@/lib/analytics/series';
import type {
  AnalyticsData,
  CanalEnvio,
  Cita,
  Cliente,
  ClienteDetalle,
  EstadoCita,
  EstadoReserva,
  Mesa,
  NotaCliente,
  Paginated,
  PreferenciaRestaurante,
  Promocion,
  Reserva,
  ServicioCatalogo,
  Tag,
  TenantConfig,
  TipoVisita,
  User,
  Visita,
} from '@/types';

/**
 * Store demo en memoria — espejo funcional de la capa Prisma.
 *
 * Cuando el gate (lib/demo/mode.ts) decide que no hay base de datos,
 * TODAS las API Routes operan contra este módulo: las lecturas devuelven
 * el dataset sembrado y las mutaciones (crear cliente, registrar visita,
 * canjear puntos, reservar mesa, agendar cita, enviar campaña...) alteran
 * el estado en memoria, de modo que la demo se comporta como el producto
 * real durante toda la sesión del servidor.
 *
 * El estado vive en globalThis para sobrevivir al hot-reload de Next.
 */

const contenedor = globalThis as typeof globalThis & { __mindaDemo?: EstadoDemo };

function estado(): EstadoDemo {
  contenedor.__mindaDemo ??= construirEstadoDemo();
  return contenedor.__mindaDemo;
}

// ------------------------------------------------------------
// Mappers internos → tipos de dominio
// ------------------------------------------------------------

function indiceVisitas(): Map<string, Visita[]> {
  const idx = new Map<string, Visita[]>();
  for (const v of estado().visitas) {
    const lista = idx.get(v.clienteId);
    if (lista) lista.push(v);
    else idx.set(v.clienteId, [v]);
  }
  return idx;
}

function mapCliente(c: ClienteDemo, visitasCliente?: Visita[]): Cliente {
  const visitas = visitasCliente ?? estado().visitas.filter((v) => v.clienteId === c.id);
  let ltv = 0;
  let ultima: string | null = null;
  for (const v of visitas) {
    ltv += v.monto;
    if (!ultima || v.fecha > ultima) ultima = v.fecha;
  }
  const tags = c.tagIds
    .map((id) => estado().tags.find((t) => t.id === id))
    .filter((t): t is Tag => Boolean(t));
  return {
    id: c.id,
    nombre: c.nombre,
    telefono: c.telefono,
    email: c.email,
    fechaNacimiento: c.fechaNacimiento,
    metadata: c.metadata,
    puntosAcumulados: c.puntosAcumulados,
    ltv: Math.round(ltv * 100) / 100,
    createdAt: c.createdAt,
    tags,
    ultimaVisita: ultima,
  };
}

function mapReserva(r: ReservaDemo): Reserva {
  const cliente = estado().clientes.find((c) => c.id === r.clienteId);
  const mesa = r.mesaId ? estado().mesas.find((m) => m.id === r.mesaId) ?? null : null;
  return {
    id: r.id,
    clienteId: r.clienteId,
    cliente: cliente
      ? { id: cliente.id, nombre: cliente.nombre, telefono: cliente.telefono }
      : { id: r.clienteId, nombre: 'Cliente eliminado', telefono: null },
    fecha: r.fecha,
    hora: r.hora,
    numPersonas: r.numPersonas,
    mesaId: r.mesaId,
    mesa,
    estado: r.estado,
    notasEspeciales: r.notasEspeciales,
  };
}

function mapCita(c: CitaDemo): Cita {
  const cliente = estado().clientes.find((cl) => cl.id === c.clienteId);
  const staff = estado().usuarios.find((u) => u.id === c.staffId);
  return {
    id: c.id,
    clienteId: c.clienteId,
    cliente: { id: c.clienteId, nombre: cliente?.nombre ?? 'Cliente eliminado' },
    staffId: c.staffId,
    staff: { id: c.staffId, nombre: staff?.nombre ?? 'Staff' },
    fecha: c.fecha,
    horaInicio: c.horaInicio,
    horaFin: c.horaFin,
    servicioId: c.servicioId,
    servicioNombre: c.servicioNombre,
    estado: c.estado,
    precio: c.precio,
    notas: c.notas,
  };
}

function inicioDeHoy(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// ------------------------------------------------------------
// Tenant / configuración White-Label
// ------------------------------------------------------------

export function demoTenant(): TenantConfig {
  return { ...estado().tenant };
}

export function demoActualizarTenant(patch: Partial<TenantConfig>): TenantConfig {
  Object.assign(estado().tenant, patch);
  return demoTenant();
}

// ------------------------------------------------------------
// Usuarios (staff)
// ------------------------------------------------------------

export function demoUsuarios(): User[] {
  return [...estado().usuarios].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

// ------------------------------------------------------------
// Tags
// ------------------------------------------------------------

export function demoTags(): (Tag & { totalClientes: number })[] {
  return [...estado().tags]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((t) => ({
      ...t,
      totalClientes: estado().clientes.filter((c) => c.tagIds.includes(t.id)).length,
    }));
}

export function demoCrearTag(datos: { nombre: string; color: string; icono?: string }): Tag | null {
  if (estado().tags.some((t) => t.nombre.toLowerCase() === datos.nombre.toLowerCase())) return null;
  const tag: Tag = { id: randomUUID(), nombre: datos.nombre, color: datos.color, icono: datos.icono ?? null };
  estado().tags.push(tag);
  return tag;
}

// ------------------------------------------------------------
// Clientes
// ------------------------------------------------------------

export interface QueryClientes {
  q: string;
  tagIds: string[];
  orderBy: string;
  order: 'asc' | 'desc';
  page: number;
  limit: number;
}

export function demoListarClientes(query: QueryClientes): Paginated<Cliente> {
  const idx = indiceVisitas();
  const q = query.q.toLowerCase();

  let filas = estado().clientes.filter((c) => {
    if (q) {
      const hay =
        c.nombre.toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q) ||
        (c.telefono ?? '').replace(/\s/g, '').includes(q.replace(/\s/g, ''));
      if (!hay) return false;
    }
    if (query.tagIds.length > 0 && !c.tagIds.some((t) => query.tagIds.includes(t))) return false;
    return true;
  });

  const mapeados = filas.map((c) => mapCliente(c, idx.get(c.id) ?? []));
  const dir = query.order === 'asc' ? 1 : -1;
  mapeados.sort((a, b) => {
    switch (query.orderBy) {
      case 'nombre': return dir * a.nombre.localeCompare(b.nombre, 'es');
      case 'ltv': return dir * (a.ltv - b.ltv);
      case 'puntos': return dir * (a.puntosAcumulados - b.puntosAcumulados);
      case 'ultimaVisita': return dir * ((a.ultimaVisita ?? '').localeCompare(b.ultimaVisita ?? ''));
      default: return dir * a.createdAt.localeCompare(b.createdAt);
    }
  });

  const total = mapeados.length;
  const data = mapeados.slice((query.page - 1) * query.limit, query.page * query.limit);
  return { data, page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) };
}

export function demoObtenerCliente(id: string): ClienteDetalle | null {
  const c = estado().clientes.find((x) => x.id === id);
  if (!c) return null;
  return {
    ...mapCliente(c),
    notas: estado()
      .notas.filter((n) => n.clienteId === id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50),
    canjes: estado()
      .canjes.filter((x) => x.clienteId === id)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
      .slice(0, 20),
    preferencia: estado().preferencias.find((p) => p.clienteId === id) ?? null,
  };
}

export interface DatosCliente {
  nombre: string;
  telefono?: string;
  email?: string;
  fechaNacimiento?: string;
  tagIds?: string[];
  metadata?: Record<string, unknown>;
}

export function demoCrearCliente(datos: DatosCliente): Cliente {
  const nuevo: ClienteDemo = {
    id: randomUUID(),
    nombre: datos.nombre,
    telefono: datos.telefono ?? null,
    email: datos.email ?? null,
    fechaNacimiento: datos.fechaNacimiento ?? null,
    metadata: datos.metadata ?? null,
    puntosAcumulados: 0,
    createdAt: new Date().toISOString(),
    tagIds: (datos.tagIds ?? []).filter((id) => estado().tags.some((t) => t.id === id)),
  };
  estado().clientes.push(nuevo);
  return mapCliente(nuevo, []);
}

export function demoActualizarCliente(id: string, patch: Partial<DatosCliente>): Cliente | null {
  const c = estado().clientes.find((x) => x.id === id);
  if (!c) return null;
  if (patch.nombre !== undefined) c.nombre = patch.nombre;
  if (patch.telefono !== undefined) c.telefono = patch.telefono || null;
  if (patch.email !== undefined) c.email = patch.email || null;
  if (patch.fechaNacimiento !== undefined) c.fechaNacimiento = patch.fechaNacimiento || null;
  if (patch.metadata !== undefined) c.metadata = patch.metadata;
  if (patch.tagIds !== undefined) {
    c.tagIds = patch.tagIds.filter((tid) => estado().tags.some((t) => t.id === tid));
  }
  return mapCliente(c);
}

export function demoEliminarCliente(id: string): boolean {
  const i = estado().clientes.findIndex((x) => x.id === id);
  if (i < 0) return false;
  estado().clientes.splice(i, 1);
  return true;
}

// ------------------------------------------------------------
// Visitas
// ------------------------------------------------------------

export function demoListarVisitas(clienteId: string, page: number, limit: number): Paginated<Visita> {
  const todas = estado()
    .visitas.filter((v) => v.clienteId === clienteId)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  return {
    data: todas.slice((page - 1) * limit, page * limit),
    page,
    limit,
    total: todas.length,
    totalPages: Math.ceil(todas.length / limit),
  };
}

export function demoRegistrarVisita(
  clienteId: string,
  datos: { monto: number; tipo: TipoVisita; notas?: string }
): { visita: Visita; puntosOtorgados: number; nuevoSaldo: number } | null {
  const cliente = estado().clientes.find((c) => c.id === clienteId);
  if (!cliente) return null;

  const visita: Visita = {
    id: randomUUID(),
    clienteId,
    fecha: new Date().toISOString(),
    monto: datos.monto,
    notas: datos.notas ?? null,
    tipo: datos.tipo,
  };
  estado().visitas.push(visita);

  const puntosOtorgados =
    datos.monto > 0 ? Math.floor(datos.monto * estado().recompensa.puntosPorCompra) : 0;
  cliente.puntosAcumulados += puntosOtorgados;

  return { visita, puntosOtorgados, nuevoSaldo: cliente.puntosAcumulados };
}

// ------------------------------------------------------------
// Notas de staff
// ------------------------------------------------------------

export function demoCrearNota(
  clienteId: string,
  contenido: string,
  autor: Pick<User, 'id' | 'nombre'>
): NotaCliente | null {
  if (!estado().clientes.some((c) => c.id === clienteId)) return null;
  const nota: NotaCliente = {
    id: randomUUID(),
    clienteId,
    contenido,
    createdAt: new Date().toISOString(),
    autor,
  };
  estado().notas.push(nota);
  return nota;
}

// ------------------------------------------------------------
// Fidelización
// ------------------------------------------------------------

export function demoConfigRecompensa() {
  return { ...estado().recompensa };
}

export function demoActualizarRecompensa(datos: {
  puntosPorCompra: number;
  umbralCanje: number;
  descripcionRecompensa: string;
}) {
  estado().recompensa = { ...datos };
  return demoConfigRecompensa();
}

/** Canjea puntos replicando las reglas de lib/fidelizacion/puntos.ts. */
export function demoCanjear(
  clienteId: string,
  puntos: number,
  descripcion: string
): { nuevoSaldo: number } {
  const { umbralCanje } = estado().recompensa;
  const cliente = estado().clientes.find((c) => c.id === clienteId);
  if (!cliente) throw new Error('Cliente no encontrado');
  if (puntos < umbralCanje) {
    throw new Error(`El canje mínimo es de ${umbralCanje} puntos según la configuración vigente`);
  }
  if (cliente.puntosAcumulados < puntos) {
    throw new Error(`Saldo insuficiente: el cliente tiene ${cliente.puntosAcumulados} puntos`);
  }
  cliente.puntosAcumulados -= puntos;
  estado().canjes.push({
    id: randomUUID(),
    clienteId,
    puntosCanjeados: puntos,
    fecha: new Date().toISOString(),
    descripcion,
  });
  return { nuevoSaldo: cliente.puntosAcumulados };
}

// ------------------------------------------------------------
// Mesas y reservas
// ------------------------------------------------------------

export function demoMesas(): Mesa[] {
  return [...estado().mesas].sort((a, b) => a.numero - b.numero);
}

function demoMesasOcupadas(fecha: string, hora: string, excluirReservaId?: string): Set<string> {
  const minutos = horaAMinutos(hora);
  const ocupadas = new Set<string>();
  for (const r of estado().reservas) {
    if (r.fecha !== fecha || !r.mesaId || r.id === excluirReservaId) continue;
    if (r.estado !== 'PENDIENTE' && r.estado !== 'CONFIRMADA') continue;
    if (Math.abs(horaAMinutos(r.hora) - minutos) < VENTANA_RESERVA_MIN) ocupadas.add(r.mesaId);
  }
  return ocupadas;
}

export function demoMesasConDisponibilidad(fecha: string, hora: string): (Mesa & { libre: boolean })[] {
  const ocupadas = demoMesasOcupadas(fecha, hora);
  return demoMesas().map((m) => ({ ...m, libre: m.disponible && !ocupadas.has(m.id) }));
}

export function demoCrearMesa(datos: {
  numero: number;
  capacidad: number;
  zona: Mesa['zona'];
  disponible?: boolean;
}): Mesa | null {
  if (estado().mesas.some((m) => m.numero === datos.numero)) return null;
  const mesa: Mesa = {
    id: randomUUID(),
    numero: datos.numero,
    capacidad: datos.capacidad,
    zona: datos.zona,
    disponible: datos.disponible ?? true,
  };
  estado().mesas.push(mesa);
  return mesa;
}

export function demoReservasDelDia(fecha: string): Reserva[] {
  return estado()
    .reservas.filter((r) => r.fecha === fecha)
    .sort((a, b) => a.hora.localeCompare(b.hora))
    .map(mapReserva);
}

export function demoResumenReservas(desde: string, dias: number) {
  const inicio = new Date(desde + 'T00:00:00');
  const porDia = new Map<string, number>();
  for (let d = 0; d < dias; d++) {
    const f = new Date(inicio);
    f.setDate(f.getDate() + d);
    porDia.set(fechaLocalISO(f), 0);
  }
  for (const r of estado().reservas) {
    if (!porDia.has(r.fecha)) continue;
    if (r.estado !== 'PENDIENTE' && r.estado !== 'CONFIRMADA') continue;
    porDia.set(r.fecha, (porDia.get(r.fecha) ?? 0) + 1);
  }
  return {
    totalMesas: estado().mesas.filter((m) => m.disponible).length,
    dias: [...porDia.entries()]
      .filter(([, reservas]) => reservas > 0)
      .map(([fecha, reservas]) => ({ fecha, reservas })),
  };
}

export function demoCrearReserva(datos: {
  clienteId: string;
  fecha: string;
  hora: string;
  numPersonas: number;
  mesaId?: string | null;
  notasEspeciales?: string;
}): Reserva | 'MESA_OCUPADA' | 'SIN_CLIENTE' {
  if (!estado().clientes.some((c) => c.id === datos.clienteId)) return 'SIN_CLIENTE';
  if (datos.mesaId && demoMesasOcupadas(datos.fecha, datos.hora).has(datos.mesaId)) {
    return 'MESA_OCUPADA';
  }
  const reserva: ReservaDemo = {
    id: randomUUID(),
    clienteId: datos.clienteId,
    fecha: datos.fecha,
    hora: datos.hora,
    numPersonas: datos.numPersonas,
    mesaId: datos.mesaId ?? null,
    estado: 'CONFIRMADA',
    notasEspeciales: datos.notasEspeciales ?? null,
  };
  estado().reservas.push(reserva);
  return mapReserva(reserva);
}

export function demoPatchReserva(
  id: string,
  patch: { estado?: EstadoReserva; numPersonas?: number; notasEspeciales?: string; mesaId?: string | null }
): EstadoReserva | null {
  const r = estado().reservas.find((x) => x.id === id);
  if (!r) return null;
  if (patch.estado !== undefined) r.estado = patch.estado;
  if (patch.numPersonas !== undefined) r.numPersonas = patch.numPersonas;
  if (patch.notasEspeciales !== undefined) r.notasEspeciales = patch.notasEspeciales;
  if (patch.mesaId !== undefined) r.mesaId = patch.mesaId;
  return r.estado;
}

export function demoEliminarReserva(id: string): boolean {
  const i = estado().reservas.findIndex((x) => x.id === id);
  if (i < 0) return false;
  estado().reservas.splice(i, 1);
  return true;
}

// ------------------------------------------------------------
// Servicios y citas
// ------------------------------------------------------------

export function demoServicios(): ServicioCatalogo[] {
  return [...estado().servicios].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export function demoCrearServicio(datos: {
  nombre: string;
  duracionMinutos: number;
  precioBase: number;
  descripcion?: string;
  activo?: boolean;
}): ServicioCatalogo {
  const servicio: ServicioCatalogo = {
    id: randomUUID(),
    nombre: datos.nombre,
    duracionMinutos: datos.duracionMinutos,
    precioBase: datos.precioBase,
    descripcion: datos.descripcion ?? null,
    activo: datos.activo ?? true,
  };
  estado().servicios.push(servicio);
  return servicio;
}

export function demoPatchServicio(id: string, patch: Partial<Omit<ServicioCatalogo, 'id'>>): boolean {
  const s = estado().servicios.find((x) => x.id === id);
  if (!s) return false;
  Object.assign(s, patch);
  return true;
}

export function demoEliminarServicio(id: string): boolean {
  const i = estado().servicios.findIndex((x) => x.id === id);
  if (i < 0) return false;
  estado().servicios.splice(i, 1);
  return true;
}

function seSolapan(inicioA: string, finA: string, inicioB: string, finB: string): boolean {
  return inicioA < finB && inicioB < finA;
}

export function demoCitasRango(desde: string, dias: number): Cita[] {
  const inicio = new Date(desde + 'T00:00:00');
  const fin = new Date(inicio);
  fin.setDate(fin.getDate() + dias);
  const finISO = fechaLocalISO(fin);
  return estado()
    .citas.filter((c) => c.fecha >= desde && c.fecha < finISO)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.horaInicio.localeCompare(b.horaInicio))
    .map(mapCita);
}

export function demoCitasCliente(clienteId: string): Cita[] {
  return estado()
    .citas.filter((c) => c.clienteId === clienteId)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.horaInicio.localeCompare(a.horaInicio))
    .slice(0, 30)
    .map(mapCita);
}

export function demoCrearCita(datos: {
  clienteId: string;
  staffId: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  servicioId?: string | null;
  servicioNombre: string;
  precio: number;
  notas?: string;
}): Cita | 'SOLAPE' {
  const conflicto = estado().citas.some(
    (c) =>
      c.staffId === datos.staffId &&
      c.fecha === datos.fecha &&
      (c.estado === 'PENDIENTE' || c.estado === 'CONFIRMADA') &&
      seSolapan(datos.horaInicio, datos.horaFin, c.horaInicio, c.horaFin)
  );
  if (conflicto) return 'SOLAPE';

  const cita: CitaDemo = {
    id: randomUUID(),
    clienteId: datos.clienteId,
    staffId: datos.staffId,
    fecha: datos.fecha,
    horaInicio: datos.horaInicio,
    horaFin: datos.horaFin,
    servicioId: datos.servicioId ?? null,
    servicioNombre: datos.servicioNombre,
    estado: 'CONFIRMADA',
    precio: datos.precio,
    notas: datos.notas ?? null,
  };
  estado().citas.push(cita);
  return mapCita(cita);
}

export function demoPatchCita(
  id: string,
  patch: { fecha?: string; horaInicio?: string; horaFin?: string; staffId?: string; estado?: EstadoCita; notas?: string }
): boolean {
  const c = estado().citas.find((x) => x.id === id);
  if (!c) return false;
  Object.assign(c, patch);
  return true;
}

export function demoEliminarCita(id: string): boolean {
  const i = estado().citas.findIndex((x) => x.id === id);
  if (i < 0) return false;
  estado().citas.splice(i, 1);
  return true;
}

// ------------------------------------------------------------
// Preferencias (módulo restaurante)
// ------------------------------------------------------------

export function demoUpsertPreferencia(datos: Omit<PreferenciaRestaurante, 'id'>): PreferenciaRestaurante | null {
  if (!estado().clientes.some((c) => c.id === datos.clienteId)) return null;
  const existente = estado().preferencias.find((p) => p.clienteId === datos.clienteId);
  if (existente) {
    Object.assign(existente, datos);
    return { ...existente };
  }
  const nueva: PreferenciaRestaurante = { id: randomUUID(), ...datos };
  estado().preferencias.push(nueva);
  return { ...nueva };
}

// ------------------------------------------------------------
// Marketing
// ------------------------------------------------------------

export function demoPromociones(): Promocion[] {
  return [...estado().promociones]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((p) => ({
      ...p,
      totalEnvios: estado().envios.filter((e) => e.promocionId === p.id).length,
    }));
}

export function demoEstimarDestinatarios(nombresTags: string[]): number {
  return segmentoPorTags(nombresTags).length;
}

function segmentoPorTags(nombresTags: string[]): ClienteDemo[] {
  if (nombresTags.length === 0) return estado().clientes;
  const ids = estado()
    .tags.filter((t) => nombresTags.includes(t.nombre))
    .map((t) => t.id);
  return estado().clientes.filter((c) => c.tagIds.some((t) => ids.includes(t)));
}

export function demoCrearPromocion(datos: {
  titulo: string;
  mensaje: string;
  tipo: CanalEnvio;
  segmentoTags: string[];
}): Promocion {
  const promo = {
    id: randomUUID(),
    titulo: datos.titulo,
    mensaje: datos.mensaje,
    tipo: datos.tipo,
    segmentoTags: datos.segmentoTags,
    createdAt: new Date().toISOString(),
  };
  estado().promociones.push(promo);
  return { ...promo, totalEnvios: 0 };
}

export function demoEnviarPromocion(id: string): { enviados: number; fallidos: number } | null {
  const promo = estado().promociones.find((p) => p.id === id);
  if (!promo) return null;

  let enviados = 0;
  let fallidos = 0;
  for (const cliente of segmentoPorTags(promo.segmentoTags)) {
    const contacto = promo.tipo === 'EMAIL' ? cliente.email : cliente.telefono;
    estado().envios.push({
      id: randomUUID(),
      promocionId: promo.id,
      clienteId: cliente.id,
      enviadoEn: new Date().toISOString(),
      estado: contacto ? 'ENVIADO' : 'FALLIDO',
    });
    contacto ? enviados++ : fallidos++;
  }
  return { enviados, fallidos };
}

/**
 * Registra un contacto 1-a-1 de reactivación (acción del Radar).
 * Los envíos quedan agrupados bajo una campaña "Reactivación personalizada"
 * para que el historial de marketing cuente la historia completa.
 */
export function demoRegistrarReactivacion(clienteId: string, mensaje: string, canal: CanalEnvio): boolean {
  const cliente = estado().clientes.find((c) => c.id === clienteId);
  if (!cliente) return false;

  let promo = estado().promociones.find((p) => p.titulo === 'Reactivación personalizada');
  if (!promo) {
    promo = {
      id: randomUUID(),
      titulo: 'Reactivación personalizada',
      mensaje: mensaje || 'Mensajes 1-a-1 enviados desde el Radar de clientes.',
      tipo: canal,
      segmentoTags: [],
      createdAt: new Date().toISOString(),
    };
    estado().promociones.push(promo);
  }

  const contacto = canal === 'EMAIL' ? cliente.email : cliente.telefono;
  estado().envios.push({
    id: randomUUID(),
    promocionId: promo.id,
    clienteId,
    enviadoEn: new Date().toISOString(),
    estado: contacto ? 'ENVIADO' : 'FALLIDO',
  });
  return Boolean(contacto);
}

// ------------------------------------------------------------
// Analytics (todo calculado del dataset, nada inventado)
// ------------------------------------------------------------

function pct(actual: number, anterior: number): number | null {
  if (anterior <= 0) return null;
  return Math.round(((actual - anterior) / anterior) * 100);
}

export function demoAnalytics(dias: number): AnalyticsData {
  const ahora = new Date();
  const hoy0 = inicioDeHoy();
  const hace30 = new Date(ahora.getTime() - 30 * 86_400_000);
  const hace60 = new Date(ahora.getTime() - 60 * 86_400_000);
  const inicioRango = new Date(ahora.getTime() - dias * 86_400_000);

  const visitas = estado().visitas;
  const clientes = estado().clientes;
  const idx = indiceVisitas();

  // --- KPIs base ------------------------------------------------
  const visitasHoy = visitas.filter((v) => new Date(v.fecha) >= hoy0).length;
  const hace7 = new Date(hoy0.getTime() - 7 * 86_400_000);
  const fin7 = new Date(hace7.getTime() + (ahora.getTime() - hoy0.getTime()));
  const visitasMismoDiaPasado = visitas.filter((v) => {
    const f = new Date(v.fecha);
    return f >= hace7 && f <= fin7;
  }).length;

  const compras30 = visitas.filter((v) => v.monto > 0 && new Date(v.fecha) >= hace30);
  const comprasPrev = visitas.filter((v) => {
    const f = new Date(v.fecha);
    return v.monto > 0 && f >= hace60 && f < hace30;
  });
  const ingresos30 = compras30.reduce((s, v) => s + v.monto, 0);
  const ingresosPrev = comprasPrev.reduce((s, v) => s + v.monto, 0);
  const ticket30 = compras30.length ? ingresos30 / compras30.length : 0;
  const ticketPrev = comprasPrev.length ? ingresosPrev / comprasPrev.length : 0;

  const nuevos30 = clientes.filter((c) => new Date(c.createdAt) >= hace30).length;
  const nuevosPrev = clientes.filter((c) => {
    const f = new Date(c.createdAt);
    return f >= hace60 && f < hace30;
  }).length;

  // Retención: de los clientes que visitaron en 30d, % con 2+ visitas
  const visitas30PorCliente = new Map<string, number>();
  for (const v of visitas) {
    if (new Date(v.fecha) >= hace30) {
      visitas30PorCliente.set(v.clienteId, (visitas30PorCliente.get(v.clienteId) ?? 0) + 1);
    }
  }
  const activos30 = visitas30PorCliente.size;
  const repetidores = [...visitas30PorCliente.values()].filter((n) => n >= 2).length;

  // --- Lealtad ---------------------------------------------------
  const conPuntos = clientes.filter((c) => c.puntosAcumulados > 0);
  const canjeados30 = estado()
    .canjes.filter((c) => new Date(c.fecha) >= hace30)
    .reduce((s, c) => s + c.puntosCanjeados, 0);

  // --- Series temporales dependientes del rango ------------------
  const meses = mesesPorRango(dias);
  const retencion = serieRetencion(visitas, meses, ahora);
  const ingresosSerie = serieIngresos(visitas, dias, ahora);
  const crecimientoSerie = serieCrecimiento(clientes, visitas, meses, ahora);

  // --- Distribución real por tag (incluye "Sin etiqueta") --------
  const tagsDist = estado()
    .tags.map((t) => ({
      nombre: t.nombre,
      cantidad: clientes.filter((c) => c.tagIds.includes(t.id)).length,
      color: t.color,
    }))
    .filter((t) => t.cantidad > 0)
    .sort((a, b) => b.cantidad - a.cantidad);
  const sinEtiqueta = clientes.filter((c) => c.tagIds.length === 0).length;
  if (sinEtiqueta > 0) tagsDist.push({ nombre: 'Sin etiqueta', cantidad: sinEtiqueta, color: '#94a3b8' });

  // --- Afluencia (día × franja de 2h) ----------------------------
  const celdas = new Map<string, number>();
  for (const v of visitas) {
    const f = new Date(v.fecha);
    if (f < inicioRango) continue;
    const clave = `${f.getDay()}-${Math.floor(f.getHours() / 2)}`;
    celdas.set(clave, (celdas.get(clave) ?? 0) + 1);
  }
  const afluencia = [...celdas.entries()].map(([clave, cuenta]) => {
    const [dia = 0, franja = 0] = clave.split('-').map(Number);
    return { dia, franja, visitas: cuenta };
  });

  // --- Top LTV ---------------------------------------------------
  const topLtv = clientes
    .map((c) => ({
      id: c.id,
      nombre: c.nombre,
      ltv: Math.round((idx.get(c.id) ?? []).reduce((s, v) => s + v.monto, 0)),
    }))
    .filter((c) => c.ltv > 0)
    .sort((a, b) => b.ltv - a.ltv)
    .slice(0, 10);

  return {
    kpis: {
      clientesTotales: clientes.length,
      nuevosEsteMes: nuevos30,
      visitasHoy,
      ingresosDelMes: Math.round(ingresos30),
      ticketPromedio: Math.round(ticket30 * 10) / 10,
      tasaRetencion: activos30 ? Math.round((repetidores / activos30) * 100) : 0,
    },
    tendencias: {
      ingresos: pct(ingresos30, ingresosPrev),
      nuevos: pct(nuevos30, nuevosPrev),
      visitas: pct(visitasHoy, visitasMismoDiaPasado),
      ticket: pct(ticket30, ticketPrev),
    },
    lealtad: {
      conPuntos: conPuntos.length,
      canjeadosMes: canjeados30,
      listosParaCanje: clientes.filter((c) => c.puntosAcumulados >= estado().recompensa.umbralCanje).length,
      promedioPuntos: conPuntos.length
        ? Math.round(conPuntos.reduce((s, c) => s + c.puntosAcumulados, 0) / conPuntos.length)
        : 0,
    },
    retencion,
    afluencia,
    topLtv,
    ingresosSerie,
    crecimientoSerie,
    tagsDist,
  };
}

// ------------------------------------------------------------
// Snapshot para el motor de insights
// ------------------------------------------------------------

export interface SnapshotInsights {
  clientes: Cliente[];
  visitas: { clienteId: string; fecha: string; monto: number }[];
  reservasHoy: Reserva[];
  citasHoy: Cita[];
}

export function demoSnapshotInsights(): SnapshotInsights {
  const idx = indiceVisitas();
  const hoyISO = fechaLocalISO(new Date());
  return {
    clientes: estado().clientes.map((c) => mapCliente(c, idx.get(c.id) ?? [])),
    visitas: estado().visitas.map((v) => ({ clienteId: v.clienteId, fecha: v.fecha, monto: v.monto })),
    reservasHoy: demoReservasDelDia(hoyISO),
    citasHoy: demoCitasRango(hoyISO, 1),
  };
}
