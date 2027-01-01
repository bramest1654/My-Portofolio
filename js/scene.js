/* Semarang, drawn on a canvas: Mount Ungaran, Lawang Sewu, Tugu Muda, a road and a car.
   The page uses it twice: morning in the hero, dusk above the footer.

   Slow layers (mountain, hills, trees) are painted once into tiles and then only moved,
   so a frame costs a handful of drawImage calls plus the roadside and the car. */
(() => {
  'use strict';

  const H = 620;          // height of the drawing in its own units
  const GROUND = 566;     // where the tyres touch the road
  const TAU = Math.PI * 2;

  const MORNING = {
    cloud: '#FFFFFF', cloudShade: '#DDF1F5',
    far: '#86C8D3', farShade: '#6BB4C4', farLit: '#B9E3DF', mist: '#CBE9E9',
    hill: '#69C392', hillShade: '#46A876', hillLit: '#93D9A9', water: '#D6F1F1',
    wall: '#FFF8E8', wallShade: '#E9DCC0', roof: '#EE8455', roofShade: '#CF6A3E', dome: '#4A9A8D', win: '#7FB3B4',
    near: '#2C9766', nearShade: '#1A7650', nearLit: '#4DBB85', trunk: '#85644A', lime: '#FFFFFF',
    grass: '#5FC783', grassShade: '#43AE6B',
    road: '#36464E', roadGrain: '#2B393F', edge: '#FFFFFF', dash: '#FFC629', kerbA: '#FFFFFF', kerbB: '#24323A',
    steel: '#B8CBD0', glass: '#A9DCE8', night: false,
  };
  const DUSK = {
    cloud: '#F9B98A', cloudShade: '#E0936F',
    far: '#4D5A6E', farShade: '#3E4A5E', farLit: '#93696A', mist: '#C27661',
    hill: '#2F5F5E', hillShade: '#234B4C', hillLit: '#4B7A70', water: '#F3A470',
    wall: '#E5C09A', wallShade: '#BE957A', roof: '#A9523D', roofShade: '#863F31', dome: '#33686A', win: '#FFDC8C',
    near: '#1B4B47', nearShade: '#12383A', nearLit: '#28655C', trunk: '#433531', lime: '#C9BDB2',
    grass: '#255A4E', grassShade: '#1A443F',
    road: '#1F2B32', roadGrain: '#172127', edge: '#D7E0E2', dash: '#F0B62E', kerbA: '#D7DEDF', kerbB: '#121B20',
    steel: '#7F9096', glass: '#5E7C8C', night: true,
  };

  const BILLBOARDS = [
    ['Anterin', '#17233A', '#FFFFFF', '#E0B84C'],
    ['Driving Buddy', '#F26A1B', '#FFFFFF', '#FFD9BF'],
    ['OmniCTI', '#BDB6FF', '#1E2B32', '#1E2B32'],
    ['ReadyToPark', '#1B5FA6', '#FFFFFF', '#FFFFFF'],
    ['CCTV research', '#FFB996', '#1E2B32', '#1E2B32'],
    ['Triage paper', '#A4E3DA', '#1E2B32', '#D93A17'],
    ['Kansei', '#FFC629', '#1E2B32', '#D93A17'],
    ['PosyanduKu', '#FFFFFF', '#0B7A4B', '#8ED3A4'],
    ['GamerMind', '#12343B', '#8BE7DC', '#1F5660'],
  ];

  const path = d => new Path2D(d);
  const P = {
    // Ungaran is a wide mountain with several tops, not a single cone.
    far: path('M0 480V332C96 318 160 300 236 262C300 230 344 212 396 206C432 202 452 214 482 206C524 194 556 152 610 128C640 115 664 118 690 131C712 142 728 139 754 131C802 118 836 150 882 190C952 248 1044 292 1164 314C1294 338 1400 332 1502 302C1572 281 1622 264 1682 259C1762 253 1832 304 1900 332V480Z'),
    farLit: path('M610 128C640 115 664 118 690 131C712 142 728 139 754 131C802 118 836 150 882 190C952 248 1044 292 1164 314C1090 312 1010 304 940 280C880 262 838 226 800 196C776 178 750 170 726 178C694 178 650 150 610 128ZM1682 259C1762 253 1832 304 1900 332C1830 326 1760 306 1682 259Z'),
    ridges: path('M610 128C612 170 588 214 540 262C520 284 500 300 478 312C530 296 574 262 598 222C618 188 622 152 610 128ZM690 131C704 172 700 214 676 262C668 280 658 294 646 306C682 284 706 244 712 204C716 172 706 146 690 131ZM754 131C784 168 800 214 800 262C800 284 797 302 792 318C818 282 822 230 804 188C792 160 774 142 754 131ZM396 206C400 232 384 262 350 288C338 298 326 304 314 310C356 300 392 276 406 246C412 230 408 216 396 206ZM836 164C876 204 904 240 916 284C920 298 921 308 920 318C940 280 926 238 896 206C876 186 856 172 836 164ZM482 206C484 226 474 246 456 264C486 250 502 228 498 208C494 202 488 202 482 206ZM236 262C236 280 216 302 186 318C222 312 248 296 254 278C254 268 246 263 236 262Z'),
    hill: path('M0 520V376C150 334 260 320 400 342C560 368 660 372 800 336C950 296 1080 298 1210 336C1360 380 1470 394 1600 376V520Z'),
    hillLit: path('M800 336C950 296 1080 298 1210 336C1130 322 1020 322 930 344C880 356 830 366 776 374Z'),
    near: path('M0 520V422C90 398 170 394 270 414C380 436 470 438 580 410C690 382 800 386 900 414C1000 442 1110 444 1200 422V520Z'),
    nearLit: path('M580 410C690 382 800 386 900 414C820 402 720 406 640 430Z'),

    body: path('M26 124L20 100Q18 86 30 82L36 80L58 38Q64 27 78 26L228 22Q250 22 264 33L314 72L384 80Q414 85 421 103L427 120Q428 130 416 130L380 130A42 42 0 0 0 296 130L142 130A42 42 0 0 0 58 130L36 130Q28 130 26 124Z'),
    shine: path('M66 34Q71 31 78 30.500L228 26.500Q246 26.500 258 35L300 68L292 68L252 38Q243 31.500 228 31.500L80 35Q72 35 68 40Z'),
    glass: path('M56 76L72 45Q75 39 82 39L112 38L112 76ZM120 76L120 37.500L186 36L186 76ZM194 76L194 35.800L226 35Q238 35 246 41L290 76Z'),
    head: path('M386 87L409 92Q417 96 419 103L396 101Q388 96 386 87Z'),
    tail: path('M22 92Q24 85 34 84L42 84L38 102L21 102Z'),
  };

  // Same random numbers on every visit, so the grain never flickers between reloads.
  const seeded = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

  /* A strip of printed-looking grain. `from` and `to` are the share of painted dots at the top and bottom. */
  function grain(color, height, from, to, dot) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = Math.max(2, Math.round(height));
    const c = cv.getContext('2d'), img = c.createImageData(cv.width, cv.height), [r, g, b] = rgb(color), rnd = seeded(41);
    const cols = Math.ceil(cv.width / dot), rows = Math.ceil(cv.height / dot);
    for (let y = 0; y < rows; y++) {
      const share = from + (to - from) * y / rows;
      for (let x = 0; x < cols; x++) {
        if (rnd() > share) continue;
        for (let dy = 0; dy < dot; dy++) for (let dx = 0; dx < dot; dx++) {
          const px = x * dot + dx, py = y * dot + dy;
          if (px >= cv.width || py >= cv.height) continue;
          const i = (py * cv.width + px) * 4;
          img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
        }
      }
    }
    c.putImageData(img, 0, 0);
    return cv;
  }

  const disc = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
  const box = (c, x, y, w, h, r) => { if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); };
  const arch = (c, x, y, w, h) => { c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + w / 2); c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y + h); c.fill(); };

  // Roadside trees in Indonesia have their trunks painted white at the base.
  function tree(c, p, x, y, s, lime = false) {
    c.fillStyle = p.trunk; c.fillRect(x - 3.500 * s, y - 36 * s, 7 * s, 37 * s);
    if (lime) { c.fillStyle = p.lime; c.fillRect(x - 3.500 * s, y - 15 * s, 7 * s, 16 * s); }
    c.fillStyle = p.nearShade; c.beginPath(); disc(c, x, y - 54 * s, 27 * s); disc(c, x - 18 * s, y - 38 * s, 18 * s); disc(c, x + 18 * s, y - 39 * s, 19 * s); c.fill();
    c.fillStyle = p.nearLit; c.beginPath(); disc(c, x + 9 * s, y - 62 * s, 14 * s); disc(c, x + 24 * s, y - 45 * s, 9 * s); disc(c, x - 12 * s, y - 45 * s, 6 * s); c.fill();
  }

  function palm(c, p, x, y, s, lean = 1) {
    const tx = x + 16 * s * lean, ty = y - 104 * s;
    c.strokeStyle = p.trunk; c.lineWidth = 6 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 2 * s * lean, y - 58 * s, tx, ty); c.stroke();
    [[-58, 20], [-50, -14], [-24, -36], [14, -38], [44, -20], [58, 12], [30, 36], [-30, 40]].forEach(([dx, dy], i) => {
      c.fillStyle = i % 2 ? p.nearLit : p.nearShade;
      c.beginPath(); c.moveTo(tx, ty);
      c.quadraticCurveTo(tx + dx * .5 * s, ty + (dy - 24) * s, tx + dx * s, ty + dy * s);
      c.quadraticCurveTo(tx + dx * .5 * s, ty + (dy - 6) * s, tx, ty + 5 * s);
      c.fill();
    });
  }

  /* Lawang Sewu, "a thousand doors": two domed towers around a gable, and arches everywhere. */
  function lawangSewu(c, p, x, y) {
    c.save(); c.translate(x, y);
    c.fillStyle = p.wall; c.fillRect(0, -66, 330, 66);
    c.fillStyle = p.wallShade; c.fillRect(0, -36, 330, 3); c.fillRect(0, -6, 330, 6);
    c.fillStyle = p.roof; c.beginPath(); c.moveTo(-10, -66); c.lineTo(24, -98); c.lineTo(306, -98); c.lineTo(340, -66); c.fill();
    c.fillStyle = p.roofShade; c.beginPath(); c.moveTo(-10, -66); c.lineTo(-3, -72.500); c.lineTo(333, -72.500); c.lineTo(340, -66); c.fill();
    c.fillStyle = p.win;
    for (let i = 0; i < 17; i++) { const wx = 9 + i * 18.600; if (wx > 96 && wx < 228) continue; arch(c, wx, -60, 10, 20); arch(c, wx, -29, 10, 22); }
    c.fillStyle = p.wall; c.beginPath(); c.moveTo(144, 0); c.lineTo(144, -98); c.lineTo(165, -122); c.lineTo(186, -98); c.lineTo(186, 0); c.fill();
    c.fillStyle = p.win; arch(c, 152, -96, 26, 40); arch(c, 155, -44, 20, 44);
    [104, 184].forEach(tx => {
      c.fillStyle = p.wall; c.fillRect(tx, -130, 42, 130);
      c.fillStyle = p.wallShade; c.fillRect(tx + 30, -130, 12, 130); c.fillRect(tx - 3, -132, 48, 5); c.fillRect(tx - 2, -70, 46, 4);
      c.fillStyle = p.dome; c.beginPath(); c.moveTo(tx - 2, -132); c.quadraticCurveTo(tx, -160, tx + 14, -169); c.lineTo(tx + 14, -178); c.lineTo(tx + 28, -178); c.lineTo(tx + 28, -169); c.quadraticCurveTo(tx + 42, -160, tx + 44, -132); c.fill();
      c.beginPath(); c.moveTo(tx + 12, -178); c.lineTo(tx + 21, -196); c.lineTo(tx + 30, -178); c.fill();
      c.fillStyle = p.win; arch(c, tx + 6, -120, 11, 32); arch(c, tx + 20, -120, 11, 32); arch(c, tx + 12, -58, 14, 48);
    });
    c.restore();
  }

  /* Tugu Muda, the candle-shaped monument on the roundabout in front of it. */
  function tuguMuda(c, p, x, y) {
    c.save(); c.translate(x, y);
    c.fillStyle = p.wallShade; c.fillRect(-46, -10, 92, 10);
    c.fillStyle = p.wall; c.fillRect(-34, -20, 68, 10);
    c.beginPath(); c.moveTo(-17, -20); c.lineTo(-9, -120); c.lineTo(9, -120); c.lineTo(17, -20); c.fill();
    c.fillStyle = p.wallShade; c.beginPath(); c.moveTo(4, -20); c.lineTo(3, -120); c.lineTo(9, -120); c.lineTo(17, -20); c.fill();
    c.fillStyle = p.roof; c.beginPath(); c.moveTo(-13, -120); c.lineTo(13, -120); c.lineTo(9, -132); c.quadraticCurveTo(13, -146, 0, -160); c.quadraticCurveTo(-13, -146, -9, -132); c.fill();
    c.restore();
  }

  function wheel(c, x, y, angle) {
    c.save(); c.translate(x, y);
    c.fillStyle = '#1A242A'; c.beginPath(); disc(c, 0, 0, 33); c.fill();
    c.fillStyle = '#EEF4F5'; c.beginPath(); disc(c, 0, 0, 21.500); c.fill();
    c.rotate(angle); c.fillStyle = '#4A5A62';
    for (let i = 0; i < 5; i++) { c.rotate(TAU / 5); c.beginPath(); c.moveTo(-4.500, -6); c.lineTo(-7.500, -18); c.quadraticCurveTo(0, -20.500, 7.500, -18); c.lineTo(4.500, -6); c.fill(); }
    c.fillStyle = '#1A242A'; c.beginPath(); disc(c, 0, 0, 3.600); c.fill();
    c.restore();
  }

  class Scene {
    constructor(canvas, { dusk = false } = {}) {
      this.dusk = dusk;
      this.canvas = canvas; this.c = canvas.getContext('2d'); this.p = dusk ? DUSK : MORNING;
      // x: distance driven, carX: where the car sits on screen, rise: 0 to 1 while the land comes up in the intro
      this.s = { x: 0, spin: 0, pitch: 0, bob: 0, carX: 0, rise: 1, t: 0, lights: dusk ? 1 : 0, brake: false };
      if (dusk) this.s.x = 200;
      this.resize();
    }

    resize() {
      const r = this.canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      if (w === this.canvas.width && h === this.canvas.height && this.far) return false;
      const sameHeight = h === this.canvas.height && this.far;
      this.canvas.width = w; this.canvas.height = h;
      this.k = h / H; this.vis = w / this.k; this.phone = r.width < 760; this.z = this.phone ? .84 : 1;
      if (!sameHeight) this.paintTiles();
      return true;
    }

    /* Where the car waits: a little left of centre, so the landmarks stay in view on wide screens. */
    get home() {
      if (this.dusk) return this.phone ? 24 : this.vis * .07;      // leaves room for the headlights
      if (this.phone) return this.vis / 2 - 220 * this.z;
      return Math.min(this.vis * .5 - 214, 640, this.limit ? this.limit / this.canvas.clientWidth * this.vis - 428 : 640);
    }

    paintTiles() {
      const { p, k } = this, dot = Math.max(1, Math.round(k));
      const strips = {}, strip = (color, h, from, to) => strips[[color, h, from, to]] ||= grain(color, h * k, from, to, dot);
      // Fill a shape with grain. The grain is set in device pixels, so it stays crisp at any size.
      const shade = (c, shape, color, top, h, from, to) => {
        const s = strip(color, h, from, to);
        c.save(); c.clip(shape); c.setTransform(1, 0, 0, 1, 0, Math.round(top * k)); c.fillStyle = c.createPattern(s, 'repeat-x'); c.fillRect(0, 0, c.canvas.width, s.height); c.restore();
      };
      const tile = (w, h, paint) => {
        const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        const c = cv.getContext('2d');
        // Painted three times side by side, so whatever crosses an edge continues on the other side.
        [-w, w, 0].forEach(dx => { c.setTransform(k, 0, 0, k, dx * k, 0); paint(c); });
        return { cv, w };
      };

      this.far = tile(1900, 480, c => {
        c.fillStyle = p.far; c.fill(P.far);
        c.fillStyle = p.farLit; c.fill(P.farLit);
        c.fillStyle = p.farShade; c.fill(P.ridges);
        shade(c, P.far, p.farShade, 120, 170, .34, .02);
        shade(c, P.far, p.mist, 210, 190, 0, .95);
      });
      this.hill = tile(1600, 520, c => {
        c.fillStyle = p.hill; c.fill(P.hill);
        c.fillStyle = p.hillLit; c.fill(P.hillLit);
        shade(c, P.hill, p.hillShade, 340, 110, 0, .55);
        // Rice terraces, with the sky in the water
        for (let i = 0; i < 5; i++) {
          const a = [868 + i * 12, 366 + i * 17], b = [1026, 318 + i * 21], d = [1226 + i * 24, 372 + i * 15];
          c.fillStyle = i % 2 ? p.hillLit : p.water;
          c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...b, ...d); c.quadraticCurveTo(b[0] + 4, b[1] + 17, ...a); c.fill();
        }
        lawangSewu(c, p, 330, 424); tuguMuda(c, p, 762, 422);
        [[284, 424, .82], [700, 430, .72], [836, 428, .86], [1444, 424, .8], [1496, 430, .95]].forEach(t => tree(c, p, ...t));
      });
      this.near = tile(1200, 520, c => {
        c.fillStyle = p.near; c.fill(P.near);
        c.fillStyle = p.nearLit; c.fill(P.nearLit);
        shade(c, P.near, p.nearShade, 400, 90, .05, .75);
        palm(c, p, 78, 430, 1.120); palm(c, p, 134, 432, .82, -1);
        tree(c, p, 470, 460, 1.200); tree(c, p, 536, 462, .92); tree(c, p, 800, 440, .7); tree(c, p, 1040, 466, 1.100);
      });
      this.grass = grain(p.grassShade, 26 * k, .05, .6, dot);
      this.tar = grain(p.roadGrain, (H - 484) * k, .16, .3, dot);
      this.cloud = tile(2600, 240, c => [[60, 96, .74], [330, 176, .92], [700, 60, .8], [1250, 130, 1]].slice(this.phone && !this.dusk ? 1 : 0).forEach(([x, y, z]) => {
        c.fillStyle = p.cloud; c.beginPath(); box(c, x, y, 176 * z, 30 * z, 15 * z); disc(c, x + 56 * z, y + 3 * z, 26 * z); disc(c, x + 101 * z, y - 7 * z, 36 * z); c.fill();
        c.fillStyle = p.cloudShade; c.beginPath(); box(c, x + 16 * z, y + 21 * z, 132 * z, 5 * z, 3 * z); c.fill();
      }));
    }

    slide(tile, x, drop = 0) {
      const { c, k } = this, w = tile.cv.width;
      let left = -Math.round((((x % tile.w) + tile.w) % tile.w) * k);
      for (; left < this.canvas.width; left += w) c.drawImage(tile.cv, left, Math.round(drop * k));
    }

    roadside(i) {
      const { c, p } = this, kind = ((i % 5) + 5) % 5;
      if (kind === 0) {                       // kilometre stone
        c.fillStyle = p.kerbA; c.beginPath(); box(c, 0, 430, 46, 58, [16, 16, 2, 2]); c.fill();
        c.fillStyle = p.dash; c.beginPath(); box(c, 0, 430, 46, 21, [16, 16, 0, 0]); c.fill();
        c.fillStyle = '#1E2B32'; c.textAlign = 'center'; c.font = '800 13px Overpass, sans-serif'; c.fillText('SMG', 23, 465); c.fillText(String(Math.abs(Math.round(i / 5))), 23, 481);
      } else if (kind === 1) {
        tree(c, p, 0, 488, 1.500, true);
      } else if (kind === 3) {                // street lamp
        c.strokeStyle = p.steel; c.lineWidth = 7; c.lineCap = 'butt'; c.beginPath(); c.moveTo(0, 488); c.lineTo(0, 250); c.quadraticCurveTo(2, 226, 40, 224); c.stroke();
        c.fillStyle = p.night ? '#FFE9A8' : p.steel; c.beginPath(); box(c, 34, 218, 50, 11, 5); c.fill();
        if (p.night) {
          const g = c.createLinearGradient(0, 228, 0, 486); g.addColorStop(0, 'rgba(255,226,150,.36)'); g.addColorStop(1, 'rgba(255,226,150,0)');
          c.fillStyle = g; c.beginPath(); c.moveTo(38, 229); c.lineTo(80, 229); c.lineTo(156, 486); c.lineTo(-36, 486); c.fill();
        }
      } else if (kind === 4) {                // billboard with one of the projects
        const n = BILLBOARDS.length, [name, bg, fg, trim] = BILLBOARDS[((Math.floor(i / 5) % n) + n) % n];
        c.fillStyle = p.steel; c.fillRect(48, 380, 9, 108); c.fillRect(263, 380, 9, 108);
        c.fillStyle = bg; c.beginPath(); box(c, 0, 292, 320, 98, 8); c.fill();
        c.fillStyle = trim; c.fillRect(0, 374, 320, 6);
        c.fillStyle = fg; c.textAlign = 'center'; c.font = '800 42px Overpass, sans-serif'; c.fillText(name, 160, 352);
      }
    }

    car() {
      const { c, p, s } = this;
      c.save(); c.translate(s.carX, GROUND); c.scale(this.z, this.z); c.translate(0, -160);
      c.fillStyle = 'rgba(8,16,20,.34)'; c.beginPath(); c.ellipse(222, 160, 212, 8, 0, 0, TAU); c.fill();
      if (s.lights > 0) {
        const g = c.createLinearGradient(415, 0, 860, 0); g.addColorStop(0, `rgba(255,236,170,${.7 * s.lights})`); g.addColorStop(1, 'rgba(255,236,170,0)');
        c.fillStyle = g; c.beginPath(); c.moveTo(414, 91); c.lineTo(860, 66); c.lineTo(860, 172); c.lineTo(414, 104); c.fill();
      }
      c.save(); c.translate(220, 128 + s.bob); c.rotate(s.pitch); c.translate(-220, -128);
      c.fillStyle = '#10191E'; c.beginPath(); c.arc(100, 130, 42.500, Math.PI, 0); c.arc(338, 130, 42.500, Math.PI, 0); c.fill();
      c.fillStyle = p.night ? '#D9441F' : '#F4502C'; c.fill(P.body);
      c.save(); c.clip(P.body); c.fillStyle = p.night ? '#B5330F' : '#D13C19'; c.fillRect(0, 104, 440, 16); c.fillStyle = '#22303A'; c.fillRect(0, 119, 440, 14); c.restore();
      c.fillStyle = p.night ? '#F07A55' : '#FF8A68'; c.fill(P.shine);
      c.fillStyle = p.glass; c.fill(P.glass);
      c.save(); c.clip(P.glass);
      c.fillStyle = '#22303A'; c.beginPath(); box(c, 196, 50, 9, 28, 4); c.fill();
      c.fillStyle = p.night ? '#5C1C26' : '#7A2430'; c.beginPath(); c.moveTo(203, 78); c.quadraticCurveTo(206, 65, 221, 65); c.quadraticCurveTo(238, 66, 241, 78); c.fill();
      c.fillStyle = p.night ? '#8F5F45' : '#C08A66'; c.beginPath(); disc(c, 223, 57, 9); c.fill();
      c.fillStyle = '#1B1412'; c.beginPath(); c.arc(221.500, 54.500, 9.600, Math.PI * .86, -Math.PI * .1); c.quadraticCurveTo(222, 53, 217, 60); c.fill();
      // The street slides across the windows while the car moves
      c.fillStyle = 'rgba(255,255,255,.4)';
      for (let gx = 330 - ((((s.x * .35) % 150) + 150) % 150); gx > -60; gx -= 150) { c.beginPath(); c.moveTo(gx, 80); c.lineTo(gx + 26, 30); c.lineTo(gx + 40, 30); c.lineTo(gx + 14, 80); c.fill(); }
      c.restore();
      c.strokeStyle = 'rgba(110,22,6,.6)'; c.lineWidth = 1.800; c.lineCap = 'butt';
      c.beginPath(); c.moveTo(190, 78); c.lineTo(190, 118); c.moveTo(116, 78); c.lineTo(116, 92); c.moveTo(292, 80); c.quadraticCurveTo(300, 96, 290, 116); c.stroke();
      c.fillStyle = '#A92B0E'; c.beginPath(); box(c, 196, 88, 20, 5, 2.500); box(c, 124, 88, 20, 5, 2.500); c.fill();
      c.strokeStyle = '#22303A'; c.lineWidth = 8; c.beginPath(); c.arc(100, 130, 45, Math.PI, 0); c.moveTo(293, 130); c.arc(338, 130, 45, Math.PI, 0); c.stroke();
      c.fillStyle = '#22303A'; c.beginPath(); box(c, 284, 64, 17, 12, 4); c.fill();
      c.fillStyle = p.night ? '#FFF1B8' : '#FFF7DA'; c.fill(P.head);
      c.fillStyle = s.brake ? '#FF3B30' : '#A81515'; c.fill(P.tail);
      c.strokeStyle = '#22303A'; c.lineWidth = 3.500; c.lineCap = 'round'; c.beginPath(); c.moveTo(92, 25); c.lineTo(96, 19); c.lineTo(212, 16); c.lineTo(218, 22); c.stroke();
      c.restore();
      wheel(c, 100, 127, s.spin); wheel(c, 338, 127, s.spin);
      c.restore();
    }

    draw() {
      const { c, p, s, k, vis } = this, down = 1 - s.rise, W = this.canvas.width;
      // Where the mountain, the landmarks and the palms start, per layout
      const [far, hill, near] = this.phone ? [470, 300, 748] : this.dusk ? [330, 1930 - vis * .33, 1300 - vis * .33] : [-150, 1900 - vis * .52, 1270 - vis * .52];
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, this.canvas.height);
      this.slide(this.cloud, s.x * .03 + Math.sin(s.t * .06) * 46 - vis * (this.phone ? .12 : this.dusk ? .04 : .62));
      this.slide(this.far, s.x * .05 + far, down * 150);
      this.slide(this.hill, s.x * .16 + hill, down * 230);
      this.slide(this.near, s.x * .42 + near, down * 290);

      // Verge, kerb and road
      const y = v => Math.round(v * k);
      c.fillStyle = p.grass; c.fillRect(0, y(460), W, y(488) - y(460));
      c.save(); c.translate(-Math.round((s.x * k) % 256), y(460)); c.fillStyle = c.createPattern(this.grass, 'repeat-x'); c.fillRect(-256, 0, W + 768, this.grass.height); c.restore();
      c.fillStyle = p.road; c.fillRect(0, y(484), W, this.canvas.height - y(484));
      c.save(); c.translate(-Math.round((s.x * k) % 256), y(484)); c.fillStyle = c.createPattern(this.tar, 'repeat-x'); c.fillRect(-256, 0, W + 768, this.tar.height); c.restore();

      c.setTransform(k, 0, 0, k, 0, 0);
      const gap = 420, first = Math.floor((s.x - 420) / gap), last = Math.ceil((s.x + vis) / gap);
      for (let i = first; i <= last; i++) { c.save(); c.translate(88 + i * gap - s.x, 0); this.roadside(i); c.restore(); }
      const kerb = 104; c.fillStyle = p.kerbA; c.fillRect(0, 484, vis, 13); c.fillStyle = p.kerbB;
      for (let x = -(((s.x % kerb) + kerb) % kerb); x < vis; x += kerb) { c.beginPath(); c.moveTo(x + 5, 484); c.lineTo(x + 57, 484); c.lineTo(x + 52, 497); c.lineTo(x, 497); c.fill(); }
      c.fillStyle = p.dash; const lane = 196;
      for (let x = -(((s.x % lane) + lane) % lane); x < vis; x += lane) { c.beginPath(); c.moveTo(x + 8, 594); c.lineTo(x + 112, 594); c.lineTo(x + 108, 603); c.lineTo(x, 603); c.fill(); }
      this.car();
    }
  }

  window.Scene = Scene;
})();
