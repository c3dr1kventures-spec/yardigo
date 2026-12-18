// YardiGo — /api/pas  (Vercel Edge runtime)
//
// Toegangspas voor de kaartdata, 15 minuten geldig (zie scrape-pas.sql). De
// database geeft lijsten alleen aan wie zo'n pas meestuurt. Dit adres zit achter
// de firewall met botcontrole, de database niet: daarom loopt de pas hierlangs.
// Vorm: <geldig tot, unix>.<willekeurig>.<HMAC-SHA256 met YG_PAS_KEY>

export const config = { runtime: 'edge' };

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export default async function handler(req) {
  const kop = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };
  const van = req.headers.get('sec-fetch-site');   // alleen onze eigen pagina's
  if (van && van !== 'same-origin') return Response.json({ fout: 'nee' }, { status: 403, headers: kop });
  const sleutel = process.env.YG_PAS_KEY || '';
  if (!sleutel) return Response.json({ fout: 'niet ingesteld' }, { status: 500, headers: kop });
  const tot = Math.floor(Date.now() / 1000) + 900;
  const basis = tot + '.' + hex(crypto.getRandomValues(new Uint8Array(8)));
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(sleutel), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(basis)));
  return Response.json({ pas: basis + '.' + sig, sec: 900 }, { headers: kop });
}
