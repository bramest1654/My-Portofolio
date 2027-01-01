/* Everything on the page that moves or answers you. No libraries.
   A part runs only while it is on screen, and people who ask for less motion get a still page. */
(() => {
  'use strict';

  const $ = (q, root = document) => root.querySelector(q);
  const $$ = (q, root = document) => [...root.querySelectorAll(q)];
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - (1 - t) ** 3;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- one loop for all moving parts ---------- */
  const parts = [];
  let lastTime = 0, lastScroll = scrollY, running = false;
  function loop(now) {
    const dt = clamp((now - lastTime) / 1000, .001, .05), dy = scrollY - lastScroll;
    lastTime = now; lastScroll = scrollY; running = false;
    for (const part of parts) if (part.on) { running = true; part.step(dt, now / 1000, dy); }
    if (running) requestAnimationFrame(loop);
  }
  function wake() {
    if (running) return;
    running = true; lastTime = performance.now(); lastScroll = scrollY;
    requestAnimationFrame(loop);
  }
  function whileVisible(el, step, margin = '80px') {
    const part = { step, on: false };
    parts.push(part);
    new IntersectionObserver(list => { part.on = list[list.length - 1].isIntersecting; if (part.on) wake(); }, { rootMargin: margin }).observe(el);
  }
  function once(el, run, threshold = .35) {
    const io = new IntersectionObserver(list => { if (list.some(e => e.isIntersecting)) { io.disconnect(); run(); } }, { threshold });
    io.observe(el);
  }

  /* A button that works while it is held, by finger, mouse, space or enter. */
  function holdable(button, change) {
    let held = false;
    const set = on => { if (on !== held) { held = on; change(on); } };
    button.addEventListener('pointerdown', e => { if (e.button) return; button.setPointerCapture?.(e.pointerId); set(true); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) button.addEventListener(type, () => set(false));
    button.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true); } });
    button.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') set(false); });
    button.addEventListener('contextmenu', e => e.preventDefault());
    return () => set(false);
  }

  /* ---------- top bar ---------- */
  {
    const bar = $('#bar'), menu = $('#menu'), links = $$('#links a');
    let before = scrollY;
    const open = on => { bar.classList.toggle('open', on); menu.setAttribute('aria-expanded', on); menu.textContent = on ? 'Close' : 'Menu'; };
    const sections = links.map(a => $(a.hash));
    const place = () => {
      const y = scrollY;
      const at = sections.filter(s => s.getBoundingClientRect().top < innerHeight * .45).length - 1;
      links.forEach((a, i) => { a.classList.toggle('here', i === at); if (i === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      bar.classList.toggle('solid', y > 30);
      if (Math.abs(y - before) > 5) {
        const away = y > before && y > innerHeight * .4;
        bar.classList.toggle('away', away);
        if (away) open(false);
        before = y;
      }
    };
    addEventListener('scroll', place, { passive: true }); place();
    bar.addEventListener('focusin', () => bar.classList.remove('away'));
    menu.addEventListener('click', () => open(!bar.classList.contains('open')));
    links.forEach(a => a.addEventListener('click', () => open(false)));
    addEventListener('keydown', e => { if (e.key === 'Escape' && bar.classList.contains('open')) { open(false); menu.focus(); } });
    addEventListener('pointerdown', e => { if (!bar.contains(e.target)) open(false); });
  }

  /* ---------- the car: shared by the morning and the dusk scene ---------- */
  function driver(scene) {
    const s = scene.s;
    let pitchSpeed = 0, lastSpeed = 0, push = 0;
    // `speed` is in drawing units per second. The body leans with every change of speed, like a real one.
    return (dt, t, distance, speed) => {
      s.x += distance; s.spin += distance / 33 / scene.z;
      const change = (speed - lastSpeed) / dt; lastSpeed = speed;
      push = mix(push, change, 1 - Math.exp(-dt * 14));
      const target = clamp(-push * .00003, -.034, .034);
      pitchSpeed += ((target - s.pitch) * 170 - pitchSpeed * 15) * dt;
      s.pitch = clamp(s.pitch + pitchSpeed * dt, -.05, .05);
      s.bob = calm ? 0 : Math.sin(t * 34) * .3 + Math.sin(t * 21) * clamp(Math.abs(speed) / 1300, 0, 1) * 1.1;
      s.t = calm ? 0 : t;
    };
  }

  /* ---------- hero: hold to drive ---------- */
  {
    const canvas = $('#morning'), scene = new Scene(canvas), s = scene.s, drive = driver(scene);
    const pedal = $('#pedal'), label = $('.pedal-text', pedal), dial = $('#dial'), needle = $('#needle-kmh'), readout = $('#speed');
    const TOP = 1400, LIMIT = 100;      // drawing units per second at 100 km/h, the toll road limit in Indonesia
    let gas = false, v = 0, lean = 0, clock = calm ? 9 : 0, introX = 0, shown = -1, half = false, dirty = true;

    holdable(pedal, on => { gas = on; dirty = true; pedal.classList.toggle('down', on); wake(); });

    // On laptops the pedal sits on the road, so the car stops short of it.
    const makeRoom = () => { const r = pedal.getBoundingClientRect(); scene.limit = innerWidth > 960 ? r.left - 28 : 0; };
    makeRoom();

    const intro = () => {
      const p = clamp(clock / 1.7, 0, 1), arrive = easeOut(p);
      s.rise = easeOut(clamp(clock / 1.1, 0, 1));
      return { carX: mix(-520, scene.home, arrive), x: mix(-1500, 0, arrive), done: p === 1 };
    };
    introX = intro().x; s.x = introX; s.carX = intro().carX; scene.draw();

    whileVisible(canvas, (dt, t, dy) => {
      const resting = !gas && v === 0 && dy === 0 && clock > 2.6;
      if (resting && calm && !dirty) return;
      if (resting && !dirty && (half = !half)) return;   // standing still needs half the frames
      dirty = false;
      if (clock < 9) clock += dt;
      const i = intro(), arriving = i.x - introX; introX = i.x;

      if (gas) v = Math.min(TOP, v + 940 * (1 - v / (TOP * 1.05)) * dt);
      else v = v < 6 ? 0 : Math.max(0, v - (130 + v * .85) * dt);
      const scrolled = calm ? 0 : dy * .9;
      drive(dt, t, v * dt + arriving + scrolled, v + arriving / dt);
      lean = mix(lean, v / TOP * (scene.phone ? 34 : 84), 1 - Math.exp(-dt * 1.800));
      s.carX = i.carX + lean;
      s.brake = (!gas && v > 40) || (!i.done && clock > .7);
      scene.draw();

      const kmh = Math.round(v / TOP * LIMIT);
      if (kmh !== shown) {
        shown = kmh; readout.textContent = kmh; dial.style.strokeDasharray = `${kmh * .75} 100`; needle.style.transform = `rotate(${kmh * 2.7 - 135}deg)`;
        label.textContent = kmh >= LIMIT ? 'That’s the limit' : 'Hold to drive';
      }
    }, '0px');
    addEventListener('resize', () => { makeRoom(); if (scene.resize()) { s.carX = intro().carX + lean; dirty = true; scene.draw(); } });
    document.fonts?.ready.then(() => { makeRoom(); dirty = true; scene.draw(); });
  }

  /* ---------- Anterin: the score climbs from the first round to the second ---------- */
  {
    const el = $('#sus'), from = +el.dataset.from, to = +el.dataset.to;
    if (!calm) once(el, () => {
      let t0 = 0;
      const tick = now => { t0 ||= now; const p = clamp((now - t0) / 1500, 0, 1); el.textContent = mix(from, to, easeOut(p)).toFixed(1); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }, .8);
  }

  /* ---------- screens drift a little at their own depth ---------- */
  if (!calm) $$('[data-shift]').forEach(el => {
    const depth = +el.dataset.shift, frame = el.parentElement;
    let y = null;
    whileVisible(frame, dt => {
      const r = frame.getBoundingClientRect(), k = innerWidth < 700 ? .45 : 1;
      const target = clamp((r.top + r.height / 2 - innerHeight / 2) / innerHeight, -1, 1) * depth * k;
      y = y === null ? target : mix(y, target, 1 - Math.exp(-dt * 9));
      el.style.transform = `translate3d(0,${y.toFixed(2)}px,0)`;
    });
  });

  /* ---------- pop up: words, signs and screens spring up when you reach them ---------- */
  if (!calm && 'scale' in document.documentElement.style) {
    // A damped spring, sampled into keyframes: quick up, a little too far, then it settles.
    const spring = (damp, swing) => Array.from({ length: 31 }, (_, i) => i === 30 ? 1 : 1 - Math.exp(-damp * i / 30) * Math.cos(swing * i / 30));
    const LIVELY = spring(6, 10.5), FIRM = spring(8, 9);
    // `x`, `y`, `s`, `sy` and `r` say where the element comes from. It always ends where the page put it.
    const pop = (el, { x = 0, y = 0, unit = 'px', s = 1, sy = s, r = 0, origin = '50% 50%', ms = 800, curve = LIVELY }, delay = 0, pseudoElement) => el.animate({
      opacity: [0, 1, 1, 1, 1, 1],
      translate: curve.map(p => `${(x * (1 - p)).toFixed(3)}${unit} ${(y * (1 - p)).toFixed(3)}${unit}`),
      scale: curve.map(p => `${mix(s, 1, p).toFixed(4)} ${mix(sy, 1, p).toFixed(4)}`),
      rotate: curve.map(p => `${(r * (1 - p)).toFixed(3)}deg`),
      transformOrigin: [origin, origin],
    }, { duration: ms, delay, fill: 'backwards', pseudoElement });

    const MOVES = {
      word: { y: .8, unit: 'em', s: .62, r: -8, ms: 760, gap: 60 },
      screen: { y: 170, s: .72, r: 7, ms: 1000, gap: 130 },                                           // phones and browser windows
      sign: { sy: .02, origin: '50% 100%', ms: 850, curve: FIRM, gap: 90 },                           // stands up from the road
      hang: { y: -120, r: -7, origin: '50% 0', ms: 950, gap: 110 },                                   // drops from above and catches itself
      stop: { x: -46, s: .55, origin: '0 50%', ms: 800, gap: 90 },
      dot: { s: .25, ms: 850, gap: 90 },
    };
    const CAST = {
      word: 'main h2, .projects h3, .cctv h3, .triage h3',
      screen: '.browser, .anterin .phone, .buddy-phones .phone, .trio .phone',
      sign: '.sheet, .sleep, .plates button, .marks button, .heap-go button, .tabs button, .post, .film-nav button, .contact-copy .sign-btn',
      hang: '.mirror, .board',
      stop: '.route li, .groups > div',
      dot: '.score, .eyes, .limit, .tally li, .ticket > div',
    };

    const waiting = new Map();
    const io = new IntersectionObserver(list => list.filter(e => e.isIntersecting).forEach((e, i) => arrive(e.target, i)), { rootMargin: '0px 0px -12% 0px' });
    const hold = (el, run) => { if (el.getBoundingClientRect().top < innerHeight * .9) return; el.classList.add('wait'); waiting.set(el, run); io.observe(el); };
    const arrive = (el, i = 0) => { const run = waiting.get(el); if (!run) return; waiting.delete(el); io.unobserve(el); el.classList.remove('wait'); run(el, i); };
    addEventListener('focusin', e => { const el = e.target.closest('.wait'); if (el) arrive(el); });

    // Headings are cut into words only while they move, so screen readers and copying get the plain text.
    const words = (h, i) => {
      const plain = h.innerHTML;
      for (const node of [...h.childNodes]) {
        if (node.nodeType !== 3) { node.classList.add('w'); continue; }
        node.replaceWith(...node.data.split(/(\s+)/).filter(Boolean).map(part => { if (!part.trim()) return part; const w = document.createElement('span'); w.className = 'w'; w.textContent = part; return w; }));
      }
      const moves = $$('.w', h).map((w, n) => pop(w, { ...MOVES.word, r: n % 2 ? 8 : -8 }, i * 120 + n * MOVES.word.gap));
      Promise.allSettled(moves.map(a => a.finished)).then(() => { h.innerHTML = plain; });
    };
    for (const [kind, query] of Object.entries(CAST)) for (const [n, el] of $$(query).entries()) {
      const move = MOVES[kind];
      hold(el, kind === 'word' ? words : (el, i) => pop(el, { ...move, r: n % 2 ? -(move.r || 0) : move.r }, i * move.gap));
    }

    // Kansei opens like a shutter.
    hold($('.shots'), el => el.animate({ clipPath: FIRM.map(p => `inset(${(46 * (1 - p)).toFixed(2)}% ${(40 * (1 - p)).toFixed(2)}% round ${Math.max(0, 70 * (1 - p)).toFixed(1)}px)`) }, 900));

    // The security screen switches on from the middle.
    hold($('.feed'), el => el.animate({ clipPath: FIRM.map(p => `inset(${(49.6 * (1 - p)).toFixed(2)}% 0 round 14px)`) }, 700));

    // ReadyToPark: the bays are painted, the photo pulls in, the app finds every spot, and the phone shows the count.
    // These are the 52 boxes the app drew on this photo, as left, top, right, bottom. A star marks a free spot.
    const BAYS = '78 236 126 291,127 235 177 290,177 235 232 289,*232 232 278 289,278 234 325 288,*326 231 372 287,372 232 419 286,419 231 466 287,*466 233 513 289,*513 235 560 289,561 235 608 290,*609 235 656 291,657 237 708 291,708 238 757 290,'
      + '65 290 113 366,114 291 168 367,169 288 223 363,225 287 275 361,278 286 330 357,331 285 382 356,383 284 435 355,436 284 486 355,486 285 538 355,539 285 592 355,593 286 646 357,649 287 701 359,701 290 752 358,'
      + '-24 434 41 546,43 431 108 545,110 428 175 534,178 425 241 528,242 422 306 526,307 419 372 524,373 419 437 523,437 419 501 524,503 421 566 524,568 422 633 526,636 422 707 534,709 426 768 546,769 429 833 551,'
      + '-58 547 18 686,20 534 97 684,98 533 173 679,174 527 249 676,250 525 324 670,327 523 400 669,403 524 476 669,478 526 552 673,554 527 632 679,634 533 711 689,712 535 794 696,795 543 875 702';
    const lot = $('#lot'), phone = $('#lot-phone'), photo = $('img', lot), caption = lot.nextElementSibling;
    if (lot.getBoundingClientRect().top > innerHeight) {
      photo.src = 'img/park-raw.webp';
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 989 736'); svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = BAYS.split(',').map(b => { const [x, y, x2, y2] = b.replace('*', '').split(' ').map(Number); return `<rect${b[0] === '*' ? ' class="free"' : ''} x="${x}" y="${y}" width="${x2 - x}" height="${y2 - y}" rx="7"/>`; }).join('');
      lot.append(svg); for (const el of [caption, phone]) el.classList.add('wait');
      hold(lot, () => {
        $$('.bay + .bay').forEach((bay, i) => pop(bay, { sy: 0, origin: '50% 0', ms: 700, curve: FIRM }, i * 140, '::before'));
        pop(lot, { ...MOVES.screen, r: 0 }, 120);
        for (const box of svg.children) pop(box, { s: 2.2, ms: 520, curve: FIRM }, 620 + Math.max(0, +box.getAttribute('x')) * 1.05 + (box.classList.contains('free') ? 420 : 0));
        for (const el of [caption, phone]) el.classList.remove('wait');
        pop(caption, { y: 26, curve: FIRM }, 640); pop(phone, MOVES.screen, 1500);
      });
    }
  }

  /* ---------- Driving Buddy: the same rule the app uses ---------- */
  {
    const CLOSED = .15, ALARM_AFTER = 1.7;      // eye aspect ratio and seconds, from the app's thresholds
    const section = $('#buddy'), svg = $('#eyes'), button = $('#sleep'), text = $('.sleep-text', button), fill = $('#sleep-fill');
    const line = $('#ear-line'), bubble = $('#bubble');
    const eyes = $$('.eye', svg).map(g => ({ ball: $('.ball', g), top: $('.top', g), low: $('.low', g), lash: $('.lash', g) }));
    const track = Array(80).fill(.31);
    let holding = false, lid = 0, shut = 0, alarm = 0, note = 0, look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
    let blink = 0, nextBlink = 2, nextGlance = 0, sample = 0, pointer = false;

    const letGo = holdable(button, on => {
      holding = on; wake();
      if (on) { endAlarm(); note = 0; }
      else if (shut > .1 && alarm <= 0) { text.textContent = `${shut.toFixed(1)} seconds, hold a little longer`; note = 2.5; }
    });
    function endAlarm() { if (alarm > 0) { alarm = 0; section.classList.remove('alarm'); bubble.textContent = ''; text.textContent = 'Hold to close the eyes'; } }

    addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = svg.getBoundingClientRect(); pointer = true;
      aim = { x: clamp((e.clientX - r.left - r.width / 2) / (r.width * .7), -1, 1), y: clamp((e.clientY - r.top - r.height / 2) / 420, -1, 1) };
    }, { passive: true });

    function paint(c, t) {
      // c: 0 open, 1 closed, below 0 wide open
      const y = mix(-76, 38, c), bend = mix(-52, 46, Math.max(c, -.3)), low = mix(116, 38, Math.max(c, 0)), lowBend = mix(26, 46, Math.max(c, 0));
      const shake = alarm > 0 && !calm ? Math.sin(t * 60) * clamp(alarm - 3.800, 0, 1) * 9 : 0, wide = alarm > 0 ? .78 : 1;
      for (const eye of eyes) {
        eye.ball.setAttribute('transform', `translate(${(look.x * 40 + shake).toFixed(1)} ${(look.y * 26 + Math.max(c, 0) * 22).toFixed(1)}) scale(${wide})`);
        eye.top.setAttribute('d', `M-130-130H130V${y.toFixed(1)}Q0 ${(y + bend).toFixed(1)} -130 ${y.toFixed(1)}Z`);
        eye.low.setAttribute('d', `M-130 130H130V${low.toFixed(1)}Q0 ${(low + lowBend).toFixed(1)} -130 ${low.toFixed(1)}Z`);
        eye.lash.setAttribute('d', `M-130 ${y.toFixed(1)}Q0 ${(y + bend).toFixed(1)} 130 ${y.toFixed(1)}`);
      }
    }
    paint(0, 0);

    whileVisible(svg, (dt, t) => {
      // Blink and glance around like anyone would
      if (!calm) {
        if (t > nextBlink) { blink = .18; nextBlink = t + 2.4 + Math.random() * 3.4; }
        if (!pointer && t > nextGlance) { aim = { x: Math.random() * 1.6 - .8, y: Math.random() * .9 - .2 }; nextGlance = t + 1.2 + Math.random() * 2; }
      }
      blink = Math.max(0, blink - dt);
      const ease = 1 - Math.exp(-dt * 9);
      look = { x: mix(look.x, alarm > 0 ? 0 : aim.x, ease), y: mix(look.y, alarm > 0 ? 0 : aim.y, ease) };
      const goal = alarm > 0 ? -.35 : holding ? 1 : blink > 0 ? 1 : 0;
      lid += clamp(goal - lid, -dt * 9, dt * (holding ? 4.2 : 14));
      paint(lid, t);

      const open = mix(.31, .055, clamp(lid, -.2, 1)) + (calm ? 0 : (Math.sin(t * 7) + Math.sin(t * 13.700)) * .004);
      if ((sample += dt) > .05) {
        sample = 0; track.push(open); track.shift();
        line.setAttribute('points', track.map((v, i) => `${(i * 640 / 79).toFixed(1)},${(120 - v / .4 * 110).toFixed(1)}`).join(' '));
      }

      if (holding && open < CLOSED) {
        shut += dt; text.textContent = `Eyes closed for ${Math.min(shut, ALARM_AFTER).toFixed(1)} seconds`;
        if (shut >= ALARM_AFTER) {
          letGo(); alarm = 5.5; note = 0; section.classList.add('alarm');
          text.textContent = 'Alarm! Wake up!';
          bubble.textContent = 'You look very sleepy. Pull over somewhere safe and rest first.';
          navigator.vibrate?.(200);
        }
      } else if (!holding) shut = Math.max(0, shut - dt * 5);
      fill.style.transform = `scaleX(${clamp(shut / ALARM_AFTER, 0, 1).toFixed(3)})`;
      if (alarm > 0 && (alarm -= dt) <= 0) { alarm = .001; endAlarm(); }
      if (note > 0 && (note -= dt) <= 0 && !holding) text.textContent = 'Hold to close the eyes';
    }, '0px');
  }

  /* ---------- OmniCTI: four links drive up to the barrier ---------- */
  {
    // The verdicts are the ones the live app gave on 1 January 2027. `odd` is what gives the link away.
    const LINKS = [
      { url: 'tokopedia.com', odd: [], score: 0, level: 'safe', name: 'Safe.', why: 'This is the shop’s own address.' },
      { url: 'tokopedla.com', odd: ['l'], score: 55, level: 'danger', name: 'Phishing.', why: 'One letter away from tokopedia.com.' },
      { url: 'bit.ly/3xQ7', odd: ['bit.ly'], score: 30, level: 'warning', name: 'Suspicious.', why: 'A short link hides where it really goes.' },
      { url: 'bca-verifikasi.xyz', odd: ['bca', '.xyz'], score: 100, level: 'danger', name: 'Phishing.', why: 'A bank’s name on an address the bank doesn’t own, with an ending scammers like.' },
    ];
    const check = $('#check'), car = $('#g-car'), plate = $('#g-plate'), mark = $('#g-mark'), scan = $('#g-scan'), verdict = $('#verdict'), buttons = $$('#plates button');
    const pause = ms => new Promise(done => setTimeout(done, ms));
    let turn = 0, parked = true;

    const dress = link => {
      let html = link.url; for (const bit of link.odd) html = html.replace(bit, `<tspan class="odd">${bit}</tspan>`);
      plate.innerHTML = html; check.dataset.level = link.level;
      mark.setAttribute('d', link.odd.map(bit => { const at = link.url.indexOf(bit); return `M${plate.getStartPositionOfChar(at).x} 429H${plate.getEndPositionOfChar(at + bit.length - 1).x}`; }).join('') || 'M0 0');
    };
    const tell = link => {
      $('b', verdict).textContent = link.score; $('strong', verdict).textContent = link.name; $('span', verdict).lastChild.data = ' ' + link.why;
      check.classList.add('told'); check.classList.remove('mute');
    };
    // The car comes out of the distance, and leaves either backwards or past you.
    const MOVES = {
      arrive: [[{ transform: 'scale(.04)', opacity: 0 }, { opacity: 1, offset: .1 }, { transform: 'none', opacity: 1 }], 950, 'cubic-bezier(.2, .7, .2, 1)'],
      reverse: [[{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .9 }, { transform: 'scale(.04)', opacity: 0 }], 420, 'cubic-bezier(.6, 0, .9, .4)'],
      pass: [[{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .5 }, { transform: 'scale(1.700)', opacity: 0 }], 340, 'cubic-bezier(.5, 0, .9, .5)'],
    };
    const move = name => { const [frames, duration, easing] = MOVES[name]; return car.animate(frames, { duration, easing, fill: 'forwards' }).finished; };

    async function inspect(i) {
      const mine = ++turn, link = LINKS[i], stale = () => mine !== turn;
      buttons.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
      if (calm) { dress(link); tell(link); return; }
      check.classList.add('mute');
      const open = check.classList.contains('told') && check.dataset.level === 'safe';
      if (!open) check.classList.remove('told');
      if (parked) { parked = false; await move(open ? 'pass' : 'reverse'); if (stale()) return; }
      check.classList.remove('told'); dress(link);
      await move('arrive'); if (stale()) return;
      parked = true;
      await scan.animate([{ transform: 'none', opacity: .75 }, { transform: 'translateX(322px)', opacity: .75 }], { duration: 520, easing: 'ease-in-out' }).finished; if (stale()) return;
      await pause(120); if (!stale()) tell(link);
    }
    buttons.forEach((b, i) => b.addEventListener('click', () => inspect(i)));

    // The page arrives with the second link already judged. With motion on, it drives up when you get there.
    dress(LINKS[1]); document.fonts?.ready.then(() => { if (!turn) dress(LINKS[1]); });
    check.classList.add('told');
    if (!calm && check.getBoundingClientRect().top > innerHeight) {
      check.classList.remove('told'); check.classList.add('mute'); parked = false; car.style.opacity = 0;
      once($('#gate'), () => { if (!turn) inspect(1); car.style.opacity = ''; }, .55);
    }
  }

  /* ---------- OmniCTI: nine sources start at the same time and merge into one road ---------- */
  {
    const svg = $('#lanes'), section = $('#omni'), copy = $('.omni-copy'), desk = $('.desk'), NAMES = ['Shodan', 'Censys', 'VirusTotal', 'LeakIX', 'AlienVault', 'ZoomEye', 'AbuseIPDB', 'ThreatBook', 'IPinfo'];
    const PAINT = ['#f4502c', '#ffffff', '#ffc629', '#8fd6f2', '#8ed3a4', '#ffffff', '#ffc629', '#f4502c', '#8fd6f2'];
    const ORDER = [3, 0, 6, 1, 8, 4, 2, 7, 5];        // who answers first
    let tracks = [], cars = [], clock = 0, shape = '';

    function build() {
      const W = section.clientWidth, small = W <= 640, wide = W > 960, row = small ? 27 : wide ? 36 : 34, lane = row - (small ? 4 : 6), road = small ? 52 : 86;
      // On wide screens the lanes start under the text and sweep down below everything else.
      const H = wide ? Math.round(section.getBoundingClientRect().bottom - copy.getBoundingClientRect().bottom - 58) : row * 9 + (small ? 30 : 46);
      if (shape === (shape = `${W} ${H}`)) return;
      const left = copy.getBoundingClientRect().left, bend = left + (small ? 108 : 140), join = wide ? Math.min(left + 640, 2 * (desk.getBoundingClientRect().left - 100) - bend) : W * .86, out = H - road / 2;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
      const follow = i => { const y = row * (i + .5), e = out + (i - 4) * (road - lane * .5) / 9, m = (bend + join) / 2; return `M-60 ${y}H${bend}C${m} ${y} ${m} ${e} ${join} ${e}H${W + 80}`; };
      const d = NAMES.map((_, i) => follow(i)), lines = NAMES.slice(1).map((_, i) => follow(i + .5));
      svg.innerHTML = `<path d="M${join - 2} ${out}H${W + 90}" stroke="#33434b" stroke-width="${road}"/>`
        + d.map(p => `<path d="${p}" fill="none" stroke="#33434b" stroke-width="${lane}"/>`).join('')
        + `<linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="${bend + (join - bend) * .16}" y1="0" x2="${bend + (join - bend) * .74}" y2="0"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".22" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`
        + lines.map(p => `<path d="${p}" fill="none" stroke="url(#fade)" stroke-width="${small ? 2 : 2.500}" stroke-dasharray="${small ? '9 9' : '15 14'}"/>`).join('')
        + (wide ? `<path d="M${join + 20} ${out}H${W + 90}" stroke="#ffc629" stroke-width="6" stroke-dasharray="34 30"/>` : '')
        + NAMES.map((n, i) => `<text x="${left}" y="${row * (i + .5) + (small ? 5.500 : 6.800)}" font-size="${small ? 14.500 : 18}">${n}</text>`).join('')
        + PAINT.map(c => `<g class="l-car"><g transform="scale(${small ? .52 : .7})"><rect x="-30" y="-15" width="60" height="30" rx="9" fill="${c}"/><path d="M8-12Q15 0 8 12L-1 10Q4 0-1-10Z" fill="#22303a"/><path d="M-21-11Q-25 0-21 11L-14 9.500Q-17 0-14-9.500Z" fill="#22303a"/><path d="M26-9h5v5h-5zM26 4h5v5h-5z" fill="#fff3c9"/></g></g>`).join('');
      cars = $$('.l-car', svg);
      tracks = d.map(p => { const line = document.createElementNS('http://www.w3.org/2000/svg', 'path'); line.setAttribute('d', p); const total = line.getTotalLength(), n = Math.ceil(total / 8); return { total, spots: Array.from({ length: n + 1 }, (_, k) => line.getPointAtLength(total * k / n)) }; });
      place();
    }
    function place() {
      cars.forEach((car, i) => {
        const { total, spots } = tracks[i], rank = ORDER.indexOf(i), speed = total / (2.600 + rank * .42), at = clamp(clock * speed / total, 0, 1) * (spots.length - 1);
        const k = Math.min(spots.length - 2, Math.floor(at)), a = spots[k], b = spots[k + 1], f = at - k;
        car.setAttribute('transform', `translate(${mix(a.x, b.x, f).toFixed(1)} ${mix(a.y, b.y, f).toFixed(1)}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI).toFixed(1)})`);
      });
    }
    build();
    const size = new ResizeObserver(() => build()); size.observe(section); size.observe(copy);
    if (calm) { clock = 1.900; place(); }
    else whileVisible(svg, dt => { clock += dt; if (clock > 7.200) clock = 0; place(); });
  }

  /* ---------- Violent Action Detection: two people, the way the model gets them ---------- */
  {
    const feed = $('#feed'), c = feed.getContext('2d'), range = $('#split'), tag = $('#tag');
    const { W, H, BONES, FRAMES, SECONDS, STILL, CLIPS } = People;
    // Like the real thing: 59 frames from every five-second clip, and optical flow on a small picture.
    const flow = document.createElement('canvas'), f = flow.getContext('2d'), SMALL = .25;
    flow.width = W * SMALL; flow.height = H * SMALL;
    let clip = 0, clock = STILL, frame = -1, people, before, split = 50, drawn = -1, sweep = 0;

    const pose = k => { people = People.joints(clip, k * SECONDS / (FRAMES - 1)); before = k ? People.joints(clip, (k - 1) * SECONDS / (FRAMES - 1)) : people; };
    // The direction is the hue and the speed is the brightness, the same code OpenCV's example uses.
    const paint = (v, top) => {
      const h = (Math.atan2(v[1], v[0]) * 180 / Math.PI + 360) % 360 / 60, x = 1 - Math.abs(h % 2 - 1), b = 255 * clamp(Math.hypot(...v) / top, 0, 1) ** .55;
      const rgb = [[1, x, 0], [x, 1, 0], [0, 1, x], [0, x, 1], [x, 0, 1], [1, 0, x]][Math.floor(h) % 6]; return `rgb(${rgb.map(u => Math.round(u * b))})`;
    };
    function motion() {
      f.setTransform(1, 0, 0, 1, 0, 0); f.fillStyle = '#000'; f.fillRect(0, 0, flow.width, flow.height); f.setTransform(SMALL, 0, 0, SMALL, 0, 0);
      f.lineCap = f.lineJoin = 'round';
      const speeds = people.map((p, n) => p.map((q, i) => [q[0] - before[n][i][0], q[1] - before[n][i][1]]));
      const top = Math.max(1.6, ...speeds.flat().map(v => Math.hypot(...v)));
      people.forEach((p, n) => {
        const v = speeds[n];
        const limb = (a, b, width) => {
          const g = f.createLinearGradient(...p[a], ...p[b]); g.addColorStop(0, paint(v[a], top)); g.addColorStop(1, paint(v[b], top));
          f.strokeStyle = g; f.lineWidth = width; f.beginPath(); f.moveTo(...p[a]); f.lineTo(...p[b]); f.stroke();
        };
        const [farSide, nearSide] = p[5][0] > p[6][0] === n < 1 ? [0, 1] : [1, 0];
        for (const s of [farSide, nearSide]) { limb(11 + s, 13 + s, 30); limb(13 + s, 15 + s, 23); }
        limb(5 + farSide, 7 + farSide, 20); limb(7 + farSide, 9 + farSide, 17);
        for (const s of [0, .25, .5, .75, 1]) {           // the trunk, from side to side
          const a = [mix(p[5][0], p[6][0], s), mix(p[5][1], p[6][1], s)], b = [mix(p[11][0], p[12][0], s), mix(p[11][1], p[12][1], s)];
          const g = f.createLinearGradient(...a, ...b); g.addColorStop(0, paint(v[5], top)); g.addColorStop(1, paint(v[11], top));
          f.strokeStyle = g; f.lineWidth = 26; f.beginPath(); f.moveTo(...a); f.lineTo(...b); f.stroke();
        }
        f.fillStyle = paint(v[0], top); f.beginPath(); f.arc(...p.head, 25, 0, 7); f.fill();
        limb(5 + nearSide, 7 + nearSide, 20); limb(7 + nearSide, 9 + nearSide, 17);
      });
    }
    function draw() {
      const w = feed.width, h = feed.height, z = Math.min(Math.max(w / W, h / 345), w / 440), line = split / 100 * w, floor = h - Math.max(0, h - 345 * z) * .4, place = () => c.setTransform(z, 0, 0, z, (w - W * z) / 2, floor - 382 * z);
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
      c.save(); c.beginPath(); c.rect(line, 0, w - line, h); c.clip(); place(); c.imageSmoothingQuality = 'high'; c.drawImage(flow, 0, 0, W, H); c.restore();
      c.save(); c.beginPath(); c.rect(0, 0, line, h); c.clip(); place(); c.lineCap = 'round';
      [...people].reverse().forEach((p, n) => {           // the second person is there, but the model only follows one
        c.globalAlpha = n ? 1 : .26; c.strokeStyle = '#fff'; c.lineWidth = 4.5; c.beginPath();
        for (const [a, b] of BONES) { c.moveTo(...p[a]); c.lineTo(...p[b]); } c.stroke();
        c.fillStyle = n ? '#ffc629' : '#fff'; for (const q of p) { c.beginPath(); c.arc(...q, 6.5, 0, 7); c.fill(); }
      });
      c.restore(); c.setTransform(1, 0, 0, 1, 0, 0);
      const thick = Math.max(3, w / 190); c.fillStyle = '#ffc629'; c.fillRect(line - thick / 2, 0, thick, h); drawn = split;
    }
    const show = k => { if (k !== frame) { frame = k; pose(k); motion(); drawn = -1; } if (drawn !== split) draw(); };
    const size = () => { const r = feed.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); feed.width = Math.round(r.width * d); feed.height = Math.round(r.height * d); drawn = -1; show(Math.max(0, frame)); };
    frame = Math.round(clock / SECONDS * (FRAMES - 1)); pose(frame); motion(); new ResizeObserver(size).observe(feed); size();

    const slide = (value, by) => { split = clamp(value, 0, 100); range.value = split; range.setAttribute('aria-valuetext', `${Math.round(split)}% joints, ${100 - Math.round(split)}% motion`); if (by) sweep = 0; show(frame); };
    range.addEventListener('input', () => slide(+range.value, 1));
    const point = e => { const r = feed.getBoundingClientRect(); slide((e.clientX - r.left) / r.width * 100, 1); };
    let from = null;       // a finger that goes up or down is scrolling the page, so the line waits for a sideways move
    feed.addEventListener('pointerdown', e => { if (e.button) return; feed.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, on: e.pointerType === 'mouse' }; if (from.on) point(e); });
    feed.addEventListener('pointermove', e => { if (!from) return; const x = Math.abs(e.clientX - from.x); from.on ||= x > 7 && x > Math.abs(e.clientY - from.y); if (from.on) point(e); });
    for (const type of ['pointerup', 'pointercancel']) feed.addEventListener(type, () => { from = null; });
    slide(50);

    if (!calm) {
      // The line comes in from the right and stops halfway, so everyone sees that it moves.
      if (feed.getBoundingClientRect().top > innerHeight) { slide(100); once(feed, () => { if (split === 100) sweep = 1; }, .6); }
      whileVisible(feed, dt => {
        clock += dt;
        if (clock >= SECONDS) { clock = 0; clip = 1 - clip; frame = -1; tag.textContent = CLIPS[clip].fight ? 'Fight' : 'Not a fight'; tag.classList.toggle('fight', CLIPS[clip].fight); }
        if (sweep > 0) { sweep = Math.max(0, sweep - dt / 1.3); split = 50 + 50 * (1 - easeOut(1 - sweep)); range.value = split; }
        show(Math.min(FRAMES - 1, Math.floor(clock / SECONDS * FRAMES)));
      }, '0px');
    }
  }

  /* ---------- Violent Action Detection: one small screen for every clip in the test ---------- */
  {
    // Counted in the evaluation of the model on the poster: 29 columns of 13 make exactly 377.
    const GROUPS = [['caught', 156], ['missed', 23], ['alarm', 33], ['cleared', 165]], ROWS = 13;
    const svg = $('#clips'), order = GROUPS.flatMap(([name, n]) => Array(n).fill(name)), columns = [];
    order.forEach((name, i) => { const hollow = name === 'missed' || name === 'alarm' ? 1.5 : 0; (columns[Math.floor(i / ROWS)] ??= []).push(`<rect class="${name}" x="${Math.floor(i / ROWS) * 24 + hollow}" y="${i % ROWS * 18 + hollow}" width="${20 - hollow * 2}" height="${14 - hollow * 2}" rx="${hollow ? 2 : 3}"/>`); });
    svg.innerHTML = columns.map((cells, i) => `<g style="transition-delay:${i * 32}ms">${cells.join('')}</g>`).join('');
    if (calm) svg.classList.add('seen'); else once(svg, () => svg.classList.add('seen'), .4);
    for (const li of $$('#tally li')) {
      li.addEventListener('pointerenter', () => { svg.dataset.show = li.dataset.group; });
      li.addEventListener('pointerleave', () => { delete svg.dataset.show; });
    }
    // Every score is a share of the wall: which clips it leaves out, and what is left in plain words.
    const SCORES = [
      ['', 'Of all 377 clips, it judged 321 right.'],
      ['missed cleared', 'Of the 189 clips it called a fight, 156 really were one.'],
      ['alarm cleared', 'Of the 179 real fights, it caught 156.'],
      ['cleared', 'Precision and recall in one score. It only gets high when both are.'],
    ];
    const marks = $$('#marks button'), why = $('#mark-why');
    marks.forEach((b, i) => b.addEventListener('click', () => {
      marks.forEach(m => m.setAttribute('aria-pressed', m === b));
      [svg.dataset.skip, why.textContent] = SCORES[i];
    }));
  }

  /* ---------- Kansei: pick a game mode ---------- */
  {
    const tabs = $$('#kansei [role=tab]');
    const show = tab => {
      if (tab.getAttribute('aria-selected') === 'true') return;
      for (const t of tabs) {
        const on = t === tab, shot = $('#' + t.getAttribute('aria-controls'));
        shot.classList.toggle('was', !on && shot.classList.contains('on'));   // stays underneath while the new one sweeps in
        shot.classList.toggle('on', on); shot.toggleAttribute('aria-hidden', false); if (!on) shot.setAttribute('aria-hidden', 'true');
        t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      }
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => show(tab));
      tab.addEventListener('keydown', e => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return;
        const next = tabs[(i + step + tabs.length) % tabs.length]; next.focus(); show(next);
      });
    });
  }

  /* ---------- PosyanduKu: the growth line draws itself ---------- */
  { const chart = $('.growth'); once(chart, () => chart.classList.add('seen')); }

  /* ---------- the garage door rolls up as you get closer ---------- */
  if (!calm) {
    const garage = $('#garage'), door = $('.door', garage); let open = .1;
    whileVisible(garage, dt => {
      const r = garage.getBoundingClientRect(), goal = clamp((innerHeight * .95 - r.top - r.height * .4) / (innerHeight * .5), .1, 1);
      open = mix(open, goal, 1 - Math.exp(-dt * 5)); door.style.setProperty('--open', open.toFixed(3));
    });
  }

  /* ---------- skills: hanging signs sway when they arrive and when you touch them ---------- */
  if (!calm) {
    const boards = $$('.board');
    const swing = (b, push) => { if (b.classList.contains('swing')) return; b.style.setProperty('--push', push + 'deg'); b.classList.add('swing'); };
    boards.forEach((b, i) => {
      b.addEventListener('animationend', () => b.classList.remove('swing'));
      b.addEventListener('pointerenter', e => swing(b, e.offsetX < b.offsetWidth / 2 ? -2.4 : 2.4));
    });
    once($('#gantry'), () => boards.forEach((b, i) => setTimeout(() => swing(b, [4.5, -3.6, 5, -4][i % 4]), i * 110)), .25);
  }

  /* ---------- journey: a road through the years, with the car where you are ---------- */
  {
    const route = $('#route'), road = $('#road'), stops = $$('li', route);
    let spots = [], car, y = null, scale = 1;

    function build() {
      const W = route.clientWidth, H = route.clientHeight, small = innerWidth <= 640, width = small ? 56 : 84, inner = width - (small ? 7 : 11);
      scale = small ? .64 : .96;
      const open = stops.map(li => li.classList.contains('open'));
      const pts = stops.map((li, i) => ({ x: small ? (i % 2 ? 50 : 30) : W * (i % 2 ? .37 : .63), y: li.offsetTop + (small ? 30 : 46), hold: open[i] ? (small ? 34 : 62) : small ? 14 : 30 }));
      // The road comes in from the side, runs straight past every stop and bends in between.
      let x = small ? 30 : W + (innerWidth - W) / 2 + 180, y0 = small ? -34 : -96, d = `M${x} ${y0}`;
      for (const p of [...pts, { x: small ? 44 : W * .5, y: H + 300, hold: 40 }]) {
        const top = p.y - p.hold, m = (y0 + top) / 2;
        d += `C${x} ${m} ${p.x} ${m} ${p.x} ${top}V${p.y + p.hold}`; x = p.x; y0 = p.y + p.hold;
      }
      let under = '', over = '';
      if (small) for (let n = 0; n < 14; n++) over += `<rect x="${30 - inner / 2 + (n % 7) * inner / 7}" y="${-34 + (n < 7 ? 0 : 7)}" width="${inner / 7}" height="7" fill="${(n + (n > 6)) % 2 ? '#fff' : '#1e2b32'}"/>`;   // start line
      pts.forEach((p, i) => {
        const side = small || i % 2 ? 1 : -1;
        if (open[i]) {        // an empty parking bay for the internship
          const w = small ? 30 : 56, h = small ? 58 : 108, bx = side > 0 ? p.x + inner / 2 - 6 : p.x - inner / 2 + 6 - w;
          under += `<rect x="${bx}" y="${p.y - h / 2}" width="${w}" height="${h}" fill="#33434b" stroke="#fff" stroke-width="${small ? 3.5 : 5.5}"/>`;
          over += `<text x="${bx + w / 2 + side * 3}" y="${p.y + (small ? 8 : 15)}" text-anchor="middle" font-size="${small ? 22 : 42}" font-weight="900" fill="#fff">P</text>`;
          return;
        }
        const w = small ? 14 : 24, h = small ? 20 : 36, l = p.x + side * (width / 2 + (small ? 11 : 26)) - w / 2, t = p.y - h / 2;
        over += `<path d="M${l} ${t + h}V${t + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${t + h}Z" fill="#fff"/><path d="M${l} ${t + w * .72}V${t + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${t + w * .72}Z" fill="#ffc629"/>`;
      });
      road.setAttribute('viewBox', `0 0 ${W} ${H}`);
      road.innerHTML = `<path class="road-edge" d="${d}" stroke-width="${width}"/>${under}<path class="road-tar" id="tar" d="${d}" stroke-width="${inner}"/><path class="road-lane" d="${d}" stroke-width="${small ? 3 : 5}"/>${over}
        <g id="top-car"><g transform="translate(${inner / 4 / scale} 0)"><rect x="-17" y="-31" width="34" height="62" rx="10" fill="#10191e" opacity=".3" transform="translate(4 4)"/>
          <path d="M-20-8h5v9h-5zM15-8h5v9h-5z" fill="#a92b0e"/><rect x="-16" y="-31" width="32" height="62" rx="10" fill="#f4502c"/>
          <path d="M-12 10Q0 17 12 10L10 0Q0 4-10 0Z" fill="#22303a"/><path d="M-11-22Q0-26 11-22L9.500-15Q0-18-9.500-15Z" fill="#22303a"/><rect x="-10.500" y="-15" width="21" height="16" rx="3" fill="#ff8a68"/>
          <path d="M-14 26l6 4M14 26l-6 4" stroke="#fff3c9" stroke-width="4" stroke-linecap="round"/></g></g>`;
      car = $('#top-car');
      const line = $('#tar'), total = line.getTotalLength(), steps = Math.ceil(total / 6);
      spots = Array.from({ length: steps + 1 }, (_, i) => line.getPointAtLength(total * i / steps));
      y = null; place(1);
    }

    // The road never turns back up, so the car's spot can be found by height alone.
    function find(h) { let lo = 1, hi = spots.length - 2; while (lo < hi) { const m = (lo + hi) >> 1; if (spots[m].y < h) lo = m + 1; else hi = m; } return lo; }
    function place(dt) {
      const goal = clamp(innerHeight * .56 - route.getBoundingClientRect().top, spots[0].y + 20, spots[spots.length - 1].y - 20);
      y = y === null || calm ? goal : mix(y, goal, 1 - Math.exp(-dt * 7));
      const i = find(y), a = spots[i - 1], b = spots[i + 1], angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI - 90;
      car.setAttribute('transform', `translate(${spots[i].x.toFixed(1)} ${spots[i].y.toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${scale})`);
      stops.forEach(li => li.classList.toggle('passed', y > li.offsetTop + 10));
    }
    build();
    whileVisible(route, dt => place(dt), '200px');
    new ResizeObserver(build).observe(route);
  }

  /* ---------- photos: swipe, drag or use the buttons ---------- */
  {
    const film = $('#film'), prev = $('#film-prev'), next = $('#film-next'), shots = $$('.post', film);
    const inset = () => parseFloat(getComputedStyle(film).paddingLeft);
    const go = step => {
      const now = film.scrollLeft + inset() + 4, starts = shots.map(f => f.offsetLeft - film.offsetLeft);
      const i = clamp(starts.filter(x => x <= now).length - 1 + step, 0, shots.length - 1);
      film.scrollTo({ left: starts[i] - inset(), behavior: calm ? 'auto' : 'smooth' });
    };
    const ends = () => { prev.disabled = film.scrollLeft < 8; next.disabled = film.scrollLeft > film.scrollWidth - film.clientWidth - 8; };
    prev.addEventListener('click', () => go(-1)); next.addEventListener('click', () => go(1));
    film.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); } });
    film.addEventListener('scroll', ends, { passive: true }); addEventListener('resize', ends); addEventListener('load', ends); ends();

    let from = null, speed = 0;
    film.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; from = { x: e.clientX, left: film.scrollLeft }; speed = 0; film.setPointerCapture(e.pointerId); film.classList.add('held'); });
    film.addEventListener('pointermove', e => { if (!from) return; const left = from.left - (e.clientX - from.x); speed = left - film.scrollLeft; film.scrollLeft = left; });
    const drop = () => {
      if (!from) return; from = null;
      const glide = () => { if (from || Math.abs(speed) < .6) { if (!from) film.classList.remove('held'); return; } film.scrollLeft += speed; speed *= .94; requestAnimationFrame(glide); };
      glide();
    };
    film.addEventListener('pointerup', drop); film.addEventListener('pointercancel', drop);
    film.addEventListener('dragstart', e => e.preventDefault());
  }

  /* ---------- contact: the same road at dusk ---------- */
  {
    const canvas = $('#dusk'), scene = new Scene(canvas, { dusk: true }), s = scene.s, drive = driver(scene);
    let half = false, dirty = true;
    s.carX = scene.home; scene.draw();
    whileVisible(canvas, (dt, t, dy) => {
      if (dy === 0 && !dirty && (calm || (half = !half))) return;
      dirty = false; drive(dt, t, calm ? 0 : dy * .5, 0); scene.draw();
    }, '0px');
    addEventListener('resize', () => { if (scene.resize()) { s.carX = scene.home; dirty = true; scene.draw(); } });
    document.fonts?.ready.then(() => { dirty = true; scene.draw(); });
  }
})();
