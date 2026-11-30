// Rippling American flag behind the home page name.
// Draws the flag once to an offscreen canvas, then each frame redraws it in thin
// vertical slices shifted by a traveling wave (pinned at the pole side), with
// light/shade from the wave's slope so the folds read as cloth.
(function () {
  var canvas = document.querySelector('.hero-flag');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- the flag artwork (US flag proportions: 1.9 : 1, 13 stripes, 50 stars) ---
  var FW = 1520, FH = 800;
  var flag = document.createElement('canvas'); flag.width = FW; flag.height = FH;
  var f = flag.getContext('2d');
  var RED = '#b22234', WHITE = '#ffffff', BLUE = '#3c3b6e';
  var sh = FH / 13;
  for (var i = 0; i < 13; i++) { f.fillStyle = i % 2 ? WHITE : RED; f.fillRect(0, Math.floor(i * sh), FW, Math.ceil(sh) + 1); }
  var cw = FW * 0.4, ch = sh * 7;
  f.fillStyle = BLUE; f.fillRect(0, 0, cw, ch);
  function star(cx, cy, r) {
    f.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.382 : r;
      f.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
    }
    f.closePath(); f.fill();
  }
  f.fillStyle = WHITE;
  var gx = cw / 12, gy = ch / 10, sr = sh * 0.616 / 2;
  for (var row = 0; row < 9; row++) {
    var odd = row % 2 === 1, n = odd ? 5 : 6;
    for (var col = 0; col < n; col++) star(gx * (odd ? 2 + col * 2 : 1 + col * 2), gy * (row + 1), sr);
  }

  // --- sizing ---
  var W = 0, H = 0, dpr = 1;
  function resize() {
    var r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(lastT);
  }

  // --- one frame ---
  var lastT = 0;
  function draw(t) {
    lastT = t;
    ctx.clearRect(0, 0, W, H);
    // cover the hero, a little oversized so the wave never shows an edge
    var scale = Math.max(W / FW, H / FH) * 1.12;
    var dw = FW * scale, dh = FH * scale;
    var ox = (W - dw) / 2, oy = (H - dh) / 2;
    var amp = Math.min(H * 0.045, 22), wl = Math.max(W, 600) / 1.6, speed = 0.0016;
    var step = 3;
    for (var x = 0; x < W; x += step) {
      var u = (x - ox) / dw;                    // 0 at the pole side, 1 at the fly end
      var pin = Math.min(1, Math.max(0.15, u));  // the pole side moves less
      var ph = x / wl * Math.PI * 2 - t * speed;
      var y = Math.sin(ph) * amp * pin + Math.sin(ph * 0.53 + 1.3) * amp * 0.45 * pin;
      var sx = u * FW;
      ctx.drawImage(flag, sx, 0, step / scale + 0.5, FH, x, oy + y, step + 0.6, dh);
      var slope = Math.cos(ph) * pin;            // fold lighting
      ctx.fillStyle = slope > 0 ? 'rgba(255,255,255,' + (slope * 0.16).toFixed(3) + ')' : 'rgba(0,0,30,' + (-slope * 0.22).toFixed(3) + ')';
      ctx.fillRect(x, oy + y, step + 0.6, dh);
    }
  }

  // --- animate only while visible ---
  var running = false, raf = 0, visible = true;
  function loop(t) { draw(t); raf = requestAnimationFrame(loop); }
  function update() {
    var should = visible && !document.hidden && !still;
    if (should && !running) { running = true; raf = requestAnimationFrame(loop); }
    if (!should && running) { running = false; cancelAnimationFrame(raf); }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; update(); }).observe(canvas);
  }
  document.addEventListener('visibilitychange', update);
  window.addEventListener('resize', resize);
  resize();
  update();
})();
