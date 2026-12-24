/* GroundedRUA project page: theme, menu, section highlight, rollout viewer, in-view video playback, lightbox, BibTeX copy. */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var root = document.documentElement;

  /* ---------- theme ---------- */
  $('#theme').addEventListener('click', function () {
    var next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('groundrua-theme', next); } catch (e) { /* private mode */ }
  });

  /* ---------- mobile menu ---------- */
  var menu = $('#menu'), links = $('#nav-links');
  function setMenu(open) {
    links.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
  }
  menu.addEventListener('click', function () { setMenu(!links.classList.contains('open')); });
  links.addEventListener('click', function () { setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });

  /* ---------- section highlight ---------- */
  var rail = $('.rail');
  var marks = $$('.links a, .rail a');
  var sections = $$('main > section');
  var queued = false;
  function spy() {
    queued = false;
    var line = window.innerHeight * 0.35, current = '';
    sections.forEach(function (s) { if (s.getBoundingClientRect().top <= line) current = s.id; });
    marks.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + current); });
    rail.classList.toggle('show', current !== '');
  }
  window.addEventListener('scroll', function () {
    if (!queued) { queued = true; requestAnimationFrame(spy); }
  }, { passive: true });
  spy();

  /* ---------- videos: play while on screen, never override a manual pause ---------- */
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var visible = new Set();
  function play(v) {
    if (still || v.dataset.stopped || document.hidden) return;
    var p = v.play();
    if (p) p.catch(function () { /* autoplay blocked: controls remain */ });
  }
  function hold(v) {
    if (!v.paused) { v.dataset.held = '1'; v.pause(); }
  }
  $$('video').forEach(function (v) {
    v.addEventListener('pause', function () {
      if (v.dataset.held) delete v.dataset.held;
      else if (!document.hidden && !v.ended && !v.seeking) v.dataset.stopped = '1';
    });
    v.addEventListener('play', function () { delete v.dataset.stopped; });
  });
  if ('IntersectionObserver' in window) {
    var watcher = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { visible.add(e.target); play(e.target); }
        else { visible.delete(e.target); hold(e.target); }
      });
    }, { threshold: 0.4 });
    $$('video').forEach(function (v) { watcher.observe(v); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) visible.forEach(play);
    });
  }

  /* Count up once, after the intro has handed the page back to the reader. */
  if (!still && window.IntersectionObserver) {
    var stats = $('.stats');
    var watchStats = new IntersectionObserver(function (entries) {
      if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
      watchStats.disconnect();
      var figures = $$('dt b, dt span', stats).filter(function (el) {
        return /\d+\.\d/.test(el.textContent);
      }).map(function (el) {
        var text = el.textContent;
        el.setAttribute('aria-label', text);
        return { el: el, text: text };
      });
      var start = performance.now();
      function count(time) {
        var t = Math.max(0, Math.min(1, (time - start) / 950));
        figures.forEach(function (item) {
          item.el.textContent = item.text.replace(/\d+\.\d/, function (value) {
            return (Number(value) * (1 - Math.pow(1 - t, 3))).toFixed(1);
          });
        });
        if (t < 1) requestAnimationFrame(count);
      }
      requestAnimationFrame(count);
    });
    if (root.classList.contains('intro-on')) {
      var waitForIntro = new MutationObserver(function () {
        if (root.classList.contains('intro-on')) return;
        waitForIntro.disconnect();
        watchStats.observe(stats);
      });
      waitForIntro.observe(root, {attributes:true, attributeFilter:['class']});
    } else watchStats.observe(stats);
  }

  /* The task wall has one button in place of full controls. */
  var film = $('.wall video'), toggle = $('.wall-toggle');
  function label() { toggle.textContent = film.paused ? 'Play' : 'Pause'; }
  film.addEventListener('play', label);
  film.addEventListener('pause', label);
  toggle.addEventListener('click', function () {
    if (!film.paused) { film.pause(); return; }
    delete film.dataset.held;
    var p = film.play();
    if (p) p.catch(label);
  });

  /* ---------- rollout viewer ---------- */
  var tabs = $$('[role="tab"]');
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).classList.toggle('on', on);
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { select(tab, false); });
    tab.addEventListener('keydown', function (e) {
      var step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      var to = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1
        : step ? (i + step + tabs.length) % tabs.length : -1;
      if (to >= 0) { e.preventDefault(); select(tabs[to], true); }
    });
  });

  /* Playback rate is relative to the encoded clip, including slow motion. */
  $$('.screen video, .p-film').forEach(function (v) {
    var bar = document.createElement('div');
    bar.className = 'playback';
    var badge = document.createElement('span');
    badge.className = 'base-rate';
    badge.textContent = v.dataset.base || '';
    bar.appendChild(badge);
    var group = document.createElement('div');
    group.className = 'rates';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Playback speed relative to the video');
    function reflect() {
      $$('button', group).forEach(function (b) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === v.playbackRate));
      });
    }
    [0.5, 1, 2, 4, 8].forEach(function (rate) {
      var button = document.createElement('button');
      button.type = 'button';
      button.dataset.rate = rate;
      button.textContent = rate + '×';
      button.addEventListener('click', function () {
        v.defaultPlaybackRate = rate;
        v.playbackRate = rate;
        reflect();
      });
      group.appendChild(button);
    });
    bar.appendChild(group);
    v.after(bar);
    v.addEventListener('ratechange', reflect);
    reflect();
  });

  var r1 = $('.r1-view video');
  if (r1) R1Playback.select(r1, $('.r1-list [aria-pressed="true"]').dataset.panel);

  $$('.clips').forEach(function (group) {
    var parent = group.parentElement;
    var v = $('video', parent);
    group.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn || btn.getAttribute('aria-pressed') === 'true') return;
      $$('button', group).forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      var rate = v.playbackRate;
      hold(v);
      if (btn.dataset.poster) v.poster = btn.dataset.poster;
      else v.removeAttribute('poster');
      if (btn.dataset.panel) {
        $$('.r1-record', parent).forEach(function (record) {
          record.hidden = record.id !== btn.dataset.panel;
          $$('details', record).forEach(function (d) { d.open = false; });
        });
        v.setAttribute('aria-label', 'Galaxea R1 Lite — ' + $('em', btn).textContent);
        var size = btn.dataset.size.split('x');
        v.width = Number(size[0]);
        v.height = Number(size[1]);
        if (v.getBoundingClientRect().top < 0) {
          v.closest('.screen').scrollIntoView({ block: 'center', behavior: 'instant' });
        }
      }
      $('.base-rate', parent).textContent = btn.dataset.base || v.dataset.base;
      v.defaultPlaybackRate = rate;
      if (btn.dataset.panel) R1Playback.select(v, btn.dataset.panel);
      v.src = btn.dataset.src;
      v.load();
      v.playbackRate = rate;
      delete v.dataset.held;
      delete v.dataset.stopped;
      play(v);
    });
  });

  /* Paper atlas and full-resolution figures */
  var atlas = $('.atlas'), pages = $$('.atlas-pages figure'), picker = $('select', atlas);
  var choices = $$('.atlas-nav button', atlas);
  function page(n) {
    pages.forEach(function (p,i) {
      p.hidden = i !== n;
      choices[i].setAttribute('aria-pressed',String(i === n));
    });
    picker.selectedIndex = n;
  }
  choices.forEach(function(b,i){ b.addEventListener('click',function(){page(i);}); });
  picker.addEventListener('change',function(){page(picker.selectedIndex);});
  page(0);

  var box = $('#lightbox'), boxImg = $('img', box), pane = $('.pane',box);
  var count = $('.count',box), change = $('.scale',box), active = -1;
  function fit(){
    boxImg.classList.remove('expanded');
    change.textContent='Zoom in';
    pane.scrollTop=0;pane.scrollLeft=0;
  }
  function display(z) {
    active=pages.indexOf(z.closest('figure'));
    $$('.browse',box).forEach(function(b){ b.hidden=active<0; });
    count.textContent=active<0?'':(active+1)+' / '+pages.length;
    boxImg.src=z.dataset.full;
    boxImg.alt=$('img',z).alt;
    fit();
  }
  $$('.zoom').forEach(function(z){
    z.addEventListener('click',function(){
      if(!box.showModal){window.open(z.dataset.full,'_blank');return;}
      display(z);
      box.showModal();
    });
  });
  function zoom(e){
    if(boxImg.classList.contains('expanded')) {fit();return;}
    var r=boxImg.getBoundingClientRect();
    var px=e.target===boxImg?e.clientX-r.left:r.width/2;
    var py=e.target===boxImg?e.clientY-r.top:r.height/2;
    boxImg.style.setProperty('--native',Math.max(boxImg.naturalWidth,r.width*1.6)+'px');
    boxImg.classList.add('expanded');
    var big=boxImg.getBoundingClientRect();
    pane.scrollLeft=big.width*px/r.width-pane.clientWidth/2;
    pane.scrollTop=big.height*py/r.height-pane.clientHeight/2;
    change.textContent='Fit';
  }
  function browse(step){
    if(active<0)return;
    var n=(active+step+pages.length)%pages.length;
    page(n);display($('.zoom',pages[n]));
  }
  $('.prev',box).addEventListener('click',function(){browse(-1);});
  $('.next',box).addEventListener('click',function(){browse(1);});
  box.addEventListener('keydown',function(e){
    if (active<0 || boxImg.classList.contains('expanded')) return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();browse(e.key==='ArrowLeft'?-1:1);}
  });
  change.addEventListener('click',zoom);
  boxImg.addEventListener('click',zoom);
  box.addEventListener('click',function(e){if(e.target===pane||e.target.closest('.close'))box.close();});

  /* ---------- BibTeX ---------- */
  var copy = $('#copy'), text = $('#bibtex-text'), status = $('#copy-status'), timer;
  function legacyCopy(value) {
    var area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { /* reported below */ }
    area.remove();
    return ok;
  }
  function report(ok) {
    copy.textContent = ok ? 'Copied' : 'Press Ctrl/⌘+C';
    copy.classList.toggle('done', ok);
    status.textContent = ok ? 'BibTeX copied' : 'Copy failed. The entry is selected.';
    if (!ok) window.getSelection().selectAllChildren(text);
    clearTimeout(timer);
    timer = setTimeout(function () { copy.textContent = 'Copy BibTeX'; copy.classList.remove('done'); }, 2200);
  }
  copy.addEventListener('click', function () {
    var value = text.textContent;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(value).then(function () { report(true); }, function () { report(legacyCopy(value)); });
    } else {
      report(legacyCopy(value));
    }
  });
})();
