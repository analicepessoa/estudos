# Compact Portal access tokens

## Incident evidence, 2026-12-07
- Four recent Ask Kookie POSTs returned HTTP 400, text/html, 122 bytes, without an Edge execution ID. A real teacher playback returned 200 and played the 66-second MP4.
- The affected account has about 27 KB of stored user metadata. Across 34 accounts the maximum is 47,185 bytes. Progress fields account for the growth.
- A synthetic request with a short invalid bearer returns JSON 401. The same endpoint with a 36,000-byte invalid bearer returns the exact 122-byte HTML 400 seen in the failures. No real tokens were copied or impersonated in this probe.
- These observations strongly identify oversized Authorization headers as the failure mechanism. Affected-student playback after activation remains to be confirmed.

## Change
Migration 20261207180019 creates public.portal_access_token_hook(jsonb).
The immutable SECURITY INVOKER function only projects the incoming token event: it excludes xp, notas, unlockedFases, usage and xpAwards from claims.user_metadata.
It does not update any table. All other claims and metadata remain intact, including sub, role, app_metadata, session_id, name and turma.
Execution is granted only to supabase_auth_admin; PUBLIC, anon and authenticated cannot execute it.
The current frontend reads user.user_metadata from Auth responses, not decoded JWT progress. Auth responses retain stored metadata. merge_student_progress_v2 uses only name/turma from JWT user_metadata.

## Deployment status
- Migration applied and recorded in existing portal project.
- SQL regression assertions passed: unrelated claims, custom metadata, large fixtures, empty/null inputs and permissions.
- Read-only projection checked against all 34 actual accounts: exact field preservation; maximum projected token metadata 213 bytes.
- Direct execution as supabase_auth_admin could not be tested with the connector role (SET ROLE denied). Actual Auth refresh after activation is still required.
- Activation completed on 2026-12-07 at approximately 18:05 UTC. Dashboard shows ENABLED for public.portal_access_token_hook; no pre-existing Auth hooks were replaced.
- Post-activation teacher portal access and real episode playback passed (readyState 4, time advancing, 66.081 seconds); media endpoint returned HTTP 200. That session was issued before activation, so this does not yet prove a newly issued compact JWT or affected-student playback.
- At 18:06 UTC no new Auth login/refresh had occurred since activation. First real Auth refresh/sign-in and affected Android playback remain pending.
- No frontend, PWA version, RLS, media permissions, stored metadata or progress changes in this release.

## Activate after login
1. Existing project > Authentication > Auth Hooks.
2. Add/select Custom Access Token hook, PostgreSQL function.
3. Select public.portal_access_token_hook and enable/save.
4. Do not replace any existing custom access-token hook without reviewing it first; compose the projection if one exists.
5. Refresh an existing Auth session through the normal application flow. Check sign-in succeeds, teacher role and student identity remain correct, and issued tokens omit the five progress fields while the Auth user retains them.
6. Test Ask Kookie on an affected student account and Android; check the matching media invocation returns 200 and playback advances. Test conversation too; its resolution is not yet established.
7. Already-issued tokens are unchanged. They need normal refresh or sign-in before benefiting. Do not delete local progress, IndexedDB, queues or backups.

Rollback: disable this Custom Access Token hook. No data restoration is needed, since no stored data was changed.
Official reference: https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook
