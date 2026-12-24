/* Task gallery: cards, group filter, large player and task catalog. Content is in gallery-data.js. */
(function () {
  'use strict';
  var data = window.GALLERY, host = document.getElementById('gallery-grid');
  if (!data || !host) return;
  var LOCAL = 'assets/media/';

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (attrs[k] !== false) n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function folder(s) { return s && s.slice(-1) !== '/' ? s + '/' : s; }
  function at(base, path) { return /^https?:/.test(path) ? path : folder(base) + path; }

  /* ---------- one address for every video on the page ---------- */
  if (folder(data.mediaBase) !== LOCAL) {
    [['video[src^="' + LOCAL + '"]', 'src'], ['[data-src^="' + LOCAL + '"]', 'data-src']].forEach(function (pair) {
      Array.prototype.forEach.call(document.querySelectorAll(pair[0]), function (n) {
        n.setAttribute(pair[1], at(data.mediaBase, n.getAttribute(pair[1]).slice(LOCAL.length)));
      });
    });
  }

  /* ---------- cards ---------- */
  var hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cards = data.clips.map(function (c) {
    var shot = el('button', { type: 'button', 'class': 'g-shot', 'aria-label': 'Play ' + c.title }, [
      el('img', { src: at('assets/img/gallery/', c.poster), width: c.size[0], height: c.size[1], alt: '', loading: 'lazy', decoding: 'async' }),
      el('span', { 'class': 'g-play', 'aria-hidden': 'true', text: '▶' }),
      el('span', { 'class': 'g-time', text: c.length })
    ]);
    shot.addEventListener('click', function () { open(c); });
    if (hover && c.preview) preview(shot, c);
    return el('article', { 'class': 'g-card' }, [shot, el('div', { 'class': 'g-meta' }, [
      el('h3', { text: c.title }),
      el('p', { 'class': 'g-tags' }, [
        c.result && el('span', { 'class': c.group === 'fail' ? 'no' : 'yes', text: c.result }),
        el('span', { text: c.tag }), el('span', { text: c.speed })
      ]),
      el('p', { text: c.text })
    ])]);
  });

  /* A short simulation clip plays inside its card while the mouse rests on it. */
  function preview(shot, c) {
    var v = null, wait = 0;
    shot.addEventListener('mouseenter', function () {
      wait = setTimeout(function () {
        v = el('video', { src: at(data.mediaBase, c.src), playsinline: true, loop: true });
        v.muted = true;
        v.addEventListener('playing', function () { shot.classList.add('live'); });
        shot.appendChild(v);
        var p = v.play();
        if (p) p.catch(function () { /* the poster stays */ });
      }, 160);
    });
    shot.addEventListener('mouseleave', leave);
    shot.addEventListener('click', leave);
    function leave() {
      clearTimeout(wait);
      shot.classList.remove('live');
      if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); v = null; }
    }
  }

  /* ---------- filter ---------- */
  var bar = document.getElementById('gallery-filters'), shown = [];
  function inGroup(c, g) { return g === 'top' ? !!c.top : c.group === g; }
  function show(g) {
    shown = data.clips.filter(function (c) { return inGroup(c, g); });
    if (g === 'top') shown.sort(function (a, b) { return a.top - b.top; });
    while (host.firstChild) host.removeChild(host.firstChild);
    shown.forEach(function (c) { host.appendChild(cards[data.clips.indexOf(c)]); });
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-group') === g)); });
  }
  var buttons = data.groups.filter(function (g) {
    return data.clips.some(function (c) { return inGroup(c, g[0]); });
  }).map(function (g) {
    var n = data.clips.filter(function (c) { return inGroup(c, g[0]); }).length;
    var b = el('button', { type: 'button', 'data-group': g[0], text: g[1] + ' ' }, [el('span', { text: String(n) })]);
    b.addEventListener('click', function () { show(g[0]); });
    bar.appendChild(b);
    return b;
  });
  show(data.groups[0][0]);

  /* ---------- large player ---------- */
  var box = document.getElementById('player');
  var part = function (name) { return box.querySelector('.p-' + name); };
  var film = part('film'), current = null;
  function line(name, value) { var n = part(name); n.textContent = value || ''; n.hidden = !value; }
  function load(c) {
    current = c;
    box.scrollTop = 0;
    var record = c.group === 'real' && document.getElementById(c.id);
    var panel = part('record');
    panel.replaceChildren();
    panel.hidden = !record;
    if (record) {
      record.querySelectorAll('details').forEach(function (item) {
        var copy = item.cloneNode(true);
        copy.open = false;
        panel.appendChild(copy);
      });
    }
    box.querySelector('.base-rate').textContent = c.speed;
    line('title', c.title);
    line('info', [c.tag, c.result, c.goals].filter(Boolean).join(' · '));
    line('task', c.task && 'Instruction: ' + c.task);
    line('note', c.note);
    line('views', c.views || 'Left: left wrist above right wrist. Right: head camera.');
    line('error', '');
    var link = part('full');
    link.hidden = !(c.full && data.fullEpisodes);
    if (!link.hidden) link.href = at(data.fullEpisodes, c.full);
    film.width = c.size[0];
    film.height = c.size[1];
    film.poster = at('assets/img/gallery/', c.poster);
    R1Playback.select(film, c.group === "real" ? c.id : null);
    film.src = at(data.mediaBase, c.src);
    var p = film.play();
    if (p) p.catch(function () { /* the controls remain */ });
  }
  function open(c) {
    if (!box.showModal) { window.open(at(data.mediaBase, c.src), '_blank'); return; }
    box.showModal();
    load(c);
  }
  function step(d) { load(shown[(shown.indexOf(current) + d + shown.length) % shown.length]); }
  film.addEventListener('error', function () {
    if (film.getAttribute('src') && (!current || current.group !== 'real')) line('error', 'This video could not be loaded.');
  });
  part('prev').addEventListener('click', function () { step(-1); });
  part('next').addEventListener('click', function () { step(1); });
  part('close').addEventListener('click', function () { box.close(); });
  box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  box.addEventListener('close', function () { R1Playback.select(film, null); film.pause(); film.removeAttribute('src'); film.load(); });

  /* ---------- catalog ---------- */
  var rows = document.getElementById('catalog-rows');
  data.catalog.forEach(function (t) {
    var runs = [301, 306, 308].map(function (inst, i) {
      var ok = t[2].charAt(i) === '1';
      var mark = el('span', { 'class': ok ? 'yes' : 'no', text: ok ? 'Success' : 'Not completed' });
      if (data.fullEpisodes) {
        var a = el('a', { href: at(data.fullEpisodes, inst + '/' + inst + '-' + t[0] + '.mp4'), target: '_blank', rel: 'noopener' });
        a.appendChild(mark);
        mark = a;
      }
      return el('td', {}, [mark]);
    });
    rows.appendChild(el('tr', {}, [el('th', { scope: 'row' }, [el('b', { text: t[0] }), el('span', { text: t[1] })])].concat(runs)));
  });
})();
