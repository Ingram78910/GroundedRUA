/* Map each retained interval between the two clocks. Intervals are half-open.
   Use both endpoints, since the original 23 fps cloth edit rounds cuts to frames. */
(function () {
  'use strict';
  var data = window.R1_TIMES;
  var base = 'https://pub-73d0189b8e864e6081265dab731a0e08.r2.dev/groundrua/r1-v1/';
  var controllers = new WeakMap();

  function clock(t) {
    var seconds = Math.max(0, Math.floor(t + 0.00001));
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }
  function mapTime(rows, t, fromFull) {
    t = Math.round(t * 100000) / 100000;
    var a = fromFull ? 2 : 0, b = 2 - a;
    var lo = 0, hi = rows.length;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (rows[mid][a+1] <= t) lo = mid + 1;
      else hi = mid;
    }
    if (lo === rows.length) return Math.max(0, rows[lo-1][b+1] - 0.08);
    var cut = rows[lo];
    var fraction = Math.max(0, (t - cut[a]) / (cut[a+1] - cut[a]));
    return cut[b] + fraction * (cut[b+1] - cut[b]);
  }
  function inside(times, t) {
    return times.some(function (row) { return row[0] <= t && t < row[1]; });
  }
  function create(v) {
    var panel = document.createElement('div');
    panel.className = 'r1-modes';
    panel.innerHTML = '<div role="group" aria-label="Recording version">' +
      '<button type="button" data-version="action">Action Only <span></span></button>' +
      '<button type="button" data-version="full">Full Execution <span></span></button></div>' +
      '<div class="r1-position"><span></span><time></time></div>';
    v.before(panel);
    var buttons = panel.querySelectorAll('button');
    var position = panel.querySelector('.r1-position');
    var status = position.querySelector('span'), time = position.querySelector('time');
    var message = document.createElement('p');
    message.className = 'r1-alert';
    message.setAttribute('role','status');
    message.hidden = true;
    panel.after(message);
    var badge = v.parentElement.querySelector('.base-rate');
    var record, key, full, pending = null, fallback = false, last = 0;
    function sync() {
      if (!record) return;
      var t = pending === null ? v.currentTime : pending;
      if (!v.error) last = t;
      var original = full ? t : mapTime(record.edits, t, false);
      var label = !full ? 'Full timeline' : inside(record.actions, original) ? 'Executing' :
        inside(record.requests, original) ? 'Thinking' : 'Waiting';
      status.textContent = label;
      position.dataset.phase = label.toLowerCase();
      time.textContent = clock(original);
    }
    function refresh() {
      buttons[0].setAttribute('aria-pressed', String(!full));
      buttons[1].setAttribute('aria-pressed', String(full));
      badge.textContent = full ? '1× · continuous' : '1× · waits removed';
      sync();
    }
    function replaceSource(t, resume) {
      var rate = v.playbackRate;
      pending = t;
      last = t;
      v.defaultPlaybackRate = rate;
      v.removeAttribute('poster');
      v.preload = 'metadata';
      v.src = fallback ? 'assets/media/real_r1/' + key + '.mp4' :
        base + (full ? 'full/' : 'action/') + key + '.mp4';
      v.load();
      v.playbackRate = rate;
      refresh();
      if (resume) v.play().catch(function () {});
    }
    v.addEventListener('loadedmetadata', function () {
      if (!record || pending === null || v.readyState < 1) return;
      var t = pending;
      pending = null;
      if (t > 0) v.currentTime = Math.min(t, Math.max(0, v.duration - .04));
      sync();
    });
    ['timeupdate','seeking','seeked','play','pause'].forEach(function (event) { v.addEventListener(event,sync); });
    v.addEventListener('error', function () {
      if (!record || !v.error || !v.getAttribute('src')) return;
      message.hidden = false;
      if (fallback) {
        message.textContent = 'The recording could not be loaded. Please retry when connected.';
        return;
      }
      var resume = !v.paused;
      var at = full ? mapTime(record.edits, last, true) : last;
      message.textContent = full ? 'Full recording unavailable. Showing the local action edit.' :
        'HD unavailable. Showing the local action edit.';
      full = false;
      fallback = true;
      replaceSource(at, resume);
    });
    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        if (!record || full === (button.dataset.version === 'full')) return;
        var resume = !v.paused && !v.ended;
        var t = pending === null ? v.currentTime : pending;
        var target = mapTime(record.edits, t, full);
        full = !full;
        fallback = false;
        message.hidden = true;
        replaceSource(target, resume);
      });
    });
    return function (slug) {
      record = data[slug];
      key = slug;
      panel.hidden = !record;
      message.hidden = true;
      full = fallback = false;
      pending = null;
      last = 0;
      if (!record) return;
      buttons[0].querySelector('span').textContent = clock(Math.round(record.edits[record.edits.length-1][1]));
      buttons[1].querySelector('span').textContent = clock(Math.round(record.duration));
      refresh();
    };
  }
  window.R1Playback = {
    select: function (v, id) {
      var slug = id && id.replace(/^r1-/, '');
      if (!controllers.has(v) && data[slug]) controllers.set(v, create(v));
      if (controllers.has(v)) controllers.get(v)(slug);
    }
  };
})();
