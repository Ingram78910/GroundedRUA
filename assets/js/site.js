/* GroundedRUA project page: theme, menu, section highlight, in-view video playback, lightbox, BibTeX copy. */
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
    var rates = [0.5, 1, 2, 4, 8];
    if (v.closest('#r1-player')) {
      rates = [0.5, 1, 2, 4, 6, 8];
      v.defaultPlaybackRate = v.playbackRate = 6;
    }
    rates.forEach(function (rate) {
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

  if (!$('#nav-links')) return;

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
  var nav = $('nav.top'), hero = $('.hero');
  var marks = $$('a', links);
  var sections = $$('main > section:not([hidden])');
  var queued = false, activeId = null;
  marks.forEach(function (link) {
    var number = $(link.hash + ' .no');
    if (!number) return;
    var label = document.createElement('span');
    label.textContent = link.textContent;
    link.replaceChildren(number.cloneNode(true), label);
  });
  function spy() {
    queued = false;
    var line = Math.min(155, Math.max(90, window.innerHeight * 0.3)), current = '';
    if (hero.getBoundingClientRect().top < 0) {
      sections.forEach(function (s) { if (s.getBoundingClientRect().top <= line) current = s.id; });
      // The final section may be too short to reach the reading line.
      if (window.scrollY + window.innerHeight >= root.scrollHeight - 2) current = sections[sections.length - 1].id;
    }
    if (current === activeId) return;
    activeId = current;
    nav.classList.toggle('has-toc', !!current);
    marks.forEach(function (a) {
      var selected = a.hash === '#' + current;
      a.classList.toggle('on', selected);
      if (selected) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  function queueSpy() {
    if (!queued) { queued = true; requestAnimationFrame(spy); }
  }
  window.addEventListener('scroll', queueSpy, { passive: true });
  window.addEventListener('resize', queueSpy);
  if (window.ResizeObserver) new ResizeObserver(queueSpy).observe($('#main'));
  spy();

  /* ---------- videos: play while on screen, never override a manual pause ---------- */
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var visible = new Set();
  function play(v) {
    if (still || v.dataset.stopped || document.hidden || v.closest('details:not([open])')) return;
    if (viewer.open || films.some(function (f) { return !f.paused; })) return;
    var p = v.play();
    if (p) p.catch(function () { /* autoplay blocked: controls remain */ });
  }
  function hold(v) {
    if (!v.paused) { v.dataset.held = '1'; v.pause(); }
  }
  var viewer = $('#case-viewer'), preview = $('video', viewer);
  var films = $$('.project-video video');
  var autoplayVideos = $$('.robot video');
  var resumeAfterCase = [];
  $$('#demos video').forEach(function (v) {
    if (!viewer.showModal) return;
    var caption = $('figcaption', v.closest('figure'));
    var title = $('b', caption).textContent;
    var button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Play ' + title + ', ' + v.dataset.length);
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4v16l13-8z"/></svg><span></span>';
    $('span',button).textContent = (v.dataset.base.startsWith('0.5') ? '0.5×  ·  ' : '') + v.dataset.length;
    v.controls = false;
    v.after(button);
    button.addEventListener('click', function () {
      resumeAfterCase = autoplayVideos.filter(function (other) { return !other.paused; });
      resumeAfterCase.forEach(hold);
      films.forEach(function (f) { f.pause(); });
      $('#case-title').textContent = title;
      $('p',viewer).textContent = caption.lastChild.textContent;
      preview.poster = v.poster;
      preview.src = v.src;
      preview.setAttribute('aria-label',v.getAttribute('aria-label'));
      viewer.showModal();
      preview.play().catch(function () {});
    });
  });
  $('button',viewer).onclick = function () { viewer.close(); };
  viewer.addEventListener('click',function (e) {
    if (e.target === viewer) viewer.close();
  });
  viewer.addEventListener('close', function () {
    preview.pause();
    preview.removeAttribute('src');
    preview.load();
    resumeAfterCase.forEach(function (other) { if (visible.has(other)) play(other); });
  });
  autoplayVideos.forEach(function (v) {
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
    autoplayVideos.forEach(function (v) { watcher.observe(v); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) visible.forEach(play);
    });
  }

  // Edited films play only on request at their original speed.
  films.forEach(function (v) {
    var cover = v.nextElementSibling;
    function showCover(show) {
      v.controls = !show;
      cover.hidden = !show;
    }
    showCover(true);
    cover.onclick = function () {
      showCover(false);
      v.focus({preventScroll:true});
      v.play().catch(function () { if (!v.error) showCover(true); });
    };
    v.addEventListener('play', function () {
      showCover(false);
      films.concat(autoplayVideos).forEach(function (other) {
        if (other !== v) other.pause();
      });
    });
    v.addEventListener('ended', function () { showCover(true); });
    v.addEventListener('error', function () { showCover(false); });
  });
  if (window.IntersectionObserver) {
    var pauseOffscreen = new IntersectionObserver(function (changes) {
      changes.forEach(function (entry) {
        if (!entry.isIntersecting && !document.fullscreenElement && !entry.target.webkitDisplayingFullscreen &&
            document.pictureInPictureElement !== entry.target) entry.target.pause();
      });
    });
    films.forEach(function (v) { pauseOffscreen.observe(v); });
  }

  // Desktop playlist and mobile selector share one recording and timeline.
  var player = $('.r1-view video'), list = $('.r1-list'), picker = $('.r1-picker');
  var choices = $$('button', list);
  var selected = $('.r1-list [aria-pressed="true"]');
  player.addEventListener('play', function () { films.forEach(function (f) { f.pause(); }); });
  $('#recordings').addEventListener('toggle', function () {
    if (!this.open) hold(player);
    else sizePlaylist();
  });
  choices.forEach(function (btn) {
    var name = $('em',btn).textContent;
    var thumbnail = document.createElement('img');
    thumbnail.src = btn.dataset.poster;
    thumbnail.loading = 'lazy';
    thumbnail.alt = '';
    $('b',btn).replaceWith(thumbnail);
    picker.add(new Option(name + '  ·  ' + $('span',btn).textContent,btn.dataset.panel,btn === selected,btn === selected));
    btn.addEventListener('click',function () { choose(btn); });
  });
  player.addEventListener('recordingmodechange', function (event) {
    choices.forEach(function (btn, i) {
      var duration = R1Playback.duration(btn.dataset.panel, event.detail.full);
      if (!duration) return;
      $('span',btn).textContent = duration;
      picker.options[i].text = $('em',btn).textContent + '  ·  ' + duration;
    });
  });
  R1Playback.select(player, selected.dataset.panel);
  picker.onchange = function () { choose(choices[picker.selectedIndex]); };
  var arrows = $$('.recording-head button');
  function updateArrows() {
    arrows[0].disabled = list.scrollTop < 1;
    arrows[1].disabled = list.scrollTop + list.clientHeight >= list.scrollHeight - 1;
  }
  arrows.forEach(function (button,i) {
    button.onclick = function () {
      list.scrollBy({top:(i ? 1 : -1) * list.clientHeight,behavior:still ? 'instant' : 'smooth'});
    };
  });
  list.addEventListener('scroll',updateArrows,{passive:true});
  function revealChoice() {
    if (!list.clientHeight) return;
    var top = selected.offsetTop, bottom = top + selected.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }
  function sizePlaylist() {
    if (!list.clientHeight) return;
    var rows = Math.max(1, Math.floor((list.clientHeight + 4) / 68));
    list.style.setProperty('--row-height', ((list.clientHeight + 4) / rows - 4) + 'px');
    revealChoice();
    updateArrows();
  }
  if (window.ResizeObserver) new ResizeObserver(sizePlaylist).observe(list);
  else sizePlaylist();
  function choose(btn) {
    if (btn === selected) return;
    selected.setAttribute('aria-pressed','false');
    selected = btn;
    selected.setAttribute('aria-pressed','true');
    picker.value = btn.dataset.panel;
    $('.r1-info').hidden = !document.getElementById(btn.dataset.panel);
    $$('.r1-record').forEach(function (record) {
      record.hidden = record.id !== btn.dataset.panel;
    });
    var rate = player.playbackRate;
    hold(player);
    player.poster = btn.dataset.poster;
    player.setAttribute('aria-label', 'Galaxea R1 Lite — ' + $('em', btn).textContent);
    var size = btn.dataset.size.split('x');
    player.width = Number(size[0]);
    player.height = Number(size[1]);
    player.defaultPlaybackRate = rate;
    player.src = R1Playback.select(player, btn.dataset.panel) || btn.dataset.src;
    player.load();
    player.playbackRate = rate;
    delete player.dataset.held;
    delete player.dataset.stopped;
    revealChoice();
    if (player.getBoundingClientRect().top < 0) {
      player.closest('.screen').scrollIntoView({block:'center',behavior:'instant'});
    }
    player.play().catch(function () {});
  }

  /* Full-resolution figures */
  var box = $('#lightbox'), boxImg = $('img', box), pane = $('.pane',box);
  var change = $('.scale',box);
  function fit(){
    boxImg.classList.remove('expanded');
    change.textContent='Zoom in';
    pane.scrollTop=0;pane.scrollLeft=0;
  }
  function display(z) {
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
