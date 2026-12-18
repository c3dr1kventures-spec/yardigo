// YardiGo — /api/s/[code]  (Vercel Edge runtime)
//
// Korte deellink: yardigo.nl/s/<short_code> → 301 naar /v/<listing-id>.
// /v/:id regelt daarna OG-tags voor crawlers en de SPA voor bezoekers.
// Onbekende code → naar de kaart.

export const config = { runtime: 'edge' };

const SUPABASE_URL      = process.env.SUPABASE_URL      || 'https://fwehqudhwzcnkcuypuqw.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3ZWhxdWRod3pjbmtjdXlwdXF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzOTQwNzgsImV4cCI6MjA4OTk3MDA3OH0.A5mPApoGySr97niz6QLZGFSDhsfCqOwi-k8v58mHjMI';
const BASE_NL = 'https://www.yardigo.nl';
// Zelfde lijst als de /v/-rewrite in vercel.json.
const CRAWLER = /facebookexternalhit|facebookcatalog|WhatsApp|Twitterbot|LinkedInBot|TelegramBot|Slackbot|Slack-ImgProxy|Discordbot|Googlebot|bingbot|Pinterest|Applebot|redditbot|SkypeUriPreview|Iframely|vkShare|Embedly|Signal/i;

export default async function handler(req) {
  const url = new URL(req.url);
  const code = url.pathname.split('/').pop().toLowerCase();
  // Op het domein blijven waar de link op staat (yardigo.be/s/... → yardigo.be/v/...).
  const BASE_URL = /(^|\.)yardigo\.(nl|be|de|app)$/.test(url.hostname) ? url.origin : BASE_NL;
  if (!/^[a-z0-9]{4,12}$/.test(code)) return Response.redirect(BASE_URL + '/', 302);
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/listing_deelinfo', {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_code: code }),
    });
    const rij = r.ok ? await r.json() : null;
    if (rij?.id) {
      const id = rij.id;
      const lang = ['nl', 'fr', 'de', 'en'].includes(url.searchParams.get('lang')) ? url.searchParams.get('lang') : '';
      const h = url.searchParams.get('h') || '';
      const ua = req.headers.get('user-agent') || '';
      // Reactie-links van de Telegram-bot (?h=<letter>, 9 dec 2026): mensen gaan
      // per soort zin naar de kaart, de advertentie of /aanmelden; crawlers
      // (Facebook-voorbeeld) houden de advertentie, zodat het kaartje met de
      // affiche blijft. via=fb-<letter> telt mee in page_views.referrer.
      if (/^[krcsez]$/.test(h) && !CRAWLER.test(ua)) {
        const via = 'via=fb-' + h + (lang ? '&lang=' + lang : '');
        const doel = h === 'z' ? '/aanmelden?' + via
          : h === 'c' ? '/v/' + id + '?' + via + '#org-claim'
          : h === 's' ? '/v/' + id + '?' + via
          : '/kaart?id=' + id + '&' + via;
        return new Response(null, { status: 302, headers: { Location: BASE_URL + doel, 'Cache-Control': 'private, no-store', Vary: 'User-Agent' } });
      }
      // Deelknop op de site (?ref=share&src=affiche|pagina, 14 dec 2026): telt in
      // page_views als 'via:share-affiche' of 'via:share-pagina'.
      const src = url.searchParams.get('ref') === 'share' && /^(affiche|pagina)$/.test(url.searchParams.get('src') || '') ? url.searchParams.get('src') : '';
      const qs = [lang ? 'lang=' + lang : '', src && !CRAWLER.test(ua) ? 'via=share-' + src : ''].filter(Boolean).join('&');
      const tijdelijk = h || src;
      return new Response(null, { status: tijdelijk ? 302 : 301, headers: { Location: BASE_URL + '/v/' + id + (qs ? '?' + qs : ''), 'Cache-Control': tijdelijk ? 'private, no-store' : 'public, max-age=86400', Vary: 'User-Agent' } });
    }
  } catch (_) { /* naar de kaart */ }
  return Response.redirect(BASE_URL + '/', 302);
}
