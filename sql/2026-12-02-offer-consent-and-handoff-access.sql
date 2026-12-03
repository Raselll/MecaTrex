BEGIN;
ALTER TABLE public.customer_offer_preferences ADD COLUMN IF NOT EXISTS marketplace_enabled boolean NOT NULL DEFAULT false;

ALTER TABLE public.booking_visits ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS bandwhip_visit_participant_read ON public.booking_visits;
DROP POLICY IF EXISTS bandwhip_visit_participant_guard ON public.booking_visits;
CREATE POLICY bandwhip_visit_participant_read ON public.booking_visits FOR SELECT TO authenticated USING (
 EXISTS (SELECT 1 FROM public.garage_bookings b WHERE b.id = booking_visits.booking_id AND
 (b.client_id = (SELECT auth.uid()) OR EXISTS (SELECT 1 FROM public.service_providers p WHERE p.id = b.provider_id AND p.owner_id = (SELECT auth.uid()))))
);
CREATE POLICY bandwhip_visit_participant_guard ON public.booking_visits AS RESTRICTIVE FOR SELECT TO authenticated USING (
 EXISTS (SELECT 1 FROM public.garage_bookings b WHERE b.id = booking_visits.booking_id AND
 (b.client_id = (SELECT auth.uid()) OR EXISTS (SELECT 1 FROM public.service_providers p WHERE p.id = b.provider_id AND p.owner_id = (SELECT auth.uid()))))
);
GRANT SELECT (booking_id, garage_received_at, vehicle_ready_at, ready_email_sent_at, client_picked_up_at, pickup_not_received_at) ON public.booking_visits TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
