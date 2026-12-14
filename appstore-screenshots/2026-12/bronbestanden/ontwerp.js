// App Store-beelden voor YardiGo (iPhone), rond echte app-screenshots.
//
// Gebruik:  node ontwerp.js            → ../iphone-6.9/*.png (1320 x 2868)
//                                         ../iphone-6.5/*.png (1284 x 2778)
//                                         html/serie-<taal>.html (de bewerkbare opmaak)
//           TAAL=en node ontwerp.js    (als teksten.json en screenshots/en bestaan)
//
// De zeven beelden zijn één doorlopend vlak (7 x 440 CSS-pixels breed): de
// gestreepte rommelroute met genummerde stops loopt van beeld naar beeld door,
// zoals de beelden in de App Store naast elkaar staan. Daarna wordt het vlak
// in losse beelden geknipt.
// Huisstijl: app.html (:root) en site/site.css — Geologica, bos #3A6B4A,
// terra #E07B39, berk #F9F5EF, schors #2C2416, amber #F2A830.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const HIER = __dirname;
const TAAL = process.env.TAAL || 'nl';
const BEELDEN = JSON.parse(fs.readFileSync(path.join(HIER, 'teksten.json'), 'utf8'))[TAAL];
const W = 440, H = 956;                         // één beeld in CSS-pixels (iPhone 16 Pro Max)
const N = BEELDEN.length;

// Telefoon: schermbreedte 316 → schaal 0.718 t.o.v. het echte scherm (440 breed).
const S = 316 / 440, RAND = 11;
const STATUS_H = 62 * S, ONDER_H = 34 * S, SHOT_H = 860 * S, SCHERM_H = STATUS_H + SHOT_H + ONDER_H;
const TEL_W = 316 + 2 * RAND, TEL_X = (W - TEL_W) / 2, TEL_Y = 278;

const GROND = {
  bos:   { bg: 'linear-gradient(170deg,#3F7350 0%,#2F5A3D 100%)', ink: '#FFFFFF', em: '#F6C15E', sub: 'rgba(255,255,255,.86)', lijn: '#F2A830', stop: '#F2A830', stopInk: '#2C2416' },
  berk:  { bg: 'linear-gradient(170deg,#FBF8F3 0%,#F1E8DA 100%)', ink: '#2C2416', em: '#E07B39', sub: '#5C5244', lijn: '#E07B39', stop: '#3A6B4A', stopInk: '#FFFFFF' },
  terra: { bg: 'linear-gradient(170deg,#E07B39 0%,#C25E28 100%)', ink: '#FFFFFF', em: '#2C2416', sub: 'rgba(255,255,255,.92)', lijn: '#FBF1E4', stop: '#FFFFFF', stopInk: '#C5612A' }
};

// De rommelroute: hoogte bij elke beeldgrens (x = 0, 440, …), daartussen vloeiend.
const LIJN_Y = [640, 470, 800, 540, 770, 500, 820, 620];
function lijnY(x) {
  const i = Math.min(Math.floor(x / W), LIJN_Y.length - 2), t = (x - i * W) / W;
  return LIJN_Y[i] + (LIJN_Y[i + 1] - LIJN_Y[i]) * (1 - Math.cos(Math.PI * t)) / 2;
}
function lijnPad() {
  let d = '';
  for (let x = 0; x <= N * W; x += 4) d += (x ? 'L' : 'M') + x + ' ' + lijnY(x).toFixed(1) + ' ';
  return d;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Alleen <em> en regelafbrekingen uit teksten.json; de rest wordt tekst.
const kopHtml = k => esc(k).replace(/&lt;em&gt;/g, '<em>').replace(/&lt;\/em&gt;/g, '</em>').replace(/\n/g, '<br>');

const STATUSBALK = kleur => {
  const licht = parseInt(kleur.slice(1, 3), 16) * .3 + parseInt(kleur.slice(3, 5), 16) * .59 + parseInt(kleur.slice(5, 7), 16) * .11 > 160;
  const c = licht ? '#1E2922' : '#FFFFFF';
  return `<div class="status" style="background:${kleur};color:${c}"><span>9:41</span><span class="ic">
<svg width="17" height="11" viewBox="0 0 19 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="${c}"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="${c}"/><rect x="10" y="3" width="3" height="9" rx="1" fill="${c}"/><rect x="15" y="0" width="3" height="12" rx="1" fill="${c}"/></svg>
<svg width="15" height="11" viewBox="0 0 17 12" fill="${c}"><path d="M8.5 2.3c2.4 0 4.6.9 6.3 2.5l1.2-1.3C14 1.5 11.4.4 8.5.4S3 1.5 1 3.5l1.2 1.3c1.7-1.6 3.9-2.5 6.3-2.5zm0 3.6c1.4 0 2.7.5 3.7 1.4l1.2-1.3c-1.3-1.2-3-1.9-4.9-1.9s-3.6.7-4.9 1.9l1.2 1.3c1-.9 2.3-1.4 3.7-1.4zm0 3.6c.5 0 1 .2 1.3.5L8.5 11.6 7.2 10c.3-.3.8-.5 1.3-.5z"/></svg>
<svg width="24" height="11" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="${c}" opacity=".45"/><rect x="2" y="2" width="18" height="9" rx="2" fill="${c}"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="${c}" opacity=".45"/></svg></span></div>`;
};

function paneel(b, i) {
  const g = GROND[b.grond], src = `../screenshots/${TAAL}/${b.scherm}.png`;
  const [ux, uy, uw, uh] = b.uitsnede, [px, py] = b.plek, s = b.schaal;
  const sx = i * W + 26, sy = lijnY(sx);   // genummerde stop links naast de telefoon
  return `<section class="p" style="left:${i * W}px;background:${g.bg};--ink:${g.ink};--em:${g.em};--sub:${g.sub}">
  <svg class="lijn" viewBox="${i * W} 0 ${W} ${H}" width="${W}" height="${H}"><path d="${lijnPad()}" stroke="${g.lijn}"/></svg>
  <div class="tekst"><h1>${kopHtml(b.kop)}</h1><p>${esc(b.sub)}</p></div>
  <div class="tel" style="left:${TEL_X}px;top:${TEL_Y}px">
    <div class="scherm">${STATUSBALK(b.status)}<div class="eiland"></div>
      <img class="shot" src="${src}"><div class="onder" style="background:${b.onder}"></div><div class="thuis"></div></div>
  </div>
  <div class="uit" style="left:${px - uw * s / 2}px;top:${py - uh * s / 2}px;width:${uw * s}px;height:${uh * s}px">
    <img src="${src}" style="width:${W * s}px;left:${-ux * s}px;top:${-uy * s}px"></div>
  <div class="stop" style="left:${sx - i * W - 15}px;top:${sy - 15}px;background:${g.stop};color:${g.stopInk}">${i + 1}</div>
</section>`;
}

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${N * W}px;height:${H}px;overflow:hidden;background:#2F5A3D}
body{font-family:"Geologica",system-ui,sans-serif;-webkit-font-smoothing:antialiased;position:relative}
.p{position:absolute;top:0;width:${W}px;height:${H}px;overflow:hidden}
.lijn{position:absolute;left:0;top:0}
.lijn path{fill:none;stroke-width:5;stroke-dasharray:14 11;stroke-linecap:round;opacity:.9}
.tekst{position:absolute;left:26px;right:26px;top:66px;text-align:center;color:var(--ink)}
h1{font-size:var(--kop,42px);line-height:1.04;font-weight:800;letter-spacing:-.025em;white-space:nowrap}
h1 em{font-style:normal;color:var(--em)}
.tekst p{margin:14px auto 0;max-width:350px;text-wrap:balance;font-size:17.5px;line-height:1.38;font-weight:500;color:var(--sub)}
.tel{position:absolute;width:${TEL_W}px;height:${SCHERM_H + 2 * RAND}px;padding:${RAND}px;border-radius:${40 + RAND}px;background:#141A16;
  box-shadow:0 34px 70px rgba(10,20,14,.38),0 10px 24px rgba(10,20,14,.22),inset 0 0 0 1.5px #3B443E,0 0 0 1px rgba(255,255,255,.10)}
.scherm{position:relative;width:316px;height:${SCHERM_H}px;border-radius:40px;overflow:hidden;background:#fff}
.status{height:${STATUS_H}px;display:flex;align-items:center;justify-content:space-between;padding:4px 26px 0 33px;font-weight:600;font-size:12.5px}
.status .ic{display:flex;gap:4px;align-items:center}
.eiland{position:absolute;left:50%;top:8px;transform:translateX(-50%);width:90px;height:26px;border-radius:14px;background:#000}
.shot{display:block;width:316px;height:${SHOT_H}px}
.onder{height:${ONDER_H}px}
.thuis{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);width:100px;height:4px;border-radius:2px;background:#1E2922;opacity:.9}
.uit{position:absolute;overflow:hidden;border-radius:16px;box-shadow:0 26px 52px rgba(10,20,14,.36),0 6px 16px rgba(10,20,14,.18),0 0 0 3px rgba(255,255,255,.92)}
.uit img{position:absolute;max-width:none}
.stop{position:absolute;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:15px;font-weight:800;box-shadow:0 4px 10px rgba(0,0,0,.18)}
`;

function pagina() {
  return `<!DOCTYPE html><html lang="${TAAL}"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geologica:wght@400..800&display=swap">
<style>${CSS}</style></head><body>${BEELDEN.map(paneel).join('\n')}
<script>
  // Eén kopgrootte voor de hele serie: de grootste die in elk beeld past.
  document.fonts.ready.then(() => {
    let k = 48;
    const pas = () => [...document.querySelectorAll('h1')].every(h => h.scrollWidth <= h.parentElement.clientWidth);
    document.body.style.setProperty('--kop', k + 'px');
    while (!pas() && k > 30) { k -= 1; document.body.style.setProperty('--kop', k + 'px'); }
    document.body.dataset.klaar = k;
  });
</script></body></html>`;
}

(async () => {
  fs.mkdirSync(path.join(HIER, 'html'), { recursive: true });
  const f = path.join(HIER, 'html', `serie-${TAAL}.html`);
  fs.writeFileSync(f, pagina());
  const browser = await chromium.launch();
  for (const [map, bw, bh] of [['iphone-6.9', 1320, 2868], ['iphone-6.5', 1284, 2778]]) {
    const vw = bw / 3, vh = bh / 3, k = vw / W;
    const page = await browser.newPage({ viewport: { width: Math.round(vw * N), height: vh }, deviceScaleFactor: 3 });
    await page.goto('file://' + f, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.body.dataset.klaar);
    // 6,5": hetzelfde ontwerp iets kleiner, verticaal gecentreerd (scheelt 2 px boven en onder).
    if (k !== 1) await page.evaluate(([k, dy]) => { document.body.style.transformOrigin = '0 0'; document.body.style.transform = `translateY(${dy}px) scale(${k})`; }, [k, (vh - H * k) / 2]);
    await page.waitForTimeout(500);
    const uit = path.resolve(HIER, '..', map, TAAL === 'nl' ? '' : TAAL);
    fs.mkdirSync(uit, { recursive: true });
    for (let i = 0; i < N; i++) {
      const naam = String(i + 1).padStart(2, '0') + '-' + BEELDEN[i].scherm + '.png';
      await page.screenshot({ path: path.join(uit, naam), clip: { x: i * vw, y: 0, width: vw, height: vh } });
      console.log('ok', map, naam);
    }
    if (map === 'iphone-6.9') await page.screenshot({ path: path.join(HIER, 'html', `serie-${TAAL}-overzicht.png`), scale: 'css' });
    await page.close();
  }
  await browser.close();
})();
