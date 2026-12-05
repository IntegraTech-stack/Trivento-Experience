// Edge Function: excluir-jogador
// O jogador apaga a própria conta e todos os dados (LGPD, direito de eliminação).
// public.progresso_jogador tem ON DELETE CASCADE para auth.users, então some junto.
//
// Precisa da chave de serviço (apagar usuário é operação de admin): por isso roda no servidor.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são injetadas automaticamente pelo Supabase;
// nunca vão para o front-end nem para o git.
//
// Chamada pelo front: DL.Supa.funcao('excluir-jogador', { confirmar: true })
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders, json } from "../_shared/cors.ts";

const URL_SUPABASE = Deno.env.get("SUPABASE_URL")!;
const CHAVE_SERVICO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, 405, { erro: "método não permitido" });

  // o gateway já valida o JWT (verify_jwt = true); aqui descobrimos de QUEM é o token
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json(req, 401, { erro: "sem sessão" });

  let body: { confirmar?: unknown } = {};
  try { body = await req.json(); } catch { /* corpo inválido */ }
  if (body.confirmar !== true) return json(req, 400, { erro: "envie { confirmar: true }" });

  const admin = createClient(URL_SUPABASE, CHAVE_SERVICO, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return json(req, 401, { erro: "sessão inválida" });

  const { error: errDel } = await admin.auth.admin.deleteUser(data.user.id);
  if (errDel) {
    console.error("excluir-jogador:", errDel.message);
    return json(req, 500, { erro: "não foi possível excluir" });
  }
  return json(req, 200, { ok: true });
});
