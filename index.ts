import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.2";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
function json(body: Record<string, unknown>, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
async function sha256(value: string) { const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)); return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join(""); }
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY"), salt = Deno.env.get("RATE_LIMIT_SALT"), url = Deno.env.get("SUPABASE_URL"), serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!turnstileSecret || !salt || !url || !serviceKey) return json({ error: "Enquiry protection is not configured yet. Please try again later." }, 503);
  try {
    const body = await req.json(); const name = String(body.name ?? "").trim().slice(0,120), email = String(body.email ?? "").trim().toLowerCase().slice(0,254), topic = String(body.topic ?? "").trim().slice(0,120), message = String(body.message ?? "").trim().slice(0,5000), token = String(body.turnstileToken ?? "");
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !topic || message.length < 10 || !token) return json({ error: "Please complete all fields and the security check." },400);
    const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim(); const ip = req.headers.get("cf-connecting-ip") ?? forwarded ?? "unknown"; const verify = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method:"POST", headers:{"Content-Type":"application/x-www-form-urlencoded"}, body:new URLSearchParams({secret:turnstileSecret,response:token,remoteip:ip}) });
    const verification = await verify.json(); if (!verify.ok || verification.success !== true) return json({error:"Security check failed. Please refresh and try again."},400);
    const admin = createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}}); const ipHash = await sha256(ip+salt), since = new Date(Date.now()-3600000).toISOString();
    const {count,error:countError}=await admin.from("contact_rate_limits").select("id",{count:"exact",head:true}).eq("ip_hash",ipHash).gte("created_at",since); if(countError)return json({error:"We could not process your enquiry right now."},500); if((count??0)>=3)return json({error:"Too many enquiries from this connection. Please try again later."},429);
    await admin.from("contact_rate_limits").delete().lt("created_at",new Date(Date.now()-86400000).toISOString());
    const {error:rateError}=await admin.from("contact_rate_limits").insert({ip_hash:ipHash}); if(rateError)return json({error:"We could not process your enquiry right now."},500);
    const {error:insertError}=await admin.from("contact_messages").insert({name,email,topic,message}); if(insertError)return json({error:"Your enquiry could not be saved. Please try again later."},500);
    return json({success:true,message:"Thank you. Your enquiry has been received."});
  } catch { return json({error:"Invalid request. Please try again."},400); }
});
