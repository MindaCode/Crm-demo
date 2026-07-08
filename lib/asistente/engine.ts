import {
  calcularInsightCliente,
  calcularRadar,
  sugerenciaMensaje,
  type EntradaInsights,
} from '@/lib/insights/engine';
import type {
  AccionAsistente,
  Cliente,
  InsightCliente,
  RespuestaAsistente,
} from '@/types';

/**
 * Motor del asistente del negocio — determinista y sin dependencias externas.
 *
 * DECISIÓN ARQUITECTURAL: en la demo el asistente NO llama a un LLM.
 * Es un motor de intenciones en español que razona sobre el mismo
 * snapshot que alimenta el Radar (clientes, visitas, reservas, citas),
 * responde con datos reales y propone acciones ejecutables. Esto hace
 * que la demo sea instantánea, sin API keys y sin costo por mensaje.
 *
 * Para producción, este módulo es el punto de sustitución: la firma
 * (mensaje + EntradaInsights → RespuestaAsistente) se mantiene y la
 * implementación pasa a llamar a Claude (model claude-opus-4-8) con
 * tool-use sobre los mismos endpoints del CRM.
 */

const DIA_MS = 86_400_000;

/** Normaliza texto para matching de intenciones (minúsculas, sin acentos). */
function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[¿?¡!.,;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function contiene(texto: string, ...claves: string[]): boolean {
  return claves.some((c) => texto.includes(c));
}

const SUGERENCIAS_BASE = [
  '¿Cómo va el negocio hoy?',
  '¿A quién estoy por perder?',
  '¿Cuánto facturé esta semana?',
  'Cumpleaños próximos',
  'Crea una campaña para clientes VIP',
];

// ------------------------------------------------------------
// Contexto precalculado por consulta
// ------------------------------------------------------------

interface Contexto {
  entrada: EntradaInsights;
  marca: string;
  radar: ReturnType<typeof calcularRadar>;
  moneda: (m: number) => string;
}

function construirContexto(entrada: EntradaInsights, marca: string): Contexto {
  return { entrada, marca, radar: calcularRadar(entrada), moneda: entrada.moneda };
}

// ------------------------------------------------------------
// Detección de clientes mencionados
// ------------------------------------------------------------

function buscarClientesMencionados(texto: string, clientes: Cliente[]): Cliente[] {
  const q = normalizar(texto);
  const encontrados: Cliente[] = [];
  for (const c of clientes) {
    const nombre = normalizar(c.nombre);
    const partes = nombre.split(' ');
    const nombrePila = partes[0] ?? '';
    // Nombre completo, o nombre de pila + algún apellido presentes en el texto
    const completo = q.includes(nombre);
    const pilaYApellido =
      nombrePila.length >= 3 &&
      q.includes(nombrePila) &&
      partes.slice(1).some((p) => p.length >= 4 && q.includes(p));
    if (completo || pilaYApellido) encontrados.push(c);
  }
  return encontrados.slice(0, 3);
}

// ------------------------------------------------------------
// Intenciones
// ------------------------------------------------------------

function resumenNegocio(ctx: Contexto): RespuestaAsistente {
  const { radar, marca } = ctx;
  const lineas = [
    `Así va **${marca}** ahora mismo:`,
    `• **${radar.pulso.visitasHoy}** visitas registradas hoy`,
    `• **${radar.pulso.reservasHoy}** reservas para hoy${radar.pulso.proximaReserva ? ` (próxima: ${radar.pulso.proximaReserva})` : ''}`,
    `• **${radar.pulso.citasHoy}** citas en agenda${radar.pulso.proximaCita ? ` (próxima: ${radar.pulso.proximaCita})` : ''}`,
    `• **${radar.pulso.clientesEnRiesgo}** clientes enfriándose (${ctx.moneda(radar.pulso.ltvEnRiesgo)} en juego)`,
  ];
  if (radar.narrativa.length > 0) {
    lineas.push('', 'Mi lectura de la semana:');
    for (const frase of radar.narrativa.slice(0, 3)) lineas.push(`• ${frase}`);
  }
  return {
    respuesta: lineas.join('\n'),
    acciones: [{ tipo: 'link', etiqueta: 'Ver dashboard completo', href: '/' }],
    sugerencias: ['¿A quién estoy por perder?', '¿Cuánto facturé esta semana?'],
  };
}

function clientesEnRiesgo(ctx: Contexto): RespuestaAsistente {
  const prioridades = ctx.radar.prioridades;
  if (prioridades.length === 0) {
    return {
      respuesta: '🎉 Buenas noticias: nadie está fuera de su ritmo habitual de visita esta semana.',
      sugerencias: ['¿Cómo va el negocio hoy?', 'Cumpleaños próximos'],
    };
  }
  const top = prioridades.slice(0, 5);
  const lineas = [
    `Detecté **${prioridades.length} cliente${prioridades.length === 1 ? '' : 's'}** rompiendo su ritmo habitual. Los más urgentes:`,
    ...top.map((p) => `• **${p.nombre}** (riesgo ${p.riesgo}%) — ${p.explicacion}`),
    '',
    `Hay ${ctx.moneda(ctx.radar.pulso.ltvEnRiesgo)} de valor histórico en juego. ¿Les envío un mensaje de reactivación personalizado a cada uno?`,
  ];
  return {
    respuesta: lineas.join('\n'),
    acciones: [
      {
        tipo: 'reactivar',
        etiqueta: `Enviar reactivación a ${top.length} clientes`,
        envios: top.map((p) => ({
          clienteId: p.clienteId,
          nombre: p.nombre,
          mensaje: sugerenciaMensaje(p, ctx.marca),
          canal: 'WHATSAPP' as const,
        })),
      },
      { tipo: 'link', etiqueta: 'Abrir el Radar', href: '/radar' },
    ],
  };
}

function cumpleanos(ctx: Contexto): RespuestaAsistente {
  const proximos = ctx.radar.cumpleanos;
  if (proximos.length === 0) {
    return { respuesta: 'No hay cumpleaños en los próximos 14 días.', sugerencias: SUGERENCIAS_BASE };
  }
  const lineas = [
    `**${proximos.length} cliente${proximos.length === 1 ? '' : 's'}** cumplen años pronto:`,
    ...proximos.slice(0, 6).map((c) => {
      const cuando = c.dias === 0 ? '**¡hoy!** 🎂' : c.dias === 1 ? 'mañana' : `en ${c.dias} días`;
      return `• **${c.nombre}** — ${cuando}`;
    }),
    '',
    'Un saludo a tiempo vale oro. ¿Les registro el saludo de cumpleaños?',
  ];
  const conContacto = proximos.filter((c) => c.dias <= 7);
  return {
    respuesta: lineas.join('\n'),
    acciones: [
      ...(conContacto.length > 0
        ? [{
            tipo: 'reactivar' as const,
            etiqueta: `Registrar saludo a ${conContacto.length} cumpleañeros`,
            envios: conContacto.map((c) => ({
              clienteId: c.clienteId,
              nombre: c.nombre,
              mensaje: `¡Feliz cumpleaños, ${c.nombre.split(' ')[0]}! 🎂 De parte de todo el equipo de ${ctx.marca}. Esta semana tienes un detalle esperándote, ¡ven a celebrarlo!`,
              canal: 'WHATSAPP' as const,
            })),
          }]
        : []),
      { tipo: 'link', etiqueta: 'Ver en el Radar', href: '/radar' },
    ],
  };
}

function facturacion(ctx: Contexto, texto: string): RespuestaAsistente {
  const ahora = new Date();
  const hoy0 = new Date(ahora);
  hoy0.setHours(0, 0, 0, 0);

  let desde: Date;
  let hasta = ahora;
  let etiqueta: string;
  if (contiene(texto, 'hoy', 'dia de hoy')) {
    desde = hoy0;
    etiqueta = 'hoy';
  } else if (contiene(texto, 'ayer')) {
    desde = new Date(hoy0.getTime() - DIA_MS);
    hasta = hoy0;
    etiqueta = 'ayer';
  } else if (contiene(texto, 'semana')) {
    desde = new Date(hoy0.getTime() - 7 * DIA_MS);
    etiqueta = 'en los últimos 7 días';
  } else {
    desde = new Date(hoy0.getTime() - 30 * DIA_MS);
    etiqueta = 'en los últimos 30 días';
  }

  let total = 0;
  let compras = 0;
  for (const v of ctx.entrada.visitas) {
    const f = new Date(v.fecha);
    if (v.monto > 0 && f >= desde && f <= hasta) {
      total += v.monto;
      compras++;
    }
  }

  const lineas = [
    `Facturaste **${ctx.moneda(total)}** ${etiqueta}, en ${compras} consumo${compras === 1 ? '' : 's'}.`,
  ];
  if (compras > 0) lineas.push(`Ticket promedio del periodo: **${ctx.moneda(total / compras)}**.`);

  return {
    respuesta: lineas.join('\n'),
    acciones: [{ tipo: 'link', etiqueta: 'Ver gráfico de ingresos', href: '/' }],
    sugerencias: ['¿Cuál es mi mejor día de la semana?', '¿Quiénes son mis mejores clientes?'],
  };
}

function mejorDia(ctx: Contexto): RespuestaAsistente {
  const frase = ctx.radar.narrativa.find((n) => n.includes('mejor día'));
  return {
    respuesta: frase ?? 'Aún no tengo suficientes datos para detectar tu mejor día.',
    acciones: [{ tipo: 'link', etiqueta: 'Ver afluencia por hora', href: '/' }],
  };
}

function mejoresClientes(ctx: Contexto): RespuestaAsistente {
  const top = [...ctx.entrada.clientes].sort((a, b) => b.ltv - a.ltv).slice(0, 5);
  return {
    respuesta: [
      'Tus 5 clientes de mayor valor histórico:',
      ...top.map((c, i) => `• ${i + 1}. **${c.nombre}** — ${ctx.moneda(c.ltv)} (${c.puntosAcumulados} pts)`),
    ].join('\n'),
    acciones: [{ tipo: 'link', etiqueta: 'Ver lista de clientes', href: '/clientes?orderBy=ltv' }],
    sugerencias: ['Crea una campaña para clientes VIP'],
  };
}

function reservasHoy(ctx: Contexto): RespuestaAsistente {
  const activas = ctx.entrada.reservasHoy.filter((r) => r.estado !== 'CANCELADA');
  if (activas.length === 0) {
    return {
      respuesta: 'No hay reservas activas para hoy.',
      acciones: [{ tipo: 'link', etiqueta: 'Crear una reserva', href: '/reservas' }],
    };
  }
  const pendientes = activas
    .filter((r) => r.estado === 'CONFIRMADA' || r.estado === 'PENDIENTE')
    .sort((a, b) => a.hora.localeCompare(b.hora));
  return {
    respuesta: [
      `Hoy tienes **${activas.length} reservas**${pendientes.length ? `, ${pendientes.length} por llegar:` : '.'}`,
      ...pendientes.slice(0, 6).map(
        (r) => `• ${r.hora} — **${r.cliente.nombre}** (${r.numPersonas} pers.)${r.estado === 'PENDIENTE' ? ' · por confirmar' : ''}`
      ),
    ].join('\n'),
    acciones: [{ tipo: 'link', etiqueta: 'Abrir reservas', href: '/reservas' }],
  };
}

function citasHoy(ctx: Contexto): RespuestaAsistente {
  const activas = ctx.entrada.citasHoy.filter((c) => c.estado !== 'CANCELADA');
  if (activas.length === 0) {
    return {
      respuesta: 'La agenda de hoy está libre.',
      acciones: [{ tipo: 'link', etiqueta: 'Agendar una cita', href: '/agenda' }],
    };
  }
  const proximas = activas
    .filter((c) => c.estado !== 'COMPLETADA')
    .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
  return {
    respuesta: [
      `Hoy hay **${activas.length} citas** en agenda${proximas.length ? `, ${proximas.length} pendientes:` : '.'}`,
      ...proximas.slice(0, 6).map(
        (c) => `• ${c.horaInicio} — ${c.servicioNombre} con **${c.staff.nombre.split(' ')[0]}**`
      ),
    ].join('\n'),
    acciones: [{ tipo: 'link', etiqueta: 'Abrir agenda', href: '/agenda' }],
  };
}

function totalClientes(ctx: Contexto): RespuestaAsistente {
  const seg = ctx.radar.segmentos;
  const buscar = (s: string) => seg.find((x) => x.segmento === s)?.total ?? 0;
  return {
    respuesta: [
      `Tienes **${ctx.entrada.clientes.length} clientes** registrados:`,
      `• ${buscar('CAMPEON')} campeones y ${buscar('LEAL')} leales (tu núcleo fiel)`,
      `• ${buscar('PROMETEDOR')} prometedores y ${buscar('NUEVO')} nuevos`,
      `• ${buscar('EN_RIESGO')} en riesgo y ${buscar('DORMIDO')} dormidos`,
    ].join('\n'),
    acciones: [
      { tipo: 'link', etiqueta: 'Ver clientes', href: '/clientes' },
      { tipo: 'link', etiqueta: 'Ver segmentos en el Radar', href: '/radar' },
    ],
  };
}

/** Infiere el segmento objetivo de una campaña a partir del texto. */
function inferirSegmento(texto: string): { tags: string[]; nombre: string } {
  if (contiene(texto, 'vip', 'mejores')) return { tags: ['VIP'], nombre: 'clientes VIP' };
  if (contiene(texto, 'frecuente')) return { tags: ['Frecuente'], nombre: 'clientes frecuentes' };
  if (contiene(texto, 'nuevo')) return { tags: ['Nuevo'], nombre: 'clientes nuevos' };
  if (contiene(texto, 'corporativo', 'empresa')) return { tags: ['Corporativo'], nombre: 'clientes corporativos' };
  if (contiene(texto, 'brunch')) return { tags: ['Brunch'], nombre: 'amantes del brunch' };
  return { tags: [], nombre: 'todos los clientes' };
}

function crearCampana(ctx: Contexto, texto: string): RespuestaAsistente {
  const { tags, nombre } = inferirSegmento(texto);
  const conDescuento = contiene(texto, 'descuento', '2x1', 'promo', 'oferta');

  const titulo = conDescuento
    ? `Oferta especial para ${nombre}`
    : `Novedades de ${ctx.marca}`;
  const mensaje = conDescuento
    ? `Hola {{nombre}} 👋 Esta semana en ${ctx.marca} tenemos algo especial para ti: presenta este mensaje y llévate un descuento en tu próxima visita. ¡Te esperamos!`
    : `Hola {{nombre}}, en ${ctx.marca} tenemos novedades que te van a encantar. Recuerda que tienes {{puntos}} puntos acumulados por usar. ¡Pásate cuando quieras!`;

  return {
    respuesta: [
      `Te preparé un borrador de campaña por WhatsApp para **${nombre}**:`,
      '',
      `**${titulo}**`,
      `"${mensaje.replaceAll('{{nombre}}', 'Ana').replaceAll('{{puntos}}', '120')}"`,
      '',
      'Las variables {{nombre}} y {{puntos}} se personalizan por cliente. ¿La creo? Podrás revisarla y enviarla desde Marketing.',
    ].join('\n'),
    acciones: [
      {
        tipo: 'campana',
        etiqueta: 'Crear borrador de campaña',
        payload: { titulo, mensaje, tipo: 'WHATSAPP', segmentoTags: tags },
      },
      { tipo: 'link', etiqueta: 'Ir a Marketing', href: '/marketing' },
    ],
  };
}

function fichaCliente(ctx: Contexto, cliente: Cliente): RespuestaAsistente {
  const fechas = ctx.entrada.visitas.filter((v) => v.clienteId === cliente.id).map((v) => v.fecha);
  const ltvs = ctx.entrada.clientes.map((c) => c.ltv).sort((a, b) => a - b);
  const ltvP75 = ltvs[Math.floor(ltvs.length * 0.75)] ?? 0;
  // Reusa la lectura individual del motor de insights
  const insight: InsightCliente | undefined = ctx.radar.prioridades.find((p) => p.clienteId === cliente.id);
  const lectura = insight ?? calcularInsightCliente(cliente, fechas, ltvP75);

  const lineas = [
    `**${cliente.nombre}**`,
    `• Valor histórico: **${ctx.moneda(cliente.ltv)}** en ${lectura.totalVisitas} visitas`,
    `• Puntos disponibles: **${cliente.puntosAcumulados}**`,
    `• ${lectura.explicacion}`,
  ];
  if (lectura.mejorMomento) lineas.push(`• Suele venir ${lectura.mejorMomento}.`);
  if (cliente.telefono) lineas.push(`• Contacto: ${cliente.telefono}`);

  const acciones: AccionAsistente[] = [
    { tipo: 'link', etiqueta: 'Abrir su perfil', href: `/clientes/${cliente.id}` },
  ];
  if (lectura.segmento === 'EN_RIESGO' || lectura.segmento === 'DORMIDO') {
    acciones.unshift({
      tipo: 'reactivar',
      etiqueta: `Enviar reactivación a ${cliente.nombre.split(' ')[0]}`,
      envios: [{
        clienteId: cliente.id,
        nombre: cliente.nombre,
        mensaje: sugerenciaMensaje(lectura, ctx.marca),
        canal: 'WHATSAPP',
      }],
    });
  }

  return { respuesta: lineas.join('\n'), acciones };
}

function ayuda(ctx: Contexto): RespuestaAsistente {
  return {
    respuesta: [
      `Soy el copiloto de **${ctx.marca}**: leo todo el CRM en tiempo real y puedo ejecutar acciones por ti. Pregúntame, por ejemplo:`,
      '• "¿Cómo va el negocio hoy?" — pulso y lectura de la semana',
      '• "¿A quién estoy por perder?" — riesgo de fuga y reactivación 1-clic',
      '• "¿Cuánto facturé esta semana?" — ventas por periodo',
      '• "Reservas de hoy" / "Citas de hoy" — operación del día',
      '• "Crea una campaña con descuento para VIP" — borradores de marketing',
      '• O escribe el nombre de un cliente para ver su ficha completa.',
    ].join('\n'),
    sugerencias: SUGERENCIAS_BASE,
  };
}

// ------------------------------------------------------------
// Enrutador principal
// ------------------------------------------------------------

export function responderAsistente(
  mensaje: string,
  entrada: EntradaInsights,
  marca: string
): RespuestaAsistente {
  const ctx = construirContexto(entrada, marca);
  const texto = normalizar(mensaje);

  if (!texto || contiene(texto, 'ayuda', 'que puedes hacer', 'que sabes hacer', 'hola', 'buenas', 'help')) {
    return ayuda(ctx);
  }

  // Cliente mencionado por nombre → su ficha (prioridad alta)
  const mencionados = buscarClientesMencionados(mensaje, ctx.entrada.clientes);
  if (mencionados.length === 1 && mencionados[0]) {
    return fichaCliente(ctx, mencionados[0]);
  }
  if (mencionados.length > 1) {
    return {
      respuesta: [
        'Encontré varios clientes con ese nombre, ¿a cuál te refieres?',
        ...mencionados.map((c) => `• **${c.nombre}**`),
      ].join('\n'),
      acciones: mencionados.map((c) => ({
        tipo: 'link' as const,
        etiqueta: c.nombre,
        href: `/clientes/${c.id}`,
      })),
    };
  }

  if (contiene(texto, 'campana', 'campaña', 'promocion', 'descuento', 'oferta', '2x1', 'marketing')) {
    return crearCampana(ctx, texto);
  }
  if (contiene(texto, 'riesgo', 'fuga', 'perder', 'perdiendo', 'enfriando', 'dormido', 'inactivo', 'reactivar', 'no vienen', 'no regresan', 'radar')) {
    return clientesEnRiesgo(ctx);
  }
  if (contiene(texto, 'cumple')) {
    return cumpleanos(ctx);
  }
  if (contiene(texto, 'mejor dia', 'que dia')) {
    return mejorDia(ctx);
  }
  if (contiene(texto, 'factur', 'vend', 'ingres', 'caja', 'gane', 'ganancia', 'venta')) {
    return facturacion(ctx, texto);
  }
  if (contiene(texto, 'mejores clientes', 'top clientes', 'mas gastan', 'mayor valor', 'vip')) {
    return mejoresClientes(ctx);
  }
  if (contiene(texto, 'reserva', 'mesa')) {
    return reservasHoy(ctx);
  }
  if (contiene(texto, 'cita', 'agenda', 'turno')) {
    return citasHoy(ctx);
  }
  if (contiene(texto, 'cuantos clientes', 'total de clientes', 'clientes tengo', 'segmento')) {
    return totalClientes(ctx);
  }
  if (contiene(texto, 'como va', 'resumen', 'negocio', 'pulso', 'hoy')) {
    return resumenNegocio(ctx);
  }

  return {
    respuesta: [
      'No estoy seguro de haber entendido. Puedo ayudarte con ventas, clientes en riesgo, cumpleaños, reservas, citas y campañas.',
      'También puedes escribir el nombre de un cliente para ver su ficha.',
    ].join('\n'),
    sugerencias: SUGERENCIAS_BASE,
  };
}
