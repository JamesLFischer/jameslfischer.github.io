const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.site-nav');

if (menuButton && nav) {
  menuButton.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
  });

  const closeMenu = () => {
    nav.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { closeMenu(); menuButton.focus(); }
  });
  document.addEventListener('click', (e) => {
    if (nav.classList.contains('open') && !nav.contains(e.target) && !menuButton.contains(e.target)) closeMenu();
  });

  nav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      nav.classList.remove('open');
      menuButton.setAttribute('aria-expanded', 'false');
    });
  });
}

const revealItems = document.querySelectorAll('.reveal');

// Cached images can finish before a load listener is attached, and a refresh
// can restore them already complete. Decode those immediately so a thumbnail
// does not sit on the black card background waiting for an event that already fired.
function paintImage(img) {
  if (!img || !img.complete || !img.naturalWidth) return;
  if (typeof img.decode === 'function') img.decode().catch(() => {});
}
function paintImages(root) {
  (root || document).querySelectorAll('img').forEach((img) => {
    if (img.complete) paintImage(img);
    else img.addEventListener('load', () => paintImage(img), { once: true });
  });
}
function revealItem(item) {
  item.classList.add('visible');
  paintImages(item);
}
function revealIfOnScreen(item) {
  const rect = item.getBoundingClientRect();
  if (rect.bottom > 0 && rect.top < window.innerHeight) revealItem(item);
}

if ('IntersectionObserver' in window) {
  // threshold 0: a tall blog section can be taller than the viewport, and a
  // 0.12 threshold can leave it at opacity 0. Any visible pixel is enough.
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        revealItem(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0, rootMargin: '80px 0px' });
  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => revealItem(item));
}
paintImages(document);
window.addEventListener('pageshow', () => {
  revealItems.forEach((item) => {
    if (item.classList.contains('visible')) paintImages(item);
    else revealIfOnScreen(item);
  });
  paintImages(document);
});
// If the observer never fires, do not leave on-screen content invisible.
window.setTimeout(() => {
  revealItems.forEach((item) => {
    if (!item.classList.contains('visible')) revealIfOnScreen(item);
  });
}, 1200);

const year = document.getElementById('year');
if (year) year.textContent = String(new Date().getFullYear());

// Blog view counts from GoatCounter's public JSON counter.
// Hidden until a real number arrives so a blocked, offline, or empty
// response never leaves NaN / undefined in the byline.
(() => {
  const nodes = document.querySelectorAll('.post-views');
  if (!nodes.length || typeof fetch !== 'function') return;

  const ENDPOINT = 'https://jameslfischer.goatcounter.com/counter/';

  const parseCount = (raw) => {
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) return Math.floor(raw);
    if (raw == null) return null;
    const digits = String(raw).replace(/[^\d]/g, '');
    if (!digits) return null;
    const n = Number(digits);
    return Number.isFinite(n) ? n : null;
  };

  const normalizePath = (path) => {
    if (!path) return '';
    let value = String(path).trim();
    try { value = decodeURIComponent(value); } catch (err) { /* keep raw */ }
    if (!value.startsWith('/')) value = '/' + value;
    if (value.length > 1) value = value.replace(/\/+$/, '');
    return value;
  };

  const pagePath = () => {
    try {
      if (window.goatcounter && typeof window.goatcounter.get_data === 'function') {
        const recorded = window.goatcounter.get_data();
        if (recorded && recorded.p) return normalizePath(recorded.p);
      }
    } catch (err) { /* count.js may be blocked */ }
    return normalizePath(location.pathname);
  };

  const candidatePaths = (path) => {
    const paths = [path];
    if (/\.html$/i.test(path)) paths.push(path.replace(/\.html$/i, ''));
    else paths.push(path + '.html');
    return paths.filter((item, i, all) => item && all.indexOf(item) === i);
  };

  const labelFor = (n) => (n === 1 ? '1 view' : n.toLocaleString('en-US') + ' views');

  const readCount = (path) => {
    const url = ENDPOINT + encodeURIComponent(path) + '.json';
    return fetch(url, { credentials: 'omit', mode: 'cors' }).then((res) => {
      return res.json().then((data) => {
        const n = parseCount(data && (data.count != null ? data.count : data.count_unique));
        if (n == null) return null;
        // GoatCounter answers 404 with count 0 when a path has no hits yet.
        if (!res.ok && n !== 0) return null;
        return n;
      }).catch(() => null);
    }).catch(() => null);
  };

  const resolveCount = (path) => {
    const paths = candidatePaths(path);
    return readCount(paths[0]).then((first) => {
      if (first != null && first > 0) return first;
      if (paths.length < 2) return first;
      return readCount(paths[1]).then((second) => {
        if (second != null && second > 0) return second;
        if (first != null) return first;
        return second;
      });
    });
  };

  const show = (el, n) => {
    if (n == null || !Number.isFinite(n) || n < 0) return;
    el.textContent = labelFor(n);
    el.hidden = false;
  };

  nodes.forEach((el) => {
    const explicit = el.getAttribute('data-gc-path');
    const path = normalizePath(explicit || pagePath());
    if (!path || location.protocol === 'file:') return;
    resolveCount(path).then((n) => show(el, n));
  });
})();

// Art video cards: each video gets its own play/pause toggle that controls only that video.
// Ambient loops (e.g. the Radmin capture): silent, always playing, no toggle.
// Reduced motion: stop and show the poster frame instead.
document.querySelectorAll('video[data-ambient]').forEach((video) => {
  video.muted = true;
  video.defaultMuted = true;
  video.controls = false;
  video.disablePictureInPicture = true;
  // The ambient loop plays even with reduced motion on (Windows
  // "Animation effects" off).
  video.autoplay = true;
  video.loop = true;
  video.playsInline = true;
  {
    // Keep the loop alive: some Chromium/WebView2 builds on Windows (Edge,
    // DuckDuckGo) can stall a video when its card animates, or after the
    // tab is hidden. Re-kick playback on those events and with a watchdog.
    const kick = () => {
      if (document.hidden) return;
      if (video.paused || video.ended) video.play().catch(() => {});
    };
    let last = -1;
    let stuck = 0;
    const watchdog = () => {
      if (document.hidden) return;
      if (!video.paused && video.readyState >= 2) {
        stuck = (video.currentTime === last) ? stuck + 1 : 0;
        if (stuck >= 2) {
          // Frozen frame: nudge the decoder and restart playback.
          const t = video.currentTime;
          video.pause();
          video.currentTime = t + 0.05 < (video.duration || 0) ? t + 0.05 : 0;
          stuck = 0;
        }
      }
      last = video.currentTime;
      kick();
    };
    ['loadeddata', 'canplay', 'pause', 'stalled', 'suspend'].forEach((ev) => video.addEventListener(ev, kick));
    document.addEventListener('visibilitychange', kick);
    window.addEventListener('pageshow', kick);
    window.addEventListener('focus', kick);
    const card = video.closest('.project-card');
    if (card) {
      card.addEventListener('mouseleave', kick);
      card.addEventListener('animationend', kick);
    }
    setInterval(watchdog, 1000);
    kick();
  }
});

// Graphic Art video cards share one size. Each text block gets the
// min-height of the tallest matching block across all cards, then every card
// the tallest card height, so the grid lines up at every breakpoint.
(() => {
  const cards = [...document.querySelectorAll('.project-card')]
    .filter((c) => c.querySelector('.media-stage-art video:not([data-ambient])'));
  if (cards.length < 2) return;
  cards.forEach((c) => c.classList.add('ga-card'));
  const parts = ['.project-meta', '.project-kicker', 'h3', '.project-content > p:not(.project-kicker)', '.tags'];
  const equalize = () => {
    cards.forEach((c) => { c.style.minHeight = ''; });
    parts.forEach((sel) => {
      const els = cards.map((c) => c.querySelector(sel)).filter(Boolean);
      els.forEach((e) => { e.style.minHeight = ''; });
      const max = Math.max(...els.map((e) => e.scrollHeight));
      els.forEach((e) => { e.style.minHeight = max + 'px'; });
    });
    const tallest = Math.max(...cards.map((c) => c.offsetHeight));
    cards.forEach((c) => { c.style.minHeight = tallest + 'px'; });
  };
  let raf = 0;
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(equalize); };
  equalize();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  window.addEventListener('load', schedule);
  window.addEventListener('resize', schedule);
})();

document.querySelectorAll('.media-stage-art video:not([data-ambient])').forEach((video) => {
  const stage = video.closest('.venture-media') || video.closest('.media-stage');
  if (!stage || stage.querySelector('.video-toggle')) return;
  video.removeAttribute('controls');
  video.removeAttribute('autoplay');
  video.autoplay = false;
  video.pause();
  video.muted = false;
  video.defaultMuted = false;
  video.removeAttribute('muted');
  video.disablePictureInPicture = true;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'video-toggle';
  stage.appendChild(btn);
  const sync = () => {
    const playing = !video.paused && !video.ended;
    btn.textContent = playing ? '❚❚' : '▶';
    btn.setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + (video.getAttribute('aria-label') || 'video'));
    stage.classList.toggle('is-paused', !playing);
  };
  // Play watchdog: only while the visitor has asked this clip to play. If the
  // clip claims to be playing but currentTime stops moving (a decoder stall,
  // seen in WebView2), nudge it and call play() again; if something other than
  // the visitor pauses it, resume. Never starts a clip on its own.
  let wantPlay = false;
  let lastT = -1;
  let stuck = 0;
  const resume = () => {
    if (!wantPlay || document.hidden) return;
    video.play().catch(() => {});
  };
  const toggle = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (video.paused) {
      wantPlay = true; lastT = -1; stuck = 0;
      video.muted = false; video.volume = 1;
      video.play().catch(() => { wantPlay = false; sync(); });
    } else {
      wantPlay = false;
      video.pause();
    }
  };
  btn.addEventListener('click', toggle);
  video.addEventListener('click', toggle);
  video.addEventListener('play', sync);
  video.addEventListener('pause', () => {
    sync();
    if (wantPlay && !video.ended) setTimeout(resume, 250);
  });
  video.addEventListener('stalled', resume);
  video.addEventListener('waiting', () => setTimeout(resume, 500));
  document.addEventListener('visibilitychange', resume);
  setInterval(() => {
    if (!wantPlay || document.hidden) { lastT = -1; stuck = 0; return; }
    if (video.paused) { resume(); return; }
    const t = video.currentTime;
    if (lastT >= 0 && Math.abs(t - lastT) < 0.01 && video.readyState >= 2) {
      stuck += 1;
      if (stuck >= 2) {
        stuck = 0;
        try { video.currentTime = (t + 0.05) % (video.duration || Infinity); } catch (err) { /* ignore */ }
        resume();
      }
    } else {
      stuck = 0;
    }
    lastT = t;
  }, 1000);
  sync();
});
