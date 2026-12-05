// CORS com lista de origens permitidas (nada de "*").
// Configure com: supabase secrets set ALLOWED_ORIGINS="https://venti-experience.vercel.app,http://localhost:5500"
const PERMITIDAS = (Deno.env.get("ALLOWED_ORIGINS") ?? "http://localhost:5500,http://127.0.0.1:5500")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export function corsHeaders(req: Request): Record<string, string> {
  const origem = req.headers.get("Origin") ?? "";
  const h: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (PERMITIDAS.includes(origem)) h["Access-Control-Allow-Origin"] = origem;
  return h;
}

export function json(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8" },
  });
}
