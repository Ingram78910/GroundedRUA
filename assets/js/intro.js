/* Opening animation (about 5.5 s). A wheeled two-arm robot carries a cup and a plant through a home, along the
   run of actions drawn in the hero. The cup slips; the robot stops, looks and picks up only the cup while its
   other arm keeps hold of the plant. The title rises letter by letter as it drives off, and the title and path
   then settle into their places in the hero. Drawn entirely with canvas, no image files.

   The head script opts into automatic playback on a top-level visit. After the handoff,
   native scrolling above the hero scrubs the same scene in either direction.
   ?intro=0 and reduced motion disable the scroll range as well as autoplay.
   SPEED changes the pace; T holds the scene times in milliseconds. */
(function () {
  'use strict';
  var root = document.documentElement;
  var autoplay = root.classList.contains('intro');
  var choice = /[?&]intro=([01])/.exec(location.search);
  if (choice ? choice[1] === '0' : matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var motif = document.querySelector('.motif'), mark = document.querySelector('.mark');
  var canvas = document.createElement('canvas'), ctx = canvas.getContext && canvas.getContext('2d');
  var hero = document.querySelector('.hero');
  if (!motif || !mark || !ctx || !hero) { root.classList.remove('intro'); return; }

  var SPEED = 1;
  var T = { go: 0, slip: 1420, stop: 1820, look: 1900, reach: 2260, grip: 2720, lift: 2820, carry: 3260, end: 4380,
    dock: 4560, reveal: 5000, done: 5500 };
  var STOP = 0.44, SKIP = 350;

  /* ---------- elements ---------- */
  function make(tag, cls) { var e = document.createElement(tag); e.className = cls; return e; }
  var box = make('div', 'intro-screen'), ground = make('div', 'intro-bg');
  var title = make('div', 'mark intro-mark'), skip = make('button', 'intro-skip');
  canvas.setAttribute('aria-hidden', 'true');
  title.setAttribute('aria-hidden', 'true');
  // Inline letters keep the kerning of the heading they hand over to.
  title.innerHTML = mark.innerHTML;
  var letters = [];
  (function split(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType !== 3) { split(n); return; }
      n.textContent.split('').forEach(function (c) {
        var e = make('span', 'l'); e.textContent = c; letters.push(e); node.insertBefore(e, n);
      });
      node.removeChild(n);
    });
  })(title);
  title.style.opacity = '0';
  skip.type = 'button'; skip.textContent = 'Skip';
  [ground, canvas, title, skip].forEach(function (e) { box.appendChild(e); });
  // Give the opening real scroll space, including for touch, Home and the scrollbar.
  // Start at the hero for normal reading. The first play runs over that position.
  var range = 960, firstPose = 900;
  var space = make('div', 'intro-range');
  space.setAttribute('aria-hidden', 'true');
  space.style.height = range + 'px';
  hero.parentNode.insertBefore(space, hero);
  function toHero() { window.scrollTo({ top: range, behavior: 'instant' }); }
  if (window.scrollY < 1) toHero();

  /* ---------- drawing data: the same points as the hero path ---------- */
  function num(e, k) { return parseFloat(e.getAttribute(k)); }
  function dots(sel) { return Array.prototype.map.call(motif.querySelectorAll(sel), function (e) { return { x: num(e, 'cx'), y: num(e, 'cy') }; }); }
  var missed = dots('.m'), points = dots('.d').concat(dots('.f')).sort(function (a, b) { return a.x - b.x; });
  points.forEach(function (p) {
    missed.forEach(function (m) { if (Math.abs(m.x - p.x) < 1) p.miss = m.y - p.y; });
  });
  var css = getComputedStyle(root);
  function color(n) { return css.getPropertyValue(n).trim(); }
  function palette() {
    var light = root.dataset.theme === 'light';
    return { line: color('--line'), faint: color('--faint'), acc: color('--acc'), orange: color('--orange'), teal: color('--teal'), bg: color('--bg'),
      shell: light ? '#FFFFFF' : '#EAF0F8', shade: light ? '#CFDCEB' : '#9DB0C8', edge: light ? '#9DB2CB' : '#71869F',
      far: light ? '#DCE6F1' : '#A7B8CD', farShade: light ? '#B4C5D9' : '#75899F', dark: light ? '#1B2C46' : '#0A1019', steel: light ? '#5A708D' : '#4E627C',
      eye: '#9FD0FF', warm: '#FFB486', back: light ? '#E6EEF7' : '#152030', back2: light ? '#D9E5F2' : '#1D2B3F', shadow: light ? '20,45,85' : '0,0,0',
      lamp: light ? '#FFD287' : '#FFD9A6',
      cup: light ? '#2B78CC' : '#7DB4F5', cup2: light ? '#0F4F97' : '#4C8AD6', lost: light ? '#E0763C' : '#F5AA80', lost2: light ? '#B4501F' : '#D9804F' };
  }
  var C;

  /* ---------- helpers ---------- */
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function part(t, a, b) { return clamp((t - a) / (b - a)); }
  function ease(v) { return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
  function out(v) { return 1 - Math.pow(1 - v, 3); }
  function back(v) { return 1 + 2.7 * Math.pow(v - 1, 3) + 1.7 * Math.pow(v - 1, 2); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function disc(x, y, r, stroke, width, fill, alpha) {
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  function trace(pts) { ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); }
  function stroke(pts, c, w) { trace(pts); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); }
  function box4(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function slab(x, y, w, h, r, fill, edge) {
    box4(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 0.05; ctx.stroke(); }
  }
  function ramp(x0, y0, x1, y1, a, b) { var g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  function hex(c, a) { var n = parseInt(c.slice(1, 7), 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }

  /* ---------- layout ---------- */
  var W = 0, H = 0, u = 20, exit = 1300;
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = root.clientWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = ctx.lineJoin = 'round';
    u = Math.min(50, Math.max(25, W * 0.034), H * 0.058);
    /* the robot starts and ends outside the window; each action appears as the robot passes it */
    var V = view(0), unit = V.x(1) - V.x(0);
    enter = (-5 * u - V.x(0)) / unit; exit = (W + 6 * u - V.x(0)) / unit;
    points.forEach(function (p) {
      var a = 0, b = T.end, m, i;
      for (i = 0; i < 18; i++) { m = (a + b) / 2; if (travel(m) < p.x) a = m; else b = m; }
      p.at = b;
    });
  }
  var enter = -200;
  function travel(t) {
    if (t < T.carry) return mix(enter, 1080 * STOP, 1 - Math.pow(1 - part(t, T.go, T.stop), 1.7));
    return mix(1080 * STOP, exit, Math.pow(part(t, T.carry, T.end), 2.2));
  }

  /* path coordinates -> screen; k = 0 on the opening stage, 1 in the hero */
  function view(k) {
    var r = motif.getBoundingClientRect(), w = Math.min(W * 0.88, 1320), s = w / 1080, h = r.width / 1080;
    var sx = mix(s, h, k), sy = mix(Math.max(s, 0.55) * 1.35, h, k);
    var x0 = mix((W - w) / 2, r.left, k), y0 = mix(H * 0.72 - 55 * Math.max(s, 0.55) * 1.35, r.top, k);
    return { x: function (v) { return x0 + v * sx; }, y: function (v) { return y0 + v * sy; }, s: mix(Math.max(s, 0.75), h, k), dy: sy };
  }
  function pathY(x) {
    var a = points[0], i;
    if (x <= a.x) return a.y;
    for (i = 1; i < points.length; i++) {
      if (x <= points[i].x) return mix(points[i - 1].y, points[i].y, (x - points[i - 1].x) / (points[i].x - points[i - 1].x));
    }
    return points[points.length - 1].y;
  }
  function pathTilt(V, x) { return Math.atan((V.y(pathY(x + 24)) - V.y(pathY(x - 24))) / (V.x(48) - V.x(0))); }

  /* ---------- props; drawn in robot units with y up negative ---------- */
  function cup(lost) {
    var a = [C.cup, C.cup2], b = [C.lost, C.lost2], p = lost ? b : a;
    ctx.beginPath(); ctx.arc(-0.42, 0, 0.2, 0, Math.PI * 2); ctx.strokeStyle = p[1]; ctx.lineWidth = 0.12; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.44, -0.45); ctx.lineTo(0.44, -0.45); ctx.lineTo(0.33, 0.37); ctx.quadraticCurveTo(0.31, 0.46, 0.2, 0.46);
    ctx.lineTo(-0.2, 0.46); ctx.quadraticCurveTo(-0.31, 0.46, -0.33, 0.37); ctx.closePath();
    ctx.fillStyle = ramp(-0.44, 0, 0.44, 0, p[0], p[1]); ctx.fill();
    slab(-0.49, -0.54, 0.98, 0.15, 0.07, p[0]);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.moveTo(-0.24, -0.24); ctx.lineTo(-0.19, 0.2); ctx.stroke();
  }
  function plant(sway) {
    [[-0.55, -0.95, -0.5], [0.05, -1.35, 0.05], [0.6, -0.9, 0.55]].forEach(function (l, i) {
      var x = l[0] + sway * (1 + i * 0.25), y = l[1];
      ctx.beginPath(); ctx.moveTo(0, -0.3); 
      var mx = x * 0.45, my = (y - 0.3) / 2, nx = -(y + 0.3), n = Math.sqrt(nx * nx + x * x), ox = nx / n * 0.42, oy = x / n * 0.42;
      ctx.quadraticCurveTo(mx - ox, my - oy, x, y); ctx.quadraticCurveTo(mx + ox, my + oy, 0, -0.3); ctx.closePath();
      ctx.fillStyle = i === 1 ? C.teal : hex(C.teal, 0.78); ctx.fill();
    });
    ctx.beginPath(); ctx.moveTo(-0.42, -0.32); ctx.lineTo(0.42, -0.32); ctx.lineTo(0.3, 0.45); ctx.lineTo(-0.3, 0.45); ctx.closePath();
    ctx.fillStyle = ramp(-0.4, 0, 0.4, 0, C.shell, C.shade); ctx.fill(); ctx.strokeStyle = C.edge; ctx.lineWidth = 0.05; ctx.stroke();
    slab(-0.5, -0.42, 1, 0.2, 0.08, C.shell, C.edge);
  }

  /* ---------- robot; origin at the wheels, facing right ---------- */
  var HOLD = { x: 2.55, y: -4.05, a: -0.1 }, CARRY = { x: 2.7, y: -2.35, a: 0.05 };
  function arm(ox, oy, hand, open, near) {
    var wx = hand.x - Math.cos(hand.a) * 1.0, wy = hand.y - Math.sin(hand.a) * 1.0, L = 1.95;
    var dx = wx - ox, dy = wy - oy, d = Math.min(Math.sqrt(dx * dx + dy * dy), L * 1.99);
    var q = Math.atan2(dy, dx) + Math.acos(d / (2 * L)), ex = ox + Math.cos(q) * L, ey = oy + Math.sin(q) * L;
    var a = near ? C.shell : C.far, b = near ? C.shade : C.farShade, bone = [[ox, oy], [ex, ey], [wx, wy]];
    stroke(bone, C.edge, 0.56); stroke(bone, b, 0.47);
    ctx.save(); ctx.translate(-0.04, -0.06); stroke(bone, a, 0.32); ctx.restore();
    ctx.save(); ctx.translate(wx, wy); ctx.rotate(hand.a);
    var g = 0.44 + open * 0.24;
    slab(-0.05, -0.36, 0.34, 0.72, 0.12, C.dark);
    [-1, 1].forEach(function (s) { stroke([[0.22, s * 0.2], [0.42, s * g], [1.2, s * (g - 0.02)]], near ? C.dark : C.steel, 0.15); });
    ctx.restore();
    [[ox, oy, 0.36], [ex, ey, 0.31], [wx, wy, 0.24]].forEach(function (j) {
      ctx.beginPath(); ctx.arc(j[0], j[1], j[2], 0, Math.PI * 2); ctx.fillStyle = near ? C.dark : C.steel; ctx.fill();
      ctx.beginPath(); ctx.arc(j[0], j[1], j[2] * 0.42, 0, Math.PI * 2); ctx.fillStyle = near ? C.acc : C.far; ctx.fill();
    });
  }
  /* pose: lean, drop, roll, hand, open, gaze [x, y], mood -1 surprised .. 1 happy, blink, sway, load */
  function robot(p, load) {
    var c = Math.cos(p.lean), s = Math.sin(p.lean), hip = -1.35;
    function up(x, y) { y += p.drop - hip; return [x * c - y * s, hip + x * s + y * c]; }
    var far = up(0.3, -3.85), near = up(-0.05, -3.75);
    arm(far[0], far[1], HOLD, 0, false);
    ctx.save(); ctx.translate(HOLD.x + 0.1, HOLD.y); ctx.rotate(-p.tilt); plant(p.sway); ctx.restore();

    /* wheels and base */
    [-0.98, 0.98].forEach(function (x) {
      ctx.save(); ctx.translate(x, -0.46); ctx.rotate(p.roll);
      ctx.beginPath(); ctx.arc(0, 0, 0.46, 0, Math.PI * 2); ctx.fillStyle = C.dark; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, 0.25, 0, Math.PI * 2); ctx.fillStyle = C.shade; ctx.fill();
      [0, 1, 2].forEach(function (k) { var a = k * Math.PI / 3; stroke([[-Math.cos(a) * 0.2, -Math.sin(a) * 0.2], [Math.cos(a) * 0.2, Math.sin(a) * 0.2]], C.steel, 0.06); });
      ctx.restore();
    });
    slab(-1.62, -1.42, 3.24, 0.86, 0.36, ramp(0, -1.42, 0, -0.56, C.shell, C.shade), C.edge);
    slab(-1.3, -0.86, 2.6, 0.13, 0.06, C.steel);
    slab(1.18, -1.2, 0.26, 0.17, 0.08, C.acc);

    ctx.save(); ctx.translate(0, hip); ctx.rotate(p.lean); ctx.translate(0, -hip);
    slab(-0.36, -3.1 + p.drop, 0.72, 1.85 - p.drop, 0.12, ramp(-0.36, 0, 0.36, 0, C.steel, C.dark));
    ctx.translate(0, p.drop);
    slab(-0.2, -4.85, 0.4, 0.6, 0.1, C.steel);
    /* torso */
    slab(-0.76, -4.42, 1.52, 1.72, 0.42, ramp(-0.7, -4.4, 0.7, -2.7, C.shell, C.shade), C.edge);
    slab(0.34, -4.02, 0.2, 0.62, 0.1, C.acc);
    /* head follows the gaze */
    ctx.translate(0.02, -4.75); ctx.rotate(p.gaze[1] * 0.3);
    slab(-0.92, -1.32, 1.94, 1.36, 0.52, ramp(-0.6, -1.3, 0.6, 0, C.shell, C.shade), C.edge);
    ctx.beginPath(); ctx.arc(-0.62, -0.62, 0.2, 0, Math.PI * 2); ctx.fillStyle = C.acc; ctx.fill();
    slab(-0.26, -1.07, 1.24, 0.86, 0.36, C.dark);
    var glow = p.mood < 0 ? C.warm : C.eye;
    [0.16, 0.62].forEach(function (x) {
      var ex = x + p.gaze[0] * 0.08, ey = -0.64 + p.gaze[1] * 0.12;
      if (p.mood > 0.5) { ctx.beginPath(); ctx.arc(ex, ey + 0.08, 0.13, Math.PI * 1.1, Math.PI * 1.9); ctx.strokeStyle = glow; ctx.lineWidth = 0.1; ctx.stroke(); return; }
      var w = p.mood < 0 ? 0.25 : 0.19, h = (p.mood < 0 ? 0.3 : 0.36) * (1 - 0.88 * p.blink);
      slab(ex - w / 2, ey - h / 2, w, h, Math.min(w, h) / 2, glow);
    });
    ctx.restore();

    if (load) { ctx.save(); ctx.translate(p.hand.x, p.hand.y); ctx.rotate(load.turn); cup(load.lost); ctx.restore(); }
    arm(near[0], near[1], p.hand, p.open, true);
    return up(0.5, -5.35);
  }

  /* ---------- the home behind the run ---------- */
  function home(V, shift, alpha, lamp) {
    if (alpha <= 0) return;
    var base = V.y(66) + 1.2 * u, one = C.back, two = C.back2;
    function at(x, draw) { ctx.save(); ctx.translate(W / 2 + x * u - shift, base); ctx.scale(u, u); ctx.globalAlpha = alpha; draw(); ctx.restore(); }
    at(-15.5, function () { /* window */
      slab(-2.2, -9.4, 4.4, 4.7, 0.25, one); [-1, 0].forEach(function (i) { [-1, 0].forEach(function (j) { slab(0.12 + i * 2.1, -7 + 0.12 + j * 2.24, 1.86, 2, 0.12, two); }); }); });
    at(-9.4, function () { /* kitchen counter with shelf */
      slab(-3.4, -4.5, 6.8, 0.34, 0.12, two); slab(-3.2, -4.2, 6.4, 4.8, 0.1, one);
      [-1, 0, 1].forEach(function (i) { slab(-0.95 + i * 2.1, -3.8, 1.9, 2.3, 0.12, two); });
      slab(-2.9, -7.9, 5.8, 0.24, 0.1, two); slab(-2.4, -9, 0.7, 1.1, 0.12, one); slab(-1.5, -8.7, 0.7, 0.8, 0.12, one); slab(0.8, -9.3, 0.36, 1.4, 0.08, one); slab(1.3, -9.1, 0.36, 1.2, 0.08, one); slab(1.8, -9.35, 0.36, 1.45, 0.08, one); });
    at(-1.8, function () { ctx.globalAlpha = alpha * lamp; stroke([[0, -60], [0, -10.4]], two, 0.08); ctx.beginPath(); ctx.arc(0, -9.5, 1.25, Math.PI, 0); ctx.closePath(); ctx.fillStyle = two; ctx.fill();
      ctx.beginPath(); ctx.arc(0, -9.5, 0.42, 0, Math.PI); ctx.closePath(); ctx.fillStyle = C.lamp; ctx.fill();
      trace([[-1.15, -9.5], [1.15, -9.5], [5, 1], [-5, 1]]); ctx.closePath(); ctx.fillStyle = ramp(0, -9.5, 0, 0, hex(C.lamp, 0.36), hex(C.lamp, 0)); ctx.fill(); });
    at(7.4, function () { /* washer */
      slab(-2.1, -4.9, 4.2, 5.4, 0.3, one); slab(-1.75, -4.55, 3.5, 0.62, 0.16, two);
      ctx.beginPath(); ctx.arc(0, -2.1, 1.38, 0, Math.PI * 2); ctx.fillStyle = two; ctx.fill(); ctx.beginPath(); ctx.arc(0, -2.1, 0.98, 0, Math.PI * 2); ctx.fillStyle = one; ctx.fill(); });
    at(13.6, function () { /* shelf */
      slab(-2, -8.6, 4, 9.2, 0.18, one); [-8.2, -5.8, -3.4].forEach(function (y) { slab(-1.7, y, 3.4, 2, 0.1, two); });
      slab(-1.3, -7.6, 0.4, 1.4, 0.06, one); slab(-0.8, -7.9, 0.4, 1.7, 0.06, one); slab(0.4, -4.8, 0.95, 1, 0.12, one); });
    at(19.5, function () { slab(-2.6, -3.7, 5.2, 0.4, 0.15, two); slab(-2.2, -3.4, 0.4, 4, 0.1, one); slab(1.8, -3.4, 0.4, 4, 0.1, one); slab(-0.6, -4.7, 1.2, 1, 0.2, one); });
  }

  /* ---------- one frame ---------- */
  function frame(t) {
    var dock = ease(part(t, T.dock, T.done)), V = view(dock);
    var appear = out(part(t, 0, 450)), stage = appear * (1 - ease(part(t, T.end - 250, T.dock + 250)));
    ctx.clearRect(0, 0, W, H);

    var px = travel(t), rx = V.x(px), ry = V.y(pathY(px)), tilt = pathTilt(V, px);
    var speed = (travel(t + 20) - travel(t - 20)) * (V.x(1) - V.x(0)) / 40 / u;            /* robot units per ms */
    var push = ((travel(t + 60) - travel(t)) - (travel(t) - travel(t - 60))) * (V.x(1) - V.x(0)) / u;

    /* light, room, floor */
    if (stage > 0) {
      var R = Math.min(W * 0.62, 11 * u) * mix(0.8, 1, out(part(t, 0, 1100))), hx = W / 2, hy = V.y(62) - 4.4 * u, g = ctx.createRadialGradient(hx, hy, 0, hx, hy, R);
      g.addColorStop(0, hex(C.acc, 0.15)); g.addColorStop(0.55, hex(C.acc, 0.08)); g.addColorStop(1, hex(C.acc, 0));
      disc(hx, hy, R, null, 0, g, stage);
      home(V, (px - 1080 * STOP) * (V.x(1) - V.x(0)) * 0.12, stage, 1 - ease(part(t, T.carry, T.carry + 500)));
      var edge = [], i;
      for (i = -8; i <= 48; i++) edge.push([V.x(i * 27), V.y(pathY(i * 27))]);
      edge.unshift([-10, edge[0][1]]); edge.push([W + 10, edge[edge.length - 1][1]]);
      trace(edge.concat([[W + 10, H + 10], [-10, H + 10]])); ctx.closePath(); ctx.globalAlpha = Math.min(1, stage * 4); ctx.fillStyle = C.bg; ctx.fill(); ctx.globalAlpha = stage;
      var floor = ctx.createLinearGradient(0, V.y(40), 0, V.y(66) + 5 * u); floor.addColorStop(0, hex(C.acc, 0.13)); floor.addColorStop(1, hex(C.acc, 0));
      ctx.fillStyle = floor; ctx.fill();
      ctx.globalAlpha = 0.8 * stage; stroke(edge, C.line, 2);
    }

    /* path, and the part already covered */
    var line = points.map(function (p) { return [V.x(p.x), V.y(p.y)]; });
    ctx.globalAlpha = Math.max(dock, 1 - stage) * appear; stroke(line, C.line, 1.5 * mix(1.4, V.s, dock));
    var trail = points.filter(function (p) { return p.x < px; }).map(function (p) { return [V.x(p.x), V.y(p.y)]; });
    if (px > points[0].x && px < points[points.length - 1].x) trail.push([rx, ry]);
    if (trail.length > 1 && dock < 1) {
      ctx.globalAlpha = 0.16 * (1 - dock); stroke(trail, C.acc, 9);
      ctx.globalAlpha = 0.9 * (1 - dock); stroke(trail, C.acc, 2.4);
    }
    points.forEach(function (p) {
      var x = V.x(p.x), y = V.y(p.y), age = t - p.at, big = mix(1.35, 1, dock), drop, fix;
      if (age < 0) { disc(x, y, 2 * V.s, null, 0, C.faint, 0.3 * appear); return; }
      if (!p.miss) { disc(x, y, 2.6 * big * V.s * mix(2, 1, back(part(age, 0, 320))), null, 0, dock > 0.5 ? C.faint : C.acc, mix(1, 0.62, dock)); return; }
      drop = ease(part(age, 0, 240)); fix = back(part(age, 300, 640));
      disc(x, y + p.miss * V.dy * drop, 3 * big * V.s, C.orange, 1.3 * big * V.s, null, 1);
      if (age > 300) {
        ctx.globalAlpha = 0.7; stroke([[x, y + (p.miss - 5) * V.dy], [x, y + (p.miss - 5 - 9 * Math.min(1, fix)) * V.dy]], C.orange, V.s);
        disc(x, y, 3.6 * big * fix * V.s, null, 0, C.acc, 1);
      }
    });
    if (stage <= 0 || t > T.end) return;

    /* pose */
    var c = Math.cos(tilt), s = Math.sin(tilt);
    function world(a, b) { return [rx + (a * c - b * s) * u, ry + (a * s + b * c) * u]; }
    var stopX = V.x(1080 * STOP), restX = stopX + 2.75 * u, unit = V.x(1) - V.x(0);
    var rest = [restX, V.y(pathY((restX - V.x(0)) / unit)) - 0.5 * u];
    var dx = (rest[0] - rx) / u, dy = (rest[1] - ry) / u, near = { x: dx * c + dy * s, y: dy * c - dx * s, a: 1.05 };
    var down = ease(part(t, T.reach, T.grip)) * (1 - ease(part(t, T.lift, T.carry)));
    var jolt = part(t, T.slip - 90, T.slip + 380), bump = Math.sin(jolt * Math.PI * 3) * (1 - jolt) * (jolt > 0 ? 1 : 0);
    var hand = { x: mix(CARRY.x, near.x, down) - push * 0.5 * (1 - down), y: mix(CARRY.y, near.y, down) - bump * 0.22, a: mix(CARRY.a, near.a, down) };
    var held = t < T.slip || t >= T.grip;
    var open = Math.max(out(part(t, T.slip - 60, T.slip + 60)) * (1 - part(t, T.stop, T.reach)) * 0.7,
      out(part(t, T.reach, T.reach + 200)) * (1 - ease(part(t, T.grip - 130, T.grip))));
    var looking = ease(part(t, T.look, T.look + 160)) * (1 - ease(part(t, T.grip, T.lift + 120)));
    var pose = { tilt: tilt, lean: Math.max(-0.16, Math.min(0.16, push * 0.45)) + down * 0.2, drop: down * 1.0 - bump * 0.1, roll: (rx / u) / 0.46, hand: hand, open: open,
      gaze: [mix(0.3, 0.9, looking), looking], sway: Math.max(-0.4, Math.min(0.4, -push * 1.1)) + Math.sin(t / 260) * 0.04 + bump * 0.2,
      mood: t >= T.slip && t < T.look + 120 ? -1 : t >= T.lift + 120 ? 1 : 0, blink: Math.sin(part(t, 900, 1040) * Math.PI) };

    /* the cup in the air or on the floor */
    var fall = part(t, T.slip, T.stop + 60), at = null, turn = 0;
    if (!held) {
      var from = travel(T.slip), a0 = pathTilt(V, from);
      var fx = V.x(from) + u * (CARRY.x * Math.cos(a0) - CARRY.y * Math.sin(a0)), fy = V.y(pathY(from)) + u * (CARRY.x * Math.sin(a0) + CARRY.y * Math.cos(a0));
      var hop = fall > 0.62 ? Math.sin((fall - 0.62) / 0.38 * Math.PI) * 0.6 * u : 0;
      at = [mix(fx, rest[0], 1 - Math.pow(1 - fall, 1.5)), mix(fy, rest[1], Math.pow(Math.min(1, fall / 0.62), 2)) - hop]; turn = Math.PI / 2 * fall + Math.sin(fall * Math.PI) * 0.7;
    } else turn = Math.PI / 2 * down;
    var spot = at || world(hand.x, hand.y);

    /* contact shadows */
    function shade(x, y, w, a) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.13); var q = ctx.createRadialGradient(0, 0, 0, 0, 0, w);
      q.addColorStop(0, 'rgba(' + C.shadow + ',' + a + ')'); q.addColorStop(1, 'rgba(' + C.shadow + ',0)'); disc(0, 0, w, null, 0, q, stage); ctx.restore();
    }
    shade(rx, ry + 0.06 * u, 2.7 * u, 0.42);
    if (at) shade(at[0], rest[1] + 0.5 * u, u * 1.1, 0.34 * fall);

    /* speed lines on the way out */
    var rush = part(speed, 0.012, 0.035) * (t > T.carry ? 1 : 0.7);
    if (rush > 0) [[-2.2, -0.75, 1.5], [-1.5, -2.6, 1.9], [-1.4, -4.6, 1.2]].forEach(function (l) {
      var a = world(l[0], l[1]), b = world(l[0] - l[2] * (1 + rush), l[1]); ctx.globalAlpha = 0.4 * rush * stage; stroke([a, b], C.acc, 0.09 * u);
    });

    /* the look: a soft cone and a detection frame around the missing effect */
    if (looking > 0) {
      var eyeAt = world(0.75, -5.3 + pose.drop), cone = ctx.createLinearGradient(eyeAt[0], eyeAt[1], spot[0], spot[1]);
      cone.addColorStop(0, hex(C.acc, 0.34)); cone.addColorStop(1, hex(C.acc, 0.05));
      trace([eyeAt, [spot[0] - u * 0.95, spot[1] + u * 0.45], [spot[0] + u * 0.95, spot[1] + u * 0.3]]); ctx.closePath(); ctx.globalAlpha = looking * stage; ctx.fillStyle = cone; ctx.fill();
    }
    ctx.save(); ctx.translate(rx, ry); ctx.rotate(tilt); ctx.scale(u, u); ctx.globalAlpha = stage;
    if (at) { ctx.save(); ctx.scale(1 / u, 1 / u); ctx.rotate(-tilt); ctx.translate(at[0] - rx, at[1] - ry); ctx.scale(u, u); ctx.rotate(turn); cup(true); ctx.restore(); }
    robot(pose, held ? { turn: turn, lost: false } : null);
    ctx.restore();

    var lock = back(part(t, T.look + 40, T.look + 340)), off = part(t, T.lift, T.lift + 260);
    if (t > T.look + 40 && off < 1) {
      var z = u * mix(1.7, 0.92, lock) * (1 + off * 0.4), tone = t < T.grip ? C.orange : C.teal;
      ctx.globalAlpha = clamp(lock) * (1 - off) * stage;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
        var x = spot[0] + q[0] * z, y = spot[1] + q[1] * z, l = z * 0.42;
        stroke([[x - q[0] * l, y], [x, y], [x, y - q[1] * l]], tone, u * 0.1);
      });
    }
    /* impact, then the restored effect */
    var hit = part(t, mix(T.slip, T.stop + 60, 0.62), T.stop + 420), good = part(t, T.lift + 160, T.lift + 760);
    if (hit > 0 && hit < 1) {
      ctx.save(); ctx.translate(rest[0], rest[1] + 0.48 * u); ctx.scale(1, 0.24);
      disc(0, 0, u * mix(0.5, 2.6, out(hit)), C.orange, u * 0.22 * (1 - hit), null, (1 - hit) * stage); ctx.restore();
    }
    if (good > 0 && good < 1) {
      disc(spot[0], spot[1], u * mix(0.7, 2.2, out(good)), C.teal, u * 0.1 * (1 - good), null, (1 - good) * stage);
      ctx.globalAlpha = (1 - good) * stage;
      [0, 1, 2, 3, 4, 5, 6, 7].forEach(function (k) {
        var a = k * Math.PI / 4 + 0.2, r0 = u * mix(0.8, 1.9, out(good)), r1 = r0 + u * 0.4 * (1 - good);
        stroke([[spot[0] + Math.cos(a) * r0, spot[1] + Math.sin(a) * r0], [spot[0] + Math.cos(a) * r1, spot[1] + Math.sin(a) * r1]], C.teal, u * 0.1);
      });
      /* tick above the head */
      var k2 = back(part(good, 0, 0.3)), hd = world(0.1, -7.1), rr = 0.52 * u * k2;
      disc(hd[0], hd[1], rr, null, 0, C.teal, (1 - part(good, 0.75, 1)) * stage);
      stroke([[hd[0] - rr * 0.42, hd[1] + rr * 0.02], [hd[0] - rr * 0.1, hd[1] + rr * 0.34], [hd[0] + rr * 0.45, hd[1] - rr * 0.3]], C.bg, rr * 0.2);
    }
  }

  /* ---------- title: each letter rises as the robot drives past, then the word moves to its place in the hero ---------- */
  function words(t) {
    var r = mark.getBoundingClientRect(), k = ease(part(t, T.dock, T.done));
    var size = mix(W < 700 ? 1.2 : 1.45, 1, k), V = view(0), robotX = V.x(travel(t));
    title.style.left = mix((W - r.width) / 2, r.left, k) + 'px'; title.style.top = r.top + 'px'; title.style.width = r.width + 'px';
    title.style.transform = 'translateY(' + (H * 0.36 - r.top - r.height / 2) * (1 - k) + 'px) scale(' + size + ')';
    title.style.opacity = t < T.carry ? '0' : '1';
    var middles = letters.map(function (e) { return e.offsetLeft + e.offsetWidth / 2; });
    letters.forEach(function (e, i) {
      var x = W / 2 + (middles[i] - r.width / 2) * size;
      var on = Math.min(part(robotX - x, 2.3 * u, 5.4 * u), part(t, T.carry + 60 + i * 55, T.carry + 420 + i * 55));
      e.style.opacity = String(clamp(on * 1.6)); e.style.top = (1 - back(on)) * 0.55 + 'em';
    });
    ground.style.opacity = String(1 - ease(part(t, T.reveal, T.done)));
    var fadeSkip = autoplay ? T.dock : T.reveal;
    skip.style.opacity = String(1 - part(t, fadeSkip, fadeSkip + 200));
  }

  /* ---------- first play and reversible scroll ---------- */
  var now = 0, last = null, raf = 0, leaving = -1;
  function show(t) {
    if (!box.isConnected) {
      C = palette();
      resize();
      document.body.appendChild(box);
    }
    root.classList.add('intro-on');
    frame(t); words(t);
  }
  function hide() {
    root.classList.remove('intro-on');
    box.remove();
  }
  function stopClock() {
    autoplay = false;
    cancelAnimationFrame(raf);
    leaving = -1; last = null;
    box.style.opacity = '';
    box.style.pointerEvents = '';
  }
  function sync() {
    var y = window.scrollY;
    if (y < range - 0.5) {
      if (autoplay || leaving >= 0) stopClock();
      // Stop on the first visible pose rather than the blank fade-in.
      show(mix(firstPose, T.done, clamp(y / range)));
    } else if (autoplay && y > range + 0.5) {
      skipIntro();
    } else if (!autoplay && leaving < 0 && box.isConnected) {
      hide();
    }
  }
  function skipIntro() {
    if (!box.isConnected || leaving >= 0) return;
    stopClock();
    if (window.scrollY < range) toHero();
    root.classList.remove('intro-on');
    box.style.pointerEvents = 'none';
    leaving = 0;
    raf = requestAnimationFrame(tick);
  }
  function tick(stamp) {
    var step = last === null ? 0 : Math.min(50, stamp - last);
    last = stamp;
    if (leaving >= 0) {
      leaving += step;
      box.style.opacity = String(1 - part(leaving, 0, SKIP));
      if (leaving >= SKIP) { stopClock(); hide(); return; }
    } else {
      now += step * SPEED;
      if (now >= T.done) { stopClock(); hide(); return; }
      show(now);
    }
    raf = requestAnimationFrame(tick);
  }
  box.addEventListener('click', skipIntro);
  window.addEventListener('keydown', function (e) {
    if (autoplay || e.key === 'Escape' || e.key === 'Tab') skipIntro();
  });
  window.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', function () {
    if (!box.isConnected) return;
    resize();
    if (!autoplay && leaving < 0) sync();
  });
  if (autoplay) {
    show(0);
    raf = requestAnimationFrame(tick);
  }
  root.classList.remove('intro');
})();
