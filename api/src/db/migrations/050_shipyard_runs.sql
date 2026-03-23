-- Shipyard run history
CREATE TABLE IF NOT EXISTS shipyard_runs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instruction TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','running','done','error')),
  phase       TEXT NOT NULL DEFAULT 'idle',
  steps       JSONB NOT NULL DEFAULT '[]',
  file_edits  JSONB NOT NULL DEFAULT '[]',
  contexts    JSONB NOT NULL DEFAULT '[]',
  token_usage JSONB,
  trace_url   TEXT,
  error       TEXT,
  duration_ms INTEGER,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_shipyard_runs_status ON shipyard_runs(status);
CREATE INDEX idx_shipyard_runs_created ON shipyard_runs(created_at DESC);
