// YardiGo — /api/geocode  (Vercel Edge runtime)
//
// Doorgeefluik naar Photon (OpenStreetMap) voor de Supabase-edgefuncties.
// Photon en Nominatim blokkeren de Supabase-servers (403), en de ORS-geocoder
// kent in Duitsland geen straten. Vanaf Vercel werkt Photon wel.
// Is GEO_PROXY_KEY gezet (Vercel én Supabase), dan alleen met header
// x-geo-key = die sleutel. Photon zelf is ook openbaar, dus zonder sleutel
// lekt er niets; de sleutel voorkomt alleen misbruik op onze naam.
// Aanroep: /api/geocode?q=Marktstr.%205%2C%20Himmelpforten&lang=de

export const config = { runtime: 'edge' };

export default async function handler(req) {
  const key = process.env.GEO_PROXY_KEY || '';
  if (key && req.headers.get('x-geo-key') !== key) return new Response('nee', { status: 403 });
  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').slice(0, 200).trim();
  if (!q) return Response.json({ features: [] });
  const lang = ['de', 'en', 'fr'].includes(url.searchParams.get('lang')) ? '&lang=' + url.searchParams.get('lang') : '';
  try {
    const r = await fetch('https://photon.komoot.io/api/?limit=5' + lang + '&q=' + encodeURIComponent(q), {
      headers: { 'User-Agent': 'YardiGo/1.0 (https://www.yardigo.nl)' }, signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return Response.json({ error: 'photon ' + r.status, features: [] }, { status: 502 });
    const feats = ((await r.json())?.features || []).map(f => ({
      lng: f.geometry?.coordinates?.[0], lat: f.geometry?.coordinates?.[1],
      land: f.properties?.countrycode, type: f.properties?.type, naam: f.properties?.name,
      straat: f.properties?.street, nr: f.properties?.housenumber,
      plaats: f.properties?.city || f.properties?.town || f.properties?.village || f.properties?.locality,
    }));
    return Response.json({ features: feats }, { headers: { 'Cache-Control': 'private, max-age=0' } });
  } catch (e) {
    return Response.json({ error: String(e), features: [] }, { status: 502 });
  }
}
