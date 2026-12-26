(function () {
  "use strict";

  var players = Array.prototype.slice.call(document.querySelectorAll(".player"));
  var segs = players.map(function (p) {
    return {
      id: p.dataset.seg,
      src: p.dataset.file,
      title: p.dataset.title,
      el: p
    };
  });
  if (!segs.length) return;

  var audio = new Audio();
  audio.preload = "none";
  var idx = -1;
  var playlist = false;
  var rates = [1, 1.25, 1.5];
  var rateLabels = ["١×", "١٫٢٥×", "١٫٥×"];
  var rateIdx = 0;

  var mini = document.getElementById("mini");
  var mtitle = document.getElementById("mtitle");
  var mbar = document.getElementById("mbar");
  var mpp = document.getElementById("mpp");
  var playAll = document.getElementById("playAll");

  var AR = ["٠","١","٢","٣","٤","٥","٦","٧","٨","٩"];
  function arw(v) {
    return String(v).replace(/[0-9]/g, function (d) { return AR[+d]; });
  }
  function fmtDur(t) { return fmt(Math.round(t)); }
  function fmt(t) {
    if (!isFinite(t) || t < 0) return "--:--";
    var m = Math.floor(t / 60);
    var s = Math.floor(t % 60);
    return arw(m + ":" + (s < 10 ? "0" : "") + s);
  }

  function paint() {
    players.forEach(function (p, i) {
      var active = i === idx;
      p.classList.toggle("playing", active && !audio.paused);
      var bar = p.querySelector(".pbar span");
      var now = p.querySelector(".pnow");
      var dur = p.querySelector(".pdur");
      var pct = active && audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
      bar.style.width = pct + "%";
      now.textContent = active ? fmt(audio.currentTime) : fmt(0);
      dur.textContent = active ? fmtDur(audio.duration) : (p.dataset.dur ? fmtDur(parseFloat(p.dataset.dur)) : "--:--");
      p.querySelector(".pp").setAttribute("aria-label",
        (active && !audio.paused ? "إيقاف " : "تشغيل ") + (active ? "المقطع" : p.dataset.title));
    });

    if (idx >= 0) {
      mini.hidden = false;
      mini.classList.toggle("on", !audio.paused);
      mtitle.textContent = segs[idx].title;
      var mp = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
      mbar.style.width = mp + "%";
      if (playAll) playAll.setAttribute("aria-pressed", playlist ? "true" : "false");
    } else {
      mini.hidden = true;
      if (playAll) playAll.setAttribute("aria-pressed", "false");
    }
  }

  function load(i) {
    idx = i;
    audio.src = segs[i].src;
    audio.playbackRate = rates[rateIdx];
    paint();
  }

  function play(i) {
    if (i !== idx) load(i);
    var p = audio.play();
    if (p && p.catch) p.catch(function () { paint(); });
  }

  function toggle(i) {
    if (i === idx && !audio.paused) {
      audio.pause();
    } else if (i === idx && audio.paused) {
      audio.play();
    } else {
      play(i);
    }
  }

  players.forEach(function (p, i) {
    p.querySelector(".pp").addEventListener("click", function () {
      playlist = false;
      toggle(i);
    });

    var bar = p.querySelector(".pbar");
    bar.addEventListener("click", function (e) {
      if (i !== idx || !audio.duration) return;
      var r = bar.getBoundingClientRect();
      var ratio = (r.right - e.clientX) / r.width; // RTL: right edge is the start
      audio.currentTime = Math.max(0, Math.min(1, ratio)) * audio.duration;
    });

    p.querySelector(".rate").addEventListener("click", function () {
      rateIdx = (rateIdx + 1) % rates.length;
      audio.playbackRate = rates[rateIdx];
      players.forEach(function (q) {
        q.querySelector(".rate").textContent = rateLabels[rateIdx];
      });
    });
  });

  audio.addEventListener("timeupdate", paint);
  audio.addEventListener("durationchange", paint);
  audio.addEventListener("play", paint);
  audio.addEventListener("pause", paint);

  audio.addEventListener("ended", function () {
    if (playlist && idx < segs.length - 1) {
      play(idx + 1);
    } else {
      paint();
    }
  });

  if (playAll) {
    playAll.addEventListener("click", function () {
      if (playlist && !audio.paused) {
        audio.pause();
        playlist = false;
        paint();
        return;
      }
      playlist = true;
      if (idx === -1 || audio.ended) play(0);
      else audio.play();
      paint();
    });
  }

  mpp.addEventListener("click", function () {
    if (audio.paused) audio.play(); else audio.pause();
  });
  document.getElementById("mnext").addEventListener("click", function () {
    if (idx < segs.length - 1) play(idx + 1);
  });
  document.getElementById("mprev").addEventListener("click", function () {
    if (idx > 0) play(idx - 1);
  });
  document.getElementById("mclose").addEventListener("click", function () {
    audio.pause();
    audio.removeAttribute("src");
    idx = -1;
    playlist = false;
    paint();
  });

  document.addEventListener("keydown", function (e) {
    if (e.code === "Space" && e.target === document.body && idx >= 0) {
      e.preventDefault();
      if (audio.paused) audio.play(); else audio.pause();
    }
  });

  // active chip tracking
  var sections = Array.prototype.slice.call(document.querySelectorAll("section[id]"));
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip"));
  if ("IntersectionObserver" in window && sections.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        chips.forEach(function (c) {
          c.classList.toggle("active", c.getAttribute("href") === "#" + en.target.id);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(function (s) { io.observe(s); });
  }

  paint();
})();

/* follow playback: keep the page on the clip that is actually playing */
(function () {
  var lastEl = null;
  function resolveTarget(a) {
    var src = a.src || a.currentSrc || '';
    if (!src) return null;
    var f;
    try { f = decodeURIComponent(src.split('/').pop()); } catch (err) { f = src.split('/').pop(); }
    if (!f) return null;
    var all = document.querySelectorAll('[data-src],[data-file]');
    for (var i = 0; i < all.length; i++) {
      var v = all[i].getAttribute('data-src') || all[i].getAttribute('data-file') || '';
      if (v === f || v.slice(-(f.length + 1)) === '/' + f) { return all[i].closest('article, section') || all[i]; }
    }
    var td = document.getElementById('track-data');
    if (td) {
      try {
        var list = JSON.parse(td.textContent);
        for (var k = 0; k < list.length; k++) {
          if (list[k].src.split('/').pop() === f) { return document.querySelector('.section[data-track="' + k + '"]'); }
        }
      } catch (e) {}
    }
    return null;
  }
  function bluntScroll(target) {
    var p = target.parentElement;
    while (p && p !== document.body && p !== document.documentElement) {
      if (p.scrollHeight > p.clientHeight + 2) {
        p.scrollTop = p.scrollTop + (target.getBoundingClientRect().top - p.getBoundingClientRect().top);
      }
      p = p.parentElement;
    }
    var y = target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0);
    window.scrollTo(0, y);
  }
  function watch(a) {
    if (!a || a.__follow) return;
    a.__follow = true;
    function tick() {
      if (a.paused) return;
      var t = resolveTarget(a);
      if (!t || t === lastEl) return;
      lastEl = t;
      bluntScroll(t);
    }
    a.addEventListener('timeupdate', tick);
    a.addEventListener('loadedmetadata', tick);
    a.addEventListener('play', tick);
  }
  var op = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { try { watch(this); } catch (e) {} return op.apply(this, arguments); };
  Array.prototype.forEach.call(document.querySelectorAll('audio,video'), watch);
})();
