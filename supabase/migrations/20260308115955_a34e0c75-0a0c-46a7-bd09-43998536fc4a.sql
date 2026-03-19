
-- Contests table
CREATE TABLE public.contests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  required_channel TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Contestants table
CREATE TABLE public.contestants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  contest_id UUID NOT NULL REFERENCES public.contests(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Votes table
CREATE TABLE public.votes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  contest_id UUID NOT NULL REFERENCES public.contests(id) ON DELETE CASCADE,
  contestant_id UUID NOT NULL REFERENCES public.contestants(id) ON DELETE CASCADE,
  telegram_user_id BIGINT NOT NULL,
  telegram_username TEXT,
  telegram_first_name TEXT,
  ip_address TEXT,
  user_agent TEXT,
  fingerprint TEXT,
  is_flagged BOOLEAN NOT NULL DEFAULT false,
  flag_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(contest_id, telegram_user_id)
);

-- IP tracking logs
CREATE TABLE public.ip_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  telegram_user_id BIGINT NOT NULL,
  contest_id UUID REFERENCES public.contests(id) ON DELETE CASCADE,
  ip_address TEXT NOT NULL,
  user_agent TEXT,
  fingerprint TEXT,
  screen_resolution TEXT,
  timezone TEXT,
  language TEXT,
  platform TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.contests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contestants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ip_logs ENABLE ROW LEVEL SECURITY;

-- Public read for contests and contestants (bot needs to read)
CREATE POLICY "Anyone can read contests" ON public.contests FOR SELECT USING (true);
CREATE POLICY "Anyone can read contestants" ON public.contestants FOR SELECT USING (true);
CREATE POLICY "Anyone can read votes" ON public.votes FOR SELECT USING (true);
CREATE POLICY "Anyone can insert votes" ON public.votes FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can read ip_logs" ON public.ip_logs FOR SELECT USING (true);
CREATE POLICY "Anyone can insert ip_logs" ON public.ip_logs FOR INSERT WITH CHECK (true);

-- Service role will handle admin writes via edge functions
-- Admin policies for managing contests/contestants
CREATE POLICY "Anyone can insert contests" ON public.contests FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update contests" ON public.contests FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete contests" ON public.contests FOR DELETE USING (true);
CREATE POLICY "Anyone can insert contestants" ON public.contestants FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update contestants" ON public.contestants FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete contestants" ON public.contestants FOR DELETE USING (true);
CREATE POLICY "Anyone can update votes" ON public.votes FOR UPDATE USING (true);

-- Indexes
CREATE INDEX idx_votes_contest ON public.votes(contest_id);
CREATE INDEX idx_votes_telegram_user ON public.votes(telegram_user_id);
CREATE INDEX idx_votes_ip ON public.votes(ip_address);
CREATE INDEX idx_ip_logs_telegram_user ON public.ip_logs(telegram_user_id);
CREATE INDEX idx_ip_logs_ip ON public.ip_logs(ip_address);
CREATE INDEX idx_ip_logs_fingerprint ON public.ip_logs(fingerprint);
