// YardiGo – lokvogel-check Edge Function
//
// Eén keer per maand: zoekt via Brave op internet naar de namen uit de tabel
// lokvogels (zie lokvogels.sql). Die rijen staan alleen in het kaartbestand
// lagen/kringloop.json en nergens anders; vinden we ze op een andere site,
// dan heeft iemand de data gekopieerd. Meldt het resultaat in Telegram.
//
// Aanroep (POST, JSON): {}  of  { "dryRun": true } (niets naar Telegram)
// Auth: header x-cron-secret = app_config.cron_secret.
// Secrets: BRAVE_API_KEY, TELEGRAM_BOT_TOKEN.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { isCronCall } from '../_shared/cron-auth.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const EIGEN = /(^|\.)yardigo\.(nl|be|de|app)$|(^|\.)vercel\.app$|(^|\.)github\.com$/i;

serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!(await isCronCall(req))) return json({ error: 'Unauthorized' }, 401);
  const body = await req.json().catch(() => ({}));
  const sb = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
  const brave = Deno.env.get('BRAVE_API_KEY') ?? '';
  if (!brave) return json({ error: 'BRAVE_API_KEY missing' }, 500);

  const { data: vogels, error } = await sb.from('lokvogels').select('naam, plaats');
  if (error) return json({ error: error.message }, 500);

  const treffers: { naam: string; url: string; titel: string }[] = [];
  const fouten: string[] = [];
  for (const v of vogels ?? []) {
    const q = `"${v.naam}"`;
    try {
      const r = await fetch('https://api.search.brave.com/res/v1/web/search?count=20&q=' + encodeURIComponent(q), {
        headers: { Accept: 'application/json', 'X-Subscription-Token': brave },
      });
      if (!r.ok) { fouten.push(`${v.naam}: ${r.status}`); continue; }
      const j = await r.json();
      for (const res of j?.web?.results ?? []) {
        let host = '';
        try { host = new URL(res.url).hostname; } catch { continue; }
        if (EIGEN.test(host)) continue;
        // Alleen echte treffers: de naam moet letterlijk in titel of tekst staan.
        const tekst = `${res.title ?? ''} ${res.description ?? ''}`.replace(/<[^>]+>/g, '').toLowerCase();
        if (!tekst.includes(v.naam.toLowerCase())) continue;
        treffers.push({ naam: v.naam, url: res.url, titel: res.title ?? host });
      }
    } catch (e) { fouten.push(`${v.naam}: ${(e as Error).message}`); }
    await new Promise(r => setTimeout(r, 1200)); // Brave: max 1 verzoek per seconde
  }

  let tekst: string;
  if (treffers.length) {
    tekst = `🚨 <b>Lokvogel gevonden: iemand heeft de kringloopdata gekopieerd</b>\n\n` +
      treffers.slice(0, 10).map(t => `• <b>${esc(t.naam)}</b>\n${esc(t.url)}`).join('\n\n') +
      `\n\nDeze winkels bestaan niet; ze staan alleen in het kaartbestand van YardiGo.`;
  } else {
    tekst = `🪤 Maandelijkse lokvogel-check: niets gevonden (${(vogels ?? []).length} namen gezocht).` +
      (fouten.length ? `\nLet op, zoeken mislukte deels: ${esc(fouten.join('; '))}` : '');
  }

  let verstuurd = false;
  if (!body.dryRun) {
    const chat = (await sb.from('app_config').select('value').eq('key', 'telegram_admin_chat').maybeSingle()).data?.value ?? '';
    const token = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';
    if (token && chat) {
      const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chat, text: tekst, parse_mode: 'HTML', disable_web_page_preview: true }),
      });
      verstuurd = r.ok;
    }
  }
  return json({ gezocht: (vogels ?? []).length, treffers, fouten, verstuurd });
});
