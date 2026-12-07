-- Keep progress in auth.users and student_progress; omit only its copy in JWTs.
-- Activate in Authentication > Auth Hooks > Custom Access Token.
create function public.portal_access_token_hook(event jsonb)
returns jsonb
language sql
immutable
security invoker
set search_path = ''
as $$
  select case
    when jsonb_typeof(event->'claims'->'user_metadata') = 'object'
    then jsonb_set(event, '{claims,user_metadata}',
      (event->'claims'->'user_metadata') -
      array['xp','notas','unlockedFases','usage','xpAwards']::text[])
    else event
  end;
$$;
revoke all on function public.portal_access_token_hook(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.portal_access_token_hook(jsonb) to supabase_auth_admin;
comment on function public.portal_access_token_hook(jsonb) is
'Auth-only JWT projection. Preserves identity, role, session and stored progress; strips five bulky progress copies from user_metadata in issued tokens.';
