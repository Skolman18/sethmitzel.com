// Site video player for videos placed inside pages (blog posts etc.).
// Same player as watch.html: clean thumbnail until clicked, then YouTube's
// own controls hidden behind letterbox bars with the site's own bar at the
// bottom (play/pause, progress, time, CC, fullscreen). No YouTube title,
// channel, or logo shows. Views still count on YouTube.
//
// Usage: <button class="watch-player" type="button" data-video="VIDEO_ID" aria-label="Play TITLE"></button>
//        <script src="player.js"></script>
(function () {
  var apiRequested = false, apiWaiters = [], count = 0;

  function mount(player) {
  var id = player.getAttribute('data-video') || '';
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return;
  var holderId = 'yt-holder-' + (++count);
  var label = (player.getAttribute('aria-label') || '').replace(/^Play /, '');

  function thumb(vid, lazy) {
    var img = document.createElement('img');
    img.src = 'https://i.ytimg.com/vi/' + vid + '/maxresdefault.jpg';
    img.alt = ''; if (lazy) img.loading = 'lazy';
    img.onerror = function () { img.onerror = null; img.src = 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg'; };
    return img;
  }

  player.appendChild(thumb(id));
  player.addEventListener('click', function () {
    startPlayer();
  }, { once: true });

  // Minimal custom player (YouTube IFrame API, YouTube's own controls hidden):
  // on hover just a clean bar across the bottom — play/pause, a progress bar,
  // captions toggle, time, fullscreen. Nothing at the top, no YouTube buttons.
  // ±10s skip lives on the keyboard only (arrow keys, + / -), not on screen.
  // Captions start OFF (YouTube remembers the on/off setting otherwise) and
  // the CC button in the bar toggles them. YouTube's own title/controls show
  // for ~3s after every play/resume/seek and no overlay reliably covers the
  // whole frame, so the player covers just the top and bottom strips (where
  // the title bar and controls live) with black letterbox bars — the middle
  // of the video stays visible and playing from the first frame. The bars
  // fade out once the controls have auto-hidden; while paused they stay up,
  // since YouTube's paused UI doesn't auto-hide. Falls back to YouTube's own
  // player if the API can't load.
  var box = null, yt = null, bar = null, fill = null, timeEl = null, playBtn = null, ccBtn = null, ccOn = false, barTimer = null, barsTimer = null;

  // Letterbox bars: black bars top and bottom that hide YouTube's own
  // title/controls (they show for ~3s after every play/resume/seek) while
  // the middle of the video stays visible and playing from the first frame.
  // The bars snap on instantly and fade out once the controls have
  // auto-hidden; while paused they stay up, since YouTube's paused UI
  // doesn't auto-hide.
  function showBars() {
    if (!box) return;
    clearTimeout(barsTimer);
    box.classList.add('letterboxed');
    if (yt && yt.getPlayerState && yt.getPlayerState() === 1) {
      barsTimer = setTimeout(function () {
        box.classList.remove('letterboxed');
      }, 4500);
    }
  }

  function fmt(s) {
    s = Math.max(0, Math.floor(s || 0));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function showBar() {
    if (!bar) return;
    bar.classList.add('show');
    clearTimeout(barTimer);
    barTimer = setTimeout(function () {
      if (yt && yt.getPlayerState && yt.getPlayerState() === 1) bar.classList.remove('show');
    }, 3000);
  }

  function tick() {
    if (!yt || !yt.getCurrentTime || !yt.getDuration) return;
    var d = yt.getDuration() || 0, c = yt.getCurrentTime() || 0;
    if (fill) fill.style.width = (d ? Math.min(100, (c / d) * 100) : 0) + '%';
    if (timeEl) timeEl.textContent = fmt(c) + ' / ' + fmt(d);
  }

  function updateCCBtn() {
    if (!ccBtn) return;
    ccBtn.classList.toggle('cc-on', ccOn);
    ccBtn.setAttribute('aria-label', ccOn ? 'Turn captions off' : 'Turn captions on');
    ccBtn.setAttribute('aria-pressed', ccOn ? 'true' : 'false');
  }

  function toggleCC() {
    if (!yt) return;
    if (ccOn) {
      yt.unloadModule('captions');
      ccOn = false;
    } else {
      yt.loadModule('captions');
      var tracks = [];
      try { tracks = yt.getOption('captions', 'tracklist') || []; } catch (err) {}
      var track = null;
      for (var i = 0; i < tracks.length; i++) {
        if (tracks[i].languageCode === 'en') { track = tracks[i]; break; }
      }
      try { yt.setOption('captions', 'track', track || { languageCode: 'en' }); } catch (err) {}
      ccOn = true;
    }
    updateCCBtn();
    showBar();
  }

  function togglePlay() {
    if (!yt || !yt.getPlayerState) return;
    if (yt.getPlayerState() === 1) yt.pauseVideo(); else yt.playVideo();
    // Keep focus on the player box: the big play button hides while playing,
    // which would drop focus to the page and break the arrow-key seeks.
    if (box) box.focus({ preventScroll: true });
    showBar();
  }

  function skip(sec) {
    if (!yt || !yt.getCurrentTime || !yt.getDuration) return;
    var d = yt.getDuration() || 0, c = yt.getCurrentTime() || 0;
    yt.seekTo(Math.max(0, Math.min(d, c + sec)), true);
    showBars(); // seeking brings YouTube's UI back too
    tick(); showBar();
  }

  function toggleFullscreen() {
    if (!box) return;
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (box.requestFullscreen) box.requestFullscreen();
  }

  function onState(e) {
    if (!box) return;
    if (e.data === 1) { // playing — bars up: YouTube's own title/controls
      // show for a few seconds after every play/resume
      box.classList.remove('paused');
      if (playBtn) { playBtn.textContent = '❚❚'; playBtn.setAttribute('aria-label', 'Pause'); }
      showBars();
      showBar();
    } else { // paused / ended / buffering — show the bar + big play button
      box.classList.add('paused');
      if (playBtn) { playBtn.textContent = '▶'; playBtn.setAttribute('aria-label', 'Play'); }
      if (bar) bar.classList.add('show');
      if (e.data === 2 || e.data === 0) showBars(); // paused / ended: bars stay up (no auto-hide while paused)
    }
    tick();
  }

  function wireBox() {
    playBtn = box.querySelector('.pb-play');
    bar = box.querySelector('.player-bar');
    fill = box.querySelector('.pb-fill');
    timeEl = box.querySelector('.pb-time');
    ccBtn = box.querySelector('.pb-cc');
    var track = box.querySelector('.pb-track');
    bar.addEventListener('click', function (e) {
      e.stopPropagation();
      var btn = e.target.closest('button');
      if (!btn) return;
      if (btn.classList.contains('pb-play')) togglePlay();
      else if (btn.hasAttribute('data-cc')) toggleCC();
      else if (btn.hasAttribute('data-full')) toggleFullscreen();
      // Focus stays on the player box so arrow keys / space keep working
      // after clicking a bar button (a focused button would also double-fire
      // on Space: once from the key handler, once from the button itself).
      box.focus({ preventScroll: true });
    });
    track.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!yt || !yt.getDuration) return;
      var r = track.getBoundingClientRect();
      var frac = (e.clientX - r.left) / r.width;
      yt.seekTo(Math.max(0, Math.min(1, frac)) * (yt.getDuration() || 0), true);
      showBars(); // seeking brings YouTube's UI back too
      tick(); showBar();
    });
    // Clicking the video itself toggles play/pause (the iframe swallows clicks,
    // so a transparent catcher above it takes them instead).
    box.querySelector('.pb-catcher').addEventListener('click', function () { box.focus({ preventScroll: true }); togglePlay(); });
    box.querySelector('.pb-bigplay').addEventListener('click', function () { box.focus({ preventScroll: true }); togglePlay(); });
    // Keyboard: listen on the document, not just the player box — focus can
    // sit on the box, on a bar button, or on the page body after a click, and
    // the keys must work in all of those. Ignore keys when focus is on
    // something else on the page (e.g. a link in More videos) so Space still
    // activates that instead of toggling play.
    document.addEventListener('keydown', function (e) {
      if (!box || !document.contains(box)) return;
      var t = document.activeElement;
      if (t && t !== document.body && !box.contains(t)) return;
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); togglePlay(); }
      else if (e.key === 'ArrowLeft' || e.key === '-') { e.preventDefault(); skip(-10); }
      else if (e.key === 'ArrowRight' || e.key === '+' || e.key === '=') { e.preventDefault(); skip(10); }
      else if (e.key === 'f') { toggleFullscreen(); }
    });
    setInterval(tick, 250);
  }

  function fallbackEmbed() {
    if (!box) return;
    var iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0&modestbranding=1&cc_load_policy=0';
    iframe.title = label || 'Video';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allowFullscreen = true;
    box.innerHTML = '';
    box.className = 'watch-player playing';
    box.classList.remove('letterboxed'); clearTimeout(barsTimer); // the fallback has YouTube's own controls; don't cover it
    box.appendChild(iframe);
  }

  function createYTPlayer() {
    yt = new YT.Player(holderId, {
      videoId: id,
      playerVars: { autoplay: 1, controls: 0, modestbranding: 1, rel: 0, playsinline: 1, iv_load_policy: 3, cc_load_policy: 0 },
      events: {
        onReady: function (e) { e.target.unloadModule('captions'); e.target.playVideo(); },
        onStateChange: onState,
        onError: function () { fallbackEmbed(); }
      }
    });
  }

  function startPlayer() {
    box = document.createElement('div');
    box.className = 'watch-player playing paused';
    box.tabIndex = 0;
    box.innerHTML =
      '<div id="' + holderId + '"></div>' +
      '<div class="pb-catcher" aria-hidden="true"></div>' +
      '<div class="pb-mask-top" aria-hidden="true"></div>' +
      '<div class="pb-mask-bottom" aria-hidden="true"></div>' +
      '<button class="pb-bigplay" type="button" aria-label="Play">▶</button>' +
      '<div class="player-bar">' +
        '<button class="pb-btn pb-play" type="button" aria-label="Play">▶</button>' +
        '<div class="pb-track" role="slider" aria-label="Seek"><div class="pb-fill"></div></div>' +
        '<span class="pb-time">0:00 / 0:00</span>' +
        '<button class="pb-btn pb-cc" type="button" data-cc aria-label="Turn captions on" aria-pressed="false">CC</button>' +
        '<button class="pb-btn pb-full" type="button" data-full aria-label="Fullscreen"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>' +
      '</div>';
    player.replaceWith(box);
    wireBox();
    showBars(); // cover the load flash while the player starts up
    box.focus({ preventScroll: true }); // keys work from the first press
    if (window.YT && window.YT.Player) { createYTPlayer(); return; }
    var tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    var fallbackTimer = setTimeout(function () { if (!yt) fallbackEmbed(); }, 6000);
    apiWaiters.push(function () { clearTimeout(fallbackTimer); if (!yt) createYTPlayer(); });
    if (!apiRequested) {
      apiRequested = true;
      window.onYouTubeIframeAPIReady = function () { apiWaiters.splice(0).forEach(function (f) { f(); }); };
      tag.onerror = function () { clearTimeout(fallbackTimer); fallbackEmbed(); };
      document.head.appendChild(tag);
    }
  }

  }

  document.querySelectorAll('.watch-player[data-video]').forEach(mount);
})();
