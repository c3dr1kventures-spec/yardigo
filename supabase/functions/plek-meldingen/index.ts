// YardiGo – plek-meldingen (zie plek-meldingen.sql)
//
// Aanmeldingen van vaste plekken via /plek-aanmelden: weekmarkt,
// boerderijwinkel, automaat, minibieb, weggeefkastje, kringloopwinkel.
//
// Aanroep (POST, JSON):
//   {}                                      (cron, elke 15 min) nieuwe meldingen
//                                           als één Telegram-bericht naar de adminchat
//   { "action": "goedkeuren", "id": 3, "adres": "Brink 1" }   (admin) plek zoeken
//                                           en op de kaart zetten; adres is optioneel
//   { "action": "afwijzen", "id": 3 }       (admin)
//   { "action": "verbergen", "id": 3 }      (admin) van de kaart halen
//
// Auth: header x-cron-secret = app_config.cron_secret, of admin-JWT.
// Secrets: TELEGRAM_BOT_TOKEN (+ standaard SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { zoekPlek } from '../_shared/locatie.ts';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
}
const esc = (x: unknown) => String(x ?? '').replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] as string));

const SOORT: Record<string, string> = {
  markt: '🧺 Weekmarkt', winkel: '🚜 Boerderijwinkel', automaat: '🥚 Automaat', minibieb: '📚 Minibieb',
  weggeefkast: '🎁 Weggeefkastje', kringloop: '♻️ Kringloopwinkel',
};

async function isAuthorized(req: Request, sb: any): Promise<{ ok: boolean; via?: string; status?: number; error?: string }> {
  const cron = req.headers.get('x-cron-secret') ?? '';
  if (cron) {
    const { data } = await sb.from('app_config').select('value').eq('key', 'cron_secret').maybeSingle();
    if (data?.value && cron === data.value) return { ok: true, via: 'cron' };
  }
  const m = (req.headers.get('Authorization') ?? '').match(/^Bearer\s+(.+)$/i);
  if (!m) return { ok: false, status: 401, error: 'Missing auth' };
  const u = await sb.auth.getUser(m[1]);
  if (u.error || !u.data?.user) return { ok: false, status: 401, error: 'Invalid token' };
  const p = await sb.from('profiles').select('is_admin').eq('id', u.data.user.id).maybeSingle();
  if (p.data?.is_admin !== true) return { ok: false, status: 403, error: 'Admin required' };
  return { ok: true, via: 'admin' };
}

// Nieuwe meldingen naar de beheerder (Telegram). Niets nieuw: geen bericht.
async function meld(sb: any): Promise<number> {
  const token = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';
  const chat = (await sb.from('app_config').select('value').eq('key', 'telegram_admin_chat').maybeSingle()).data?.value ?? '';
  if (!token || !chat) return 0;
  const r = await sb.from('plek_meldingen').select('id, soort, naam, plaats, adres, openingstijden')
    .is('gemeld_at', null).order('created_at').limit(20);
  const rij = r.data || [];
  if (!rij.length) return 0;
  const tekst = `📍 <b>${rij.length} nieuwe plek-aanmelding${rij.length > 1 ? 'en' : ''}</b>\n` +
    rij.map((m: any) => `• ${SOORT[m.soort] || esc(m.soort)}: ${esc(m.naam || '(geen naam)')} – ${esc([m.adres, m.plaats].filter(Boolean).join(', '))}` +
      (m.openingstijden ? ` (${esc(m.openingstijden)})` : '')).join('\n') +
    '\n\nGoedkeuren: yardigo.nl/admin → 📍 Plekken';
  const t = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text: tekst, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  if (t.ok) await sb.from('plek_meldingen').update({ gemeld_at: new Date().toISOString() }).in('id', rij.map((m: any) => m.id));
  return t.ok ? rij.length : 0;
}

// Beheer vanuit /admin.
async function beheer(sb: any, actie: string, id: number, adres?: string) {
  const r = await sb.from('plek_meldingen').select('*').eq('id', id).maybeSingle();
  const m = r.data;
  if (!m) return { ok: false, fout: 'melding niet gevonden' };
  if (actie === 'afwijzen' || actie === 'verbergen') {
    const u = await sb.from('plek_meldingen').update({ status: actie === 'afwijzen' ? 'afgewezen' : 'verborgen' }).eq('id', id);
    return u.error ? { ok: false, fout: u.error.message } : { ok: true };
  }
  const upd: any = { status: 'actief' };
  if (adres && adres.trim()) { m.adres = adres.trim().slice(0, 120); upd.adres = m.adres; m.latitude = null; }
  if (m.latitude == null) {
    // Een minibieb of automaat zonder adres midden in de plaats is fout: dan liever geen pin.
    // zoekPlek valt terug op het centrum van de plaats; dat telt hier niet als gevonden.
    const p = m.adres ? await zoekPlek(sb, m.adres, m.plaats, m.land || 'NL', null) : null;
    const centrum = p ? await zoekPlek(sb, null, m.plaats, m.land || 'NL', null) : null;
    if (!p || p.geschat || (centrum && Math.abs(centrum.lat - p.lat) < 1e-6 && Math.abs(centrum.lng - p.lng) < 1e-6)) {
      return { ok: false, fout: 'adres niet gevonden: vul straat en huisnummer in' };
    }
    upd.latitude = p.lat; upd.longitude = p.lng;
  }
  const u = await sb.from('plek_meldingen').update(upd).eq('id', id);
  return u.error ? { ok: false, fout: u.error.message } : { ok: true, lat: upd.latitude ?? m.latitude, lng: upd.longitude ?? m.longitude };
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const sb = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } });
  const auth = await isAuthorized(req, sb);
  if (!auth.ok) return json({ error: auth.error }, auth.status ?? 401);
  let body: { action?: string; id?: number; adres?: string } = {};
  try { body = await req.json(); } catch (_) {}
  if (body.action === 'goedkeuren' || body.action === 'afwijzen' || body.action === 'verbergen') {
    if (auth.via !== 'admin') return json({ error: 'Admin required' }, 403);
    return json(await beheer(sb, body.action, Number(body.id), body.adres));
  }
  return json({ ok: true, gemeld: await meld(sb) });
});
