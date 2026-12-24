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
  function duration(id, full) {
    var entry = data[id.replace(/^r1-/, '')];
    if (!entry) return '';
    return clock(Math.round(full ? entry.duration : entry.edits[entry.edits.length - 1][1]));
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
  // Partition the full recording once. A model request can still be open when
  // motion starts. Give logged execution priority, as in the live status.
  function phaseAt(record, t) {
    if (inside(record.actions, t)) return 'action';
    return inside(record.requests, t) ? 'request' : 'other';
  }
  var phases = {request: 'Model wait', action: 'Execution', other: 'Other'};
  // Distribute rounding remainders so the displayed whole seconds and
  // tenths of a percent add up to the displayed duration and 100.0%.
  function roundedParts(seconds, duration, units) {
    var parts = {}, fractions = {}, remaining = units;
    var keys = Object.keys(seconds);
    keys.forEach(function (k) {
      var value = seconds[k] * units / duration;
      parts[k] = Math.floor(value);
      fractions[k] = value - parts[k];
      remaining -= parts[k];
    });
    keys.sort(function (a,b) { return fractions[b] - fractions[a]; });
    keys.slice(0,remaining).forEach(function (k) { parts[k]++; });
    return parts;
  }
  function buildTimeline(container, seek) {
    var area = document.createElement('div');
    area.className = 'r1-timeline';
    area.hidden = true;
    area.innerHTML =
      '<div class="r1-track">' +
        '<div class="r1-bands" aria-hidden="true"></div><i aria-hidden="true"></i>' +
        '<input type="range" min="0" step="0.1" aria-label="Seek in full execution">' +
        '<span class="r1-tip" aria-hidden="true"></span>' +
      '</div>' +
      '<div class="r1-axis" aria-hidden="true"></div>' +
      '<div class="r1-breakdown"></div>' +
      '<p>Model request timing is unavailable for this run.</p>';
    container.after(area);
    var track = area.querySelector('.r1-track'), bands = area.querySelector('.r1-bands');
    var slider = area.querySelector('input'), tip = area.querySelector('.r1-tip');
    var axis = area.querySelector('.r1-axis'), totals = area.querySelector('.r1-breakdown');
    var current;

    function render(record) {
      current = record;
      var length = record.duration, edges = [0, length];
      slider.max = length;
      record.actions.concat(record.requests).forEach(function (pair) {
        pair.forEach(function (t) { if (t > 0 && t < length) edges.push(t); });
      });
      edges.sort(function (a,b) { return a-b; });
      var seconds = {action:0, request:0, other:0}, stops = [];
      edges.forEach(function (end,i) {
        var start = edges[i-1];
        if (!i || start === end) return;
        var phase = phaseAt(record,start);
        seconds[phase] += end - start;
        stops.push('var(--r1-' + phase + ') ' + (start/length*100) + '% ' + (end/length*100) + '%');
      });
      bands.style.backgroundImage = 'linear-gradient(to right,' + stops.join(',') + ')';
      axis.innerHTML = [0,1,2,3,4].map(function (i) {
        return '<span>' + clock(Math.round(length*i/4)) + '</span>';
      }).join('');
      area.querySelector('p').hidden = !!record.requests.length;
      var durations = roundedParts(seconds,length,Math.round(length));
      var shares = roundedParts(seconds,length,1000);
      totals.innerHTML = Object.keys(phases).filter(function (k) {
        return k !== 'request' || record.requests.length;
      }).map(function (k) {
        var title = k === 'request' ? ' title="Time with a model request in flight, excluding robot execution"' : '';
        return '<div style="--key:var(--r1-' + k + ')"' + title + '><span>' + phases[k] +
          '</span><b>' + (shares[k]/10).toFixed(1) + '%</b> <time>' +
          clock(durations[k]) + '</time></div>';
      }).join('');
    }
    slider.addEventListener('input',function () { seek(slider.valueAsNumber); });
    slider.addEventListener('keydown',function (event) {
      var step = {ArrowRight:1, ArrowUp:1, ArrowLeft:-1, ArrowDown:-1}[event.key];
      if (!step) return;
      event.preventDefault();
      slider.valueAsNumber += step * (event.shiftKey ? 10 : 1);
      seek(slider.valueAsNumber);
    });
    track.addEventListener('pointermove',function (event) {
      var rect = track.getBoundingClientRect();
      var f = Math.max(0,Math.min(1,(event.clientX - rect.left)/rect.width));
      var t = f * current.duration;
      tip.textContent = clock(t) + ' · ' + phases[phaseAt(current,t)];
      tip.style.left = 'clamp(76px,' + (100*f) + '%,calc(100% - 76px))';
    });
    return {
      show: function (record) {
        area.hidden = !record;
        if (record && record !== current) render(record);
      },
      update: function (t,phase) {
        track.style.setProperty('--head', Math.min(100, t/current.duration*100) + '%');
        slider.value = t;
        slider.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(current.duration) + ', ' + phases[phase]);
      }
    };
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
    var record, key, full = false, pending = null, fallback = false, last = 0;
    var timeline = buildTimeline(v, function (value) {
      if (!record || !full) return;
      if (v.readyState < 1 || pending !== null) pending = value;
      else v.currentTime = Math.min(value, Math.max(0, v.duration - .04));
      sync();
    });
    function sync() {
      if (!record) return;
      var t = pending === null ? v.currentTime : pending;
      if (!v.error) last = t;
      var original = full ? t : mapTime(record.edits, t, false);
      var phase = full ? phaseAt(record,original) : '';
      status.textContent = full ? {action:'Executing',request:'Model wait',other:'Other'}[phase] : 'Full timeline';
      position.dataset.phase = phase;
      if (full) timeline.update(original, phase);
      time.textContent = clock(original);
    }
    function source() {
      return base + (full ? 'full/' : 'action/') + key + '.mp4';
    }
    function refresh() {
      v.dispatchEvent(new CustomEvent('recordingmodechange', { detail: { full: full } }));
      timeline.show(full && record);
      buttons[0].setAttribute('aria-pressed', String(!full));
      buttons[1].setAttribute('aria-pressed', String(full));
      badge.textContent = full ? 'Continuous' : 'Waits removed';
      sync();
    }
    function replaceSource(t, resume) {
      var rate = v.playbackRate;
      pending = t;
      last = t;
      v.defaultPlaybackRate = rate;
      v.removeAttribute('poster');
      v.preload = 'metadata';
      v.src = fallback ? 'assets/media/real_r1/' + key + '.mp4' : source();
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
      fallback = false;
      pending = null;
      last = 0;
      if (!record) { timeline.show(null); return; }
      buttons[0].querySelector('span').textContent = duration(slug, false);
      buttons[1].querySelector('span').textContent = duration(slug, true);
      refresh();
      return source();
    };
  }
  window.R1Playback = {
    duration: duration,
    select: function (v, id) {
      var slug = id && id.replace(/^r1-/, '');
      if (!controllers.has(v) && data[slug]) controllers.set(v, create(v));
      if (controllers.has(v)) return controllers.get(v)(slug);
    }
  };
})();
