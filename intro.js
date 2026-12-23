// Opening animation. The screen fills with scrambled code, a scan wipes the noise away,
// and only the name slips through. Then it flies into the logo and the page appears.
// Plays once per visit. Any click, key, scroll or tap skips it. Add ?intro to the address to replay it.
{
  const root = document.documentElement;
  const finish = () => {
    root.classList.remove('intro', 'playing');
    dispatchEvent(new Event('introdone'));
  };

  const play = () => {
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    canvas.className = 'opening';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);

    const W = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1);
    canvas.width = W * d;
    canvas.height = H * d;
    const cw = Math.max(4.6, Math.min(14, W / 110)), ch = cw * 1.5;
    const cols = Math.ceil(W / cw), rows = Math.ceil(H / ch);

    // Draw every character once per colour, then stamp copies. Much faster than drawing text.
    const chars = '01<>/{}[]=+*#;:$&ABHKY', tints = ['#5d3f72', '#ff4f6d', '#ffc145'];
    const sheet = document.createElement('canvas'), s = sheet.getContext('2d');
    const sw = Math.ceil(cw * d), sh = Math.ceil(ch * d);
    sheet.width = sw * chars.length;
    sheet.height = sh * tints.length;
    s.textAlign = 'center';
    s.textBaseline = 'middle';
    s.font = `700 ${cw * 1.45 * d}px Consolas, Menlo, monospace`;
    tints.forEach((color, y) => {
      s.fillStyle = color;
      [...chars].forEach((c, x) => s.fillText(c, (x + .5) * sw, (y + .5) * sh));
    });

    // Find which cells make up the name.
    const m = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    m.canvas.width = cols * 4;
    m.canvas.height = rows * 6;
    m.font = '900 100px "Arial Black", Arial, sans-serif';
    const size = Math.min(100 * cols * 4 * .84 / m.measureText('ABHAY K').width, rows * 6 * .5);
    m.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
    m.textAlign = 'center';
    m.textBaseline = 'middle';
    m.fillText('ABHAY K', cols * 2, rows * 3);
    const ink = m.getImageData(0, 0, cols * 4, rows * 6).data;

    const cells = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      cells.push({
        x: x * cw, y: y * ch,
        name: ink[((y * 6 + 3) * cols * 4 + x * 4 + 2) * 4 + 3] > 110,
        threat: Math.random() < .05,
        born: Math.random() * 550,
        wait: Math.random() * 260,
        c: Math.floor(Math.random() * chars.length),
      });
    }

    const logo = document.querySelector('.name').getBoundingClientRect();
    const named = cells.filter(c => c.name);
    const left = Math.min(...named.map(c => c.x)), right = Math.max(...named.map(c => c.x));
    const top = Math.min(...named.map(c => c.y)), bottom = Math.max(...named.map(c => c.y));
    const SCAN = 600, SWEEP = 1100, FLY = 2300, END = 3000;
    const stamp = (c, tint, x, y, k = 1) => g.drawImage(sheet, c.c * sw, tint * sh, sw, sh, x, y, cw * k, ch * k);

    let start = 0, over = false;
    const stop = () => {
      if (over) return;
      over = true;
      canvas.remove();
      skips.forEach(e => removeEventListener(e, stop));
      finish();
    };
    const skips = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
    skips.forEach(e => addEventListener(e, stop, { passive: true }));

    const frame = now => {
      if (over) return;
      start ||= now;
      const t = now - start;
      if (t >= END) return stop();
      const fly = Math.max(0, (t - FLY) / (END - FLY)), ease = fly * fly * (3 - 2 * fly);
      const line = (t - SCAN) / SWEEP * (W + 60) - 30;

      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, W, H);
      g.globalAlpha = 1 - ease;
      g.fillStyle = '#150b1c';
      g.fillRect(0, 0, W, H);

      for (const c of cells) {
        if (t < c.born) continue;
        const passed = t > SCAN && c.x < line;
        if (Math.random() < (passed ? .02 : .06)) c.c = Math.floor(Math.random() * chars.length);
        if (c.name && passed) {
          const k = 1 - ease * (1 - logo.width / (right - left + cw));
          const tx = logo.left + (c.x - left) * logo.width / (right - left + cw);
          const ty = logo.top + logo.height / 2 + (c.y - (top + bottom) / 2) * logo.width / (right - left + cw);
          g.globalAlpha = fly > .8 ? (1 - fly) * 5 : 1;
          stamp(c, 2, c.x + (tx - c.x) * ease, c.y + (ty - c.y) * ease, k);
        } else if (!passed) {
          g.globalAlpha = Math.min(1, (t - c.born) / 200);
          stamp(c, 0, c.x, c.y);
        } else {
          // Noise behind the scan: threats flash red and drop, the rest fades out.
          const age = t - SCAN - (c.x + 30) / (W + 60) * SWEEP, life = c.threat ? 620 : 120 + c.wait;
          if (age > life) continue;
          g.globalAlpha = 1 - age / life;
          stamp(c, c.threat ? 1 : 0, c.x, c.y + (c.threat ? (age / 60) ** 2 : 0));
        }
      }
      if (t > SCAN && line < W + 30) {
        const glow = g.createLinearGradient(line - 90, 0, line, 0);
        glow.addColorStop(0, 'rgb(255 107 157 / 0)');
        glow.addColorStop(1, 'rgb(255 107 157 / .38)');
        g.globalAlpha = 1;
        g.fillStyle = glow;
        g.fillRect(line - 90, 0, 90, H);
        g.fillStyle = '#ffd0e0';
        g.fillRect(line - 1, 0, 2, H);
      }
      requestAnimationFrame(frame);
    };
    root.classList.add('playing'); // the canvas now covers the page
    requestAnimationFrame(frame);
  };

  if (root.classList.contains('intro')) {
    try { sessionStorage.setItem('intro', '1'); } catch {}
    try { play(); } catch { document.querySelector('.opening')?.remove(); finish(); }
  }
}
