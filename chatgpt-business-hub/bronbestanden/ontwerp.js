// Bouwt de zes presentatiebeelden voor de ChatGPT Business Hub rond de echte
// screenshots (screenshots/<taal>/*.png, gemaakt met opnames.js).
//
// Gebruik:  node ontwerp.js            → ../yardigo-*-{nl,en}.png (3840x2160) en html/*.html
//           DSF=1 node ontwerp.js      → snelle proef op 1920x1080
// Teksten:  teksten.json. Logo: site/logo.svg (het officiële beeldmerk, ongewijzigd).
// Ontwerp:  1920x1080 CSS-pixels, 16:9, huisstijl uit site/site.css
//           (Geologica; forest #3A6B4A, terra #E07B39, amber #F2A830).
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const HIER = __dirname;
const UIT = path.resolve(HIER, '..');
const T = JSON.parse(fs.readFileSync(path.join(HIER, 'teksten.json'), 'utf8'));
const LOGO = fs.readFileSync(path.resolve(HIER, '../../site/logo.svg'), 'utf8')
  .replace(/<!--[\s\S]*?-->/g, '').replace('width="80" height="100"', 'width="30" height="38"');

// Merktekens per soort: dezelfde vormen en kleuren als .yg-mark--* in site/site.css.
const MERK = {
  markt: 'width:16px;height:10px;border-radius:3px 5px 5px 3px;background:#3A6B4A',
  kerst: 'width:16px;height:10px;border-radius:3px 5px 5px 3px;background:#B4262F',
  route: 'width:18px;height:0;border-top:3px dashed #E07B39',
  oprit: 'width:13px;height:13px;background:#F2A830;clip-path:polygon(50% 0,100% 42%,100% 100%,0 100%,0 42%)',
  beurs: 'width:13px;height:11px;border-radius:2px;background:#7A4E8C;clip-path:polygon(0 0,100% 0,100% 35%,85% 50%,100% 65%,100% 100%,0 100%,0 65%,15% 50%,0 35%)',
  winkel: 'width:12px;height:12px;border-radius:3px;background:#8A5A2B',
  weekmarkt: 'width:13px;height:11px;border-radius:4px 4px 2px 2px;background:#1F7A8C',
  boer: 'width:12px;height:12px;border-radius:50% 0 50% 50%;background:#6F8A2B',
  ruilkast: 'width:9px;height:12px;border-radius:2px;background:#5562A8'
};
const VINK = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#1E2922" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const SLOT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#55625A" stroke-width="2.4"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const STATUS = `<div class="status"><span>10:00</span><span class="ic">
<svg width="19" height="12" viewBox="0 0 19 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="#1E2922"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="#1E2922"/><rect x="10" y="3" width="3" height="9" rx="1" fill="#1E2922"/><rect x="15" y="0" width="3" height="12" rx="1" fill="#1E2922"/></svg>
<svg width="17" height="12" viewBox="0 0 17 12" fill="#1E2922"><path d="M8.5 2.3c2.4 0 4.6.9 6.3 2.5l1.2-1.3C14 1.5 11.4.4 8.5.4S3 1.5 1 3.5l1.2 1.3c1.7-1.6 3.9-2.5 6.3-2.5zm0 3.6c1.4 0 2.7.5 3.7 1.4l1.2-1.3c-1.3-1.2-3-1.9-4.9-1.9s-3.6.7-4.9 1.9l1.2 1.3c1-.9 2.3-1.4 3.7-1.4zm0 3.6c.5 0 1 .2 1.3.5L8.5 11.6 7.2 10c.3-.3.8-.5 1.3-.5z"/></svg>
<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="#1E2922" opacity=".4"/><rect x="2" y="2" width="18" height="9" rx="2" fill="#1E2922"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="#1E2922" opacity=".4"/></svg></span></div>`;

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1920px;height:1080px;overflow:hidden}
body{font-family:"Geologica",system-ui,sans-serif;color:#fff;-webkit-font-smoothing:antialiased;position:relative;
  background:
    radial-gradient(900px 600px at 78% 62%, rgba(224,123,57,.30), transparent 70%),
    radial-gradient(700px 500px at 8% 0%, rgba(242,168,48,.16), transparent 70%),
    linear-gradient(155deg,#23452F 0%,#2A5038 38%,#3A6B4A 100%);}
body::before{content:"";position:absolute;inset:0;pointer-events:none;
  background-image:radial-gradient(rgba(255,255,255,.07) 1.4px, transparent 1.6px);background-size:30px 30px;
  -webkit-mask-image:linear-gradient(100deg,#000 0%,rgba(0,0,0,.35) 45%,transparent 75%);}
.kol{position:absolute;left:88px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;gap:30px}
.logo{display:inline-flex;align-items:center;gap:12px;align-self:flex-start;background:#fff;border-radius:999px;padding:12px 26px 12px 18px;
  box-shadow:0 10px 30px rgba(0,0,0,.18);color:#55625A;font-weight:800;font-size:34px;letter-spacing:-.02em;line-height:1}
.logo .i{color:#F2A830}.logo .go{color:#E07B39}
.eyebrow{display:inline-flex;align-items:center;gap:10px;color:#F6C15E;font-weight:700;font-size:18px;letter-spacing:.16em;text-transform:uppercase}
.eyebrow::before{content:"";width:28px;height:0;border-top:3px dashed #E07B39}
h1{font-size:60px;line-height:1.06;font-weight:800;letter-spacing:-.025em;margin-top:-8px;white-space:nowrap}
h1 em{font-style:normal;color:#F6C15E}
.lead{font-size:24px;line-height:1.45;color:rgba(255,255,255,.88);font-weight:400}
.chips{display:flex;flex-wrap:wrap;gap:10px}
.chip{display:inline-flex;align-items:center;gap:9px;background:#fff;color:#1E2922;border-radius:999px;padding:10px 17px;font-size:18px;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.12)}
.mk{display:inline-block;flex:none}
.lijst{list-style:none;display:grid;gap:13px}
.lijst li{display:flex;align-items:center;gap:14px;font-size:22px;line-height:1.3;color:#fff;font-weight:500}
.lijst .v{flex:none;width:32px;height:32px;border-radius:50%;background:#F2A830;display:grid;place-items:center}
.voet{position:absolute;left:88px;bottom:50px;display:flex;align-items:center;gap:14px;font-size:20px;color:rgba(255,255,255,.76);font-weight:500}
.voet b{color:#fff;font-weight:700}
.voet .stip{width:5px;height:5px;border-radius:50%;background:rgba(255,255,255,.5)}
.venster{position:absolute;border-radius:18px;overflow:hidden;background:#fff;
  box-shadow:0 50px 100px rgba(8,24,14,.45),0 18px 40px rgba(8,24,14,.25),0 0 0 1px rgba(255,255,255,.10)}
.balk{height:48px;background:#F3F6F1;border-bottom:1px solid #E1E7DE;display:flex;align-items:center;padding:0 18px;gap:8px;position:relative}
.balk .d{width:13px;height:13px;border-radius:50%;background:#D3DACF}
.url{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#fff;border:1px solid #E1E7DE;border-radius:999px;
  padding:6px 22px;display:flex;align-items:center;gap:8px;color:#55625A;font-size:16px;font-weight:500;min-width:380px;justify-content:center}
.url b{color:#1E2922;font-weight:600}
.venster img.shot{display:block;width:100%}
.tel{position:absolute;width:436px;height:915px;border-radius:66px;background:#141A16;padding:13px;
  box-shadow:0 50px 100px rgba(8,24,14,.5),0 18px 40px rgba(8,24,14,.3),inset 0 0 0 2px #3B443E,0 0 0 1.5px rgba(255,255,255,.12)}
.scherm{position:relative;width:410px;height:889px;border-radius:53px;overflow:hidden;background:#fff}
.status{height:56px;display:flex;align-items:center;justify-content:space-between;padding:6px 34px 0 44px;color:#1E2922;font-weight:600;font-size:17px;background:#fff}
.status .ic{display:flex;gap:6px;align-items:center}
.eiland{position:absolute;left:50%;top:11px;transform:translateX(-50%);width:122px;height:35px;border-radius:20px;background:#000;z-index:3}
.scherm img{display:block;width:410px}
.thuis{position:absolute;left:50%;bottom:9px;transform:translateX(-50%);width:140px;height:5px;border-radius:3px;background:#1E2922;z-index:3}
.label{position:absolute;display:inline-flex;align-items:center;gap:10px;background:#fff;color:#1E2922;border-radius:999px;padding:10px 20px 10px 12px;font-size:19px;font-weight:700;box-shadow:0 10px 28px rgba(0,0,0,.25);transform:translateX(-50%);white-space:nowrap}
.label .n{width:28px;height:28px;border-radius:50%;background:#E07B39;color:#fff;display:grid;place-items:center;font-size:15px;font-weight:800}
`;

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pagina = inhoud => `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geologica:wght@300..800&display=swap">
<style>${CSS}</style></head><body>${inhoud}</body></html>`;
const logo = () => `<div class="logo">${LOGO}<span>Yard<span class="i">i</span><span class="go">Go</span></span></div>`;
const voet = t => `<div class="voet"><b>${esc(t.domein)}</b>${t.landen.map(l => `<span class="stip"></span>${esc(l)}`).join('')}</div>`;
const kop = b => `<div class="eyebrow">${esc(b.eyebrow)}</div><h1>${b.kop}</h1><p class="lead">${esc(b.tekst)}</p>`;
const punten = l => `<ul class="lijst">${l.map(p => `<li><span class="v">${VINK}</span>${esc(p)}</li>`).join('')}</ul>`;
// Browservenster rechts, breedte 1250; schermafbeelding 1600x1000 (16:10).
function venster(src, t, pad) {
  const w = 1250, h = Math.round(w * 1000 / 1600) + 48, x = 1920 - 72 - w, y = Math.round((1080 - h) / 2);
  return `<div class="venster" style="left:${x}px;top:${y}px;width:${w}px"><div class="balk"><span class="d"></span><span class="d"></span><span class="d"></span>
  <div class="url">${SLOT}<span><b>${esc(t.domein)}</b>${esc(pad)}</span></div></div><img class="shot" src="${src}"></div>`;
}
function tel(src, x, y, extra) {
  return `<div class="tel" style="left:${x}px;top:${y}px;${extra || ''}"><div class="scherm"><div class="eiland"></div>${STATUS}<img src="${src}"><div class="thuis"></div></div></div>`;
}

function beelden(taal) {
  const t = T[taal], s = n => `../screenshots/${taal}/${n}.png`;
  return [
    [t.kaart.bestand, pagina(`
      <div class="kol" style="width:470px">${logo()}${kop(t.kaart)}
        <div class="chips">${t.kaart.categorieen.map(([m, n]) => `<span class="chip"><i class="mk" style="${MERK[m]}"></i>${esc(n)}</span>`).join('')}</div>
      </div>
      ${venster(s('kaart-desktop'), t, t.kaart.pad)}${voet(t)}`)],
    [t.route.bestand, pagina(`
      <div class="kol" style="width:470px">${logo()}${kop(t.route)}${punten(t.route.punten)}</div>
      ${venster(s('routeplanner-desktop'), t, t.route.pad)}${voet(t)}`)],
    [t.mobiel.bestand, pagina(`
      <div class="kol" style="width:640px">${logo()}${kop(t.mobiel)}${punten(t.mobiel.punten)}</div>
      ${tel(s('mobiel-kaart'), 900, 92, 'transform:scale(.93);transform-origin:top left')}
      ${tel(s('mobiel-detail'), 1330, 50)}
      <div class="label" style="left:1103px;top:992px"><span class="n">1</span>${esc(t.mobiel.stap1)}</div>
      <div class="label" style="left:1548px;top:992px"><span class="n">2</span>${esc(t.mobiel.stap2)}</div>
      ${voet(t)}`)]
  ];
}

(async () => {
  const dsf = +(process.env.DSF || 2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: dsf });
  fs.mkdirSync(path.join(HIER, 'html'), { recursive: true });
  for (const taal of ['nl', 'en']) {
    for (const [naam, html] of beelden(taal)) {
      const f = path.join(HIER, 'html', naam + '.html');
      fs.writeFileSync(f, html.replace('<html lang="nl">', `<html lang="${taal}">`));
      await page.goto('file://' + f, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const uit = dsf === 2 ? path.join(UIT, naam + '.png') : path.join(HIER, 'html', naam + '.proef.png');
      await page.screenshot({ path: uit });
      console.log('ok', path.relative(UIT, uit));
    }
  }
  await browser.close();
})();
