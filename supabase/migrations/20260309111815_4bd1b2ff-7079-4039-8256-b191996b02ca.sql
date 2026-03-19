
CREATE TABLE public.required_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id text NOT NULL UNIQUE,
  channel_name text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.required_channels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read required_channels" ON public.required_channels FOR SELECT TO public USING (true);
CREATE POLICY "Anyone can insert required_channels" ON public.required_channels FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Anyone can delete required_channels" ON public.required_channels FOR DELETE TO public USING (true);
