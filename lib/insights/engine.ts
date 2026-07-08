import { calcularEdad, diasParaCumple } from '@/lib/utils/formatters';
import type {
  Cita,
  Cliente,
  CumpleProximo,
  InsightCliente,
  InsightClienteDetalle,
  PulsoHoy,
  RadarData,
  Reserva,
  SegmentoCliente,
} from '@/types';

/**
 * Motor de inteligencia de clientes — funciones puras.
 *
 * La idea central (y lo que casi ningún CRM de PYME hace): el riesgo de
 * fuga NO se mide con una regla global tipo "30 días sin venir", sino
 * contra la CADENCIA PERSONAL de cada cliente. Un cliente que venía cada
 * 5 días y lleva 15 sin aparecer está en riesgo; otro que viene cada mes
 * y lleva 15 días está perfectamente normal.
 *
 * Recibe datos planos (de Prisma o del store demo, da igual) y devuelve
 * segmentos RFM, prioridades de contacto y una lectura semanal en frases.
 */

export interface EntradaInsights {
  clientes: Cliente[];
  visitas: { clienteId: string; fecha: string; monto: number }[];
  reservasHoy: Pick<Reserva, 'hora' | 'estado' | 'numPersonas' | 'cliente'>[];
  citasHoy: Pick<Cita, 'horaInicio' | 'estado' | 'servicioNombre' | 'staff'>[];
  /** Formatea montos en la moneda del tenant (para la narrativa). */
  moneda: (monto: number) => string;
}

const DIA_MS = 86_400_000;

const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;
/** Plural natural para frases: "los sábados", "los miércoles". */
const DIAS_PLURAL = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'] as const;

function mediana(valores: number[]): number {
  const orden = [...valores].sort((a, b) => a - b);
  const mitad = Math.floor(orden.length / 2);
  const a = orden[mitad] ?? 0;
  const b = orden[orden.length % 2 === 0 ? mitad - 1 : mitad] ?? a;
  return (a + b) / 2;
}

/** "los viernes por la noche" — moda de día × franja de las visitas. */
function mejorMomento(fechas: Date[]): string | null {
  if (fechas.length < 3) return null;
  const conteo = new Map<string, number>();
  for (const f of fechas) {
    const franja = f.getHours() < 12 ? 'por la mañana' : f.getHours() < 18 ? 'por la tarde' : 'por la noche';
    const clave = `${f.getDay()}|${franja}`;
    conteo.set(clave, (conteo.get(clave) ?? 0) + 1);
  }
  const [mejor] = [...conteo.entries()].sort((a, b) => b[1] - a[1]);
  if (!mejor || mejor[1] < 2) return null;
  const [dia = '0', franja = ''] = mejor[0].split('|');
  return `los ${DIAS_PLURAL[Number(dia)] ?? ''} ${franja}`;
}

/** Lectura individual de un cliente a partir de sus fechas de visita. */
export function calcularInsightCliente(
  cliente: Cliente,
  fechasISO: string[],
  ltvP75: number,
  ahora = new Date()
): InsightCliente {
  const fechas = fechasISO
    .map((f) => new Date(f))
    .filter((f) => !isNaN(f.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());

  const n = fechas.length;
  const ultima = fechas[n - 1];
  const primera = fechas[0];
  const diasSinVenir = ultima ? Math.floor((ahora.getTime() - ultima.getTime()) / DIA_MS) : null;
  const antiguedadDias = primera ? Math.floor((ahora.getTime() - primera.getTime()) / DIA_MS) : null;

  // Cadencia personal: mediana de los intervalos entre visitas
  let cadenciaDias: number | null = null;
  if (n >= 3) {
    const intervalos: number[] = [];
    for (let i = 1; i < n; i++) {
      const previa = fechas[i - 1];
      const actual = fechas[i];
      if (previa && actual) intervalos.push((actual.getTime() - previa.getTime()) / DIA_MS);
    }
    cadenciaDias = Math.max(1, Math.round(mediana(intervalos)));
  }

  const ratio = cadenciaDias && diasSinVenir !== null ? diasSinVenir / cadenciaDias : null;

  // --- Segmento -----------------------------------------------
  let segmento: SegmentoCliente;
  if (n === 0) {
    segmento = 'NUEVO';
  } else if (antiguedadDias !== null && antiguedadDias <= 45 && n <= 3) {
    segmento = 'NUEVO';
  } else if (ratio !== null) {
    if (ratio <= 1.3) {
      segmento =
        cadenciaDias !== null && cadenciaDias <= 12 && cliente.ltv >= ltvP75 ? 'CAMPEON'
        : n >= 8 ? 'LEAL'
        : 'PROMETEDOR';
    } else if (ratio <= 2.8) {
      segmento = 'EN_RIESGO';
    } else {
      segmento = 'DORMIDO';
    }
  } else {
    segmento =
      diasSinVenir !== null && diasSinVenir > 60 ? 'DORMIDO'
      : diasSinVenir !== null && diasSinVenir <= 21 ? 'PROMETEDOR'
      : 'OCASIONAL';
  }

  // --- Riesgo 0–100 -------------------------------------------
  let riesgo: number;
  if (ratio !== null) {
    riesgo = Math.round(Math.min(1, Math.max(0, (ratio - 0.8) / 2.5)) * 100);
  } else if (diasSinVenir !== null) {
    riesgo = Math.round(Math.min(1, diasSinVenir / 60) * 100);
  } else {
    riesgo = 20;
  }

  // --- Explicación en lenguaje natural ------------------------
  let explicacion: string;
  if (segmento === 'NUEVO') {
    explicacion = n <= 1
      ? 'Cliente reciente: aún estamos conociendo su ritmo.'
      : `Lleva ${n} visitas desde que llegó; buen momento para fidelizarlo.`;
  } else if (cadenciaDias !== null && diasSinVenir !== null) {
    const ultima =
      diasSinVenir === 0 ? 'hoy' : diasSinVenir === 1 ? 'ayer' : `hace ${diasSinVenir} días`;
    if (ratio !== null && ratio <= 1.3) {
      explicacion = `Viene cada ~${cadenciaDias} días y está al día (última visita ${ultima}).`;
    } else {
      explicacion = `Solía venir cada ~${cadenciaDias} días, pero ya lleva ${diasSinVenir} sin aparecer.`;
    }
  } else if (diasSinVenir !== null) {
    explicacion = `Sin patrón claro de visitas; la última fue hace ${diasSinVenir} días.`;
  } else {
    explicacion = 'Todavía no registra visitas.';
  }

  return {
    clienteId: cliente.id,
    nombre: cliente.nombre,
    telefono: cliente.telefono,
    email: cliente.email,
    segmento,
    totalVisitas: n,
    ltv: Math.round(cliente.ltv),
    cadenciaDias,
    diasSinVenir,
    riesgo,
    mejorMomento: mejorMomento(fechas),
    explicacion,
  };
}

/** Mensaje 1-a-1 sugerido según el segmento (editable en la UI). */
export function sugerenciaMensaje(insight: InsightCliente, marca: string): string {
  const nombrePila = insight.nombre.split(' ')[0] ?? insight.nombre;
  switch (insight.segmento) {
    case 'EN_RIESGO':
      return `Hola ${nombrePila} 👋 Hace ${insight.diasSinVenir ?? 'varios'} días que no te vemos por ${marca} y ya te extrañamos. Esta semana tu bebida de siempre corre por nuestra cuenta, ¿te animas?`;
    case 'DORMIDO':
      return `Hola ${nombrePila}, soy del equipo de ${marca}. Queremos recuperarte: ven esta semana y el postre va por la casa 🎁 ¿Te reservamos tu mesa de siempre?`;
    case 'NUEVO':
      return `Hola ${nombrePila}, ¡gracias por visitarnos! En ${marca} los nuevos amigos acumulan puntos dobles en su segunda visita. Te esperamos pronto ✨`;
    case 'CAMPEON':
      return `Hola ${nombrePila}, por ser de nuestros clientes más queridos en ${marca}, te guardamos un lugar en el próximo evento exclusivo. ¿Te interesa?`;
    default:
      return `Hola ${nombrePila} 👋 Tenemos novedades en ${marca} que creemos que te van a encantar. ¡Pásate cuando quieras!`;
  }
}

/** Radar completo: segmentos, prioridades, cumpleaños, pulso y narrativa. */
export function calcularRadar(entrada: EntradaInsights): RadarData {
  const ahora = new Date();
  const hoy0 = new Date(ahora);
  hoy0.setHours(0, 0, 0, 0);

  // Índice de visitas por cliente
  const fechasPorCliente = new Map<string, string[]>();
  for (const v of entrada.visitas) {
    const lista = fechasPorCliente.get(v.clienteId);
    if (lista) lista.push(v.fecha);
    else fechasPorCliente.set(v.clienteId, [v.fecha]);
  }

  const ltvs = entrada.clientes.map((c) => c.ltv).sort((a, b) => a - b);
  const ltvP75 = ltvs[Math.floor(ltvs.length * 0.75)] ?? 0;
  const ltvMax = ltvs[ltvs.length - 1] ?? 1;

  const insights = entrada.clientes.map((c) =>
    calcularInsightCliente(c, fechasPorCliente.get(c.id) ?? [], ltvP75, ahora)
  );

  // --- Distribución por segmento ------------------------------
  const ORDEN: SegmentoCliente[] = ['CAMPEON', 'LEAL', 'PROMETEDOR', 'NUEVO', 'OCASIONAL', 'EN_RIESGO', 'DORMIDO'];
  const segmentos = ORDEN.map((segmento) => {
    const del = insights.filter((i) => i.segmento === segmento);
    return {
      segmento,
      total: del.length,
      ltvTotal: Math.round(del.reduce((s, i) => s + i.ltv, 0)),
    };
  });

  // --- Prioridades de contacto --------------------------------
  const prioridades = insights
    .filter((i) => i.segmento === 'EN_RIESGO' || i.segmento === 'DORMIDO')
    .sort((a, b) => {
      const puntajeA = (a.riesgo / 100) * 0.55 + (a.ltv / Math.max(1, ltvMax)) * 0.45;
      const puntajeB = (b.riesgo / 100) * 0.55 + (b.ltv / Math.max(1, ltvMax)) * 0.45;
      return puntajeB - puntajeA;
    })
    .slice(0, 12);

  // --- Cumpleaños próximos (14 días) ---------------------------
  const cumpleanos: CumpleProximo[] = entrada.clientes
    .flatMap((c) => {
      if (!c.fechaNacimiento) return [];
      const dias = diasParaCumple(c.fechaNacimiento);
      if (dias === null || dias > 14) return [];
      return [{
        clienteId: c.id,
        nombre: c.nombre,
        telefono: c.telefono,
        fecha: c.fechaNacimiento,
        dias,
        edad: calcularEdad(c.fechaNacimiento),
      }];
    })
    .sort((a, b) => a.dias - b.dias)
    .slice(0, 8);

  // --- Pulso de hoy ---------------------------------------------
  const horaActual = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  const reservasActivas = entrada.reservasHoy.filter((r) => r.estado !== 'CANCELADA');
  const siguienteReserva = reservasActivas
    .filter((r) => r.hora >= horaActual && r.estado !== 'COMPLETADA')
    .sort((a, b) => a.hora.localeCompare(b.hora))[0];
  const citasActivas = entrada.citasHoy.filter((c) => c.estado !== 'CANCELADA');
  const siguienteCita = citasActivas
    .filter((c) => c.horaInicio >= horaActual && c.estado !== 'COMPLETADA')
    .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio))[0];

  const enRiesgo = insights.filter((i) => i.segmento === 'EN_RIESGO');
  const visitasHoy = entrada.visitas.filter((v) => new Date(v.fecha) >= hoy0).length;

  const pulso: PulsoHoy = {
    visitasHoy,
    reservasHoy: reservasActivas.length,
    proximaReserva: siguienteReserva
      ? `${siguienteReserva.hora} · ${siguienteReserva.cliente.nombre.split(' ').slice(0, 2).join(' ')} (${siguienteReserva.numPersonas} pers.)`
      : null,
    citasHoy: citasActivas.length,
    proximaCita: siguienteCita
      ? `${siguienteCita.horaInicio} · ${siguienteCita.servicioNombre} con ${siguienteCita.staff.nombre.split(' ')[0]}`
      : null,
    clientesEnRiesgo: enRiesgo.length,
    ltvEnRiesgo: Math.round(enRiesgo.reduce((s, i) => s + i.ltv, 0)),
  };

  // --- Narrativa semanal (todo calculado, nada inventado) ------
  const narrativa: string[] = [];
  const hace7 = new Date(hoy0.getTime() - 7 * DIA_MS);
  const hace14 = new Date(hoy0.getTime() - 14 * DIA_MS);
  const hace30 = new Date(hoy0.getTime() - 30 * DIA_MS);

  let ingresos7 = 0;
  let ingresosPrev = 0;
  let ingresos30 = 0;
  const porDiaSemana = new Map<number, number>();
  const gasto7PorCliente = new Map<string, { total: number; visitas: number }>();

  for (const v of entrada.visitas) {
    const f = new Date(v.fecha);
    if (f >= hace30) {
      ingresos30 += v.monto;
      porDiaSemana.set(f.getDay(), (porDiaSemana.get(f.getDay()) ?? 0) + v.monto);
    }
    if (f >= hace7) {
      ingresos7 += v.monto;
      const previo = gasto7PorCliente.get(v.clienteId) ?? { total: 0, visitas: 0 };
      gasto7PorCliente.set(v.clienteId, { total: previo.total + v.monto, visitas: previo.visitas + 1 });
    } else if (f >= hace14) {
      ingresosPrev += v.monto;
    }
  }

  if (ingresosPrev > 0) {
    const delta = Math.round(((ingresos7 - ingresosPrev) / ingresosPrev) * 100);
    narrativa.push(
      delta >= 0
        ? `Facturaste ${entrada.moneda(ingresos7)} en los últimos 7 días, ${delta}% más que la semana anterior.`
        : `Facturaste ${entrada.moneda(ingresos7)} en los últimos 7 días, ${Math.abs(delta)}% menos que la semana anterior.`
    );
  }

  const [mejorDia] = [...porDiaSemana.entries()].sort((a, b) => b[1] - a[1]);
  if (mejorDia && ingresos30 > 0) {
    const [dia, monto] = mejorDia;
    narrativa.push(
      `Los ${DIAS_PLURAL[dia] ?? ''} son tu mejor día: concentran el ${Math.round((monto / ingresos30) * 100)}% de los ingresos del mes.`
    );
  }

  const [topSemana] = [...gasto7PorCliente.entries()].sort((a, b) => b[1].total - a[1].total);
  if (topSemana) {
    const cliente = entrada.clientes.find((c) => c.id === topSemana[0]);
    if (cliente && topSemana[1].total > 0) {
      narrativa.push(
        `${cliente.nombre} fue tu mejor cliente de la semana: ${entrada.moneda(topSemana[1].total)} en ${topSemana[1].visitas} visita${topSemana[1].visitas === 1 ? '' : 's'}.`
      );
    }
  }

  if (enRiesgo.length > 0) {
    narrativa.push(
      `${enRiesgo.length} cliente${enRiesgo.length === 1 ? '' : 's'} con ${entrada.moneda(pulso.ltvEnRiesgo)} de valor histórico se están enfriando — el Radar sugiere contactarlos esta semana.`
    );
  }

  if (cumpleanos.length > 0) {
    const estaSemana = cumpleanos.filter((c) => c.dias <= 7).length;
    if (estaSemana > 0) {
      narrativa.push(`${estaSemana} cliente${estaSemana === 1 ? ' cumple' : 's cumplen'} años en los próximos 7 días: un saludo a tiempo vale oro.`);
    }
  }

  return {
    generadoEn: ahora.toISOString(),
    segmentos,
    prioridades,
    cumpleanos,
    pulso,
    narrativa,
  };
}

/** Detalle individual para el perfil del cliente. */
export function calcularDetalleCliente(
  cliente: Cliente,
  fechasISO: string[],
  ltvP75: number,
  marca: string
): InsightClienteDetalle {
  const base = calcularInsightCliente(cliente, fechasISO, ltvP75);
  return {
    ...base,
    fechasVisitas: [...fechasISO].sort(),
    sugerenciaMensaje: sugerenciaMensaje(base, marca),
  };
}
