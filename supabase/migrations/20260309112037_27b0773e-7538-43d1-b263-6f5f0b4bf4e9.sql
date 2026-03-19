
CREATE POLICY "Service can delete votes" ON public.votes FOR DELETE TO public USING (true);
