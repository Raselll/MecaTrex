BEGIN;
CREATE SCHEMA IF NOT EXISTS bw_team_private;
REVOKE ALL ON SCHEMA bw_team_private FROM PUBLIC;
GRANT USAGE ON SCHEMA bw_team_private TO authenticated;
CREATE OR REPLACE FUNCTION bw_team_private.dispatch(action text, payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
 u uuid := auth.uid();
 p uuid := nullif(payload->>'provider_id','')::uuid;
 member uuid := nullif(payload->>'employee_id','')::uuid;
 entry uuid := nullif(payload->>'entry_id','')::uuid;
 perm text := payload->>'permission';
 st text := payload->>'status';
 owner_ok boolean;
 editor_ok boolean;
 inv public.business_team_invitations%ROWTYPE;
 result jsonb;
 email_value text;
 manual boolean := coalesce((payload->>'manual')::boolean,false);
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 IF action = 'workspaces' THEN
   RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('provider_id',m.provider_id,'name',s.business_name,'permission',m.permission,'member_id',m.id))
     FROM public.business_team_members m JOIN public.service_providers s ON s.id=m.provider_id
     JOIN public.premium_calendar_access a ON a.provider_id=m.provider_id AND a.active_until>now()
     WHERE m.user_id=u AND s.status='approved' AND NOT coalesce(s.is_removed,false)), '[]'::jsonb);
 END IF;
 IF action = 'accept' THEN
   SELECT * INTO inv FROM public.business_team_invitations i WHERE i.token=(payload->>'token')::uuid AND i.accepted_at IS NULL AND i.expires_at>now() FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Invalid or expired invitation'; END IF;
   IF NOT EXISTS (SELECT 1 FROM auth.users x WHERE x.id=u AND x.email_confirmed_at IS NOT NULL AND lower(x.email)=lower(inv.email)) THEN RAISE EXCEPTION 'Sign in with the invited, verified email'; END IF;
   p:=inv.provider_id;
 ELSE
   IF p IS NULL THEN RAISE EXCEPTION 'Workspace required'; END IF;
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.premium_calendar_access a JOIN public.service_providers s ON s.id=a.provider_id WHERE a.provider_id=p AND a.active_until>now() AND s.status='approved' AND NOT coalesce(s.is_removed,false)) THEN RAISE EXCEPTION 'Active calendar subscription required'; END IF;
 IF action='accept' THEN
   INSERT INTO public.business_team_members(provider_id,user_id,permission) VALUES(p,u,inv.permission) ON CONFLICT(provider_id,user_id) DO NOTHING;
   UPDATE public.business_team_invitations SET accepted_at=now() WHERE id=inv.id;
   RETURN jsonb_build_object('provider_id',p);
 END IF;
 SELECT EXISTS(SELECT 1 FROM public.service_providers s WHERE s.id=p AND s.owner_id=u) INTO owner_ok;
 SELECT EXISTS(SELECT 1 FROM public.business_team_members m WHERE m.provider_id=p AND m.user_id=u AND m.permission='edit') INTO editor_ok;
 IF NOT owner_ok AND NOT EXISTS(SELECT 1 FROM public.business_team_members m WHERE m.provider_id=p AND m.user_id=u) THEN RAISE EXCEPTION 'Access denied'; END IF;
 IF action='team' THEN
   RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'permission',m.permission,'name',CASE WHEN owner_ok THEN x.email ELSE coalesce(nullif(x.raw_user_meta_data->>'full_name',''), 'Team member') END)) FROM public.business_team_members m JOIN auth.users x ON x.id=m.user_id WHERE m.provider_id=p),'[]'::jsonb);
 ELSIF action='invite' AND owner_ok THEN
   email_value:=lower(trim(payload->>'email'));
   IF email_value IS NULL OR length(email_value)>254 OR position('@' in email_value)<2 OR perm IS NULL OR perm NOT IN ('view','edit') THEN RAISE EXCEPTION 'Valid email and permission required'; END IF;
   UPDATE public.business_team_invitations SET expires_at=now() WHERE provider_id=p AND lower(email)=email_value AND accepted_at IS NULL;
   INSERT INTO public.business_team_invitations(provider_id,email,permission) VALUES(p,email_value,perm) RETURNING token INTO entry;
   RETURN jsonb_build_object('token',entry);
 ELSIF action='permission' AND owner_ok THEN
   IF perm IS NULL OR perm NOT IN ('view','edit') THEN RAISE EXCEPTION 'Invalid permission'; END IF;
   UPDATE public.business_team_members SET permission=perm WHERE id=member AND provider_id=p;
   RETURN '{}'::jsonb;
 ELSIF action='revoke' AND owner_ok THEN
   DELETE FROM public.business_team_members WHERE id=member AND provider_id=p;
   RETURN '{}'::jsonb;
 ELSIF action='schedule' THEN
   RETURN coalesce((SELECT jsonb_agg(to_jsonb(q) ORDER BY q.starts_at) FROM (
    SELECT b.id,false AS manual,b.starts_at,b.ends_at,b.service_name AS title,b.vehicle_description AS vehicle,b.status::text AS booking_status,t.employee_id,t.status AS task_status,t.notes
    FROM public.garage_bookings b LEFT JOIN public.business_task_assignments t ON t.booking_id=b.id AND t.provider_id=p WHERE b.provider_id=p AND b.starts_at>=now()-interval '30 days' AND b.starts_at<now()+interval '90 days'
    UNION ALL
    SELECT b.id,true,b.starts_at,b.ends_at,CASE WHEN b.kind='walk_in' THEN 'Manual appointment' ELSE 'Unavailable' END,NULL::text,b.kind::text,t.employee_id,t.status,t.notes
    FROM public.garage_calendar_blocks b LEFT JOIN public.business_task_assignments t ON t.calendar_block_id=b.id AND t.provider_id=p WHERE b.provider_id=p AND b.starts_at>=now()-interval '30 days' AND b.starts_at<now()+interval '90 days'
   ) q),'[]'::jsonb);
 ELSIF action='assign' AND owner_ok THEN
   IF st IS NULL OR st NOT IN ('scheduled','in_progress','waiting_for_parts','completed') THEN RAISE EXCEPTION 'Invalid task status'; END IF;
   IF member IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.business_team_members m WHERE m.id=member AND m.provider_id=p) THEN RAISE EXCEPTION 'Employee belongs to another workspace'; END IF;
   IF manual THEN
     IF NOT EXISTS(SELECT 1 FROM public.garage_calendar_blocks b WHERE b.id=entry AND b.provider_id=p AND b.kind='walk_in') THEN RAISE EXCEPTION 'Invalid appointment'; END IF;
     INSERT INTO public.business_task_assignments(provider_id,calendar_block_id,employee_id,status,notes) VALUES(p,entry,member,st,left(payload->>'notes',1000))
     ON CONFLICT(calendar_block_id) DO UPDATE SET employee_id=excluded.employee_id,status=excluded.status,notes=excluded.notes,updated_at=now() WHERE business_task_assignments.provider_id=p;
   ELSE
     IF NOT EXISTS(SELECT 1 FROM public.garage_bookings b WHERE b.id=entry AND b.provider_id=p AND b.status='confirmed') THEN RAISE EXCEPTION 'Invalid appointment'; END IF;
     INSERT INTO public.business_task_assignments(provider_id,booking_id,employee_id,status,notes) VALUES(p,entry,member,st,left(payload->>'notes',1000))
     ON CONFLICT(booking_id) DO UPDATE SET employee_id=excluded.employee_id,status=excluded.status,notes=excluded.notes,updated_at=now() WHERE business_task_assignments.provider_id=p;
   END IF;
   RETURN '{}'::jsonb;
 ELSIF action='progress' AND (owner_ok OR editor_ok) THEN
   IF st IS NULL OR st NOT IN ('scheduled','in_progress','waiting_for_parts','completed') THEN RAISE EXCEPTION 'Invalid task status'; END IF;
   UPDATE public.business_task_assignments t SET status=st,updated_at=now() WHERE t.provider_id=p AND (CASE WHEN manual THEN t.calendar_block_id=entry ELSE t.booking_id=entry END) AND (owner_ok OR EXISTS(SELECT 1 FROM public.business_team_members m WHERE m.id=t.employee_id AND m.provider_id=p AND m.user_id=u AND m.permission='edit'));
   IF NOT FOUND THEN RAISE EXCEPTION 'Task not assigned to you'; END IF;
   RETURN '{}'::jsonb;
 END IF;
 RAISE EXCEPTION 'Action not permitted';
END $$;
REVOKE ALL ON FUNCTION bw_team_private.dispatch(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION bw_team_private.dispatch(text,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.bw_team_action(action text,payload jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT bw_team_private.dispatch(action,payload) $$;
REVOKE ALL ON FUNCTION public.bw_team_action(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bw_team_action(text,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
-- For a development test only, activate the intended garage manually:
-- INSERT INTO public.premium_calendar_access(provider_id,active_until)
-- SELECT id, now()+interval '30 days' FROM public.service_providers WHERE id='YOUR_PROVIDER_UUID'
-- ON CONFLICT(provider_id) DO UPDATE SET active_until=excluded.active_until;
