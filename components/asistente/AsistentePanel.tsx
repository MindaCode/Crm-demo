'use client';

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { Icon } from '@/components/layout/Icons';
import { useToast } from '@/components/ui/Toast';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import type { AccionAsistente, RespuestaAsistente } from '@/types';

/**
 * Copiloto IA del negocio — botón flotante + panel de chat.
 *
 * Conversa en lenguaje natural sobre TODO el CRM (ventas, riesgo de fuga,
 * cumpleaños, reservas, citas, fichas de cliente) y ejecuta acciones:
 * los botones de acción disparan los endpoints reales del CRM, así que
 * "reactivar clientes" o "crear campaña" quedan registrados de verdad.
 *
 * Se abre con el botón flotante o desde la paleta de comandos
 * (evento window 'abrir-asistente').
 */

interface MensajeChat {
  rol: 'usuario' | 'ia';
  texto: string;
  acciones?: AccionAsistente[];
  sugerencias?: string[];
}

const SUGERENCIAS_INICIALES = [
  '¿Cómo va el negocio hoy?',
  '¿A quién estoy por perder?',
  '¿Cuánto facturé esta semana?',
  'Cumpleaños próximos',
];

/** Render de markdown-lite: **negritas** y saltos de línea. */
function TextoIA({ texto }: { texto: string }) {
  return (
    <div className="space-y-1">
      {texto.split('\n').map((linea, i) => {
        if (!linea.trim()) return <div key={i} className="h-1" />;
        const partes = linea.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i} className={clsx('text-xs leading-relaxed', linea.startsWith('•') && 'pl-1')}>
            {partes.map((p, j) =>
              p.startsWith('**') && p.endsWith('**') ? (
                <strong key={j} className="font-semibold text-content-primary">{p.slice(2, -2)}</strong>
              ) : (
                <Fragment key={j}>{p}</Fragment>
              )
            )}
          </p>
        );
      })}
    </div>
  );
}

export function AsistentePanel() {
  const router = useRouter();
  const { toast } = useToast();
  const { config } = useTenantConfig();

  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [ejecutadas, setEjecutadas] = useState<Set<string>>(new Set());
  const finRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // La paleta de comandos (y cualquier otro punto) puede abrir el copiloto
  useEffect(() => {
    const abrir = () => setAbierto(true);
    window.addEventListener('abrir-asistente', abrir);
    return () => window.removeEventListener('abrir-asistente', abrir);
  }, []);

  // Saludo inicial la primera vez que se abre
  useEffect(() => {
    if (abierto && mensajes.length === 0) {
      setMensajes([{
        rol: 'ia',
        texto: `Hola 👋 Soy el copiloto de **${config.brandName}**. Tengo acceso a todo tu CRM en tiempo real: ventas, clientes, reservas, citas y campañas.\n¿Qué quieres saber?`,
        sugerencias: SUGERENCIAS_INICIALES,
      }]);
    }
    if (abierto) requestAnimationFrame(() => inputRef.current?.focus());
  }, [abierto, mensajes.length, config.brandName]);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensajes, pensando]);

  const enviar = useCallback(async (pregunta: string) => {
    const limpio = pregunta.trim();
    if (!limpio || pensando) return;
    setTexto('');
    setMensajes((prev) => [...prev, { rol: 'usuario', texto: limpio }]);
    setPensando(true);

    // Pausa breve: la respuesta es instantánea, pero el ritmo conversacional
    // hace legible el intercambio.
    const espera = new Promise((r) => setTimeout(r, 450 + Math.random() * 450));

    try {
      const res = await fetch('/api/asistente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: limpio }),
      });
      const body: RespuestaAsistente = res.ok
        ? await res.json()
        : { respuesta: 'Tuve un problema procesando tu pregunta. Intenta de nuevo.' };
      await espera;
      setMensajes((prev) => [
        ...prev,
        { rol: 'ia', texto: body.respuesta, acciones: body.acciones, sugerencias: body.sugerencias },
      ]);
    } catch {
      await espera;
      setMensajes((prev) => [...prev, { rol: 'ia', texto: 'No pude conectarme. Revisa tu conexión e intenta de nuevo.' }]);
    } finally {
      setPensando(false);
    }
  }, [pensando]);

  /** Ejecuta una acción propuesta reutilizando los endpoints reales del CRM. */
  async function ejecutarAccion(accion: AccionAsistente, clave: string) {
    if (accion.tipo === 'link') {
      router.push(accion.href);
      return;
    }
    if (ejecutadas.has(clave)) return;
    setEjecutadas((prev) => new Set(prev).add(clave));

    if (accion.tipo === 'reactivar') {
      let ok = 0;
      for (const envio of accion.envios) {
        const res = await fetch('/api/insights/reactivar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clienteId: envio.clienteId, mensaje: envio.mensaje, canal: envio.canal }),
        }).catch(() => null);
        if (res?.ok) ok++;
      }
      setMensajes((prev) => [...prev, {
        rol: 'ia',
        texto: ok > 0
          ? `✅ Listo: registré **${ok} mensaje${ok === 1 ? '' : 's'}** personalizado${ok === 1 ? '' : 's'}. Quedaron en el historial de Marketing como "Reactivación personalizada".`
          : 'No pude registrar los envíos. Intenta desde el Radar.',
        acciones: ok > 0 ? [{ tipo: 'link', etiqueta: 'Ver en Marketing', href: '/marketing' }] : undefined,
      }]);
      if (ok > 0) toast(`${ok} reactivaciones registradas`, 'success');
      return;
    }

    if (accion.tipo === 'campana') {
      const res = await fetch('/api/promociones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(accion.payload),
      }).catch(() => null);
      if (res?.ok) {
        setMensajes((prev) => [...prev, {
          rol: 'ia',
          texto: `✅ Campaña **"${accion.payload.titulo}"** creada como borrador. Revísala y envíala cuando quieras desde Marketing.`,
          acciones: [{ tipo: 'link', etiqueta: 'Abrir Marketing', href: '/marketing' }],
        }]);
        toast('Campaña creada', 'success');
      } else {
        setMensajes((prev) => [...prev, { rol: 'ia', texto: 'No pude crear la campaña. Intenta desde Marketing.' }]);
      }
    }
  }

  return (
    <>
      {/* Botón flotante */}
      {!abierto && (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-label="Abrir asistente IA"
          className="group fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full py-3 pl-4 pr-5 text-white shadow-lg transition-transform hover:scale-105"
          style={{
            background: 'linear-gradient(135deg, var(--color-brand-primary), var(--color-brand-secondary))',
            boxShadow: '0 8px 24px color-mix(in srgb, var(--color-brand-primary) 45%, transparent)',
          }}
        >
          <span className="relative flex h-5 w-5 items-center justify-center">
            <Icon name="sparkles" className="h-5 w-5" />
            <span className="absolute -right-1 -top-1 h-2 w-2 animate-pulse rounded-full bg-[var(--color-brand-accent)]" />
          </span>
          <span className="text-sm font-semibold">Asistente IA</span>
        </button>
      )}

      {/* Panel de chat */}
      {abierto && (
        <div className="fixed bottom-0 right-0 z-50 flex h-[min(640px,100dvh)] w-full flex-col overflow-hidden border border-line/60 bg-surface shadow-2xl sm:bottom-5 sm:right-5 sm:h-[min(620px,calc(100dvh-40px))] sm:w-[390px] sm:rounded-2xl animate-fade-in-up">
          {/* Cabecera */}
          <div
            className="flex items-center gap-3 px-4 py-3 text-white"
            style={{ background: 'linear-gradient(135deg, var(--color-brand-primary), var(--color-brand-secondary))' }}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <Icon name="sparkles" className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold leading-tight">Copiloto IA</p>
              <p className="flex items-center gap-1.5 text-[11px] text-white/70">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                Conectado a todo el CRM de {config.brandName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              aria-label="Cerrar asistente"
              className="rounded-lg p-1.5 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>

          {/* Conversación */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-surface-muted/50 p-3">
            {mensajes.map((m, i) => (
              <div key={i} className={clsx('flex', m.rol === 'usuario' ? 'justify-end' : 'justify-start')}>
                <div
                  className={clsx(
                    'max-w-[85%] rounded-2xl px-3.5 py-2.5',
                    m.rol === 'usuario'
                      ? 'rounded-br-md text-white'
                      : 'rounded-bl-md border border-line/60 bg-surface text-content-primary shadow-[var(--shadow-xs)]'
                  )}
                  style={m.rol === 'usuario' ? { background: 'var(--color-brand-primary)' } : undefined}
                >
                  {m.rol === 'usuario' ? (
                    <p className="text-xs leading-relaxed">{m.texto}</p>
                  ) : (
                    <>
                      <TextoIA texto={m.texto} />
                      {m.acciones && m.acciones.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {m.acciones.map((a, j) => {
                            const clave = `${i}-${j}`;
                            const hecha = a.tipo !== 'link' && ejecutadas.has(clave);
                            return (
                              <button
                                key={j}
                                type="button"
                                disabled={hecha}
                                onClick={() => void ejecutarAccion(a, clave)}
                                className={clsx(
                                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all',
                                  a.tipo === 'link'
                                    ? 'border border-line/70 bg-surface-muted text-content-primary hover:border-brand-primary/40 hover:text-brand-primary'
                                    : hecha
                                      ? 'bg-emerald-500/10 text-emerald-600'
                                      : 'text-white hover:opacity-90'
                                )}
                                style={
                                  a.tipo !== 'link' && !hecha
                                    ? { background: 'linear-gradient(135deg, var(--color-brand-primary), var(--color-brand-secondary))' }
                                    : undefined
                                }
                              >
                                {a.tipo !== 'link' && <Icon name={hecha ? 'calendar-check' : 'send'} className="h-3 w-3" />}
                                {hecha ? 'Hecho ✓' : a.etiqueta}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {m.sugerencias && m.sugerencias.length > 0 && i === mensajes.length - 1 && !pensando && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {m.sugerencias.map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => void enviar(s)}
                              className="rounded-full border border-dashed border-brand-primary/40 px-2.5 py-1 text-[11px] text-brand-primary transition-colors hover:bg-brand-primary/5"
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}

            {/* Indicador de "pensando" */}
            {pensando && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-line/60 bg-surface px-4 py-3 shadow-[var(--shadow-xs)]">
                  {[0, 1, 2].map((d) => (
                    <span
                      key={d}
                      className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-primary/60"
                      style={{ animationDelay: `${d * 150}ms` }}
                    />
                  ))}
                </div>
              </div>
            )}
            <div ref={finRef} />
          </div>

          {/* Input */}
          <form
            className="flex items-center gap-2 border-t border-line/60 bg-surface p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void enviar(texto);
            }}
          >
            <input
              ref={inputRef}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Pregunta sobre tu negocio..."
              maxLength={500}
              className="h-10 flex-1 rounded-xl border border-line/70 bg-surface-muted/60 px-3 text-xs text-content-primary placeholder:text-content-secondary focus:border-brand-primary/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!texto.trim() || pensando}
              aria-label="Enviar"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white transition-opacity disabled:opacity-40"
              style={{ background: 'linear-gradient(135deg, var(--color-brand-primary), var(--color-brand-secondary))' }}
            >
              <Icon name="send" className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
