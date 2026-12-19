const GOAL_CHF = 100000;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, {headers:cors});
    if (url.pathname === "/api/funding" && request.method === "GET") {
      const cents = Number(await env.FUNDING_KV.get("raised_cents") || "0");
      return json({raised_chf: cents / 100, goal_chf: GOAL_CHF}, 200);
    }
    if (url.pathname === "/api/create-checkout-session" && request.method === "POST") {
      if (!env.STRIPE_SECRET_KEY) return json({error:"Zahlungen sind noch nicht aktiviert. Bitte später erneut versuchen."},503);
      let body;
      try { body = await request.json(); } catch { return json({error:"Ungültige Anfrage."},400); }
      const amount = Number(body.amount);
      if (!Number.isInteger(amount) || amount < 5 || amount > 10000) return json({error:"Betrag muss zwischen CHF 5 und CHF 10'000 liegen."},400);
      const form = new URLSearchParams();
      form.set("mode","payment");
      form.set("success_url",`${url.origin}/?payment=success`);
      form.set("cancel_url",`${url.origin}/?payment=cancelled#support`);
      form.set("currency","chf");
      form.set("line_items[0][quantity]","1");
      form.set("line_items[0][price_data][currency]","chf");
      form.set("line_items[0][price_data][unit_amount]",String(amount*100));
      form.set("line_items[0][price_data][product_data][name]","AIRVOLT Projektunterstützung");
      form.set("line_items[0][price_data][product_data][description]","Freiwilliger Beitrag zur Entwicklung des AIRVOLT-Prototyps.");
      form.set("payment_intent_data[metadata][purpose]","AIRVOLT prototype funding");
      form.set("metadata[project]","AIRVOLT");
      // TWINT must be enabled and approved in the Stripe Dashboard before it is offered.
      form.append("payment_method_types[]","card");
      form.append("payment_method_types[]","twint");
      const response = await fetch("https://api.stripe.com/v1/checkout/sessions",{
        method:"POST",
        headers:{Authorization:`Bearer ${env.STRIPE_SECRET_KEY}`,"Content-Type":"application/x-www-form-urlencoded"},
        body:form
      });
      const data = await response.json();
      if (!response.ok) return json({error:"Der Zahlungsanbieter konnte den Checkout nicht erstellen. Händlerkonto und TWINT-Freigabe prüfen."},502);
      return json({url:data.url},200);
    }
    if (url.pathname === "/api/stripe-webhook" && request.method === "POST") {
      const raw = await request.text();
      const signature = request.headers.get("Stripe-Signature");
      if (!env.STRIPE_WEBHOOK_SECRET || !signature || !(await verifyStripeSignature(raw,signature,env.STRIPE_WEBHOOK_SECRET))) {
        return json({error:"Invalid webhook signature"},400);
      }
      const event = JSON.parse(raw);
      if (event.type === "checkout.session.completed") {
        const session = event.data.object;
        if (session.payment_status === "paid" && session.currency === "chf" && session.metadata?.project === "AIRVOLT") {
          const seen = await env.FUNDING_KV.get(`event:${event.id}`);
          if (!seen) {
            const old = Number(await env.FUNDING_KV.get("raised_cents") || "0");
            const paid = Number(session.amount_total || 0);
            if (Number.isInteger(paid) && paid > 0) {
              await env.FUNDING_KV.put("raised_cents",String(old+paid));
              await env.FUNDING_KV.put(`event:${event.id}`,"1");
            }
          }
        }
      }
      return json({received:true},200);
    }
    // Serve the static website for all non-API paths.
    return env.ASSETS.fetch(request);
  }
};

async function verifyStripeSignature(payload, header, secret) {
  const parts = Object.fromEntries(header.split(",").map(x=>x.split("=",2)));
  if (!parts.t || !parts.v1) return false;
  const age = Math.abs(Date.now()/1000 - Number(parts.t));
  if (!Number.isFinite(age) || age > 300) return false;
  const key = await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signed = await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(`${parts.t}.${payload}`));
  const digest = [...new Uint8Array(signed)].map(b=>b.toString(16).padStart(2,"0")).join("");
  return timingSafeEqual(digest,parts.v1);
}
function timingSafeEqual(a,b){ if(a.length!==b.length)return false; let out=0;for(let i=0;i<a.length;i++)out|=a.charCodeAt(i)^b.charCodeAt(i);return out===0; }
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json",...cors}});}
