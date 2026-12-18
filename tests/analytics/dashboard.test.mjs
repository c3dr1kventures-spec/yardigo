// /admin, tab Interesse: echte pagina met de echte SQL (PGlite), zonder in te loggen bij Supabase.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { browser, server, BASIS } from './browser-hulp.mjs';
import { maakDb, stuur, pakket, alsGebruiker, ADMIN, V1, V2 } from './omgeving.mjs';

const db = await maakDb();
after(async () => { await browser.close(); server.close(); await db.close(); });
const FOTO = process.env.FOTO;   // map voor schermafdrukken (optioneel)

async function admin(breed = 1280) {
  const ctx = await browser.newContext({ viewport: { width: breed, height: 900 }, acceptDownloads: true }), p = await ctx.newPage(), fouten = [];
  p.on('pageerror', (e) => fouten.push(e.message));
  await ctx.route('**/*.supabase.co/**', async (r) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (r.request().url().includes('rpc/meet_dashboard') && r.request().method() === 'POST') {
      const a = r.request().postDataJSON();
      try { return r.fulfill({ headers: cors, json: (await alsGebruiker(db, ADMIN, 'select meet_dashboard($1, $2, $3, $4) d', [a.p_van, a.p_tot, a.p_domein, a.p_platform]))[0].d }); }
      catch (e) { return r.fulfill({ status: 400, headers: cors, json: { message: e.message, code: e.code } }); }
    }
    return r.fulfill({ headers: cors, json: [] });
  });
  await p.goto(BASIS + '/admin.html');
  await p.evaluate(() => { currentAdmin = { email: 'test' }; showApp(); switchTab('interesse'); });
  await p.waitForFunction(() => !/Laden/.test(document.getElementById('in-stand').textContent));
  return { ctx, p, fouten };
}

test('leeg en uit: duidelijke melding, geen fouten', async () => {
  await db.exec(`update app_config set value = 'nee' where key = 'meet_aan'`);
  const s = await admin(); assert.match(await s.p.textContent('#in-stand'), /Meten staat uit/); assert.match(await s.p.textContent('#in-top'), /Nog niets gemeten/);
  await db.exec(`update app_config set value = 'ja' where key = 'meet_aan'`); assert.deepEqual(s.fouten, []); await s.ctx.close();
});

test('cijfers, ratio, filters, CSV en veilige weergave', async () => {
  await db.query(`update listings set title = $1 where id = $2`, ['=HYPERLINK("x")<img src=x onerror=alert(1)>', V2]);
  for (let i = 0; i < 40; i++) await stuur(db, pakket([{ e: 'page_view', p: { pagina: 'kaart' } }, { e: 'map_pin_impression', o: [V1, V2, 'w5'] }, ...(i < 10 ? [{ e: 'map_pin_click', o: [V1] }, { e: 'listing_page_view', o: [V1] }] : []), ...(i < 4 ? [{ e: 'directions_click', o: [V1] }] : []), { e: 'filter_used', p: { filter: 'wanneer', waarde: 'weekend' } }, { e: 'engagement', p: { sec: '80' } }], { bron: i % 3 ? 'www.google.nl' : 'm.facebook.com' }), { 'cf-connecting-ip': '10.1.0.' + i });
  await db.query('select meet_verwerk()');
  for (const breed of [1280, 390]) {
    const s = await admin(breed);
    assert.match(await s.p.textContent('#in-stand'), /Meten staat aan/);
    const rij = (await s.p.locator('#in-top tbody tr').first().innerText()).replace(/\s+/g, ' ');
    assert.match(rij, /Markt Gent.* 40 10 10 4 0 0 0 25%/); assert.match(await s.p.textContent('#in-kpi'), /1 min 20 s/); assert.match(await s.p.textContent('#in-bron'), /google/);
    assert.equal(await s.p.locator('#in-top img').count(), 0);
    assert.ok(await s.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pagina schuift opzij');
    if (FOTO) await s.p.screenshot({ path: `${FOTO}/interesse-${breed}.png`, fullPage: true });
    if (breed === 1280) {
      const [d] = await Promise.all([s.p.waitForEvent('download'), s.p.click('text=⬇️ CSV')]);
      const csv = readFileSync(await d.path(), 'utf8'); assert.match(csv, /"Markt Gent"/); assert.match(csv, /"'=HYPERLINK\(""x""\)/);
      await s.p.selectOption('#in-domein', 'be'); await s.p.waitForFunction(() => /Nog niets/.test(document.getElementById('in-top').textContent));
      for (const k of ['vandaag', 'gisteren', '90', 'jaar']) { await s.p.selectOption('#in-periode', k); await s.p.waitForTimeout(150); assert.match(await s.p.textContent('#in-stand'), /Meten staat/); }
    }
    assert.deepEqual(s.fouten, []); await s.ctx.close();
  }
});
