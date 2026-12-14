-- Phase 6: Custom Access Token Auth Hook
-- Injects app_metadata.hyperride_access into JWT claims on token issuance/refresh.

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  claims jsonb;
  app_meta jsonb;
  access_data jsonb;
  uid uuid;
begin
  uid := (event->>'user_id')::uuid;
  access_data := public.get_user_access(uid);

  claims := coalesce(event->'claims', '{}'::jsonb);
  app_meta := coalesce(claims->'app_metadata', '{}'::jsonb);
  app_meta := jsonb_set(app_meta, '{hyperride_access}', coalesce(access_data, '{}'::jsonb), true);
  claims := jsonb_set(claims, '{app_metadata}', app_meta, true);

  return jsonb_set(event, '{claims}', claims, true);
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
