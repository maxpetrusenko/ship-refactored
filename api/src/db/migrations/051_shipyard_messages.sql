-- Shipyard conversation messages per run
CREATE TABLE IF NOT EXISTS shipyard_messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id      UUID NOT NULL REFERENCES shipyard_runs(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content     TEXT NOT NULL,
  tool_name   TEXT,
  tool_args   JSONB,
  tool_result TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_shipyard_messages_run ON shipyard_messages(run_id, created_at);
