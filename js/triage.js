/* The waiting line from the triage paper. It takes the same heap steps as the C program:
   a new patient starts at the bottom and moves up, and when the top is called, the last one sinks into place. */
(() => {
  'use strict';
  const root = document.querySelector('#heap');
  if (!root) return;
  const $ = q => root.querySelector(q);
  const tree = $('#tree'), line = $('#line'), say = $('#heap-say');
  const MAX = 7, STEP = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 480;
  const COUNT = ['Nobody', 'One person', 'Two people', 'Three people', 'Four people', 'Five people', 'Six people'];

  // Made-up patients. Their urgency follows the two tables in the paper.
  const PEOPLE = [
    ['Toddler', '−0.4 SD', 9], ['Pregnant', '118/76', 10], ['Toddler', '−2.5 SD', 5], ['Pregnant', '146/95', 6], ['Toddler', '−1.2 SD', 8], ['Pregnant', '172/115', 1], ['Toddler', '−3.1 SD', 3],
    ['Pregnant', '152/99', 4], ['Toddler', '−3.6 SD', 1], ['Pregnant', '126/82', 8], ['Toddler', '−2.2 SD', 7], ['Pregnant', '163/108', 2], ['Toddler', '0.3 SD', 10], ['Pregnant', '141/91', 7],
  ];
  const heap = [], edges = [...root.querySelectorAll('.edges path')];
  let arrived = 0, sift = null, timer = 0;

  const level = i => Math.floor(Math.log2(i + 1));
  const name = p => `${p.who}, ${p.sign}`;
  const swap = (a, b) => { [heap[a], heap[b]] = [heap[b], heap[a]]; };

  function place() {
    heap.forEach((p, i) => {
      const l = level(i);
      p.ticket.style.left = `${(i - 2 ** l + 1.5) / 2 ** l * 100}%`;
      p.ticket.style.top = `${[12, 50, 88][l]}%`;
    });
    edges.forEach((e, i) => e.classList.toggle('on', i + 1 < heap.length));
    tree.setAttribute('aria-label', heap.length ? `The heap as a tree, ${heap.length} waiting. At the top: ${name(heap[0])}, urgency ${heap[0].urgency}` : 'The heap is empty');
  }

  // One swap at a time, so you can follow it. Pressing a button again finishes the last move at once.
  function play(step) {
    sift = step;
    timer = setTimeout(() => { if (sift()) { place(); play(step); } else sift = null; }, STEP);
  }
  function settle() { clearTimeout(timer); while (sift && sift()); sift = null; place(); }

  function up(i) {
    return () => {
      const parent = (i - 1) >> 1;
      if (i < 1 || heap[parent].urgency <= heap[i].urgency) return false;
      swap(i, parent); i = parent; return true;
    };
  }
  function down(i) {
    return () => {
      let least = i;
      for (const child of [2 * i + 1, 2 * i + 2]) if (child < heap.length && heap[child].urgency < heap[least].urgency) least = child;
      if (least === i) return false;
      swap(i, least); i = least; return true;
    };
  }

  function draw([who, sign, urgency]) {
    const p = { who, sign, urgency, at: arrived++ }, kind = urgency < 4 ? 'now' : urgency < 8 ? 'soon' : 'later';
    p.ticket = document.createElement('div'); p.ticket.className = `ticket ${kind}`;
    p.ticket.innerHTML = `<div><b>${urgency}</b><span>${who}<br>${sign}</span></div>`;
    p.chip = document.createElement('li'); p.chip.className = kind; p.chip.textContent = urgency;
    tree.append(p.ticket); line.append(p.chip);
    return p;
  }

  function arrive() {
    settle();
    if (heap.length === MAX) { say.textContent = 'All seven places are taken. Call someone first.'; return; }
    const p = draw(PEOPLE[arrived % PEOPLE.length]);
    heap.push(p); place();
    for (const el of [p.ticket, p.chip]) el.classList.add('new');
    let i = heap.length - 1, steps = 0;
    while (i > 0 && heap[(i - 1) >> 1].urgency > p.urgency) { i = (i - 1) >> 1; steps++; }
    say.textContent = `${name(p)}: urgency ${p.urgency}. ${steps ? `Joins at the bottom and moves up ${steps === 1 ? 'one level' : 'two levels'}.` : 'Joins at the bottom and stays there.'}`;
    play(up(heap.length - 1));
  }

  function call() {
    settle();
    if (!heap.length) { say.textContent = 'Nobody is waiting. Let someone arrive first.'; return; }
    const p = heap[0], last = heap.pop();
    if (heap.length) heap[0] = last;
    const earlier = heap.filter(q => q.at < p.at).length;
    for (const el of [p.ticket, p.chip]) { el.classList.add('out'); setTimeout(() => el.remove(), STEP); }
    place();
    say.textContent = `${name(p)}: urgency ${p.urgency}. ${earlier ? `${COUNT[earlier]} arrived earlier.` : 'Nobody who is waiting arrived earlier.'}`;
    play(down(0));
  }

  for (const person of PEOPLE.slice(0, MAX)) { heap.push(draw(person)); const move = up(heap.length - 1); while (move()); }
  place();
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('ready')));
  $('#heap-call').addEventListener('click', call);
  $('#heap-add').addEventListener('click', arrive);
})();
