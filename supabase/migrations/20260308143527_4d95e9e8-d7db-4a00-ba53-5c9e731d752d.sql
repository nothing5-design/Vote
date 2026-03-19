
CREATE TABLE public.bot_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_user_id bigint NOT NULL,
  chat_id bigint NOT NULL,
  state text NOT NULL DEFAULT 'idle',
  data jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX bot_sessions_user_chat_idx ON public.bot_sessions (telegram_user_id, chat_id);

ALTER TABLE public.bot_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on bot_sessions" ON public.bot_sessions FOR ALL USING (true) WITH CHECK (true);
