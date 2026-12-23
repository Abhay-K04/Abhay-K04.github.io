// Easter eggs. Five quick clicks on the name start breach mode: the page's text turns to code,
// then a scan catches it and the page comes back. It is all drawn on top, so the page itself never changes.
// Any click, key or scroll skips it. The other secret lives in keyboard.js.
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const name = document.querySelector('.name');
  let clicks = [], running = false;

  // Every visible line of text: where it sits and how big it is.
  const readLines = () => {
    const lines = [], range = document.createRange();
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode()) && lines.length < 500;) {
      if (!node.nodeValue.trim() || node.parentElement.closest('script, style, [hidden], .breach')) continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.width > 4 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) lines.push({ x: r.left, y: r.top + r.height / 2, w: r.width, size: Math.min(r.height * .72, 52), born: Math.random() * 900 });
      }
    }
    return lines;
  };

  const breach = () => {
    running = true;
    scrollTo({ top: scrollY, behavior: 'instant' }); // stop any scroll in progress
    const box = document.createElement('div'), note = document.createElement('p');
    box.className = 'breach';
    note.setAttribute('role', 'status');
    box.append(note);
    document.body.append(box);
    const say = (title, text, caught) => {
      note.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), text);
      note.classList.toggle('caught', caught);
    };

    let over = false, timer = 0;
    const skips = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
    const stop = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      box.remove();
      skips.forEach(e => removeEventListener(e, stop));
      removeEventListener('resize', turned);
      running = false;
    };
    const wide = innerWidth, turned = () => { if (innerWidth !== wide) stop(); }; // a phone's address bar only changes the height
    skips.forEach(e => addEventListener(e, stop, { passive: true }));
    addEventListener('resize', turned);

    const HOLD = 2300, SWEEP = 1500, END = 6400;
    timer = setTimeout(stop, END + 600); // always ends, even if drawing stalls
    if (calm.matches) return say('Intruder caught.', 'You found breach mode. Nothing slips through here.', true);

    const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    canvas.setAttribute('aria-hidden', 'true');
    box.prepend(canvas);
    const W = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1), lines = readLines();
    canvas.width = W * d;
    canvas.height = H * d;
    const chars = '01<>/{}[]=+*#;:$&ABHKY';
    const scramble = n => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    for (const line of lines) line.text = scramble(Math.max(1, Math.round(line.w / (line.size * .6))));
    say('Intruder detected.', 'Someone clicked my name five times.', false);

    let start = 0, changed = 0, caught = false;
    const frame = now => {
      if (over) return;
      start ||= now;
      const t = now - start, line = (t - HOLD) / SWEEP * (W + 40) - 20;
      if (t >= END) return stop();
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, W, H);
      if (line < W + 20) {
        const from = Math.max(0, line);
        g.save();
        g.beginPath(); g.rect(from, 0, W - from, H); g.clip();
        g.globalAlpha = Math.min(1, t / 700);
        g.fillStyle = '#150b1c';
        g.fillRect(0, 0, W, H);
        g.textBaseline = 'middle';
        const swap = now - changed > 90;
        if (swap) changed = now;
        for (const l of lines) {
          if (swap && Math.random() < .35) l.text = scramble(l.text.length);
          const bad = t > l.born;
          g.globalAlpha = Math.min(1, t / 700) * (bad ? .95 : .45);
          g.fillStyle = bad ? '#ff4f6d' : '#c2adcb';
          g.font = `600 ${l.size}px Consolas, Menlo, monospace`;
          g.fillText(l.text, l.x, l.y, l.w);
        }
        g.restore();
        if (line > 0) {
          const glow = g.createLinearGradient(line - 90, 0, line, 0);
          glow.addColorStop(0, 'rgb(255 107 157 / 0)');
          glow.addColorStop(1, 'rgb(255 107 157 / .38)');
          g.fillStyle = glow;
          g.fillRect(line - 90, 0, 90, H);
          g.fillStyle = '#ffd0e0';
          g.fillRect(line - 1, 0, 2, H);
        }
      } else if (!caught) {
        caught = true;
        say('Caught.', 'Nothing slips through here. Nice find, though.', true);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  name.addEventListener('click', e => {
    const now = performance.now();
    clicks = [...clicks.filter(t => now - t < 2500), now];
    if (clicks.length > 1) e.preventDefault(); // only the first click travels to the top
    if (clicks.length < 5 || running) return;
    clicks = [];
    breach();
  });

  console.log('%cLooking for what slips through? So am I.', 'font: 700 18px monospace; color: #ff6b9d');
  console.log('%cTwo things are hidden on this page.\n1. My name does not like being poked. Five times is too many.\n2. The keyboard demo knows its own name. Type it.', 'font: 14px/1.6 monospace');
}
