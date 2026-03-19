INSERT INTO storage.buckets (id, name, public) VALUES ('assets', 'assets', true) ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read access" ON storage.objects FOR SELECT TO public USING (bucket_id = 'assets');
CREATE POLICY "Public insert access" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'assets');