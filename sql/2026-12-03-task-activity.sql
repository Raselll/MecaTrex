BEGIN;
CREATE TABLE IF NOT EXISTS public.business_task_activity (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 provider_id uuid NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
 employee_id uuid,
 employee_name text,
 title text NOT NULL,
 old_status text NOT NULL,
 new_status text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.business_task_activity ADD COLUMN IF NOT EXISTS assignment_id uuid;
ALTER TABLE public.business_task_activity ADD COLUMN IF NOT EXISTS elapsed_seconds double precision;
CREATE INDEX IF NOT EXISTS business_task_activity_provider_date_idx ON public.business_task_activity(provider_id,created_at DESC);
ALTER TABLE public.business_task_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.business_task_activity FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.business_task_activity TO authenticated;
DROP POLICY IF EXISTS bw_task_activity_owner_read ON public.business_task_activity;
CREATE POLICY bw_task_activity_owner_read ON public.business_task_activity FOR SELECT TO authenticated USING (
 EXISTS (SELECT 1 FROM public.service_providers s WHERE s.id=business_task_activity.provider_id AND s.owner_id=(SELECT auth.uid()))
);
CREATE OR REPLACE FUNCTION bw_team_private.record_task_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE employee_label text; task_title text; started timestamptz; finished timestamptz := clock_timestamp();
BEGIN
 IF OLD.status IS NOT DISTINCT FROM NEW.status THEN RETURN NEW; END IF;
 SELECT coalesce(nullif(x.raw_user_meta_data->>'full_name',''),x.email)
 INTO employee_label FROM public.business_team_members m JOIN auth.users x ON x.id=m.user_id
 WHERE m.id=NEW.employee_id AND m.provider_id=NEW.provider_id;
 IF NEW.booking_id IS NOT NULL THEN
 SELECT b.service_name INTO task_title FROM public.garage_bookings b WHERE b.id=NEW.booking_id AND b.provider_id=NEW.provider_id;
 ELSE
 task_title := 'Manual appointment';
 END IF;
 IF NEW.status='completed' THEN
 SELECT min(a.created_at) INTO started FROM public.business_task_activity a
 WHERE a.assignment_id=NEW.id AND a.provider_id=NEW.provider_id AND a.employee_id=NEW.employee_id AND a.new_status='in_progress'
 AND a.created_at>coalesce((SELECT max(z.created_at) FROM public.business_task_activity z WHERE z.assignment_id=NEW.id AND (z.new_status IN ('completed','scheduled') OR z.employee_id IS DISTINCT FROM NEW.employee_id)), '-infinity'::timestamptz);
 END IF;
 INSERT INTO public.business_task_activity(provider_id,employee_id,employee_name,title,old_status,new_status,assignment_id,elapsed_seconds,created_at)
 VALUES(NEW.provider_id,NEW.employee_id,employee_label,coalesce(nullif(task_title,''),'Manual appointment'),OLD.status::text,NEW.status::text,NEW.id,CASE WHEN started IS NOT NULL THEN extract(epoch FROM finished-started) END,finished);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bw_team_private.record_task_activity() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS bw_record_task_activity ON public.business_task_assignments;
CREATE TRIGGER bw_record_task_activity AFTER UPDATE OF status ON public.business_task_assignments
FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION bw_team_private.record_task_activity();
NOTIFY pgrst,'reload schema';
COMMIT;
