// YardiGo – send-voorkeur-mail: eenmalige mail aan geregistreerde gebruikers met de vraag
// of ze de nieuwsbrief willen (wekelijks, maandelijks of niet). Geen keuze = geen nieuwsbrief.
//
// Ontvangers: bevestigd e-mailadres, niet geblokkeerd, nog geen nieuwsbrief-opt-in, nog niet
// gemaild (voorkeur_mail_log) en nog geen keuze vastgelegd (email_toestemmingen).
// Elke ontvanger krijgt deze mail hooguit één keer.
//
// Aanroep (POST, header x-cron-secret = app_config.cron_secret):
//   { "modus": "dry" }                          niets versturen; aantal + voorbeeld-HTML
//   { "modus": "test", "user_id": "<uuid>" }   alleen naar dat profiel, wordt niet gelogd
//   { "modus": "verstuur", "max": 250 }         echt versturen, max per run (standaard 100)
// Secrets: BREVO_API_KEY, REMINDER_FROM_EMAIL, REMINDER_FROM_NAME.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SITE = 'https://www.yardigo.nl';
const ONDERWERP = 'Wil je mail van YardiGo ontvangen?';

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function isCron(req: Request, sb: any): Promise<boolean> {
  const gegeven = req.headers.get('x-cron-secret') ?? '';
  if (!gegeven) return false;
  const { data } = await sb.from('app_config').select('value').eq('key', 'cron_secret').maybeSingle();
  const verwacht = data?.value ?? '';
  if (!verwacht || gegeven.length !== verwacht.length) return false;
  let d = 0;
  for (let i = 0; i < verwacht.length; i++) d |= gegeven.charCodeAt(i) ^ verwacht.charCodeAt(i);
  return d === 0;
}

function mail(naam: string | null, token: string): { html: string; tekst: string } {
  const link = (k: string) => `${SITE}/voorkeuren?t=${token}&k=${k}`;
  const knop = (k: string, label: string, kleur: string) =>
    `<a href="${link(k)}" style="display:block;background:${kleur};color:#fff;text-decoration:none;font-weight:700;padding:13px 16px;border-radius:10px;margin:0 0 10px;text-align:center">${label}</a>`;
  const groet = naam ? `Hoi ${esc(naam)},` : 'Hoi,';
  const html = `<!DOCTYPE html><html lang="nl"><body style="margin:0;background:#F9F5EF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#2C2416">
<div style="max-width:520px;margin:0 auto;padding:28px 20px">
<p style="font-size:15px;line-height:1.55">${groet}</p>
<p style="font-size:15px;line-height:1.55">Je hebt een account bij YardiGo. We sturen je alleen mail als je daar zelf voor kiest. Daarom één vraag: wil je een overzicht ontvangen van garagesales, rommelroutes en rommelmarkten bij jou in de buurt?</p>
${knop('wekelijks', 'Ja, elke week', '#3A6B4A')}
${knop('maandelijks', 'Ja, één keer per maand', '#3A6B4A')}
${knop('nee', 'Nee, liever niet', '#7A6E62')}
<p style="font-size:14px;line-height:1.55;color:#4A3E32">Je bevestigt je keuze op de pagina die opent. Kies je niets, dan sturen we je geen nieuwsbrief. Dit is een eenmalige mail: je hoort hier niet nog eens over van ons.</p>
<p style="font-size:14px;line-height:1.55;color:#4A3E32">Je kunt je keuze later altijd aanpassen in de app onder Mijn, Instellingen, E-mail voorkeuren.</p>
<p style="font-size:15px;line-height:1.55">Groet,<br>Christian van YardiGo</p>
<p style="font-size:12px;line-height:1.5;color:#7A6E62;margin-top:28px">Je krijgt deze mail omdat je een account hebt op yardigo.nl. Hoe we met je gegevens omgaan staat in onze <a href="${SITE}/privacy" style="color:#3A6B4A">privacyverklaring</a>.</p>
</div></body></html>`;
  const tekst = `${naam ? 'Hoi ' + naam + ',' : 'Hoi,'}

Je hebt een account bij YardiGo. We sturen je alleen mail als je daar zelf voor kiest. Daarom één vraag: wil je een overzicht ontvangen van garagesales, rommelroutes en rommelmarkten bij jou in de buurt?

Ja, elke week: ${link('wekelijks')}
Ja, één keer per maand: ${link('maandelijks')}
Nee, liever niet: ${link('nee')}

Kies je niets, dan sturen we je geen nieuwsbrief. Dit is een eenmalige mail.

Groet,
Christian van YardiGo

Je krijgt deze mail omdat je een account hebt op yardigo.nl. Privacyverklaring: ${SITE}/privacy`;
  return { html, tekst };
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const sb = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
  if (!(await isCron(req, sb))) return json({ error: 'Unauthorized' }, 401);
  const body = await req.json().catch(() => ({}));
  const modus = body.modus ?? 'dry';

  if (modus === 'dry') {
    const { data, error } = await sb.rpc('voorkeur_mail_ontvangers', { p_max: 300 });
    if (error) return json({ error: error.message }, 500);
    return json({ modus, ontvangers_deze_run_max_300: data.length, voorbeeld_html: mail('Voornaam', '00000000-0000-0000-0000-000000000000').html });
  }

  const key = Deno.env.get('BREVO_API_KEY') ?? '';
  if (!key) return json({ error: 'BREVO_API_KEY ontbreekt' }, 500);
  const sender = { name: Deno.env.get('REMINDER_FROM_NAME') ?? 'YardiGo', email: Deno.env.get('REMINDER_FROM_EMAIL') ?? 'noreply@yardigo.nl' };

  let lijst: any[] = [];
  if (modus === 'test') {
    if (!/^[0-9a-f-]{36}$/i.test(body.user_id ?? '')) return json({ error: 'user_id vereist' }, 400);
    const { data, error } = await sb.rpc('voorkeur_mail_ontvangers', { p_max: 1, p_user: body.user_id });
    if (error) return json({ error: error.message }, 500);
    lijst = data ?? [];
  } else if (modus === 'verstuur') {
    const max = Math.max(1, Math.min(Number(body.max) || 100, 300));
    const { data, error } = await sb.rpc('voorkeur_mail_ontvangers', { p_max: max });
    if (error) return json({ error: error.message }, 500);
    lijst = data ?? [];
  } else {
    return json({ error: 'onbekende modus' }, 400);
  }

  let verstuurd = 0, fouten = 0, gestopt: string | null = null;
  const start = Date.now();
  for (const o of lijst) {
    if (Date.now() - start > 120_000) { gestopt = 'tijdslimiet'; break; }
    const { html, tekst } = mail(o.naam, o.token);
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { accept: 'application/json', 'api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ sender, to: [{ email: o.email }], subject: ONDERWERP, htmlContent: html, textContent: tekst, tags: ['voorkeur-2026-12'] }),
    });
    if (r.ok) {
      verstuurd++;
      if (modus === 'verstuur') await sb.from('voorkeur_mail_log').insert({ user_id: o.user_id, status: 'verstuurd' });
    } else {
      fouten++;
      const t = (await r.text()).slice(0, 200);
      console.error('brevo', r.status, t);
      // Limiet of quotum bereikt: stoppen, de rest gaat in een volgende run.
      if (r.status === 429 || r.status === 402 || r.status === 403) { gestopt = 'brevo ' + r.status; break; }
      if (modus === 'verstuur') await sb.from('voorkeur_mail_log').insert({ user_id: o.user_id, status: 'fout ' + r.status });
    }
    await new Promise((res) => setTimeout(res, 120));
  }
  const { data: rest } = await sb.rpc('voorkeur_mail_ontvangers', { p_max: 300 });
  return json({ modus, verstuurd, fouten, gestopt, nog_te_gaan_max_300: (rest ?? []).length });
});
