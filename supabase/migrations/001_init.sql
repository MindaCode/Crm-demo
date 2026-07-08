-- ============================================================
-- Migración inicial — Minda CRM White-Label
-- Ejecutable directamente en el SQL Editor de Supabase.
-- Incluye: tablas, constraints, índices, RLS, función calcular_ltv
-- y trigger de actualización automática de LTV.
-- ============================================================

-- Extensión para generación de UUIDs (incluida por defecto en Supabase)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------
-- ENUMS
-- ------------------------------------------------------------
CREATE TYPE "Rol"           AS ENUM ('ADMIN', 'STAFF', 'VIEWER');
CREATE TYPE "TipoVisita"    AS ENUM ('VISITA', 'COMPRA', 'SERVICIO');
CREATE TYPE "CanalEnvio"    AS ENUM ('EMAIL', 'SMS', 'WHATSAPP');
CREATE TYPE "EstadoEnvio"   AS ENUM ('PENDIENTE', 'ENVIADO', 'FALLIDO');
CREATE TYPE "EstadoReserva" AS ENUM ('PENDIENTE', 'CONFIRMADA', 'CANCELADA', 'COMPLETADA');
CREATE TYPE "ZonaMesa"      AS ENUM ('INTERIOR', 'TERRAZA', 'BARRA');
CREATE TYPE "EstadoCita"    AS ENUM ('PENDIENTE', 'CONFIRMADA', 'CANCELADA', 'COMPLETADA');

-- ------------------------------------------------------------
-- TABLA: tenant_config (White-Label)
-- ------------------------------------------------------------
CREATE TABLE tenant_config (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_name      TEXT NOT NULL DEFAULT 'Minda CRM',
  logo_url        TEXT,
  primary_color   TEXT NOT NULL DEFAULT '#4F46E5',
  secondary_color TEXT NOT NULL DEFAULT '#0EA5E9',
  accent_color    TEXT NOT NULL DEFAULT '#F59E0B',
  sidebar_bg      TEXT NOT NULL DEFAULT '#111827',
  currency        TEXT NOT NULL DEFAULT 'PEN' CHECK (currency IN ('PEN', 'USD')),
  active_modules  TEXT[] NOT NULL DEFAULT ARRAY['fidelizacion', 'marketing'],
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE tenant_config IS 'Configuración White-Label del tenant: marca, colores y módulos activos.';

-- ------------------------------------------------------------
-- TABLA: users (staff del negocio, espejo de auth.users)
-- ------------------------------------------------------------
CREATE TABLE users (
  id         UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email      TEXT NOT NULL UNIQUE,
  nombre     TEXT NOT NULL,
  role       "Rol" NOT NULL DEFAULT 'STAFF',
  tenant_id  UUID NOT NULL REFERENCES tenant_config (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
COMMENT ON TABLE users IS 'Staff del negocio. id = auth.users.id de Supabase Auth.';
CREATE INDEX idx_users_tenant ON users (tenant_id);

-- ------------------------------------------------------------
-- NÚCLEO CRM
-- ------------------------------------------------------------
CREATE TABLE clientes (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre            TEXT NOT NULL,
  telefono          TEXT,
  email             TEXT,
  fecha_nacimiento  DATE,
  metadata          JSONB,
  puntos_acumulados INTEGER NOT NULL DEFAULT 0 CHECK (puntos_acumulados >= 0),
  ltv               NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ
);
COMMENT ON TABLE clientes IS 'Cliente final del negocio. ltv y puntos son desnormalizados (trigger + lógica de app).';
CREATE INDEX idx_clientes_email     ON clientes (email);
CREATE INDEX idx_clientes_telefono  ON clientes (telefono);
CREATE INDEX idx_clientes_deleted   ON clientes (deleted_at);
CREATE INDEX idx_clientes_ltv       ON clientes (ltv DESC);

CREATE TABLE tags (
  id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL UNIQUE,
  color  TEXT NOT NULL DEFAULT '#6366F1',
  icono  TEXT
);
COMMENT ON TABLE tags IS 'Definición de etiquetas de segmentación con estilo visual.';

CREATE TABLE cliente_tags (
  cliente_id UUID NOT NULL REFERENCES clientes (id) ON DELETE CASCADE,
  tag_id     UUID NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (cliente_id, tag_id)
);
COMMENT ON TABLE cliente_tags IS 'Pivot N:M entre clientes y tags.';
CREATE INDEX idx_cliente_tags_tag ON cliente_tags (tag_id);

CREATE TABLE visitas (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id UUID NOT NULL REFERENCES clientes (id) ON DELETE CASCADE,
  fecha      TIMESTAMPTZ NOT NULL DEFAULT now(),
  monto      NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (monto >= 0),
  notas      TEXT,
  tipo       "TipoVisita" NOT NULL DEFAULT 'VISITA',
  deleted_at TIMESTAMPTZ
);
COMMENT ON TABLE visitas IS 'Historial de visitas/compras/servicios del cliente.';
CREATE INDEX idx_visitas_cliente ON visitas (cliente_id);
CREATE INDEX idx_visitas_fecha   ON visitas (fecha);

CREATE TABLE notas_cliente (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id UUID NOT NULL REFERENCES clientes (id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES users (id),
  contenido  TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
COMMENT ON TABLE notas_cliente IS 'Notas libres del staff sobre un cliente.';
CREATE INDEX idx_notas_cliente ON notas_cliente (cliente_id);

-- ------------------------------------------------------------
-- MARKETING
-- ------------------------------------------------------------
CREATE TABLE promociones (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo        TEXT NOT NULL,
  mensaje       TEXT NOT NULL,
  tipo          "CanalEnvio" NOT NULL DEFAULT 'EMAIL',
  segmento_tags TEXT[] NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at    TIMESTAMPTZ
);
COMMENT ON TABLE promociones IS 'Templates de campañas con variables dinámicas {{nombre}}, {{puntos}}.';

CREATE TABLE promocion_envios (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  promocion_id UUID NOT NULL REFERENCES promociones (id) ON DELETE CASCADE,
  cliente_id   UUID NOT NULL REFERENCES clientes (id) ON DELETE CASCADE,
  enviado_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
  estado       "EstadoEnvio" NOT NULL DEFAULT 'PENDIENTE'
);
COMMENT ON TABLE promocion_envios IS 'Log inmutable de envíos individuales por campaña.';
CREATE INDEX idx_envios_promocion ON promocion_envios (promocion_id);
CREATE INDEX idx_envios_cliente   ON promocion_envios (cliente_id);

-- ------------------------------------------------------------
-- FIDELIZACIÓN
-- ------------------------------------------------------------
CREATE TABLE sistema_recompensa (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  puntos_por_compra      NUMERIC(8, 2) NOT NULL DEFAULT 1 CHECK (puntos_por_compra >= 0),
  umbral_canje           INTEGER NOT NULL DEFAULT 100 CHECK (umbral_canje > 0),
  descripcion_recompensa TEXT NOT NULL DEFAULT 'Descuento de cortesía',
  activo                 BOOLEAN NOT NULL DEFAULT true,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE sistema_recompensa IS 'Configuración del programa de puntos (ratio y umbral de canje).';

CREATE TABLE canjes_recompensa (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id       UUID NOT NULL REFERENCES clientes (id) ON DELETE CASCADE,
  puntos_canjeados INTEGER NOT NULL CHECK (puntos_canjeados > 0),
  fecha            TIMESTAMPTZ NOT NULL DEFAULT now(),
  descripcion      TEXT NOT NULL
);
COMMENT ON TABLE canjes_recompensa IS 'Historial de canjes de puntos por recompensas.';
CREATE INDEX idx_canjes_cliente ON canjes_recompensa (cliente_id);

-- ------------------------------------------------------------
-- MÓDULO RESTAURANTE
-- ------------------------------------------------------------
CREATE TABLE mesas (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero     INTEGER NOT NULL UNIQUE,
  capacidad  INTEGER NOT NULL DEFAULT 2 CHECK (capacidad > 0),
  zona       "ZonaMesa" NOT NULL DEFAULT 'INTERIOR',
  disponible BOOLEAN NOT NULL DEFAULT true
);
COMMENT ON TABLE mesas IS 'Mesas físicas del restaurante.';

CREATE TABLE reservas (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id       UUID NOT NULL REFERENCES clientes (id) ON DELETE CASCADE,
  fecha            DATE NOT NULL,
  hora             TEXT NOT NULL CHECK (hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  num_personas     INTEGER NOT NULL DEFAULT 2 CHECK (num_personas > 0),
  mesa_id          UUID REFERENCES mesas (id),
  estado           "EstadoReserva" NOT NULL DEFAULT 'PENDIENTE',
  notas_especiales TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at       TIMESTAMPTZ
);
COMMENT ON TABLE reservas IS 'Reservas de mesa. La columna hora usa formato HH:mm (24h).';
CREATE INDEX idx_reservas_fecha   ON reservas (fecha);
CREATE INDEX idx_reservas_cliente ON reservas (cliente_id);
CREATE INDEX idx_reservas_mesa    ON reservas (mesa_id);

CREATE TABLE preferencias_restaurante (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id               UUID NOT NULL UNIQUE REFERENCES clientes (id) ON DELETE CASCADE,
  platos_favoritos         JSONB NOT NULL DEFAULT '[]',
  bebidas_favoritas        JSONB NOT NULL DEFAULT '[]',
  alergenos                TEXT[] NOT NULL DEFAULT '{}',
  restricciones_dieteticas TEXT[] NOT NULL DEFAULT '{}',
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE preferencias_restaurante IS 'Preferencias gastronómicas: JSONB para favoritos, TEXT[] para alérgenos filtrables.';

-- ------------------------------------------------------------
-- MÓDULO SERVICIOS / AGENDA
-- ------------------------------------------------------------
CREATE TABLE servicios_catalogo (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre            TEXT NOT NULL,
  duracion_minutos  INTEGER NOT NULL DEFAULT 30 CHECK (duracion_minutos > 0),
  precio_base       NUMERIC(12, 2) NOT NULL DEFAULT 0,
  descripcion       TEXT,
  activo            BOOLEAN NOT NULL DEFAULT true,
  deleted_at        TIMESTAMPTZ
);
COMMENT ON TABLE servicios_catalogo IS 'Catálogo de servicios ofertados (duración y precio base).';

CREATE TABLE citas (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id      UUID NOT NULL REFERENCES clientes (id) ON DELETE CASCADE,
  staff_id        UUID NOT NULL REFERENCES users (id),
  fecha           DATE NOT NULL,
  hora_inicio     TEXT NOT NULL CHECK (hora_inicio ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  hora_fin        TEXT NOT NULL CHECK (hora_fin ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  servicio_id     UUID REFERENCES servicios_catalogo (id),
  servicio_nombre TEXT NOT NULL,
  estado          "EstadoCita" NOT NULL DEFAULT 'PENDIENTE',
  precio          NUMERIC(12, 2) NOT NULL DEFAULT 0,
  notas           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at      TIMESTAMPTZ
);
COMMENT ON TABLE citas IS 'Citas agendadas. servicio_nombre se congela al agendar.';
CREATE INDEX idx_citas_fecha   ON citas (fecha);
CREATE INDEX idx_citas_cliente ON citas (cliente_id);
CREATE INDEX idx_citas_staff   ON citas (staff_id);

-- ------------------------------------------------------------
-- FUNCIÓN: calcular_ltv(cliente_id)
-- Suma los montos de visitas no eliminadas del cliente.
-- Reutilizable desde triggers o consultas ad-hoc.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION calcular_ltv(p_cliente_id UUID)
RETURNS NUMERIC
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(SUM(monto), 0)
  FROM visitas
  WHERE cliente_id = p_cliente_id
    AND deleted_at IS NULL;
$$;
COMMENT ON FUNCTION calcular_ltv IS 'Calcula el Lifetime Value de un cliente sumando montos de visitas activas.';

-- ------------------------------------------------------------
-- TRIGGER: actualizar ltv del cliente al insertar/editar/eliminar visitas
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_actualizar_ltv()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Recalcula el LTV del cliente afectado (NEW en insert/update, OLD en delete)
  UPDATE clientes
  SET ltv = calcular_ltv(COALESCE(NEW.cliente_id, OLD.cliente_id)),
      updated_at = now()
  WHERE id = COALESCE(NEW.cliente_id, OLD.cliente_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER visitas_actualizar_ltv
AFTER INSERT OR UPDATE OR DELETE ON visitas
FOR EACH ROW EXECUTE FUNCTION trg_actualizar_ltv();

-- ------------------------------------------------------------
-- TRIGGER GENÉRICO: updated_at automático
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER tenant_config_updated_at BEFORE UPDATE ON tenant_config
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER clientes_updated_at BEFORE UPDATE ON clientes
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER preferencias_updated_at BEFORE UPDATE ON preferencias_restaurante
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- ------------------------------------------------------------
-- ROW LEVEL SECURITY
-- Modelo single-tenant: todo usuario autenticado del negocio
-- puede leer; la escritura queda restringida a usuarios registrados
-- en la tabla users (staff). Las API Routes usan service_role y
-- aplican autorización fina por rol en la capa de aplicación.
-- ------------------------------------------------------------
ALTER TABLE tenant_config            ENABLE ROW LEVEL SECURITY;
ALTER TABLE users                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE tags                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE cliente_tags             ENABLE ROW LEVEL SECURITY;
ALTER TABLE visitas                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE notas_cliente            ENABLE ROW LEVEL SECURITY;
ALTER TABLE promociones              ENABLE ROW LEVEL SECURITY;
ALTER TABLE promocion_envios         ENABLE ROW LEVEL SECURITY;
ALTER TABLE sistema_recompensa       ENABLE ROW LEVEL SECURITY;
ALTER TABLE canjes_recompensa        ENABLE ROW LEVEL SECURITY;
ALTER TABLE mesas                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservas                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE preferencias_restaurante ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicios_catalogo       ENABLE ROW LEVEL SECURITY;
ALTER TABLE citas                    ENABLE ROW LEVEL SECURITY;

-- Función helper: ¿el usuario autenticado es staff registrado y activo?
CREATE OR REPLACE FUNCTION es_staff_activo()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM users
    WHERE id = auth.uid() AND deleted_at IS NULL
  );
$$;

-- Política de lectura: cualquier staff autenticado.
-- Política de escritura: cualquier staff autenticado (la granularidad
-- ADMIN/STAFF/VIEWER se aplica en las API Routes con service_role).
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'tenant_config', 'users', 'clientes', 'tags', 'cliente_tags',
    'visitas', 'notas_cliente', 'promociones', 'promocion_envios',
    'sistema_recompensa', 'canjes_recompensa', 'mesas', 'reservas',
    'preferencias_restaurante', 'servicios_catalogo', 'citas'
  ]
  LOOP
    EXECUTE format(
      'CREATE POLICY "%s_select_staff" ON %I FOR SELECT TO authenticated USING (es_staff_activo());',
      t, t
    );
    EXECUTE format(
      'CREATE POLICY "%s_insert_staff" ON %I FOR INSERT TO authenticated WITH CHECK (es_staff_activo());',
      t, t
    );
    EXECUTE format(
      'CREATE POLICY "%s_update_staff" ON %I FOR UPDATE TO authenticated USING (es_staff_activo());',
      t, t
    );
    EXECUTE format(
      'CREATE POLICY "%s_delete_staff" ON %I FOR DELETE TO authenticated USING (es_staff_activo());',
      t, t
    );
  END LOOP;
END;
$$;

-- ------------------------------------------------------------
-- REALTIME: publicar cambios de reservas y mesas para el grid
-- de mesas en vivo (Supabase Realtime).
-- ------------------------------------------------------------
ALTER PUBLICATION supabase_realtime ADD TABLE reservas;
ALTER PUBLICATION supabase_realtime ADD TABLE mesas;

-- ------------------------------------------------------------
-- STORAGE: bucket público para logos White-Label
-- ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('branding', 'branding', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "branding_lectura_publica" ON storage.objects
FOR SELECT USING (bucket_id = 'branding');

CREATE POLICY "branding_subida_staff" ON storage.objects
FOR INSERT TO authenticated WITH CHECK (bucket_id = 'branding' AND es_staff_activo());

CREATE POLICY "branding_actualizacion_staff" ON storage.objects
FOR UPDATE TO authenticated USING (bucket_id = 'branding' AND es_staff_activo());

-- ------------------------------------------------------------
-- DATOS SEMILLA MÍNIMOS
-- ------------------------------------------------------------
-- Configuración inicial del tenant (una sola fila).
INSERT INTO tenant_config (brand_name) VALUES ('Minda CRM');

-- Configuración inicial del sistema de puntos: 1 punto por unidad
-- monetaria, canje a partir de 100 puntos.
INSERT INTO sistema_recompensa (puntos_por_compra, umbral_canje, descripcion_recompensa)
VALUES (1, 100, 'Descuento de cortesía al alcanzar 100 puntos');
