import { createClient } from "jsr:@supabase/supabase-js@2.120.0";
import { createAskKookieMediaHandler } from "../_shared/ask-kookie-media-handler.ts";

Deno.serve(createAskKookieMediaHandler({ createClient, env: name => Deno.env.get(name) }));
