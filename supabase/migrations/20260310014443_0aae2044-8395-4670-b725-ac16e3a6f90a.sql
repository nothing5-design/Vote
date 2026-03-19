
CREATE TABLE public.bot_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  bot_name text NOT NULL DEFAULT '',
  bot_username text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bot_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read bot_tokens" ON public.bot_tokens FOR SELECT TO public USING (true);
CREATE POLICY "Anyone can insert bot_tokens" ON public.bot_tokens FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Anyone can update bot_tokens" ON public.bot_tokens FOR UPDATE TO public USING (true);
CREATE POLICY "Anyone can delete bot_tokens" ON public.bot_tokens FOR DELETE TO public USING (true);
