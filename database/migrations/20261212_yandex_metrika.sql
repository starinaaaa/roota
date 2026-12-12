BEGIN;
-- Consent-scoped association and durable delivery state; no contact data or access tokens.
CREATE TABLE IF NOT EXISTS public.metrika_payments (
  payment_id uuid PRIMARY KEY REFERENCES public.payments(id) ON DELETE CASCADE,
  client_id text NOT NULL CHECK (client_id ~ '^[0-9]{1,32}$'),
  method text NOT NULL CHECK (method IN ('ozon_point','yandex_courier')),
  consent_at timestamptz NOT NULL DEFAULT now(),
  goal_sent_at timestamptz,
  purchase_sent_at timestamptz,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0
);
ALTER TABLE public.metrika_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.metrika_payments FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.metrika_payments TO roota_app;
CREATE POLICY metrika_runtime ON public.metrika_payments TO roota_app USING (true) WITH CHECK (true);
CREATE INDEX IF NOT EXISTS metrika_payments_pending ON public.metrika_payments(next_attempt_at) WHERE purchase_sent_at IS NULL OR goal_sent_at IS NULL;
COMMIT;
