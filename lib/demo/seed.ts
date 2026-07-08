import type {
  CanalEnvio,
  CanjeRecompensa,
  EstadoCita,
  EstadoEnvio,
  EstadoReserva,
  Mesa,
  NotaCliente,
  PreferenciaRestaurante,
  ServicioCatalogo,
  Tag,
  TenantConfig,
  User,
  Visita,
} from '@/types';

/**
 * Generador del dataset demo — lib/demo/seed.ts
 *
 * Construye un negocio ficticio coherente ("Casa Alma", café-bistró con
 * spa urbano) SEMBRADO RELATIVO A HOY: cada vez que el proceso arranca,
 * las visitas, reservas, citas y cumpleaños se recalculan alrededor de
 * la fecha actual, así la demo siempre se ve viva (reservas esta noche,
 * cumpleaños esta semana, clientes enfriándose ahora mismo).
 *
 * El PRNG es determinista (semilla fija): mismos clientes y las mismas
 * historias en cada arranque, sin datos aleatorios que cambien a mitad
 * de una demostración.
 */

// ------------------------------------------------------------
// Tipos internos del store (formas planas; relaciones por id)
// ------------------------------------------------------------

export interface ClienteDemo {
  id: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  fechaNacimiento: string | null;
  metadata: Record<string, unknown> | null;
  puntosAcumulados: number;
  createdAt: string;
  tagIds: string[];
}

export interface ReservaDemo {
  id: string;
  clienteId: string;
  fecha: string;
  hora: string;
  numPersonas: number;
  mesaId: string | null;
  estado: EstadoReserva;
  notasEspeciales: string | null;
}

export interface CitaDemo {
  id: string;
  clienteId: string;
  staffId: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  servicioId: string | null;
  servicioNombre: string;
  estado: EstadoCita;
  precio: number;
  notas: string | null;
}

export interface PromocionDemo {
  id: string;
  titulo: string;
  mensaje: string;
  tipo: CanalEnvio;
  segmentoTags: string[];
  createdAt: string;
}

export interface EnvioDemo {
  id: string;
  promocionId: string;
  clienteId: string;
  enviadoEn: string;
  estado: EstadoEnvio;
}

export interface EstadoDemo {
  tenant: TenantConfig;
  recompensa: { puntosPorCompra: number; umbralCanje: number; descripcionRecompensa: string };
  usuarios: User[];
  tags: Tag[];
  clientes: ClienteDemo[];
  visitas: Visita[];
  notas: NotaCliente[];
  canjes: CanjeRecompensa[];
  mesas: Mesa[];
  reservas: ReservaDemo[];
  servicios: ServicioCatalogo[];
  citas: CitaDemo[];
  promociones: PromocionDemo[];
  envios: EnvioDemo[];
  preferencias: PreferenciaRestaurante[];
}

// ------------------------------------------------------------
// Utilidades deterministas
// ------------------------------------------------------------

/** PRNG mulberry32: rápido, determinista y suficiente para datos demo. */
function mulberry32(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** UUID demo válido y estable: bloque identifica la entidad, n la fila. */
export function uuidDemo(bloque: number, n: number): string {
  return `${bloque.toString(16).padStart(8, '0')}-0000-4000-8000-${n
    .toString(16)
    .padStart(12, '0')}`;
}

export const BLOQUE = {
  tag: 0xa1,
  cliente: 0xc1,
  visita: 0xb1,
  nota: 0xd1,
  canje: 0xe1,
  mesa: 0xf1,
  reserva: 0xf2,
  servicio: 0xe2,
  cita: 0xc2,
  promocion: 0xd2,
  envio: 0xb2,
  usuario: 0xa2,
} as const;

function elegir<T>(arr: readonly T[], rnd: () => number): T {
  return arr[Math.floor(rnd() * arr.length)] as T;
}

/** Fecha local YYYY-MM-DD (las reservas/citas usan fecha "de calendario"). */
export function fechaLocalISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dia}`;
}

function diasDesdeHoy(dias: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + dias);
  return d;
}

function conHora(base: Date, hora: number, minuto: number): Date {
  const d = new Date(base);
  d.setHours(hora, minuto, 0, 0);
  return d;
}

// ------------------------------------------------------------
// Materia prima del negocio ficticio
// ------------------------------------------------------------

const NOMBRES = [
  'Ana Lucía Torres', 'Carlos Mendoza', 'María Fernanda Ríos', 'Jorge Villanueva',
  'Lucía Cárdenas', 'Roberto Silva', 'Patricia Vásquez', 'Diego Castañeda',
  'Elena Morales', 'Andrés Chávez', 'Carmen Loayza', 'Miguel Quispe',
  'Rosa Elvira Paz', 'Fernando Bustamante', 'Alejandra Ponce', 'Ricardo Salazar',
  'Daniela Espinoza', 'Óscar Gutiérrez', 'Valeria Rojas', 'Héctor Camacho',
  'Silvia Del Águila', 'Pablo Arriola', 'Natalia Vega', 'Gustavo Linares',
  'Brenda Sotomayor', 'Iván Palacios', 'Claudia Beltrán', 'Raúl Montenegro',
  'Teresa Alvarado', 'Sebastián Ferro', 'Milagros Ochoa', 'Hugo Zapata',
  'Karina Solís', 'Ernesto Dávila', 'Pierina Cornejo', 'Manuel Herrera',
  'Fiorella Campos', 'Aldo Rivas', 'Cecilia Puente', 'Renato Aguirre',
  'Mónica Serpa', 'Javier Oblitas', 'Tatiana Bravo', 'Luis Miguel Reyna',
  'Ingrid Zevallos', 'Marco Antonio Terán', 'Paola Miranda', 'Cristian Salvatierra',
] as const;

const DOMINIOS = ['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com', 'icloud.com'] as const;

const NOTAS_STAFF = [
  'Prefiere la mesa junto a la ventana del fondo. Siempre pide agua sin gas apenas llega.',
  'Alérgica al maní — confirmar SIEMPRE con cocina antes de sugerir postres.',
  'Vino por la promo de aniversario y preguntó si se puede reservar la terraza completa para julio.',
  'Cliente corporativo: factura a nombre de su empresa, pedir RUC antes de cerrar la cuenta.',
  'Le encantó el cold brew de la casa. Sugerirle el tasting de métodos cuando volvamos a tenerlo.',
  'Celoso de su sitio de siempre (barra, esquina derecha). Si está ocupado, avisarle con humor.',
  'Pidió que le avisemos cuando haya cupo con Fiorella los sábados por la mañana.',
  'Trajo a sus papás de provincia, pidió recomendación de menú sin picante. Muy agradecido.',
  'Suele venir con laptop a trabajar entre semana; ofrecerle el rincón con enchufes.',
  'Nos dejó reseña de 5 estrellas en Google mencionando a Marco. ¡Agradecerle en su próxima visita!',
  'Preguntó por opciones veganas del brunch. Le interesó el bowl de quinua.',
  'Canceló dos reservas seguidas por trabajo; escribirle mejor después de las 6pm.',
] as const;

const NOTAS_RESERVA = [
  'Aniversario de bodas — coordinar postre sorpresa con cocina',
  'Mesa tranquila para reunión de trabajo',
  'Cumpleaños 🎂 traer la velita con el postre',
  'Silla alta para bebé',
  'Llega 10 min tarde, guardar la mesa',
  'Pidió la terraza si no llueve',
] as const;

const PLATOS = ['Lomo saltado', 'Bowl de quinua', 'Pasta al pesto', 'Ceviche de la casa', 'Tostadas francesas', 'Pollo a la brasa'] as const;
const BEBIDAS = ['Cold brew', 'Chicha morada', 'Cappuccino doble', 'Limonada de hierbaluisa', 'Flat white'] as const;
const ALERGENOS = ['Maní', 'Mariscos', 'Lactosa', 'Gluten'] as const;

/** Arquetipos de comportamiento: definen la historia de cada cliente. */
type Arquetipo = 'habitual' | 'quincenal' | 'mensual' | 'en_fuga' | 'dormido' | 'nuevo';

const ARQUETIPOS: readonly Arquetipo[] = [
  'habitual', 'habitual', 'habitual', 'habitual', 'habitual', 'habitual',
  'quincenal', 'quincenal', 'quincenal', 'quincenal',
  'mensual', 'mensual', 'mensual',
  'en_fuga', 'en_fuga', 'en_fuga',
  'dormido', 'dormido',
  'nuevo', 'nuevo',
];

// ------------------------------------------------------------
// Construcción del estado
// ------------------------------------------------------------

export function construirEstadoDemo(): EstadoDemo {
  const rnd = mulberry32(0x5eed_ca5a);
  const hoy = diasDesdeHoy(0);
  const ahora = new Date();

  const tenant: TenantConfig = {
    id: uuidDemo(0x01, 1),
    brandName: 'Casa Alma',
    logoUrl: null,
    primaryColor: '#0f766e',
    secondaryColor: '#134e4a',
    accentColor: '#f59e0b',
    sidebarBg: '#0c1210',
    currency: 'PEN',
    activeModules: ['fidelizacion', 'marketing', 'reservas', 'agenda'],
  };

  const recompensa = {
    puntosPorCompra: 0.1,
    umbralCanje: 100,
    descripcionRecompensa: 'Vale de consumo de S/ 25 en carta o spa',
  };

  const usuarios: User[] = [
    { id: uuidDemo(BLOQUE.usuario, 1), email: 'valeria@casaalma.pe', nombre: 'Valeria Núñez', role: 'ADMIN' },
    { id: uuidDemo(BLOQUE.usuario, 2), email: 'marco@casaalma.pe', nombre: 'Marco Salas', role: 'STAFF' },
    { id: uuidDemo(BLOQUE.usuario, 3), email: 'fiorella@casaalma.pe', nombre: 'Fiorella Paredes', role: 'STAFF' },
    { id: uuidDemo(BLOQUE.usuario, 4), email: 'julio@casaalma.pe', nombre: 'Julio Herrera', role: 'STAFF' },
  ];

  const tags: Tag[] = [
    { id: uuidDemo(BLOQUE.tag, 1), nombre: 'VIP', color: '#f59e0b', icono: null },
    { id: uuidDemo(BLOQUE.tag, 2), nombre: 'Frecuente', color: '#10b981', icono: null },
    { id: uuidDemo(BLOQUE.tag, 3), nombre: 'Corporativo', color: '#8b5cf6', icono: null },
    { id: uuidDemo(BLOQUE.tag, 4), nombre: 'Nuevo', color: '#0ea5e9', icono: null },
    { id: uuidDemo(BLOQUE.tag, 5), nombre: 'Brunch', color: '#f43f5e', icono: null },
  ];

  // --- Clientes con perfil de comportamiento -----------------
  const clientes: ClienteDemo[] = [];
  const visitas: Visita[] = [];
  let visitaSeq = 1;

  /** Cumpleaños forzados dentro de los próximos días (demo siempre viva). */
  const cumpleEnDias = new Map<number, number>([[0, 1], [5, 3], [11, 0], [17, 6], [23, 8]]);

  interface PerfilCliente {
    arquetipo: Arquetipo;
    cadencia: number;
    ticket: number;
    diaFavorito: number;
    horaFavorita: number;
    ultimaVisitaDias: number; // hace cuántos días fue la última visita
  }
  const perfiles: PerfilCliente[] = [];

  NOMBRES.forEach((nombre, i) => {
    const arquetipo = ARQUETIPOS[i % ARQUETIPOS.length] as Arquetipo;
    const cadencia =
      arquetipo === 'habitual' ? 5 + Math.floor(rnd() * 8)
      : arquetipo === 'quincenal' ? 13 + Math.floor(rnd() * 7)
      : arquetipo === 'mensual' ? 25 + Math.floor(rnd() * 15)
      : arquetipo === 'en_fuga' ? 6 + Math.floor(rnd() * 12)
      : arquetipo === 'dormido' ? 8 + Math.floor(rnd() * 17)
      : 7 + Math.floor(rnd() * 10); // nuevo

    const altaDias =
      arquetipo === 'nuevo' ? 5 + Math.floor(rnd() * 20) : 35 + Math.floor(rnd() * 225);

    // ¿Hace cuánto dejó de venir? Los activos siguen viniendo; los demás no.
    const ultimaVisitaDias =
      arquetipo === 'en_fuga' ? Math.round(cadencia * (1.6 + rnd() * 1.2))
      : arquetipo === 'dormido' ? Math.round(cadencia * (3 + rnd() * 5))
      : Math.floor(rnd() * Math.min(cadencia, 6));

    const partes = nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(' ');
    const alias = `${partes[0] ?? 'cliente'}${(partes[partes.length - 1] ?? '').charAt(0)}`;
    const sinEmail = rnd() < 0.12;
    const sinTelefono = !sinEmail && rnd() < 0.08;

    // Cumpleaños: algunos caen esta semana (para la sección de saludos)
    const forzado = cumpleEnDias.get(i);
    let nacimiento: Date;
    if (forzado !== undefined) {
      const base = diasDesdeHoy(forzado);
      nacimiento = new Date(1975 + Math.floor(rnd() * 28), base.getMonth(), base.getDate());
    } else {
      nacimiento = new Date(1972 + Math.floor(rnd() * 32), Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28));
    }

    perfiles.push({
      arquetipo,
      cadencia,
      ticket: 25 + Math.round(rnd() * 135),
      diaFavorito: elegir([5, 6, 6, 5, 4, 3, 0], rnd),
      horaFavorita: elegir([9, 10, 12, 13, 13, 16, 19, 19, 20, 21], rnd),
      ultimaVisitaDias,
    });

    clientes.push({
      id: uuidDemo(BLOQUE.cliente, i + 1),
      nombre,
      telefono: sinTelefono ? null : `+51 9${String(Math.floor(rnd() * 90000000) + 10000000)}`,
      email: sinEmail ? null : `${alias}${Math.floor(rnd() * 90) + 10}@${elegir(DOMINIOS, rnd)}`,
      fechaNacimiento: rnd() < 0.85 || forzado !== undefined ? fechaLocalISO(nacimiento) : null,
      metadata: null,
      puntosAcumulados: 0,
      createdAt: conHora(diasDesdeHoy(-altaDias), 10 + Math.floor(rnd() * 8), 0).toISOString(),
      tagIds: [],
    });
  });

  // --- Historial de visitas por cliente ----------------------
  clientes.forEach((cliente, i) => {
    const perfil = perfiles[i] as PerfilCliente;
    const alta = new Date(cliente.createdAt);
    const corte = diasDesdeHoy(-perfil.ultimaVisitaDias);
    if (corte < alta) return;

    let t = new Date(alta);
    let guardia = 0;
    while (guardia++ < 120) {
      // La última visita cae exactamente en el corte para respetar el perfil
      const siguiente = new Date(t);
      siguiente.setDate(siguiente.getDate() + Math.max(2, Math.round(perfil.cadencia * (0.6 + rnd() * 0.8))));
      if (siguiente > corte) break;
      t = siguiente;

      // Sesgo hacia su día favorito (patrón que luego detecta el Radar)
      const fechaVisita = new Date(t);
      if (rnd() < 0.55) {
        const delta = (perfil.diaFavorito - fechaVisita.getDay() + 7) % 7;
        if (delta <= 3) fechaVisita.setDate(fechaVisita.getDate() + delta);
      }
      if (fechaVisita > corte) continue;

      const hora = Math.min(21, Math.max(8, perfil.horaFavorita + Math.floor(rnd() * 5) - 2));
      const tirada = rnd();
      const tipo = tirada < 0.8 ? 'COMPRA' : tirada < 0.92 ? 'SERVICIO' : 'VISITA';
      const monto = tipo === 'VISITA' ? 0 : Math.round(perfil.ticket * (0.65 + rnd() * 0.7) * 2) / 2;

      visitas.push({
        id: uuidDemo(BLOQUE.visita, visitaSeq++),
        clienteId: cliente.id,
        fecha: conHora(fechaVisita, hora, elegir([0, 15, 30, 45], rnd)).toISOString(),
        monto,
        notas: null,
        tipo,
      });
    }

    // Garantiza la última visita en la fecha del corte (excepto sin visitas)
    if (perfil.ultimaVisitaDias >= 0 && corte >= alta) {
      const hora = Math.min(21, Math.max(8, perfil.horaFavorita));
      const fechaUltima = conHora(corte, hora, 30);
      if (fechaUltima <= ahora) {
        const monto = Math.round(perfil.ticket * (0.7 + rnd() * 0.5) * 2) / 2;
        visitas.push({
          id: uuidDemo(BLOQUE.visita, visitaSeq++),
          clienteId: cliente.id,
          fecha: fechaUltima.toISOString(),
          monto,
          notas: null,
          tipo: 'COMPRA',
        });
      }
    }
  });

  // Visitas de HOY ya transcurridas, repartidas entre la apertura (8:00)
  // y la hora actual — el KPI del día se ve vivo a cualquier hora de la demo
  const activosHoy = clientes.filter((_, i) => (perfiles[i] as PerfilCliente).ultimaVisitaDias <= 2);
  const apertura = conHora(hoy, 8, 0);
  const ventanaHoyMs = ahora.getTime() - apertura.getTime();
  if (ventanaHoyMs > 15 * 60_000) {
    const cuantasHoy = Math.min(9, Math.max(2, Math.floor(ventanaHoyMs / 3_600_000) + 2));
    activosHoy.slice(0, cuantasHoy).forEach((cliente, k) => {
      const fechaVisita = new Date(apertura.getTime() + (ventanaHoyMs * (k + 0.5)) / cuantasHoy);
      visitas.push({
        id: uuidDemo(BLOQUE.visita, visitaSeq++),
        clienteId: cliente.id,
        fecha: fechaVisita.toISOString(),
        monto: Math.round((20 + rnd() * 80) * 2) / 2,
        notas: null,
        tipo: 'COMPRA',
      });
    });
  }

  // --- LTV/puntos + tags derivados del comportamiento --------
  const ltvPorCliente = new Map<string, number>();
  for (const v of visitas) {
    ltvPorCliente.set(v.clienteId, (ltvPorCliente.get(v.clienteId) ?? 0) + v.monto);
  }

  const topLtv = [...clientes]
    .sort((a, b) => (ltvPorCliente.get(b.id) ?? 0) - (ltvPorCliente.get(a.id) ?? 0))
    .slice(0, 8)
    .map((c) => c.id);

  const idTag = (nombre: string): string => tags.find((t) => t.nombre === nombre)?.id ?? '';

  clientes.forEach((cliente, i) => {
    const perfil = perfiles[i] as PerfilCliente;
    cliente.puntosAcumulados = Math.floor((ltvPorCliente.get(cliente.id) ?? 0) * recompensa.puntosPorCompra);
    if (topLtv.includes(cliente.id)) cliente.tagIds.push(idTag('VIP'));
    if (perfil.arquetipo === 'habitual' && perfil.cadencia <= 10) cliente.tagIds.push(idTag('Frecuente'));
    if (perfil.arquetipo === 'nuevo') cliente.tagIds.push(idTag('Nuevo'));
    if (i % 9 === 3) cliente.tagIds.push(idTag('Corporativo'));
    if (perfil.horaFavorita <= 12 && rnd() < 0.5) cliente.tagIds.push(idTag('Brunch'));
  });

  // --- Canjes de puntos (clientes con más saldo) --------------
  const canjes: CanjeRecompensa[] = [];
  let canjeSeq = 1;
  topLtv.slice(0, 5).forEach((clienteId, k) => {
    const cliente = clientes.find((c) => c.id === clienteId);
    if (!cliente) return;
    const cantidad = k < 2 ? 2 : 1;
    for (let j = 0; j < cantidad; j++) {
      const puntos = 100 + Math.floor(rnd() * 3) * 50;
      if (cliente.puntosAcumulados - puntos < 40) break;
      cliente.puntosAcumulados -= puntos;
      canjes.push({
        id: uuidDemo(BLOQUE.canje, canjeSeq++),
        clienteId,
        puntosCanjeados: puntos,
        fecha: conHora(diasDesdeHoy(-(7 + Math.floor(rnd() * 60))), 17, 0).toISOString(),
        descripcion: recompensa.descripcionRecompensa,
      });
    }
  });

  // --- Notas del staff ----------------------------------------
  const notas: NotaCliente[] = NOTAS_STAFF.map((contenido, k) => {
    const cliente = clientes[(k * 4 + 1) % clientes.length] as ClienteDemo;
    const autor = usuarios[k % usuarios.length] as User;
    return {
      id: uuidDemo(BLOQUE.nota, k + 1),
      clienteId: cliente.id,
      contenido,
      createdAt: conHora(diasDesdeHoy(-(2 + k * 5)), 11 + (k % 8), 20).toISOString(),
      autor: { id: autor.id, nombre: autor.nombre },
    };
  });

  // --- Mesas y reservas (módulo restaurante) ------------------
  const capacidades = [2, 2, 4, 4, 4, 6, 6, 8, 2, 4] as const;
  const zonas = ['INTERIOR', 'INTERIOR', 'INTERIOR', 'INTERIOR', 'TERRAZA', 'TERRAZA', 'TERRAZA', 'INTERIOR', 'BARRA', 'BARRA'] as const;
  const mesas: Mesa[] = capacidades.map((capacidad, k) => ({
    id: uuidDemo(BLOQUE.mesa, k + 1),
    numero: k + 1,
    capacidad,
    zona: zonas[k] as Mesa['zona'],
    disponible: true,
  }));

  const reservas: ReservaDemo[] = [];
  let reservaSeq = 1;
  const HORAS_RESERVA = ['12:00', '12:30', '13:00', '13:30', '19:00', '19:30', '20:00', '20:30', '21:00'] as const;

  for (let d = -2; d <= 7; d++) {
    const fecha = diasDesdeHoy(d);
    const finDeSemana = fecha.getDay() === 5 || fecha.getDay() === 6;
    const cantidad = (finDeSemana ? 6 : 3) + Math.floor(rnd() * 3);
    const ocupadasDia: { mesaId: string; minutos: number }[] = [];

    for (let r = 0; r < cantidad; r++) {
      const hora = elegir(HORAS_RESERVA, rnd);
      const [hh = 0, mm = 0] = hora.split(':').map(Number);
      const minutos = hh * 60 + mm;
      const numPersonas = elegir([2, 2, 2, 3, 4, 4, 5, 6, 8], rnd);

      // Mesa compatible y libre en la ventana de 120 min
      const mesa = rnd() < 0.85
        ? mesas.find(
            (m) =>
              m.capacidad >= numPersonas &&
              !ocupadasDia.some((o) => o.mesaId === m.id && Math.abs(o.minutos - minutos) < 120)
          ) ?? null
        : null;
      if (mesa) ocupadasDia.push({ mesaId: mesa.id, minutos });

      const estado: EstadoReserva =
        d < 0 ? (rnd() < 0.85 ? 'COMPLETADA' : 'CANCELADA')
        : d === 0 ? (minutos < ahora.getHours() * 60 ? 'COMPLETADA' : rnd() < 0.7 ? 'CONFIRMADA' : 'PENDIENTE')
        : rnd() < 0.6 ? 'CONFIRMADA' : 'PENDIENTE';

      reservas.push({
        id: uuidDemo(BLOQUE.reserva, reservaSeq++),
        clienteId: (elegir(clientes, rnd)).id,
        fecha: fechaLocalISO(fecha),
        hora,
        numPersonas,
        mesaId: mesa?.id ?? null,
        estado,
        notasEspeciales: rnd() < 0.3 ? elegir(NOTAS_RESERVA, rnd) : null,
      });
    }
  }

  // --- Catálogo de servicios y citas (módulo agenda) ----------
  const servicios: ServicioCatalogo[] = [
    { id: uuidDemo(BLOQUE.servicio, 1), nombre: 'Masaje descontracturante', duracionMinutos: 60, precioBase: 120, descripcion: 'Espalda, cuello y hombros con aceites esenciales.', activo: true },
    { id: uuidDemo(BLOQUE.servicio, 2), nombre: 'Limpieza facial profunda', duracionMinutos: 75, precioBase: 150, descripcion: 'Con extracción, mascarilla y protector final.', activo: true },
    { id: uuidDemo(BLOQUE.servicio, 3), nombre: 'Manicure spa', duracionMinutos: 60, precioBase: 65, descripcion: 'Incluye exfoliación e hidratación de manos.', activo: true },
    { id: uuidDemo(BLOQUE.servicio, 4), nombre: 'Corte & styling', duracionMinutos: 45, precioBase: 80, descripcion: 'Asesoría de imagen incluida.', activo: true },
    { id: uuidDemo(BLOQUE.servicio, 5), nombre: 'Coloración completa', duracionMinutos: 120, precioBase: 260, descripcion: 'Tintes premium libres de amoniaco.', activo: true },
    { id: uuidDemo(BLOQUE.servicio, 6), nombre: 'Ritual café & spa', duracionMinutos: 90, precioBase: 180, descripcion: 'Exfoliación corporal con café de la casa + masaje.', activo: false },
  ];

  const citas: CitaDemo[] = [];
  let citaSeq = 1;
  const INICIOS = [9, 10.5, 12, 14, 15.5, 17, 18.5] as const;

  for (let d = -5; d <= 7; d++) {
    const fecha = diasDesdeHoy(d);
    if (fecha.getDay() === 0) continue; // domingo: spa cerrado
    for (const staff of usuarios.slice(1)) {
      const cuantas = 1 + Math.floor(rnd() * 3);
      const iniciosUsados = new Set<number>();
      for (let c = 0; c < cuantas; c++) {
        const inicio = elegir(INICIOS, rnd);
        if (iniciosUsados.has(inicio)) continue;
        const servicio = elegir(servicios.filter((s) => s.activo), rnd);
        const finMinutos = inicio * 60 + servicio.duracionMinutos;
        if (finMinutos > 20 * 60) continue;
        // Bloquea solapes del mismo staff dentro del día
        const seSolapa = [...iniciosUsados].some((i) => Math.abs(i - inicio) * 60 < servicio.duracionMinutos + 30);
        if (seSolapa) continue;
        iniciosUsados.add(inicio);

        const hIni = `${String(Math.floor(inicio)).padStart(2, '0')}:${inicio % 1 ? '30' : '00'}`;
        const hFin = `${String(Math.floor(finMinutos / 60)).padStart(2, '0')}:${String(finMinutos % 60).padStart(2, '0')}`;
        const minutosAhora = ahora.getHours() * 60 + ahora.getMinutes();

        citas.push({
          id: uuidDemo(BLOQUE.cita, citaSeq++),
          clienteId: (elegir(clientes, rnd)).id,
          staffId: staff.id,
          fecha: fechaLocalISO(fecha),
          horaInicio: hIni,
          horaFin: hFin,
          servicioId: servicio.id,
          servicioNombre: servicio.nombre,
          estado:
            d < 0 ? (rnd() < 0.9 ? 'COMPLETADA' : 'CANCELADA')
            : d === 0 ? (finMinutos < minutosAhora ? 'COMPLETADA' : 'CONFIRMADA')
            : rnd() < 0.65 ? 'CONFIRMADA' : 'PENDIENTE',
          precio: Math.round(servicio.precioBase * (0.95 + rnd() * 0.15)),
          notas: null,
        });
      }
    }
  }

  // --- Preferencias gastronómicas (algunos clientes) ----------
  const preferencias: PreferenciaRestaurante[] = [0, 1, 5, 11, 17, 23].flatMap((idx, k) => {
    const cliente = clientes[idx];
    if (!cliente) return [];
    return [{
      id: uuidDemo(0x02, k + 1),
      clienteId: cliente.id,
      platosFavoritos: [elegir(PLATOS, rnd), elegir(PLATOS, rnd)].filter((v, i, a) => a.indexOf(v) === i),
      bebidasFavoritas: [elegir(BEBIDAS, rnd)],
      alergenos: rnd() < 0.4 ? [elegir(ALERGENOS, rnd)] : [],
      restriccionesDieteticas: rnd() < 0.25 ? ['Vegetariano'] : [],
    }];
  });

  // --- Campañas de marketing con historial de envíos ----------
  const promociones: PromocionDemo[] = [
    {
      id: uuidDemo(BLOQUE.promocion, 1),
      titulo: 'Brunch de temporada 🥐',
      mensaje: 'Hola {{nombre}}, este fin de semana estrenamos carta de brunch de invierno. Tu mesa de siempre te espera — y tienes {{puntos}} puntos por usar.',
      tipo: 'WHATSAPP',
      segmentoTags: ['Brunch', 'Frecuente'],
      createdAt: conHora(diasDesdeHoy(-12), 10, 0).toISOString(),
    },
    {
      id: uuidDemo(BLOQUE.promocion, 2),
      titulo: 'Noche VIP: cata de café',
      mensaje: 'Hola {{nombre}}, te reservamos un lugar en la cata de café de origen del jueves. Cupos limitados para clientes VIP.',
      tipo: 'EMAIL',
      segmentoTags: ['VIP'],
      createdAt: conHora(diasDesdeHoy(-26), 16, 30).toISOString(),
    },
    {
      id: uuidDemo(BLOQUE.promocion, 3),
      titulo: 'Te extrañamos en Casa Alma',
      mensaje: 'Hola {{nombre}}, hace tiempo que no te vemos. Esta semana tu postre va por la casa: muéstranos este mensaje al llegar.',
      tipo: 'WHATSAPP',
      segmentoTags: [],
      createdAt: conHora(diasDesdeHoy(-40), 9, 15).toISOString(),
    },
  ];

  const envios: EnvioDemo[] = [];
  let envioSeq = 1;
  for (const promo of promociones) {
    const tagIdsSegmento = promo.segmentoTags.map(idTag).filter(Boolean);
    const destinatarios = tagIdsSegmento.length
      ? clientes.filter((c) => c.tagIds.some((t) => tagIdsSegmento.includes(t)))
      : clientes;
    for (const destinatario of destinatarios) {
      const contacto = promo.tipo === 'EMAIL' ? destinatario.email : destinatario.telefono;
      envios.push({
        id: uuidDemo(BLOQUE.envio, envioSeq++),
        promocionId: promo.id,
        clienteId: destinatario.id,
        enviadoEn: new Date(new Date(promo.createdAt).getTime() + 3600_000).toISOString(),
        estado: contacto ? 'ENVIADO' : 'FALLIDO',
      });
    }
  }

  return {
    tenant,
    recompensa,
    usuarios,
    tags,
    clientes,
    visitas,
    notas,
    canjes,
    mesas,
    reservas,
    servicios,
    citas,
    promociones,
    envios,
    preferencias,
  };
}
