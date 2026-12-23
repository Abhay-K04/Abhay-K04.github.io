// Fills in the latest GitHub and Credly numbers and any new projects from data.json,
// which GitHub refreshes every six hours. If it can't load, the page keeps its built-in numbers.
fetch('data.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject()).then(data => {
  const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text ?? '' });

  document.querySelectorAll('[data-live]').forEach(el => {
    const value = data.stats[el.dataset.live];
    if (!Number.isFinite(value)) return;
    if (el.dataset.count) el.dataset.count = value;
    el.textContent = value;
  });

  if (data.days?.length) {
    const cells = data.days.map(([, level], i) => {
      const cell = make('i');
      cell.dataset.l = level;
      cell.style.setProperty('--i', Math.floor(i / 7) + i % 7);
      return cell;
    });
    const month = d => new Date(d + 'T00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const span = `GitHub activity, ${month(data.days[0][0])} to ${month(data.days.at(-1)[0])}`;
    const grid = document.querySelector('.cells');
    grid.replaceChildren(...cells);
    grid.setAttribute('aria-label', span);
    document.querySelector('.heat figcaption').textContent =
      `${span}. Updated ${new Date(data.updated).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`;
  }

  if (data.projects?.length) {
    const box = document.getElementById('fresh');
    box.querySelector('ul').replaceChildren(...data.projects.map(p => {
      const link = make('a'), item = make('li');
      link.href = 'https://github.com/' + p.repo;
      link.append(make('b', p.name), make('p', p.about), make('span', [p.language, p.year].filter(Boolean).join(', ')));
      item.append(link);
      return item;
    }));
    box.hidden = false;
  }
}).catch(() => {});
