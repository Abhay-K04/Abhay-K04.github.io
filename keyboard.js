// The Nyxcore keyboard demo. Like the real HP OMEN 16 keyboard, it has four light zones:
// left, WASD, middle and right. Effects colour whole zones, not single keys.
{
  const board = document.getElementById('board'), box = board.querySelector('.keys');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Each key: code, label, width. Letters and digits only need the character.
  const rows = [
    ['Escape Esc 1.3', ...'1234567890', 'Minus - 1', 'Equal = 1', 'Backspace Back 1.7'],
    ['Tab Tab 1.5', ...'QWERTYUIOP', 'BracketLeft [ 1', 'BracketRight ] 1', 'Backslash \\ 1.5'],
    ['CapsLock Caps 1.8', ...'ASDFGHJKL', 'Semicolon ; 1', "Quote ' 1", 'Enter Enter 2.2'],
    ['ShiftLeft Shift 2.3', ...'ZXCVBNM', 'Comma , 1', 'Period . 1', 'Slash / 1', 'ShiftRight Shift 2.7'],
    ['ControlLeft Ctrl 1.4', 'MetaLeft Fn 1.2', 'AltLeft Alt 1.2', 'Space Space 6.4', 'AltRight Alt 1.2', 'ControlRight Ctrl 1.2', 'ArrowLeft ← 1.2', 'ArrowRight → 1.2'],
  ];
  const keys = {}, spots = [0, .8, 1.9, 3]; // where each zone sits, left to right
  for (const row of rows) {
    const line = document.createElement('div');
    let x = 0;
    for (const item of row) {
      const [code, label, width] = item.length === 1 ? [(/\d/.test(item) ? 'Digit' : 'Key') + item, item, 1] : item.split(' ');
      const key = document.createElement('i'), middle = x + width / 2;
      const zone = /^Key[WASD]$/.test(code) ? 1 : middle < 5.4 ? 0 : middle < 10 ? 2 : 3;
      key.textContent = label;
      key.className = `z${zone}${label.length > 1 ? ' wide' : ''}`;
      key.style.setProperty('--w', width);
      key.dataset.code = code;
      keys[code] = { key, zone };
      line.append(key);
      x += +width;
    }
    box.append(line);
  }

  const colors = [[255, 107, 157], [255, 193, 69], [92, 232, 196], [168, 128, 255]];
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const cycle = t => {
    t = ((t % 4) + 4) % 4;
    const i = Math.floor(t);
    return mix(colors[i], colors[(i + 1) % 4], t - i);
  };
  const dark = [48, 34, 78];
  let effect = 'Wave', waves = [], flash = [0, 0, 0, 0], heat = [0, 0, 0, 0], bolt = [0, 0, 0, 0], strike = 0, visible = false, frame = 0, last = 0, time = 0, used = -9, auto = 0, typed = '', over = 0;
  const caption = board.querySelector(':scope > p'), hint = caption.textContent;
  caption.setAttribute('aria-live', 'polite');

  // Easter egg: typing "nyxcore" sets off a ten second light show.
  const overdrive = seconds => {
    over = seconds;
    caption.style.minHeight = over > 0 ? caption.offsetHeight + 'px' : ''; // keep the page from jumping
    box.classList.toggle('over', over > 0);
    caption.textContent = over > 0 ? 'Overdrive unlocked. You typed its name.' : hint;
  };

  const paint = () => {
    spots.forEach((spot, z) => {
      let color;
      if (effect === 'Wave') color = cycle(time * .9 - spot);
      if (effect === 'Pulse') color = mix(dark, colors[z], .2 + .8 * (.5 - .5 * Math.cos(time * 2.4)));
      if (effect === 'Ripple') color = mix(dark, colors[z], Math.min(1, waves.reduce((sum, w) => sum + Math.exp(-(((Math.abs(spot - w.from) - w.age * 4.5) * 1.7) ** 2)) * Math.max(0, 1 - w.age * .8), .1)));
      if (effect === 'Heat') color = heat[z] < .5 ? mix([70, 58, 190], [255, 193, 69], heat[z] * 2) : mix([255, 193, 69], [255, 60, 80], heat[z] * 2 - 1);
      if (effect === 'Orbit') { // one bright light circling the zones, with a fading tail
        const behind = ((time * 2.6 - z) % 4 + 4) % 4;
        color = mix(dark, cycle(time * .35), Math.max(.08, behind < 3.4 ? 1 - behind / 2.2 : (behind - 3.4) / .6));
      }
      if (effect === 'Charge') { // fills left to right, flashes when full, then drains
        const t = time % 5;
        const level = t < 3 ? t / 3 * 4 - z : t < 3.6 ? 1 : 1 - (t - 3.6) / 1.4 * 4 + (3 - z);
        color = mix(dark, mix([92, 232, 196], [255, 193, 69], z / 3), Math.min(1, Math.max(.08, level)));
        if (t >= 3 && t < 3.6) color = mix(color, [255, 255, 255], .7 * (1 - (t - 3) / .6));
      }
      if (effect === 'Lightning') color = mix([40, 36, 92], [214, 226, 255], bolt[z]);
      if (over > 0) { // fast colours with a bright surge running end to end
        const surge = Math.abs(((time * 3.2) % 8) - 4) - .5;
        color = mix(cycle(time * 1.8 - spot * 1.2), [255, 255, 255], .75 * Math.exp(-((spot - surge) ** 2) * 1.6));
      }
      box.style.setProperty('--z' + z, `rgb(${mix(color, [255, 255, 255], flash[z] * .55).map(Math.round).join(' ')})`);
    });
  };
  const hit = code => {
    const found = keys[code];
    if (!found) return;
    const { key, zone } = found;
    key.classList.add('down');
    setTimeout(() => key.classList.remove('down'), 160);
    waves.push({ from: spots[zone], age: 0 });
    heat[zone] = Math.min(1, heat[zone] + .16);
    if (effect === 'Lightning') bolt[zone] = 1;
    else if (effect !== 'Ripple' && effect !== 'Heat') flash[zone] = 1;
    start();
  };

  const busy = () => over > 0 || waves.length || flash.some(f => f > 0) || heat.some(h => h > 0) || bolt.some(b => b > 0);
  const loop = now => {
    frame = 0;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (!calm.matches) time += dt;
    if (over > 0 && (over -= dt) <= 0) overdrive(0);
    waves = waves.filter(w => (w.age += dt) < 1.25);
    flash = flash.map(f => Math.max(0, f - dt * 3));
    heat = heat.map(h => Math.max(0, h - dt * .14));
    bolt = bolt.map(b => Math.max(0, b - dt * 1.8));
    // A strike hits one zone and spills into the next, at most about once a second.
    if (effect === 'Lightning' && !calm.matches && (strike -= dt) < 0) {
      strike = 1 + Math.random() * 1.4;
      const z = Math.floor(Math.random() * 4);
      bolt[z] = 1;
      bolt[z ? z - 1 : 1] = Math.max(bolt[z ? z - 1 : 1], .45);
    }
    // Ripple and Heat need typing, so the board types by itself until someone does.
    if (!calm.matches && (effect === 'Ripple' || effect === 'Heat') && now / 1000 - used > 3 && (auto -= dt) < 0) {
      auto = effect === 'Heat' ? .16 : .6;
      const codes = Object.keys(keys);
      hit(codes[Math.floor(Math.random() * codes.length)]);
    }
    paint();
    start();
  };
  const start = () => {
    if (frame || !visible || document.hidden || (calm.matches && !busy())) return;
    frame = requestAnimationFrame(loop);
  };

  const spell = code => {
    typed = (typed + (code.startsWith('Key') ? code[3] : ' ')).slice(-7);
    if (typed === 'NYXCORE') { typed = ''; overdrive(10); }
  };
  const press = code => { used = performance.now() / 1000; last = Math.max(last, performance.now() - 16); hit(code); spell(code); };
  box.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' && e.target.dataset.code) press(e.target.dataset.code); });
  box.addEventListener('click', e => { if (e.pointerType === 'touch' && e.target.dataset.code) press(e.target.dataset.code); });
  addEventListener('keydown', e => { if (visible && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) press(e.code); });
  board.querySelectorAll('.effects button').forEach(button => button.addEventListener('click', () => {
    board.querySelectorAll('.effects button').forEach(b => b.setAttribute('aria-pressed', b === button));
    effect = button.textContent;
    if (over > 0) overdrive(0);
    waves = []; flash.fill(0); heat.fill(0); bolt.fill(0); strike = .3; time = 0; auto = 0; used = -9;
    paint();
    start();
  }));
  const wake = () => { last = performance.now(); start(); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }, { threshold: .4 }).observe(box);
  document.addEventListener('visibilitychange', wake);
  paint();
}
