# Minda CRM — CRM Modular White-Label

Producto comercial de **Minda Code**: un CRM empaquetable que se personaliza
(marca, colores, módulos) y se vende a PYMEs de distintas industrias
(restaurantes, retail, servicios, salud, etc.).

**Stack:** Next.js 14 (App Router) · TypeScript estricto · Supabase (PostgreSQL,
Auth, Storage, Realtime) · Prisma ORM · Tailwind CSS · Recharts · Zod · @dnd-kit.

---

## 1. Arquitectura

- **Single-tenant por instancia**: cada cliente de Minda Code recibe su propio
  proyecto Supabase + despliegue. La tabla `tenant_config` guarda marca,
  colores, moneda y módulos activos; el `ThemeProvider` la lee al arrancar e
  inyecta variables CSS en `:root`.
- **Módulos activables** (`lib/modules/registry.ts`): `fidelizacion`,
  `marketing`, `reservas` (restaurante) y `agenda` (servicios). El sidebar y
  las páginas se condicionan a `tenant_config.active_modules`.
- **Roles**: `ADMIN` (todo + configuración), `STAFF` (operación), `VIEWER`
  (solo lectura). La autenticación es de Supabase Auth; la autorización por rol
  se valida en cada API Route (`lib/auth/session.ts`).
- **Soft delete** en tablas principales (`deleted_at`); el LTV del cliente se
  mantiene con un trigger SQL sobre `visitas` (`calcular_ltv`).

## 1.1 Modo demo ("Casa Alma")

Con `DEMO_MODE=true` (o si la base de datos está caída/vacía) el CRM completo
opera contra un **dataset en memoria** que se siembra relativo a la fecha
actual: 48 clientes con historias de visita coherentes, reservas de hoy,
citas de la semana, campañas con historial y cumpleaños próximos. Todas las
mutaciones funcionan (crear clientes, registrar visitas con puntos, canjear,
reservar mesas con validación de disponibilidad, agendar citas sin solapes,
enviar campañas), por lo que la demo se comporta como el producto real.

Piezas relevantes:

- `lib/demo/mode.ts` — gate con caché que decide demo vs. Prisma.
- `lib/demo/seed.ts` — generador determinista del negocio ficticio.
- `lib/demo/store.ts` — estado en memoria + operaciones (espejo de la capa Prisma).
- `lib/insights/engine.ts` — motor del **Radar**: riesgo de fuga contra la
  cadencia personal de cada cliente, segmentos RFM, mejor momento de contacto
  y narrativa semanal calculada. Funciona igual con datos demo o reales.
- `lib/asistente/engine.ts` — **Copiloto IA** (botón flotante): conversa en
  español sobre todo el CRM (ventas, riesgo, cumpleaños, reservas, citas,
  fichas de cliente) y propone acciones ejecutables (reactivar clientes,
  crear campañas) que el panel dispara contra los endpoints reales.
  En demo es un motor de intenciones determinista — instantáneo, sin API key
  y sin costo por mensaje. Para producción, este módulo es el punto de
  sustitución por una llamada real a Claude (`claude-opus-4-8`) con tool-use
  sobre los mismos endpoints; la firma se mantiene.

## 2. Requisitos

- Node.js 20 LTS o superior
- Una cuenta en [Supabase](https://supabase.com) (plan gratuito sirve para empezar)

## 3. Instalación

```bash
git clone <repo> minda-crm
cd minda-crm
npm install
```

### 3.1 Variables de entorno

```bash
cp .env.example .env.local
```

Completa los valores desde tu proyecto Supabase:

| Variable | Dónde encontrarla |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Settings → API → anon public |
| `SUPABASE_SERVICE_ROLE_KEY` | Settings → API → service_role (NUNCA exponer al cliente) |
| `DATABASE_URL` | Settings → Database → Connection string (pooler, puerto 6543, `?pgbouncer=true`) |
| `DIRECT_URL` | Igual que la anterior pero puerto 5432 (conexión directa para migraciones) |

### 3.2 Base de datos

Ejecuta la migración inicial en el **SQL Editor** de Supabase (copia el
contenido completo de [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql)).
Crea tablas, enums, índices, políticas RLS, triggers de LTV, el bucket de
Storage `branding` y los datos semilla (config del tenant + programa de puntos).

Luego genera el cliente Prisma:

```bash
npm run db:generate
```

### 3.3 Primer usuario administrador

1. En Supabase: **Authentication → Users → Add user** (email + contraseña).
2. Copia el UUID del usuario creado y ejecútalo en el SQL Editor:

```sql
INSERT INTO users (id, email, nombre, role, tenant_id)
VALUES (
  'UUID-DEL-USUARIO-AUTH',
  'admin@negocio.com',
  'Nombre del Admin',
  'ADMIN',
  (SELECT id FROM tenant_config LIMIT 1)
);
```

> Repite el proceso con rol `STAFF` o `VIEWER` para el resto del equipo.
> El staff registrado aquí es el que aparece como columnas en la Agenda.

### 3.4 Levantar el proyecto

```bash
npm run dev
# → http://localhost:3000 (redirige a /login)
```

## 4. Onboarding de un cliente nuevo (guía Minda Code)

1. **Crear proyecto Supabase** dedicado al cliente y correr `001_init.sql`.
2. **Desplegar** la app (Vercel recomendado) con las env vars del proyecto.
3. **Crear el usuario ADMIN** del dueño del negocio (sección 3.3).
4. Entrar a **Configuración** con ese usuario y personalizar:
   - Logo (se sube a Supabase Storage, preview inmediato en el sidebar).
   - Nombre del negocio y moneda (PEN/USD).
   - Colores primario/secundario/acento/sidebar (preview live).
   - **Módulos** según la industria:
     - Restaurante → activar `Reservas` (+ crear mesas, ver 4.1).
     - Salón/clínica/servicios → activar `Agenda` (+ cargar catálogo de servicios).
     - Cualquier rubro → `Fidelización` y `Marketing`.
5. Configurar el **programa de puntos** en `/fidelizacion` (ratio y umbral).
6. Cargar clientes iniciales (manual o vía API `POST /api/clientes`).

### 4.1 Crear mesas (solo módulo restaurante)

```sql
INSERT INTO mesas (numero, capacidad, zona) VALUES
  (1, 2, 'INTERIOR'), (2, 4, 'INTERIOR'), (3, 4, 'INTERIOR'),
  (4, 6, 'TERRAZA'),  (5, 2, 'TERRAZA'),  (6, 2, 'BARRA');
```

## 5. Scripts

| Comando | Acción |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | `prisma generate` + build de producción |
| `npm start` | Servidor de producción |
| `npm run lint` | ESLint |
| `npm run db:generate` | Genera el cliente Prisma |
| `npm run db:push` | Sincroniza el schema Prisma con la DB (desarrollo) |

## 6. Estructura del proyecto

```
app/(auth)/login          Login con marca del tenant
app/(dashboard)/          Shell con sidebar + módulos
app/api/                  Route Handlers (autorización por rol)
components/ui/            Sistema de diseño propio (sin shadcn)
components/<modulo>/      Componentes por módulo
lib/theme/provider.tsx    ThemeProvider White-Label (CSS vars dinámicas)
lib/modules/registry.ts   Registro central de módulos activables
lib/fidelizacion/         Lógica de puntos (acumular/canjear)
lib/marketing/sender.ts   Envío desacoplado (stub → Twilio/SendGrid/WhatsApp)
prisma/schema.prisma      Schema completo
supabase/migrations/      SQL ejecutable (RLS, triggers, seed)
```

## 7. Integración de canales de marketing reales

`lib/marketing/sender.ts` define la interfaz `MessageProvider`. Para conectar
un canal real, implementa la interfaz y sustituye `ConsoleProvider`:

```ts
class TwilioProvider implements MessageProvider {
  async send(mensaje: OutboundMessage): Promise<SendResult> {
    // llamada al SDK de Twilio con mensaje.destino y mensaje.cuerpo
  }
}
```

El log en `promocion_envios` se escribe siempre, sea cual sea el proveedor.

---

*Producto interno de Minda Code — CRM White-Label v1.0. No distribuir sin autorización.*
