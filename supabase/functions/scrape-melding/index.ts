// YardiGo – scrape-melding (zie scrape-rem.sql)
//
// {}               stuurt nog niet gemelde uitschieters naar Telegram (elk uur,
//                  alleen aangeroepen als er iets is)
// {"week": true}   weekrapport op maandag, met de lokvogel-check erin
// {"dryRun": true} niets versturen, alleen de tekst teruggeven
// Auth: x-cron-secret (zelfde als de andere cron-functies).
// Secrets: TELEGRAM_BOT_TOKEN.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { isCronCall } from '../_shared/cron-auth.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

type Melding = { id?: number; dag: string; bezoeker: string; reden: string; wat: string | null; calls: number | null; bron?: string | null; land: string | null; ua: string | null };

const REDEN: Record<string, string> = {
  limiet: 'liep tegen de rem aan',
  vreemd: 'wilde data rechtstreeks ophalen, buiten onze site en app om (lijsten worden geweigerd)',
  paginas: 'bekeek opvallend veel pagina\'s',
};
const WAT: Record<string, string> = { map: 'alle verkopen', detail: 'losse verkopen', laag: 'winkels, plekken of kramen' };
const watTekst = (w: string | null) => (w ?? '').split(', ').map((x) => WAT[x] ?? x).join(', ');

function regel(m: Melding): string {
  if (m.reden === 'geenpas') {
    return `• ${esc(m.wat)} bezoekers van onze eigen site kregen geen verkopen te zien (toegangspas ontbrak)\n` +
      `   Vaak een storing en geen scraper: kijk of de kaart op yardigo.nl nog laadt.`;
  }
  return `• Bezoeker <code>${esc(m.bezoeker.slice(0, 6))}</code>${m.land ? ` (${esc(m.land)})` : ''} ${REDEN[m.reden] ?? esc(m.reden)}\n` +
    `   ${esc(watTekst(m.wat))}: ${m.calls ?? '?'} keer\n` +
    `   <i>${esc((m.ua || 'geen browsernaam').slice(0, 90))}</i>`;
}

async function lokvogels(req: Request): Promise<string> {
  try {
    const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/lokvogel-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-cron-secret': req.headers.get('x-cron-secret') ?? '' },
      body: '{"dryRun": true}',
      signal: AbortSignal.timeout(30000),
    });
    const d = await r.json();
    if (!r.ok) return `⚠️ Lokvogels: controle mislukt (${esc(d?.error ?? r.status)})`;
    if (d.treffers?.length) {
      return `🚨 <b>Lokvogel gevonden: onze data staat op een andere site</b>\n` +
        d.treffers.slice(0, 5).map((t: { naam: string; url: string }) => `• ${esc(t.naam)}: ${esc(t.url)}`).join('\n');
    }
    if (d.fouten?.length) return `⚠️ Lokvogels: ${d.fouten.length} van de ${d.gezocht} zoekopdrachten mislukten, dus niet (volledig) gecontroleerd.`;
    return `🪤 Lokvogels: ${d.gezocht} gezocht, nergens anders gevonden.`;
  } catch (e) {
    return `⚠️ Lokvogels: controle mislukt (${esc((e as Error).message)})`;
  }
}

serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'alleen POST' }, 405);
  if (!(await isCronCall(req))) return json({ error: 'unauthorized' }, 401);
  const body = await req.json().catch(() => ({}));
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  let tekst = '';
  let ids: number[] = [];
  if (body.week) {
    const { data: c, error } = await sb.rpc('scrape_weekcijfers');
    if (error) return json({ error: error.message }, 500);
    const m = (c.meldingen ?? []) as Melding[];
    const sinds = c.sinds ? new Date(c.sinds) : null;
    const kort = sinds && Date.now() - sinds.getTime() < 6.5 * 86400000;
    tekst = `🛡️ <b>Weekrapport: kopiëren van YardiGo</b>\n\n` +
      (m.length ? `<b>${m.length} opvallende bezoeker(s)</b>\n${m.slice(0, 8).map(regel).join('\n')}` : '✅ Geen opvallende bezoekers.') +
      `\n\nNormaal gebruik: ${c.bezoekers} bezoekers, ${c.verzoeken} dataverzoeken` +
      (kort ? ` (gemeten sinds ${sinds!.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' })})` : '') + '.' +
      (c.drukste?.length ? `\nDrukste bezoeker: ${c.drukste[0].calls} verzoeken.` : '') +
      `\n\n${await lokvogels(req)}\n\n<i>Wat de Vercel-firewall tegenhoudt, staat hier niet in.</i>`;
  } else {
    const { data, error } = await sb.from('scrape_meldingen').select('*').eq('gemeld', false).order('id').limit(50);
    if (error) return json({ error: error.message }, 500);
    const m = (data ?? []) as Melding[];
    if (!m.length) return json({ ok: true, aantal: 0 });
    ids = m.map((x) => x.id!);
    tekst = `${m.every((x) => x.reden === 'geenpas') ? '⚠️ <b>Kaart geweigerd bij bezoekers</b>' : '🛡️ <b>Mogelijk kopieert iemand YardiGo</b>'}\n\n${m.slice(0, 8).map(regel).join('\n\n')}` +
      (m.length > 8 ? `\n\n… en nog ${m.length - 8}` : '');
  }

  if (body.dryRun) return json({ ok: true, tekst });

  const { data: cfg } = await sb.from('app_config').select('value').eq('key', 'telegram_admin_chat').maybeSingle();
  const token = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';
  if (!token || !cfg?.value) return json({ error: 'Telegram niet ingesteld' }, 500);
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: cfg.value, text: tekst, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  if (!r.ok) return json({ error: `Telegram ${r.status}` }, 502);   // blijft 'niet gemeld', volgend uur opnieuw
  if (ids.length) await sb.from('scrape_meldingen').update({ gemeld: true }).in('id', ids);
  return json({ ok: true, aantal: ids.length });
});
