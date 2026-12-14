import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { coachHandler } from "./handler.js";
const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(coachHandler({admin,apiKey:Deno.env.get("OPENAI_API_KEY"),model:Deno.env.get("HABIT_COACH_MODEL")}));
