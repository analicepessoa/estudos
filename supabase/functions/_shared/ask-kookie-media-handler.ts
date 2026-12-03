// The caller chooses an episode and media kind, never a Storage path.
// Authorization uses the caller's existing JWT and episode RLS before the server signs anything.
export function createAskKookieMediaHandler(deps: { createClient: any; env: (key: string) => string | undefined }) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "private, no-store",
  };
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
  const fail = (code: string, status: number) => reply({ error: { code } }, status);
  const fields: Record<string, string> = { video: "video_url", thumbnail: "thumbnail_url", captions: "captions_url" };
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response("ok", { headers });
    if (request.method !== "POST") return fail("AK_MEDIA_METHOD", 405);
    const authorization = request.headers.get("Authorization") || "";
    if (!/^Bearer \S+$/.test(authorization)) return fail("AK_MEDIA_AUTH", 401);
    try {
      const raw = await request.text();
      if (raw.length > 1024) return fail("AK_MEDIA_INPUT", 400);
      let body;
      try { body = JSON.parse(raw); } catch { return fail("AK_MEDIA_INPUT", 400); }
      if (!body || typeof body !== "object" || Array.isArray(body) ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.episodeId || "") ||
        !Object.hasOwn(fields, body.kind) || Object.keys(body).some(key => !["episodeId", "kind"].includes(key))) return fail("AK_MEDIA_INPUT", 400);
      const url = deps.env("SUPABASE_URL") || "";
      const key = deps.env("SUPABASE_ANON_KEY") || "";
      if (!url || !key) return fail("AK_MEDIA_CONFIG", 503);
      const userClient = deps.createClient(url, key, {
        global: { headers: { Authorization: authorization } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const auth = await userClient.auth.getUser(authorization.slice(7));
      if (auth.error || !auth.data?.user?.id) return fail("AK_MEDIA_AUTH", 401);
      // Existing RLS exposes published episodes to students and drafts only to an authorized teacher.
      const episode = await userClient.from("ask_kookie_episodes")
        .select("id,status,video_url,thumbnail_url,captions_url").eq("id", body.episodeId).maybeSingle();
      if (episode.error) return fail("AK_MEDIA_ACCESS_CHECK", 503);
      if (!episode.data) return fail("AK_MEDIA_ACCESS", 403);
      const value = episode.data[fields[body.kind]];
      if (typeof value !== "string" || !/^storage:[a-zA-Z0-9/_.-]+$/.test(value) || value.includes("..")) return fail("AK_MEDIA_UNAVAILABLE", 404);
      const serverKey = deps.env("SUPABASE_SERVICE_ROLE_KEY") || "";
      if (!serverKey) return fail("AK_MEDIA_CONFIG", 503);
      // Separate server-only client. The signing path comes exclusively from the authorized database row.
      const serverClient = deps.createClient(url, serverKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const signed = await serverClient.storage.from("ask-kookie").createSignedUrl(value.slice(8), 3600);
      if (signed.error || typeof signed.data?.signedUrl !== "string") {
        console.warn("Ask Kookie signing failed", { code: "AK_MEDIA_SIGN", status: signed.error?.status || null });
        return fail("AK_MEDIA_SIGN", 502);
      }
      const signedUrl = new URL(signed.data.signedUrl);
      if (signedUrl.protocol !== "https:" || signedUrl.origin !== new URL(url).origin) return fail("AK_MEDIA_SIGN", 502);
      return reply({ signedUrl: signedUrl.href, expiresIn: 3600 });
    } catch {
      return fail("AK_MEDIA_SERVER", 503);
    }
  };
}
