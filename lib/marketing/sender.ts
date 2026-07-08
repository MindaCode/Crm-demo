import { prisma } from '@/lib/prisma/client';
import { resolverVariables } from '@/lib/utils/formatters';
import type { CanalEnvio } from '@/types';

/**
 * Capa de envío de mensajes de marketing — DESACOPLADA del proveedor.
 *
 * DECISIÓN ARQUITECTURAL: el envío real (Twilio, SendGrid, WhatsApp
 * Business API) se inyecta implementando la interfaz MessageProvider.
 * Hoy se usa ConsoleProvider (stub que loguea), pero el contrato ya es
 * el definitivo: cambiar de proveedor NO toca la lógica de campañas.
 * El log en promocion_envios se escribe SIEMPRE, sea cual sea el canal.
 */

/** Mensaje individual listo para despachar por un proveedor. */
export interface OutboundMessage {
  /** Canal por el que debe salir el mensaje. */
  canal: CanalEnvio;
  /** Destino: email o teléfono según el canal. */
  destino: string;
  /** Asunto (solo relevante para EMAIL). */
  asunto: string;
  /** Cuerpo con las variables ya resueltas. */
  cuerpo: string;
}

/** Resultado del despacho de un mensaje individual. */
export interface SendResult {
  ok: boolean;
  /** Detalle del error si ok === false. */
  error?: string;
}

/** Contrato que debe cumplir cualquier proveedor de mensajería. */
export interface MessageProvider {
  send(mensaje: OutboundMessage): Promise<SendResult>;
}

/**
 * Proveedor stub: simula el envío y lo registra en consola del servidor.
 * Sustituir por TwilioProvider / SendGridProvider / WhatsAppProvider
 * cuando el cliente contrate el canal correspondiente.
 */
class ConsoleProvider implements MessageProvider {
  async send(mensaje: OutboundMessage): Promise<SendResult> {
    console.info(
      `[marketing] (${mensaje.canal}) → ${mensaje.destino}: "${mensaje.cuerpo.slice(0, 80)}..."`
    );
    return { ok: true };
  }
}

/** Proveedor activo. Punto único de sustitución al integrar un canal real. */
const provider: MessageProvider = new ConsoleProvider();

/**
 * Resuelve el campo de destino del cliente según el canal.
 * @returns null si el cliente no tiene el dato de contacto necesario.
 */
function destinoPorCanal(
  canal: CanalEnvio,
  cliente: { email: string | null; telefono: string | null }
): string | null {
  return canal === 'EMAIL' ? cliente.email : cliente.telefono;
}

/**
 * Envía una promoción a todos los clientes de su segmento.
 * - Segmento = clientes activos que tienen AL MENOS UNO de los tags
 *   de la promoción (si no hay tags, aplica a todos los clientes).
 * - Cada envío se registra en promocion_envios con su estado final.
 * @returns Resumen { enviados, fallidos }.
 */
export async function enviarPromocion(
  promocionId: string
): Promise<{ enviados: number; fallidos: number }> {
  const promocion = await prisma.promocion.findUniqueOrThrow({
    where: { id: promocionId },
  });

  // Construye el segmento de destinatarios
  const clientes = await prisma.cliente.findMany({
    where: {
      deletedAt: null,
      ...(promocion.segmentoTags.length > 0
        ? { tags: { some: { tag: { nombre: { in: promocion.segmentoTags } } } } }
        : {}),
    },
    select: { id: true, nombre: true, email: true, telefono: true, puntosAcumulados: true },
  });

  let enviados = 0;
  let fallidos = 0;

  for (const cliente of clientes) {
    const destino = destinoPorCanal(promocion.tipo, cliente);

    let resultado: SendResult;
    if (!destino) {
      resultado = { ok: false, error: 'Cliente sin dato de contacto para el canal' };
    } else {
      resultado = await provider.send({
        canal: promocion.tipo,
        destino,
        asunto: promocion.titulo,
        cuerpo: resolverVariables(promocion.mensaje, {
          nombre: cliente.nombre,
          puntos: cliente.puntosAcumulados,
        }),
      });
    }

    // El log se escribe SIEMPRE, independiente del resultado del canal
    await prisma.promocionEnvio.create({
      data: {
        promocionId: promocion.id,
        clienteId: cliente.id,
        estado: resultado.ok ? 'ENVIADO' : 'FALLIDO',
      },
    });

    resultado.ok ? enviados++ : fallidos++;
  }

  return { enviados, fallidos };
}
