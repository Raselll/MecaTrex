BEGIN;
CREATE TABLE IF NOT EXISTS public.business_company_codes (
 provider_id uuid PRIMARY KEY REFERENCES public.service_providers(id) ON DELETE CASCADE,
 code text NOT NULL UNIQUE DEFAULT ('BW-' || upper(replace(gen_random_uuid()::text,'-','')))
);
CREATE TABLE IF NOT EXISTS public.business_join_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 provider_id uuid NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 first_name text NOT NULL, last_name text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(provider_id,user_id)
);
ALTER TABLE public.business_company_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_join_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.business_company_codes,public.business_join_requests FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION bw_team_private.company_join(op text, args jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 u uuid := auth.uid();
 p uuid := nullif(args->>'provider_id','')::uuid;
 r public.business_join_requests%ROWTYPE;
 c text;
 f text := trim(coalesce(args->>'first_name',''));
 l text := trim(coalesce(args->>'last_name',''));
 perm text := args->>'permission';
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users x WHERE x.id=u AND x.email_confirmed_at IS NOT NULL AND NOT x.is_anonymous) THEN RAISE EXCEPTION 'Sign in with a verified email first.'; END IF;
 IF op='mine' THEN
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('name',s.business_name,'status',j.status)) FROM public.business_join_requests j JOIN public.service_providers s ON s.id=j.provider_id WHERE j.user_id=u),'[]'::jsonb);
 END IF;
 IF op='request' THEN
 IF length(f) NOT BETWEEN 1 AND 80 OR length(l) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Enter your first and last name.'; END IF;
 SELECT provider_id INTO p FROM public.business_company_codes WHERE code=upper(trim(args->>'code'));
 IF p IS NULL OR NOT EXISTS(SELECT 1 FROM public.premium_calendar_access a JOIN public.service_providers s ON s.id=a.provider_id WHERE a.provider_id=p AND a.active_until>now() AND s.status='approved' AND NOT coalesce(s.is_removed,false)) THEN RAISE EXCEPTION 'Invalid or inactive company code.'; END IF;
 IF EXISTS(SELECT 1 FROM public.service_providers s WHERE s.id=p AND s.owner_id=u) THEN RAISE EXCEPTION 'You already own this company.'; END IF;
 IF EXISTS(SELECT 1 FROM public.business_team_members m WHERE m.provider_id=p AND m.user_id=u) THEN RAISE EXCEPTION 'You already belong to this team.'; END IF;
 INSERT INTO public.business_join_requests(provider_id,user_id,first_name,last_name) VALUES(p,u,f,l) ON CONFLICT(provider_id,user_id) DO NOTHING;
 RETURN jsonb_build_object('message','Request submitted or already recorded.');
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.service_providers s JOIN public.premium_calendar_access a ON a.provider_id=s.id WHERE s.id=p AND s.owner_id=u AND s.status='approved' AND NOT coalesce(s.is_removed,false) AND a.active_until>now()) THEN RAISE EXCEPTION 'Active owner subscription required.'; END IF;
 IF op='owner' OR op='rotate' THEN
 INSERT INTO public.business_company_codes(provider_id) VALUES(p) ON CONFLICT(provider_id) DO NOTHING;
 IF op='rotate' THEN UPDATE public.business_company_codes SET code='BW-'||upper(replace(gen_random_uuid()::text,'-','')) WHERE provider_id=p; END IF;
 SELECT code INTO c FROM public.business_company_codes WHERE provider_id=p;
 RETURN jsonb_build_object('code',c,'requests',coalesce((SELECT jsonb_agg(jsonb_build_object('id',j.id,'name',j.first_name||' '||j.last_name,'email',x.email)) FROM public.business_join_requests j JOIN auth.users x ON x.id=j.user_id WHERE j.provider_id=p AND j.status='pending'),'[]'::jsonb));
 END IF;
 IF op IN ('approve','reject') THEN
 SELECT * INTO r FROM public.business_join_requests j WHERE j.id=(args->>'request_id')::uuid AND j.provider_id=p AND j.status='pending' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Request is no longer pending.'; END IF;
 IF op='approve' THEN
 IF perm IS NULL OR perm NOT IN ('view','edit') THEN RAISE EXCEPTION 'Choose a permission.'; END IF;
 INSERT INTO public.business_team_members(provider_id,user_id,permission) VALUES(p,r.user_id,perm) ON CONFLICT(provider_id,user_id) DO NOTHING;
 END IF;
 UPDATE public.business_join_requests SET status=CASE WHEN op='approve' THEN 'approved' ELSE 'rejected' END WHERE id=r.id;
 RETURN '{}'::jsonb;
 END IF;
 RAISE EXCEPTION 'Invalid action';
END $$;
REVOKE ALL ON FUNCTION bw_team_private.company_join(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION bw_team_private.company_join(text,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.bw_company_join(op text,args jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT bw_team_private.company_join(op,args) $$;
REVOKE ALL ON FUNCTION public.bw_company_join(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bw_company_join(text,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
