// Network traffic passing through a detection model.
// Normal packets pass. Attacks are flagged and drop out below, but a few get through.
// It is also a game: attacks wobble, and the visitor catches them before they reach the network.
// If nobody touches the page for a few seconds the game plays itself, and one click takes over.
// Once someone has played, it resets to the normal animation and waits for the next click.
{
  const canvas = document.getElementById('flow'), g = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = { ok: '#a98fc6', hit: '#ff4f6d', miss: '#ffc145' };
  let W = 0, H = 0, lanes = 0, packets = [], fires = [], visible = true, frame = 0, last = 0, pulse = 0;

  // mode: 'watch' is the normal animation, 'demo' plays itself, 'play' is a real round.
  const $ = id => document.getElementById(id);
  const ROUND = 15, DEMO = 14, IDLE = 6000, RESET = 5000;
  let mode = 'watch', door = .5, fade = 1, clock = 0, keys = false, touched = performance.now();
  let score = { caught: 0, slipped: 0, wrong: 0 }, bursts = [], hand = null;
  const gaming = () => mode === 'demo' || mode === 'play';

  const make = x => {
    const r = Math.random();
    if (gaming()) return { x, lane: Math.floor(Math.random() * lanes), speed: 60 + Math.random() * 80, kind: 'ok', bad: r < .2, sway: r * 90, caught: 0 };
    return { x, lane: Math.floor(Math.random() * lanes), speed: 70 + Math.random() * 90, kind: r < .86 ? 'ok' : r < .965 ? 'hit' : 'miss', bad: false, caught: 0 };
  };
  const gate = () => W * door;
  const boxW = () => Math.max(92, Math.min(150, W * .24));
  const laneY = i => 34 + i * (H * .66 - 34) / (lanes - 1);
  const bottom = () => H - 34;

  // Where a packet is drawn. Flagged ones curve down to the lower track after the model.
  const place = p => {
    if (p.bad) {
      // The wobble gives attacks away, and it gets harder to see as the round goes on.
      const size = mode === 'play' ? 7 - 3.5 * clock / ROUND : 6;
      return laneY(p.lane) + Math.sin(p.x * .11 + p.sway) * size + (p.caught * 14) ** 2;
    }
    const y = laneY(p.lane), past = p.x - gate();
    if (p.kind !== 'hit' || past < 0) return y;
    const t = Math.min(1, past / (W * .2)), s = t * t * (3 - 2 * t);
    return y + (bottom() - y) * s;
  };

  const label = (text, x, y, align = 'left') => {
    g.font = '500 14px Geist, "Segoe UI", sans-serif';
    g.textAlign = align;
    g.fillStyle = '#c2adcb';
    g.fillText(text, x, y);
  };

  // The neural network inside the model. Each packet lights one path through it.
  const layers = [4, 5, 3];
  const brain = (cx, top, bw, h) => {
    const at = (l, n) => [cx + (l - 1) * bw * .31, top + h * (n + 1) / (layers[l] + 1)];
    const line = (a, b) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
    g.strokeStyle = '#5a3a6c';
    g.lineWidth = .7;
    for (let l = 0; l < 2; l++) for (let a = 0; a < layers[l]; a++) for (let b = 0; b < layers[l + 1]; b++) line(at(l, a), at(l + 1, b));
    layers.forEach((count, l) => { for (let n = 0; n < count; n++) { g.fillStyle = '#8f6ca6'; g.beginPath(); g.arc(...at(l, n), 3.2, 0, 7); g.fill(); } });
    for (const f of fires) {
      g.strokeStyle = g.fillStyle = f.color;
      g.lineWidth = 1.8;
      f.path.forEach((n, l) => {
        g.globalAlpha = Math.max(0, 1 - Math.abs(f.t * 3 - l - .5) / 1.2);
        g.beginPath(); g.arc(...at(l, n), 4.6, 0, 7); g.fill();
        if (l < 2) line(at(l, n), at(l + 1, f.path[l + 1]));
      });
    }
    g.globalAlpha = 1;
  };

  const draw = () => {
    g.clearRect(0, 0, W, H);
    g.lineWidth = 1;
    g.strokeStyle = '#2c1b37';
    for (let i = 0; i < lanes; i++) { g.beginPath(); g.moveTo(0, laneY(i)); g.lineTo(W, laneY(i)); g.stroke(); }
    if (!gaming()) { g.strokeStyle = '#5a2038'; g.beginPath(); g.moveTo(gate() + W * .2, bottom()); g.lineTo(W, bottom()); g.stroke(); }
    for (const p of packets) {
      const y = place(p), past = p.x > gate();
      // Before the model, nobody knows which packets are attacks.
      const c = past || p.caught ? colors[p.kind] : colors.ok, clear = fade * Math.max(0, 1 - p.caught * 1.6);
      g.strokeStyle = c;
      g.globalAlpha = .35 * clear;
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(p.x - 16, p.kind === 'hit' && past ? place({ ...p, x: p.x - 16 }) : y); g.lineTo(p.x, y); g.stroke();
      g.globalAlpha = clear;
      g.fillStyle = c;
      g.beginPath(); g.arc(p.x, y, (past || p.caught) && p.kind !== 'ok' ? 5 : gaming() ? 4.5 : 3.5, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    const x = gate(), top = 16, h = H * .66 + 2;
    g.fillStyle = '#321a3f';
    g.strokeStyle = pulse > 0 ? colors.hit : '#ff6b9d';
    g.lineWidth = 1.5;
    const bw = boxW();
    g.beginPath(); g.roundRect(x - bw / 2, top, bw, h, 8); g.fill(); g.stroke();
    brain(x, top, bw, h - 26);
    g.fillStyle = '#fcf4f8';
    g.font = '600 15px Geist, "Segoe UI", sans-serif';
    g.textAlign = 'center';
    g.fillText(gaming() ? 'Network' : 'Model', x, top + h - 11);
    if (!gaming()) {
      label('Incoming', 20, H - 20);
      label('Caught', W - 20, bottom() - 12, 'right');
    }
    for (const b of bursts) {
      g.strokeStyle = b.color;
      g.lineWidth = 2;
      g.globalAlpha = 1 - b.t;
      g.beginPath(); g.arc(b.x, b.y, 6 + b.t * 24, 0, 7); g.stroke();
    }
    g.globalAlpha = 1;
    const aim = mode === 'demo' ? hand : mode === 'play' && keys && leader();
    if (aim) {
      const y = aim === hand ? aim.y : place(aim);
      g.strokeStyle = '#fcf4f8';
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(aim.x, y, 13, 0, 7);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(aim.x + a * 9, y + b * 9); g.lineTo(aim.x + a * 18, y + b * 18); }
      g.stroke();
    }
  };

  // The dot closest to the network. Space bar checks this one, so the game works without a mouse.
  const leader = () => packets.filter(p => !p.caught && p.x > 0 && p.x < gate() - boxW() / 2).sort((a, b) => b.x - a.x)[0];

  const show = () => {
    for (const k in score) $(k).textContent = score[k];
    $('play').textContent = mode === 'play' ? `Stop (${Math.max(0, Math.ceil(ROUND - clock))}s)` : 'Catch the attacks';
  };
  let reset = 0, played = false;
  const setMode = next => {
    mode = next;
    clearTimeout(reset);
    // Nothing clicked on the result screen: go back to the normal animation and wait for a click.
    if (mode === 'play') played = true;
    if (mode === 'done') reset = setTimeout(() => setMode('watch'), RESET);
    clock = 0;
    fade = 0;
    bursts = [];
    hand = mode === 'demo' ? { x: W * .5, y: H * .8 } : null;
    canvas.parentElement.parentElement.dataset.mode = mode;
    $('tip').textContent = mode === 'demo' ? 'Attacks wobble. Catch one to take over.' : mode === 'play' ? (keys ? 'Press Space when the marked dot wobbles.' : 'Catch the dots that wobble.') : '';
    $('result').hidden = mode !== 'done';
    fill();
    show();
    last = performance.now();
    start();
  };
  const begin = byKey => {
    keys = byKey;
    score = { caught: 0, slipped: 0, wrong: 0 };
    setMode('play');
    canvas.focus({ preventScroll: true });
  };
  const finish = () => {
    const total = score.caught + score.slipped;
    $('result').firstElementChild.textContent = !total ? 'Nothing got near the network.'
      : score.slipped ? `You caught ${score.caught} of ${total} attacks. ${score.slipped} slipped through.`
      : `You caught all ${total}. Nothing slipped through.`;
    touched = performance.now();
    setMode('done');
    if (keys) $('result').querySelector('button').focus({ preventScroll: true });
  };
  const check = p => {
    if (!p) return;
    bursts.push({ x: p.x, y: place(p), t: 0, color: p.bad ? colors.hit : colors.ok });
    if (p.bad) { p.kind = 'hit'; p.caught = .01; pulse = .25; }
    if (mode === 'play') { score[p.bad ? 'caught' : 'wrong']++; show(); }
  };
  const near = (x, y, bad, reach) => packets
    .filter(p => p.bad === bad && !p.caught && p.kind === 'ok')
    .map(p => [p, Math.hypot(p.x - x, place(p) - y)])
    .filter(([, d]) => d < reach).sort((a, b) => a[1] - b[1])[0]?.[0];
  const press = (e, reach) => {
    if (mode === 'done') return;
    const box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    if (mode === 'watch') return begin(false);
    const p = near(x, y, true, reach) ?? near(x, y, false, reach * .6);
    if (mode === 'demo') {
      const taken = p?.bad && { ...p };
      begin(false);
      if (taken) { packets[0] = taken; check(taken); } // the catch that took over counts
      return;
    }
    check(p);
  };
  // Mouse reacts on press. Touch waits for a tap, so scrolling past never starts a round.
  let touch = false;
  canvas.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; if (!touch && !e.button) press(e, 22); });
  canvas.addEventListener('click', e => { if (touch) press(e, 32); });
  canvas.addEventListener('keydown', e => {
    if (mode !== 'play') return;
    if (e.key === ' ') {
      e.preventDefault();
      if (!keys) { keys = true; $('tip').textContent = 'Press Space when the marked dot wobbles.'; }
      else if (!e.repeat) check(leader());
    }
    if (e.key === 'Escape') setMode('watch');
  });
  $('play').addEventListener('click', e => mode === 'play' ? setMode('watch') : begin(e.detail === 0));
  $('result').querySelector('button').addEventListener('click', e => begin(e.detail === 0));
  for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove', 'scroll']) addEventListener(e, () => { touched = performance.now(); }, { passive: true });
  setInterval(() => {
    const ready = mode === 'watch' && !played && visible && !document.hidden && !calm.matches && !document.documentElement.classList.contains('intro');
    if (!ready) { if (mode === 'watch') touched = performance.now(); }
    else if (performance.now() - touched > IDLE) setMode('demo');
  }, 500);

  // The self-playing hand goes for the attack closest to the network.
  const moveHand = dt => {
    const goal = packets.filter(p => p.bad && !p.caught && p.x > W * .12 && p.x < gate() - boxW() / 2 - 10).sort((a, b) => b.x - a.x)[0];
    if (!goal) return;
    const dx = goal.x + 6 - hand.x, dy = place(goal) - hand.y, d = Math.hypot(dx, dy), go = Math.min(d, 260 * dt);
    if (d > 0) { hand.x += dx / d * go; hand.y += dy / d * go; }
    if (d < 9) check(goal);
  };

  const step = dt => {
    door += ((gaming() ? 1 - (boxW() / 2 + 14) / W : .5) - door) * Math.min(1, dt * 6);
    fade = Math.min(1, fade + dt * 2);
    bursts = bursts.filter(b => (b.t += dt * 2) < 1);
    if (gaming()) {
      const before = Math.ceil(ROUND - clock);
      clock += dt;
      if (mode === 'demo') { moveHand(dt); if (clock > DEMO) { touched = performance.now(); setMode('watch'); } }
      else if (clock >= ROUND) finish();
      else if (Math.ceil(ROUND - clock) !== before) show();
    }
    fires = fires.filter(f => (f.t += dt * 1.8) < 1);
    pulse = Math.max(0, pulse - dt);
    for (const p of packets) {
      if (p.caught) {
        p.caught += dt;
        if (p.caught > .7) Object.assign(p, make(-20 - Math.random() * 80), { read: false });
        continue;
      }
      const before = p.x < gate();
      p.x += p.speed * dt;
      if (gaming() && p.bad && p.kind === 'ok' && p.x >= gate() - boxW() / 2) {
        p.kind = 'miss';
        bursts.push({ x: p.x, y: place(p), t: 0, color: colors.miss });
        if (mode === 'play') { score.slipped++; show(); }
      }
      if (before && p.x >= gate() - boxW() / 2 && !p.read) {
        p.read = true;
        fires.push({ t: 0, color: p.bad ? colors.miss : p.kind === 'hit' ? colors.hit : '#d9c4ee', path: layers.map(n => Math.floor(Math.random() * n)) });
      }
      if (before && p.x >= gate() && p.kind === 'hit') pulse = .25;
      if (p.x > W + 20) Object.assign(p, make(-20), { read: false });
    }
  };
  const loop = now => {
    frame = 0;
    step(Math.min(.05, (now - last) / 1000));
    last = now;
    draw();
    start();
  };
  const start = () => { if (!frame && visible && !document.hidden && (!calm.matches || mode === 'play')) frame = requestAnimationFrame(loop); };

  const fill = () => {
    packets = gaming()
      ? Array.from({ length: Math.round(Math.max(20, Math.min(48, W / 17))) }, () => make(Math.random() * W * .8 - W * .7))
      : Array.from({ length: Math.round(Math.min(95, W / 11)) }, () => make(Math.random() * W));
  };
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(2, devicePixelRatio || 1);
    if (!w || (w === W && h === H)) return;
    W = w; H = h;
    canvas.width = w * d; canvas.height = h * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    lanes = Math.max(5, Math.round(H / 34));
    fill();
    draw();
  };
  const sizes = new ResizeObserver(size);
  sizes.observe(canvas);
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible && mode !== 'watch') setMode('watch'); last = performance.now(); start(); });
  seen.observe(canvas);
  document.addEventListener('visibilitychange', () => { last = performance.now(); start(); });
  calm.addEventListener('change', start);
  document.fonts?.ready.then(() => { if (W) draw(); });
  size();
  start();
}
