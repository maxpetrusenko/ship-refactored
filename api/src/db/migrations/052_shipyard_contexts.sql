-- Shipyard persistent context entries
CREATE TABLE IF NOT EXISTS shipyard_contexts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label       TEXT NOT NULL UNIQUE,
  content     TEXT NOT NULL,
  source      TEXT NOT NULL DEFAULT 'user'
                CHECK (source IN ('user','tool','system')),
  active      BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_shipyard_contexts_active ON shipyard_contexts(active) WHERE active = true;
