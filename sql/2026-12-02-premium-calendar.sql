BEGIN;
CREATE TABLE IF NOT EXISTS public.premium_calendar_access (
 provider_id uuid PRIMARY KEY REFERENCES public.service_providers(id) ON DELETE CASCADE,
 active_until timestamptz NOT NULL
);
ALTER TABLE public.premium_calendar_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.premium_calendar_access FROM anon, authenticated;
GRANT SELECT ON public.premium_calendar_access TO authenticated;
DROP POLICY IF EXISTS premium_calendar_owner_read ON public.premium_calendar_access;
CREATE POLICY premium_calendar_owner_read ON public.premium_calendar_access FOR SELECT TO authenticated USING (
 EXISTS (SELECT 1 FROM public.service_providers p WHERE p.id = provider_id AND p.owner_id = (SELECT auth.uid()))
);
NOTIFY pgrst, 'reload schema';
COMMIT;
-- Activate a test garage manually in SQL Editor:
-- INSERT INTO public.premium_calendar_access(provider_id,active_until)
-- VALUES ('YOUR_PROVIDER_UUID', now() + interval '30 days')
-- ON CONFLICT(provider_id) DO UPDATE SET active_until=excluded.active_until;
