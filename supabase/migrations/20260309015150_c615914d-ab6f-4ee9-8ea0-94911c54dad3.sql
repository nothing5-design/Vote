-- Enable Realtime for live vote count updates
-- (This allows the frontend to subscribe to INSERT/UPDATE/DELETE events)
ALTER PUBLICATION supabase_realtime ADD TABLE public.votes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.ip_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.contests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.contestants;