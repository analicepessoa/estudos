-- Read-only regression checks; rolls back and does not modify accounts/progress.
begin;
do $test$
declare input jsonb; output jsonb; key text;
begin
 input := jsonb_build_object('user_id','fixture-only','authentication_method','password',
   'claims', jsonb_build_object('sub','fixture-only','role','authenticated',
    'session_id','session-fixture','app_metadata',jsonb_build_object('role','teacher'),
    'aud','authenticated','exp',1900000000,'iat',1800000000,'aal','aal1',
    'user_metadata',jsonb_build_object('name','Fixture','turma','test',
      'email_verified',true,'custom','preserved','xp',123,'notas','{}'::jsonb,
      'unlockedFases','["fase_1"]'::jsonb,'usage',repeat('x',27000),
      'xpAwards',repeat('y',30000))));
 output := public.portal_access_token_hook(input);
 if (input #- '{claims,user_metadata}') is distinct from
    (output #- '{claims,user_metadata}') then raise exception 'CLAIMS_CHANGED'; end if;
 if output#>'{claims,user_metadata}' is distinct from
    '{"name":"Fixture","turma":"test","email_verified":true,"custom":"preserved"}'::jsonb
    then raise exception 'METADATA_PROJECTION'; end if;
 if octet_length(output::text)>1000 then raise exception 'TOKEN_STILL_LARGE'; end if;
 foreach key in array array['{}','{"claims":{}}','{"claims":{"user_metadata":null}}',
     '{"claims":{"user_metadata":{}}}'] loop
   if public.portal_access_token_hook(key::jsonb) is distinct from key::jsonb
      then raise exception 'EMPTY_EVENT_CHANGED'; end if;
 end loop;
 if has_function_privilege('anon','public.portal_access_token_hook(jsonb)','EXECUTE')
 or has_function_privilege('authenticated','public.portal_access_token_hook(jsonb)','EXECUTE')
 then raise exception 'PUBLIC_HOOK_EXECUTION'; end if;
 if not has_function_privilege('supabase_auth_admin',
   'public.portal_access_token_hook(jsonb)','EXECUTE') then raise exception 'AUTH_CANNOT_EXECUTE'; end if;
end $test$;
-- Execution as supabase_auth_admin is verified through a real Auth refresh after activation.
select 'compact-token assertions passed' as result;
rollback;
