// One animation per section. Each starts when its section scrolls into view.
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const all = (s, el = document) => [...el.querySelectorAll(s)];

  // Runs draw(progress) with progress going from 0 to 1.
  const run = (ms, draw) => {
    const start = performance.now();
    const tick = now => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      draw(t);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const count = box => all('[data-count]', box).forEach(el => {
    run(1400, t => {
      const end = +el.dataset.count, places = end < 1 ? 2 : 0; // read each time: live.js may update it
      el.textContent = (end * (1 - (1 - t) ** 3)).toFixed(places);
    });
  });

  // Skills: scrambled characters settle into words from left to right.
  const decode = box => all('dd span', box).forEach((el, n) => {
    const word = el.textContent, marks = '01<>/#{}[]=+*';
    el.style.width = el.getBoundingClientRect().width + 'px'; // keep the row still
    run(700 + n * 60, t => {
      const done = Math.floor(word.length * t);
      el.textContent = word.slice(0, done) + [...word.slice(done)].map(c => c === ' ' ? ' ' : marks[Math.floor(Math.random() * marks.length)]).join('');
      if (t === 1) el.style.width = '';
    });
  });

  // PC Builder: the picture is put together from pieces.
  const cols = 6, lines = 4;
  const prepare = box => {
    const frame = box.querySelector('.tiles');
    for (let i = 0; i < cols * lines; i++) {
      const x = i % cols, y = Math.floor(i / cols), b = document.createElement('b');
      b.style.cssText = `left:${x * 100 / cols}%;top:${y * 100 / lines}%;width:${100 / cols + .1}%;height:${100 / lines + .1}%;background-size:${cols * 100}% ${lines * 100}%;background-position:${x * 100 / (cols - 1)}% ${y * 100 / (lines - 1)}%;opacity:0`;
      frame.append(b);
    }
    frame.classList.add('ready');
  };
  const build = box => {
    const frame = box.querySelector('.tiles');
    const moves = all('b', frame).map((b, i) => b.animate([
      { opacity: 0, transform: `translate(${(Math.random() - .5) * 260}px, ${-80 - Math.random() * 160}px) rotate(${(Math.random() - .5) * 70}deg)` },
      { opacity: 1, transform: 'none' },
    ], { duration: 650, delay: (cols * lines - i) * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }).finished);
    Promise.allSettled(moves).then(() => { frame.classList.remove('ready'); all('b', frame).forEach(b => b.remove()); });
  };

  // Contact: the packet that slipped through arrives at my inbox.
  const send = box => box.querySelector('.wire i').animate([{ right: '100%' }, { right: 0 }], { duration: 1200, easing: 'cubic-bezier(.5,0,.3,1)' });

  const extra = { bars: count, count, decode, build, send };
  const boxes = all('[data-a]');
  if (!calm) {
    boxes.filter(b => b.dataset.a === 'build').forEach(prepare);
    const seen = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      seen.unobserve(target);
      target.classList.add('in');
      extra[target.dataset.a]?.(target);
    }), { threshold: .15, rootMargin: '0px 0px -8% 0px' });
    const watch = () => boxes.forEach(b => seen.observe(b));
    if (document.documentElement.classList.contains('intro')) addEventListener('introdone', watch, { once: true });
    else watch();

    // About: words light up as you scroll past them.
    const text = document.getElementById('words');
    text.innerHTML = text.textContent.split(' ').map(w => `<span>${w}</span>`).join(' ');
    const words = all('span', text);
    const light = () => {
      const r = text.getBoundingClientRect(), part = (innerHeight * .88 - r.top) / (r.height + innerHeight * .25);
      words.forEach((w, i) => { w.style.opacity = i / words.length < part ? 1 : .22; });
    };
    addEventListener('scroll', light, { passive: true });
    addEventListener('resize', light);
    light();
  }
}
