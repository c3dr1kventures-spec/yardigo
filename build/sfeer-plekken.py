#!/usr/bin/env python3
"""Sfeerbeelden voor de vaste plekken (site/img/sfeer/plek-*.svg).

Zelfde stijl als de verkoop-sfeerbeelden (oprit, route, markt): vlak landschap
in één kleurfamilie, lichte lucht met zon, twee heuvellagen, grond, donkere
silhouetten van de plek en mensen op de voorgrond. Kleur per laag zoals de pin
op de kaart (site.css .yg-vast--*).

Opnieuw maken: python3 build/sfeer-plekken.py
"""
import math, os

UIT = os.path.join(os.path.dirname(__file__), '..', 'site', 'img', 'sfeer')

# lucht boven, lucht onder, verre heuvels, heuvels, grond, grond licht, object, object donker, mensen
PALET = {
    'kringloop': ('#F7F0E8', '#EAD8C4', '#DFC8AE', '#D2B393', '#C49C74', '#D4B08A', '#9A6A3A', '#7A4F25', '#4A2E14'),
    'vintage':   ('#F9F0EC', '#EDD5CC', '#E2C3B8', '#D5AC9E', '#C79482', '#D6A898', '#9A5A4D', '#7C4136', '#5A2C24'),
    'weekmarkt': ('#EEF6F7', '#CFE5E9', '#BCD9DE', '#A3CBD2', '#93BDC5', '#A8CCD2', '#2F8394', '#226574', '#173F48'),
    'boer':      ('#F6F8EC', '#E1E9C6', '#D0DCAA', '#BCCE8C', '#A9BF73', '#BACC86', '#728D2E', '#58701F', '#3B4C14'),
    'automaat':  ('#F6F8EC', '#E1E9C6', '#D0DCAA', '#BCCE8C', '#A9BF73', '#BACC86', '#728D2E', '#58701F', '#3B4C14'),
    'minibieb':  ('#F2F3FA', '#D9DDF1', '#C8CDEA', '#B4BBE1', '#A6AEDA', '#B9C0E2', '#5864AA', '#434E8E', '#2D3466'),
    'weggeefkast': ('#F2F3FA', '#D9DDF1', '#C8CDEA', '#B4BBE1', '#A6AEDA', '#B9C0E2', '#5864AA', '#434E8E', '#2D3466'),
    'oliebollen': ('#F3E6D6', '#E9C9A0', '#DDBA8E', '#D2A673', '#C89660', '#D8AA72', '#9A5E22', '#7A4512', '#5A300A'),
}


def f(x):
    return ('%.1f' % x).rstrip('0').rstrip('.')


def basis(p, zon=(620, 150), avond=False):
    lb, lo, ver, heuvel, grond, grondl = p[:6]
    s = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">',
        f'<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{lb}"/><stop offset="1" stop-color="{lo}"/></linearGradient></defs>',
        '<rect width="800" height="600" fill="url(#s)"/>',
        f'<circle cx="{zon[0]}" cy="{zon[1]}" r="64" fill="#FFFFFF" opacity="{".35" if avond else ".55"}"/>',
        f'<path d="M0 392 Q70 360 140 384 Q210 350 280 380 Q350 344 420 376 Q500 346 580 380 Q660 348 730 378 Q770 364 800 372 V600 H0 Z" fill="{ver}"/>',
        f'<path d="M0 440 Q110 412 220 432 Q330 406 440 430 Q560 402 680 432 Q740 418 800 426 V600 H0 Z" fill="{heuvel}"/>',
        f'<rect y="480" width="800" height="120" fill="{grond}"/>',
    ]
    return s


def mens(x, y, kleur, schaal=1.0, tas=None):
    """Silhouet zoals in de verkoopbeelden: hoofd, romp, twee benen; y = hoofdmidden."""
    k = schaal
    s = [
        f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(13.7*k)}" fill="{kleur}"/>',
        f'<path d="M{f(x-23.1*k)} {f(y+79.8*k)} Q{f(x-25.2*k)} {f(y+23.1*k)} {f(x)} {f(y+16.8*k)} Q{f(x+25.2*k)} {f(y+23.1*k)} {f(x+23.1*k)} {f(y+79.8*k)} Z" fill="{kleur}"/>',
        f'<rect x="{f(x-14.7*k)}" y="{f(y+75.6*k)}" width="{f(10.5*k)}" height="{f(44.1*k)}" rx="{f(2.1*k)}" fill="{kleur}"/>',
        f'<rect x="{f(x+4.2*k)}" y="{f(y+75.6*k)}" width="{f(10.5*k)}" height="{f(44.1*k)}" rx="{f(2.1*k)}" fill="{kleur}"/>',
    ]
    if tas == 'r':
        s.append(f'<rect x="{f(x+21*k)}" y="{f(y+44.1*k)}" width="{f(21*k)}" height="{f(25.2*k)}" rx="{f(3.2*k)}" fill="{kleur}"/>')
    elif tas == 'l':
        s.append(f'<rect x="{f(x-42*k)}" y="{f(y+44.1*k)}" width="{f(21*k)}" height="{f(25.2*k)}" rx="{f(3.2*k)}" fill="{kleur}"/>')
    return s


def boom(x, y, kleur, r=46):
    return [f'<g fill="{kleur}"><rect x="{x-7}" y="{y}" width="14" height="{480-y}"/>'
            f'<circle cx="{x-28}" cy="{y-18}" r="{r*0.95:.0f}"/><circle cx="{x+30}" cy="{y-24}" r="{r*0.9:.0f}"/><circle cx="{x+2}" cy="{y-58}" r="{r:.0f}"/></g>']


def schrijf(naam, delen):
    pad = os.path.join(UIT, f'plek-{naam}.svg')
    with open(pad, 'w') as fh:
        fh.write('\n'.join(delen + ['</svg>']) + '\n')
    print('geschreven', pad)


# ── Kringloopwinkel: grote loods met ♻-bord, rek met kleding, stoel, lamp ──
def kringloop():
    p = PALET['kringloop']; o, od, m = p[6], p[7], p[8]
    s = basis(p)
    s += boom(700, 330, p[3], 44)
    s += [f'<g fill="{o}"><rect x="70" y="250" width="420" height="230"/><polygon points="50,262 280,180 510,262"/></g>',
          f'<circle cx="280" cy="222" r="26" fill="{p[2]}"/>',
          # kringloop-pijlen in het bord
          f'<g fill="none" stroke="{od}" stroke-width="6" stroke-linecap="round"><path d="M296 222 a16 16 0 0 1 -27 11.5"/><path d="M264 222 a16 16 0 0 1 27 -11.5"/></g>',
          f'<g fill="{od}"><path d="M291 204 l10 4 l-8 8 z"/><path d="M269 240 l-10 -4 l8 -8 z"/></g>',
          # grote etalage met planken
          f'<rect x="100" y="300" width="230" height="130" fill="{p[5]}"/>',
          f'<path d="M100 342 H330 M100 386 H330" stroke="{o}" stroke-width="4"/>',
          f'<g fill="{od}"><rect x="112" y="318" width="22" height="24"/><circle cx="160" cy="330" r="12"/><rect x="186" y="312" width="16" height="30"/><path d="M226 342 l12 -28 l12 28 z"/><rect x="270" y="322" width="40" height="20" rx="3"/>'
          f'<rect x="118" y="360" width="34" height="26"/><circle cx="186" cy="374" r="12"/><rect x="214" y="356" width="12" height="30"/><rect x="236" y="364" width="44" height="22" rx="3"/><rect x="292" y="352" width="22" height="34"/></g>',
          # deur
          f'<rect x="372" y="320" width="76" height="160" fill="{p[5]}"/><rect x="408" y="320" width="4" height="160" fill="{o}"/>',
          # rek met kleding buiten
          f'<path d="M520 400 H640 M528 400 V560 M632 400 V560 M516 560 H544 M620 560 H648" stroke="{od}" stroke-width="5" fill="none"/>',
          f'<g fill="{od}"><path d="M540 404 h22 l6 14 v60 h-34 v-60 z"/><path d="M572 404 h20 l6 14 v72 h-32 v-72 z"/><path d="M602 404 h22 l6 14 v50 h-34 v-50 z"/></g>',
          # stoel en staande lamp
          f'<g fill="{od}"><rect x="680" y="470" width="58" height="10" rx="2"/><rect x="726" y="410" width="12" height="70" rx="3"/><rect x="684" y="480" width="7" height="56"/><rect x="728" y="480" width="7" height="56"/></g>',
          f'<path d="M478 560 V440" stroke="{od}" stroke-width="5"/><path d="M456 444 h44 l-8 -30 h-28 z" fill="{od}"/><rect x="464" y="556" width="28" height="6" rx="2" fill="{od}"/>']
    s += [f'<path d="M0 480 H800 V600 H0 Z" fill="{p[4]}"/>', f'<path d="M372 480 H448 L520 600 H300 Z" fill="{p[5]}"/>']
    # opnieuw de rekpoten en stoel over de grond
    s += [f'<path d="M528 480 V560 M632 480 V560 M516 560 H544 M620 560 H648" stroke="{od}" stroke-width="5" fill="none"/>',
          f'<g fill="{od}"><rect x="684" y="480" width="7" height="56"/><rect x="728" y="480" width="7" height="56"/></g>',
          f'<path d="M478 560 V480" stroke="{od}" stroke-width="5"/><rect x="464" y="556" width="28" height="6" rx="2" fill="{od}"/>']
    s += mens(150, 472, m, tas='r') + mens(250, 476, m) + mens(310, 512, m, 0.62)
    # iemand die een stoel draagt
    s += mens(410, 470, m)
    s += [f'<g fill="{m}"><rect x="378" y="500" width="64" height="8" rx="2"/><rect x="380" y="470" width="8" height="38"/><rect x="380" y="508" width="6" height="30"/><rect x="434" y="508" width="6" height="30"/></g>']
    s += mens(760, 474, m, tas='l')
    schrijf('kringloop', s)


# ── Tweedehands/vintage/antiek: winkelpui met luifel, fauteuil, platenkrat ──
def vintage():
    p = PALET['vintage']; o, od, m = p[6], p[7], p[8]
    s = basis(p, zon=(150, 140))
    s += [f'<g fill="{p[3]}"><rect x="560" y="270" width="200" height="210"/><polygon points="550,276 660,214 770,276"/><rect x="40" y="300" width="110" height="180"/></g>',
          f'<g fill="{o}"><rect x="170" y="220" width="370" height="260"/><rect x="160" y="208" width="390" height="18"/></g>',
          # luifel met schulprand
          f'<path d="M180 268 H530 L548 312 H162 Z" fill="{od}"/>',
          f'<path d="M162 312 ' + ' '.join('q12.6 16 25.3 0' for _ in range(15)) + ' Z" fill="{od}"/>',
          f'<path d="M206 268 l-10 44 M256 268 l-6 44 M306 268 l-2 44 M356 268 v44 M406 268 l2 44 M456 268 l6 44 M506 268 l10 44" stroke="{o}" stroke-width="10"/>',
          # etalage: lamp, vaas, spiegel
          f'<rect x="196" y="334" width="190" height="118" fill="{p[5]}"/>',
          f'<g fill="{od}"><path d="M226 452 v-60 M226 392" /><rect x="223" y="392" width="6" height="60"/><path d="M206 396 h40 l-8 -26 h-24 z"/>'
          f'<path d="M282 452 c-16 -10 -16 -40 -4 -52 h12 c12 12 12 42 -4 52 z"/><ellipse cx="346" cy="402" rx="22" ry="30"/><rect x="342" y="430" width="8" height="22"/></g>',
          f'<ellipse cx="346" cy="402" rx="14" ry="22" fill="{p[5]}"/>',
          f'<rect x="420" y="334" width="80" height="146" fill="{p[5]}"/><circle cx="488" cy="410" r="4" fill="{o}"/>',
          # bord boven luifel
          f'<rect x="270" y="234" width="170" height="26" rx="4" fill="{p[2]}"/><g fill="{od}">' + ''.join(f'<rect x="{290+i*22}" y="243" width="14" height="8" rx="2"/>' for i in range(6)) + '</g>']
    s += [f'<path d="M0 480 H800 V600 H0 Z" fill="{p[4]}"/>', f'<path d="M420 480 H500 L560 600 H360 Z" fill="{p[5]}"/>']
    # fauteuil, platenkrat met platenspeler, staande spiegel
    s += [f'<g fill="{od}"><path d="M70 468 q0 -46 40 -46 h40 q40 0 40 46 z"/><rect x="58" y="462" width="24" height="70" rx="10"/><rect x="176" y="462" width="24" height="70" rx="10"/><rect x="76" y="494" width="106" height="30" rx="6"/><rect x="80" y="524" width="8" height="22"/><rect x="170" y="524" width="8" height="22"/></g>',
          f'<g fill="{od}"><rect x="590" y="510" width="80" height="54" rx="3"/><rect x="596" y="490" width="6" height="22"/><rect x="606" y="486" width="6" height="26"/><rect x="616" y="492" width="6" height="20"/><rect x="626" y="484" width="6" height="28"/><rect x="636" y="490" width="6" height="22"/><rect x="646" y="488" width="6" height="24"/><rect x="656" y="494" width="6" height="18"/>'
          f'<rect x="690" y="520" width="70" height="44" rx="4"/><path d="M728 520 l26 -50 l8 4 l-22 46 z"/><path d="M748 468 c18 -6 30 4 30 18 c-12 -4 -22 -6 -30 0 z"/></g>',
          f'<ellipse cx="712" cy="532" rx="14" ry="6" fill="{o}"/>']
    s += mens(270, 474, m, tas='r') + mens(340, 470, m) + mens(540, 476, m, tas='l')
    schrijf('vintage', s)


# ── Weekmarkt: drie kramen met gestreepte luifel, kratten groente en fruit ──
def weekmarkt():
    p = PALET['weekmarkt']; o, od, m = p[6], p[7], p[8]
    s = basis(p)
    # torenspits en daken van het dorp
    s += [f'<g fill="{p[3]}"><rect x="378" y="230" width="40" height="160"/><polygon points="370,236 398,140 426,236"/>'
          f'<path d="M60 392 V330 L100 300 L140 330 V392 Z M480 392 V340 L515 312 L550 340 V392 Z M600 392 V322 L645 290 L690 322 V392 Z"/></g>']

    def kraam(x, y, strepen=True):
        w = 190
        d = [f'<path d="M{x} {y} H{x+w} L{x+w+16} {y+46} H{x-16} Z" fill="{o}"/>']
        if strepen:
            for i in range(1, 7, 2):
                xs = x + i * w / 7
                d.append(f'<path d="M{f(xs)} {y} h{f(w/7)} l{f(16*(2*(i+1)/7-1))} 46 h-{f(w/7)} z" fill="{p[2]}" opacity=".55"/>')
        d.append(f'<path d="M{x-16} {y+46} ' + ' '.join('q11.1 14 22.2 0' for _ in range(10)) + f' Z" fill="{o}"/>')
        d += [f'<rect x="{x-6}" y="{y+46}" width="6" height="{150}" fill="{od}"/>', f'<rect x="{x+w}" y="{y+46}" width="6" height="150" fill="{od}"/>',
              f'<rect x="{x-6}" y="{y+120}" width="{w+12}" height="12" fill="{od}"/>',
              f'<rect x="{x+4}" y="{y+132}" width="{w-8}" height="60" fill="{od}"/>']
        # kratten met ronde vruchten
        for i, cx in enumerate(range(x + 12, x + w - 30, 46)):
            d.append(f'<rect x="{cx}" y="{y+104}" width="38" height="16" rx="2" fill="{od}"/>')
            for j in range(3):
                d.append(f'<circle cx="{cx+7+j*12}" cy="{y+100 - (j % 2)*4}" r="7" fill="{od}"/>')
        return d
    s += kraam(50, 300) + kraam(300, 286) + kraam(560, 300)
    s += [f'<path d="M0 480 H800 V600 H0 Z" fill="{p[4]}"/>']
    s += [f'<g fill="{od}"><rect x="44" y="480" width="6" height="16"/><rect x="240" y="480" width="6" height="16"/><rect x="294" y="480" width="6" height="2"/><rect x="554" y="480" width="6" height="16"/><rect x="750" y="480" width="6" height="16"/></g>']
    s += mens(130, 474, m, tas='r') + mens(240, 478, m) + mens(286, 520, m, 0.6) + mens(420, 472, m, tas='l') + mens(520, 476, m) + mens(690, 474, m, tas='r')
    # fiets met mand
    s += [f'<g fill="none" stroke="{m}" stroke-width="5"><circle cx="604" cy="560" r="24"/><circle cx="676" cy="560" r="24"/><path d="M604 560 L628 524 H664 L676 560 M628 524 L644 560 H604 M664 524 l-4 -14 h14"/></g>',
          f'<path d="M596 520 h28 l-4 18 h-20 z" fill="{m}"/>']
    schrijf('weekmarkt', s)


# ── Boerderijwinkel: schuur, silo, akker, kraampje aan de weg met eieren ──
def boer():
    p = PALET['boer']; o, od, m = p[6], p[7], p[8]
    s = basis(p, zon=(160, 140))
    # akkerrijen op de heuvel
    s += [f'<g stroke="{p[2]}" stroke-width="6" fill="none" opacity=".9"><path d="M0 452 Q200 430 420 446"/><path d="M0 466 Q200 446 420 462"/></g>']
    s += [f'<g fill="{o}"><rect x="420" y="250" width="250" height="230"/><polygon points="404,258 545,170 686,258"/><rect x="690" y="210" width="56" height="270" rx="4"/></g>',
          f'<ellipse cx="718" cy="212" rx="28" ry="16" fill="{o}"/>',
          f'<path d="M690 260 H746 M690 310 H746 M690 360 H746" stroke="{od}" stroke-width="3"/>',
          # schuurdeur met kruis
          f'<rect x="490" y="340" width="110" height="140" fill="{od}"/><path d="M490 340 L600 480 M600 340 L490 480" stroke="{o}" stroke-width="6"/>',
          f'<circle cx="545" cy="228" r="14" fill="{p[5]}"/>']
    s += boom(330, 340, p[3], 40)
    s += [f'<path d="M0 480 H800 V600 H0 Z" fill="{p[4]}"/>', f'<path d="M490 480 H600 L640 600 H420 Z" fill="{p[5]}"/>']
    # kraampje aan de weg met afdakje, eierdozen, kratten, bord
    s += [f'<g fill="{od}"><path d="M70 384 H290 L304 410 H56 Z"/><rect x="76" y="410" width="8" height="150"/><rect x="270" y="410" width="8" height="150"/><rect x="70" y="470" width="214" height="12"/>'
          f'<rect x="96" y="446" width="44" height="24" rx="3"/><rect x="152" y="446" width="44" height="24" rx="3"/><rect x="212" y="438" width="50" height="32" rx="2"/></g>',
          f'<g fill="{o}">' + ''.join(f'<ellipse cx="{104+i*9}" cy="452" rx="4" ry="5"/>' for i in range(4)) + ''.join(f'<ellipse cx="{160+i*9}" cy="452" rx="4" ry="5"/>' for i in range(4)) + '</g>',
          f'<g fill="{od}"><circle cx="222" cy="434" r="7"/><circle cx="236" cy="431" r="7"/><circle cx="250" cy="434" r="7"/></g>',
          f'<g fill="{od}"><rect x="320" y="500" width="54" height="36" rx="3"/><rect x="342" y="536" width="8" height="40"/></g>',
          f'<rect x="328" y="508" width="38" height="6" rx="2" fill="{p[5]}"/><rect x="328" y="520" width="26" height="6" rx="2" fill="{p[5]}"/>',
          # hooibalen
          f'<g fill="{od}"><ellipse cx="700" cy="540" rx="34" ry="30"/><ellipse cx="760" cy="546" rx="30" ry="26"/></g>',
          f'<g fill="none" stroke="{o}" stroke-width="3"><ellipse cx="700" cy="540" rx="18" ry="16"/><ellipse cx="760" cy="546" rx="15" ry="13"/></g>']
    s += mens(150, 476, m, tas='l') + mens(420, 476, m, tas='r') + mens(470, 518, m, 0.62)
    schrijf('boer', s)


# ── Automaat: boerderij op de achtergrond, kluisjeswand onder een afdak ──
def automaat():
    p = PALET['automaat']; o, od, m = p[6], p[7], p[8]
    s = basis(p)
    s += [f'<g fill="{p[3]}"><rect x="500" y="300" width="200" height="180"/><polygon points="486,306 600,236 714,306"/><rect x="716" y="270" width="40" height="210" rx="4"/></g>']
    s += boom(110, 350, p[3], 40)
    s += [f'<path d="M0 480 H800 V600 H0 Z" fill="{p[4]}"/>', f'<path d="M180 480 H470 L520 600 H130 Z" fill="{p[5]}"/>']
    # afdak + automaat met vakjes
    s += [f'<path d="M160 250 H490 L512 290 H138 Z" fill="{od}"/>',
          f'<rect x="150" y="290" width="10" height="250" fill="{od}"/><rect x="488" y="290" width="10" height="250" fill="{od}"/>',
          f'<rect x="190" y="300" width="270" height="240" rx="6" fill="{o}"/>']
    for r in range(4):
        for c in range(5):
            x, y = 204 + c * 50, 314 + r * 46
            s.append(f'<rect x="{x}" y="{y}" width="42" height="38" rx="3" fill="{p[5]}"/>')
            s.append(f'<circle cx="{x+35}" cy="{y+19}" r="3" fill="{od}"/>')
            # inhoud: eieren, potje, krop
            kind = (r * 5 + c) % 3
            if kind == 0:
                s.append(f'<g fill="{o}"><ellipse cx="{x+12}" cy="{y+24}" rx="5" ry="6"/><ellipse cx="{x+24}" cy="{y+24}" rx="5" ry="6"/></g>')
            elif kind == 1:
                s.append(f'<rect x="{x+10}" y="{y+14}" width="14" height="18" rx="2" fill="{o}"/>')
            else:
                s.append(f'<circle cx="{x+18}" cy="{y+22}" r="9" fill="{o}"/>')
    s += [f'<rect x="190" y="512" width="270" height="28" fill="{od}"/><rect x="300" y="520" width="50" height="10" rx="2" fill="{p[5]}"/>']
    s += [f'<g fill="{od}"><rect x="560" y="520" width="60" height="40" rx="3"/><rect x="630" y="530" width="50" height="30" rx="3"/></g>',
          f'<g fill="{o}"><circle cx="575" cy="516" r="9"/><circle cx="592" cy="514" r="9"/><circle cx="608" cy="517" r="9"/></g>']
    s += mens(530, 474, m, tas='r') + mens(96, 476, m)
    schrijf('automaat', s)


# ── Minibieb: huisje op een paal vol boeken, bankje, boom, straat met huizen ──
def minibieb():
    p = PALET['minibieb']; o, od, m = p[6], p[7], p[8]
    s = basis(p)
    s += [f'<g fill="{p[3]}"><path d="M20 392 V320 L70 280 L120 320 V392 Z"/><path d="M130 392 V300 L190 254 L250 300 V392 Z"/><path d="M560 392 V310 L615 268 L670 310 V392 Z"/><path d="M680 392 V330 L725 296 L770 330 V392 Z"/></g>']
    s += boom(640, 330, p[3], 46)
    s += [f'<path d="M0 480 H800 V600 H0 Z" fill="{p[4]}"/>', f'<path d="M0 520 H800 V548 H0 Z" fill="{p[5]}"/>']
    # het boekenhuisje
    s += [f'<rect x="374" y="420" width="16" height="140" fill="{od}"/>',
          f'<polygon points="296,300 382,236 468,300" fill="{od}"/>',
          f'<rect x="306" y="296" width="152" height="130" fill="{o}"/>',
          f'<rect x="318" y="308" width="128" height="106" fill="{p[5]}"/>',
          f'<rect x="318" y="358" width="128" height="6" fill="{o}"/>']
    xs = 322
    for i, (w, h) in enumerate([(9, 40), (11, 44), (8, 36), (12, 42), (10, 46), (9, 38), (13, 44), (8, 40), (11, 36), (10, 42)]):
        s.append(f'<rect x="{xs}" y="{358-h}" width="{w}" height="{h}" rx="1" fill="{od}"/>'); xs += w + 2
    xs = 322
    for w, h in [(12, 40), (9, 44), (10, 38), (14, 30), (9, 44), (11, 40), (8, 36), (12, 42), (10, 34), (9, 40)]:
        s.append(f'<rect x="{xs}" y="{414-h}" width="{w}" height="{h}" rx="1" fill="{od}"/>'); xs += w + 2
    # deurtje open
    s += [f'<path d="M458 308 L496 300 V422 L458 414 Z" fill="{o}" opacity=".85"/>']
    # bankje met lezer
    s += [f'<g fill="{od}"><rect x="90" y="506" width="160" height="10" rx="2"/><rect x="90" y="474" width="160" height="10" rx="2"/><rect x="100" y="516" width="8" height="40"/><rect x="232" y="516" width="8" height="40"/></g>']
    s += mens(170, 448, m)
    s += [f'<path d="M150 492 l20 -8 l20 8 v18 l-20 -6 l-20 6 z" fill="{o}"/>']
    s += mens(520, 474, m, tas='l') + mens(568, 514, m, 0.62)
    s += [f'<rect x="548" y="540" width="16" height="20" rx="1" fill="{m}"/>']
    schrijf('minibieb', s)


# ── Weggeefkast: kast met open deurtjes onder een afdakje bij een hek ──
def weggeefkast():
    p = PALET['weggeefkast']; o, od, m = p[6], p[7], p[8]
    s = basis(p, zon=(160, 140))
    s += [f'<g fill="{p[3]}"><path d="M520 392 V300 L590 250 L660 300 V392 Z"/><path d="M670 392 V320 L720 284 L770 320 V392 Z"/></g>']
    s += boom(120, 340, p[3], 44)
    s += [f'<path d="M0 480 H800 V600 H0 Z" fill="{p[4]}"/>']
    # hek
    s += [f'<g fill="{p[3]}">' + ''.join(f'<path d="M{x} 476 v-70 l8 -10 l8 10 v70 z"/>' for x in range(470, 800, 28)) + '<rect x="466" y="420" width="334" height="8"/><rect x="466" y="456" width="334" height="8"/></g>']
    # kast
    s += [f'<polygon points="250,226 360,190 470,226" fill="{od}"/>',
          f'<rect x="270" y="226" width="180" height="300" fill="{o}"/>',
          f'<rect x="284" y="240" width="152" height="270" fill="{p[5]}"/>',
          f'<g fill="{o}"><rect x="284" y="320" width="152" height="6"/><rect x="284" y="404" width="152" height="6"/></g>',
          # open deuren
          f'<path d="M270 226 L222 240 V512 L270 526 Z" fill="{od}"/><path d="M450 226 L498 240 V512 L450 526 Z" fill="{od}"/>',
          f'<circle cx="234" cy="380" r="4" fill="{o}"/><circle cx="486" cy="380" r="4" fill="{o}"/>',
          # spulletjes
          f'<g fill="{od}"><rect x="296" y="290" width="30" height="30" rx="2"/><path d="M340 320 c0 -20 8 -32 16 -32 s16 12 16 32 z"/><rect x="386" y="282" width="12" height="38" rx="2"/><rect x="402" y="296" width="24" height="24" rx="12"/>'
          f'<rect x="296" y="370" width="10" height="34"/><rect x="308" y="364" width="12" height="40"/><rect x="322" y="372" width="9" height="32"/><path d="M348 404 c-6 -22 4 -34 22 -34 s28 12 22 34 z"/><rect x="404" y="378" width="24" height="26" rx="3"/>'
          f'<path d="M300 506 c0 -30 12 -46 30 -46 s30 16 30 46 z"/><rect x="374" y="470" width="50" height="36" rx="3"/></g>',
          f'<rect x="262" y="526" width="196" height="12" fill="{od}"/>']
    s += mens(180, 472, m, tas='r') + mens(560, 476, m)
    s += [f'<rect x="586" y="512" width="30" height="24" rx="3" fill="{m}"/>']
    schrijf('weggeefkast', s)


# ── Oliebollenkraam: wagen met rond dak en loket, lichtjes, rij mensen, winteravond ──
def oliebollen():
    p = PALET['oliebollen']; o, od, m = p[6], p[7], p[8]
    s = basis(p, zon=(640, 130), avond=True)
    s += [f'<g fill="{p[3]}"><rect x="40" y="300" width="36" height="92"/><polygon points="34,306 58,236 82,306"/><path d="M100 392 V336 L140 306 L180 336 V392 Z M600 392 V330 L650 294 L700 330 V392 Z"/></g>']
    s += [f'<path d="M0 480 H800 V600 H0 Z" fill="{p[4]}"/>', f'<path d="M0 500 H800 V520 H0 Z" fill="{p[5]}"/>']
    # wagen
    s += [f'<path d="M200 250 Q420 170 640 250 V500 H200 Z" fill="{o}"/>',
          f'<path d="M200 250 Q420 170 640 250 L640 262 Q420 184 200 262 Z" fill="{od}"/>',
          f'<rect x="250" y="300" width="340" height="110" rx="6" fill="{p[2]}"/>',
          f'<path d="M236 300 H604 L620 330 H220 Z" fill="{od}"/>',
          f'<path d="M220 330 ' + ' '.join('q10 13 20 0' for _ in range(20)) + f' Z" fill="{od}"/>',
          f'<rect x="240" y="410" width="360" height="16" fill="{od}"/>',
          # schaal met oliebollen op de toonbank
          f'<path d="M300 410 q40 22 80 0 z" fill="{od}"/>',
          f'<g fill="{od}"><circle cx="318" cy="400" r="11"/><circle cx="340" cy="396" r="12"/><circle cx="362" cy="400" r="11"/><circle cx="330" cy="382" r="11"/><circle cx="352" cy="382" r="11"/></g>',
          f'<g fill="{p[5]}"><circle cx="336" cy="392" r="2"/><circle cx="356" cy="388" r="2"/><circle cx="326" cy="376" r="2"/></g>',
          # verkoper in het loket
          ] + mens(480, 352, od)[:2] + [
          f'<rect x="250" y="426" width="340" height="74" fill="{o}"/>',
          f'<g fill="{od}"><circle cx="270" cy="510" r="22"/><circle cx="570" cy="510" r="22"/></g>',
          f'<g fill="{p[4]}"><circle cx="270" cy="510" r="8"/><circle cx="570" cy="510" r="8"/></g>',
          # bord bovenop met drie bollen
          f'<rect x="364" y="150" width="112" height="44" rx="22" fill="{od}"/>',
          f'<g fill="{p[2]}"><circle cx="396" cy="172" r="12"/><circle cx="420" cy="172" r="12"/><circle cx="444" cy="172" r="12"/></g>',
          f'<rect x="414" y="194" width="12" height="22" fill="{od}"/>']
    # lichtsnoer
    pts = []
    for i in range(13):
        t = i / 12
        x = 200 + 440 * t
        y = 250 - 80 * 4 * t * (1 - t) + 14 + 10 * math.sin(t * math.pi * 6) ** 2
        pts.append((x, y))
    s.append(f'<path d="M' + ' L'.join(f'{f(x)} {f(y)}' for x, y in pts) + f'" stroke="{od}" stroke-width="2" fill="none"/>')
    s += [f'<circle cx="{f(x)}" cy="{f(y+6)}" r="5" fill="#FFFFFF" opacity=".8"/>' for x, y in pts[1:-1]]
    # sneeuwvlokjes
    for x, y in [(90, 90), (180, 160), (300, 70), (520, 100), (720, 70), (760, 200), (60, 220), (700, 260)]:
        s.append(f'<circle cx="{x}" cy="{y}" r="4" fill="#FFFFFF" opacity=".7"/>')
    # rij wachtenden
    s += mens(110, 476, m) + mens(686, 474, m, tas='r') + mens(740, 478, m) + mens(762, 520, m, 0.6)
    schrijf('oliebollen', s)


if __name__ == '__main__':
    for fn in (kringloop, vintage, weekmarkt, boer, automaat, minibieb, weggeefkast, oliebollen):
        fn()
