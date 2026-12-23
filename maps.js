// HavaMana maps. A scan line keeps sweeping both maps, and each pass reveals the next place.
// The pictures are the project's real rainfall results. Places are set in pixels on those pictures,
// worked out from the figure's latitude and longitude grid (about 92 pixels per degree).
{
  const figure = document.getElementById('maps'), bar = figure.querySelector('figcaption');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const places = [
    { name: 'Karnataka' },
    { name: 'Mangaluru', x: 74, y: 508 },
    { name: 'Hubballi', x: 99, y: 283 },
    { name: 'Bengaluru', x: 326, y: 503 },
  ];
  const SWEEP = 2.4, HOLD = 1.4, ZOOM = 2.3;
  const maps = [...figure.querySelectorAll('img')].map(img => ({ img, canvas: document.createElement('canvas') }));
  let now = 0, next = 0, time = SWEEP, visible = false, frame = 0, last = 0;

  const view = (map, place, W, H) => {
    const { g, img } = map, iw = img.naturalWidth, ih = img.naturalHeight, fit = Math.min(W / iw, H / ih);
    const k = place.x ? fit * ZOOM : fit;
    // Keep the zoomed map filling its frame where it can.
    const along = (size, full, at) => full <= size ? (size - full) / 2 : Math.min(0, Math.max(size - full, size / 2 - at));
    const x = along(W, iw * k, (place.x ?? 0) * k), y = along(H, ih * k, (place.y ?? 0) * k);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = k < 1;
    g.drawImage(img, x, y, iw * k, ih * k);
    if (!place.x) return;
    const px = x + place.x * k, py = y + place.y * k;
    g.strokeStyle = '#fff';
    g.lineWidth = 7;
    g.beginPath(); g.arc(px, py, 9, 0, 7); g.stroke();
    g.strokeStyle = '#d6246e';
    g.lineWidth = 3;
    g.beginPath(); g.arc(px, py, 9, 0, 7); g.stroke();
  };
  const draw = () => {
    for (const map of maps) {
      const { canvas, g } = map, W = canvas.clientWidth, H = canvas.clientHeight, d = Math.min(2, devicePixelRatio || 1);
      if (!W) continue;
      if (canvas.width !== Math.round(W * d) || canvas.height !== Math.round(H * d)) { canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); }
      g.setTransform(d, 0, 0, d, 0, 0);
      view(map, places[now], W, H);
      if (time >= SWEEP) continue;
      const line = W * time / SWEEP;
      g.save();
      g.beginPath(); g.rect(0, 0, line, H); g.clip();
      view(map, places[next], W, H);
      g.restore();
      g.fillStyle = 'rgb(214 36 110 / .14)';
      g.fillRect(Math.max(0, line - 26), 0, Math.min(26, line), H);
      g.fillStyle = '#d6246e';
      g.fillRect(line - 1.5, 0, 3, H);
    }
  };
  const mark = i => bar.querySelectorAll('button').forEach((b, n) => b.setAttribute('aria-pressed', n === i));
  const go = i => { if (time < SWEEP) now = next; next = i; time = 0; mark(i); };

  const loop = t => {
    frame = 0;
    time += Math.min(.05, (t - last) / 1000);
    last = t;
    if (time >= SWEEP) now = next;
    if (time >= SWEEP + HOLD) go((now + 1) % places.length);
    draw();
    start();
  };
  const start = () => { if (!frame && visible && !document.hidden && !calm.matches) { frame = requestAnimationFrame(loop); } };
  const wake = () => { last = performance.now(); start(); };

  Promise.all(maps.map(m => m.img.decode())).then(() => {
    for (const map of maps) {
      map.g = map.canvas.getContext('2d');
      map.canvas.setAttribute('aria-hidden', 'true');
      map.img.after(map.canvas);
    }
    places.forEach((place, i) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: place.name });
      button.addEventListener('click', () => {
        go(i);
        if (calm.matches) { now = i; time = SWEEP; draw(); } // no motion: just show the place
        wake();
      });
      bar.append(button);
    });
    bar.hidden = false;
    mark(0);
    figure.classList.add('live');
    new ResizeObserver(draw).observe(figure);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(figure);
    document.addEventListener('visibilitychange', wake);
    calm.addEventListener('change', wake);
    draw();
  }).catch(() => {}); // the plain pictures stay if anything fails
}
