/* загрузка «Нарезка»: буквы взлетают, шаветка режет их на лету.
   Все движения посчитаны заранее и отданы браузеру готовыми дорожками (transform и opacity).
   Их крутит система, а не код страницы, поэтому сборка 3D-модели анимацию не дёргает */
(function () {
  var D = document.documentElement, C = D.classList, box, st, over = false, full = true, live = [], clock, T = 1.95, GAP = .65, CUT = .5, NS = 'http://www.w3.org/2000/svg';
  var GL = {"M":[720,"M27 0V710H173L360 176L547 710H693V0H572V454L418 28H303L148 454V0Z"],"A":[800,"M352 710H448L773 0H637L581 121H219L163 0H27ZM535 220 400 511 265 220Z"],"N":[604,"M27 0V710H162L456 197V710H577V0H442L148 513V0Z"],"T":[643,"M261 0V609H27V710H616V609H382V0Z"],"I":[175,"M27 0V710H148V0Z"],"S":[586,"M543 524H427Q423 553 406 577Q388 601 360 616Q333 630 298 630Q269 630 244 622Q219 614 201 599Q183 584 173 564Q163 545 163 523Q163 490 180 469Q196 448 224 434Q253 420 288 410Q323 399 361 388Q399 376 434 362Q469 348 498 326Q526 304 542 273Q559 242 559 197Q559 147 538 108Q517 70 480 43Q443 16 394 2Q345 -11 290 -11Q215 -11 157 14Q99 38 65 86Q31 135 27 206H143Q147 180 158 157Q170 134 189 117Q208 100 234 90Q259 80 290 80Q323 80 350 88Q378 96 399 111Q420 126 432 146Q443 166 443 189Q443 223 426 244Q409 266 381 280Q353 295 318 306Q282 318 244 330Q207 341 172 356Q137 371 108 393Q80 415 64 446Q47 478 47 523Q47 562 64 598Q80 634 112 662Q144 689 191 705Q238 721 298 721Q369 721 422 696Q475 670 506 626Q537 581 543 524Z"]}, BL = 'M125.0,12.1 123.9,5.5 122.1,-0.5 119.9,-5.4 117.4,-8.2 113.6,-10.1 110.1,-11.1 98.6,-13.0 86.8,-13.6 75.5,-13.4 61.8,-11.9 45.4,-9.2 34.1,-8.1 22.1,-7.8 -0.8,-7.9 -3.8,-7.0 -5.5,-5.8 -7.5,-2.8 -7.9,-0.9 -7.6,2.2 -6.4,4.6 -4.0,6.8 -1.2,7.8 1.5,7.8 6.1,6.9 16.0,2.5 21.9,1.1 30.5,0.2 35.2,0.2 39.4,0.9 43.4,2.5 46.2,4.6 48.9,7.6 51.5,12.4 52.8,13.2 124.0,13.2 124.9,12.6Z', HD = 'M-8.0,-1.4 -7.8,2.4 -6.6,4.6 -4.4,6.8 -1.2,7.9 10.5,8.4 27.8,10.4 58.0,15.1 75.9,17.4 88.9,18.0 104.5,17.5 111.2,16.9 119.6,15.4 123.4,14.0 125.1,12.5 126.8,9.1 128.0,3.1 128.8,-4.0 129.0,-11.4 128.5,-13.0 127.0,-14.0 30.1,-14.0 29.5,-13.5 29.5,-12.8 31.6,-10.6 32.2,-8.9 32.1,-6.9 30.6,-4.4 27.9,-2.9 23.9,-2.2 18.8,-2.5 13.8,-3.8 4.0,-7.5 1.8,-8.0 -1.2,-8.0 -2.9,-7.6 -5.2,-6.2 -7.1,-4.0Z';
  var W, H, big, G, tall, uid = 0, INK = '#e4e8d4';
  function off() { over = true; C.remove('nj', 'hold', 'holdw'); if (box) box.remove(); box = null }
  function el(tag, p, css) { var e = document.createElement(tag); if (css) e.style.cssText = css; (p || st).append(e); return e }
  /* буква в квадрате со стороной f, центр в центре буквы. cut: угол и сторона, half рисует половину со срезом */
  function glyph(p, ch, f, w, cut, sg) {
    var id = 'njc' + uid++, g = GL[ch], path = '<path d="' + g[1] + '" transform="translate(' + -(w || g[0]) / 2 + ' 355) scale(1 -1)"', s = el('div', p, 'position:absolute;left:0;top:0;width:' + f + 'px;height:' + f + 'px;margin:' + -f / 2 + 'px 0 0 ' + -f / 2 + 'px;will-change:transform,opacity');
    s.innerHTML = '<svg viewBox="-500 -500 1000 1000" width="' + f + '" height="' + f + '" style="display:block;overflow:visible">' + (cut == null ? path + ' fill="' + INK + '"/>' :
      '<clipPath id="' + id + '">' + path + '/></clipPath><g clip-path="url(#' + id + ')"><g transform="rotate(' + cut * 57.29578 + ')"><path fill="' + INK + '" d="M-1500 0H1500V' + sg * 1500 + 'H-1500Z"/><path fill="#b5c492" d="M-1500 0H1500V' + sg * 38 + 'H-1500Z"/></g></g>') + '</svg>'; return s;
  }
  function tf(x, y, a, z) { return 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + a.toFixed(4) + 'rad)' + (z == null ? '' : ' scale(' + z + ')') }
  /* дорожка: fn(секунда) даёт transform, на экране она только с t0 до t1, потом ждёт следующего круга */
  function track(e, delay, t0, t1, n, fn, wave) {
    var k = [{ offset: 0, opacity: 0, transform: fn(t0) }], i, life = T; if (t0 > 0) k.push({ offset: t0 / life, opacity: 0, transform: fn(t0) }); else k = [];
    for (i = 0; i <= n; i++) { var t = t0 + (t1 - t0) * i / n; k.push({ offset: t / life, opacity: 1, transform: fn(t) }) }
    k.push({ offset: t1 / life, opacity: 0, transform: fn(t1) }, { offset: 1, opacity: 0, transform: fn(t1) });
    e.style.opacity = 0; /* вне дорожки и после отмены заготовка не видна */
    var a = e.animate(k, { duration: life * 1000, delay: delay * 1000, iterations: Infinity, fill: 'both', easing: 'linear' }); live.push({ a: a, d: delay, w: wave }); return a;
  }
  function pose(x0, y0, vx, vy, a0, va, t) { return [x0 + vx * t, y0 + vy * t + G * t * t / 2, a0 + va * t] }
  function wave(i, q) {
    var at = i * GAP, two = [0, 1].map(function (j) { var ch = q[j], v = Math.sqrt(2 * G * q[4 + j] * H), o = { ch: ch, x: q[2 + j] * W, y: H + big * .55, vx: q[6 + j] * W, vy: -v, a: q[8 + j], va: q[10 + j] }; o.c = pose(o.x, o.y, o.vx, o.vy, o.a, o.va, CUT); return o });
    var A = two[0].c, B = two[1].c, ang = Math.max(-.7, Math.min(.7, Math.atan((B[1] - A[1]) / (B[0] - A[0] || 1)))), mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, dir = i % 2 ? -1 : 1, L = Math.max(W, H) * .75;
    two.forEach(function (o) {
      var P = o.c, vyc = o.vy + G * CUT, la = ang - P[2];
      track(glyph(st, o.ch, big), at, 0, CUT, 12, function (t) { var p = pose(o.x, o.y, o.vx, o.vy, o.a, o.va, t); return tf(p[0], p[1], p[2]) }, i);
      [1, -1].forEach(function (sg) {
        var nx = -Math.sin(ang) * sg, ny = Math.cos(ang) * sg, ln = [-Math.sin(la) * sg, Math.cos(la) * sg], k = big * .15, ox = ln[0] * k, oy = ln[1] * k, s = Math.sin(P[2]), c = Math.cos(P[2]), X = P[0] + ox * c - oy * s, Y = P[1] + ox * s + oy * c, e = glyph(st, o.ch, big, 0, la, sg), va = o.va + sg * (1.7 + o.va * .4);
        e.style.transformOrigin = 'calc(50% + ' + ox + 'px) calc(50% + ' + oy + 'px)';
        track(e, at, CUT, 1.6, 22, function (t) { t -= CUT; var p = pose(X, Y, o.vx + nx * H * .4 + dir * Math.cos(ang) * H * .1, vyc * .35 + ny * H * .4 - H * .2, P[2], va, t); return tf(p[0] - ox, p[1] - oy, p[2]) }, i);
      });
      for (var n = 0; n < 7; n++) { var r = Math.max(W * .5, H) * (.003 + (n * 37 % 7) * .0011), da = ang + (dir < 0 ? Math.PI : 0) + (n * 53 % 11 - 5) * .11, v = H * (.35 + (n * 29 % 9) * .12), d = el('i', st, 'position:absolute;left:0;top:0;width:' + r * 3.2 + 'px;height:' + r * 2 + 'px;margin:' + -r + 'px 0 0 ' + -r * 1.6 + 'px;border-radius:50%;background:' + (n % 3 ? '#b5c492' : '#e9eddb'));
        (function (da, v, end) { track(d, at, CUT, CUT + end, 9, function (t) { t -= CUT; var vx = Math.cos(da) * v, vy = Math.sin(da) * v - H * .15, f = (1 - Math.exp(-1.6 * t)) / 1.6; return tf(P[0] + vx * f, P[1] + vy * f + G * .3 * t * t, Math.atan2(vy + G * .6 * t, vx), Math.max(.01, Math.min(1, (1 - t / end) * 2.5)).toFixed(2)) }, i) })(da, v, .4 + n * .055) }
    });
    blade(mx, my, ang, L * dir, function (e, t0, t1, n, fn) { track(e, at, t0, t1, n, fn, i) }, CUT);
  }
  /* бритва и белый след за ней: след растёт от начала, потом сжимается к концу */
  function blade(x, y, a, L, add, at) {
    var an = L > 0 ? a : a + Math.PI, l = Math.abs(L), z = Math.max(W * .16, Math.min(H, W) * .3) / 125, th = Math.max(5, H * .011) * 2, cx = Math.cos(an), sy = Math.sin(an);
    var s = el('div', st, 'position:absolute;left:0;top:0;width:' + 2 * l + 'px;height:' + th + 'px;margin-top:' + -th / 2 + 'px;transform-origin:0 50%;will-change:transform'); s.innerHTML = '<svg viewBox="0 -10 100 20" preserveAspectRatio="none" width="100%" height="100%" style="display:block"><path fill="#fbfcf4" d="M0 0Q70 -4 100 -10V10Q70 4 0 0Z"/></svg>';
    add(s, at - .09, at + .2, 14, function (t) { t -= at - .09; var h = Math.min(1, t / .17), b = Math.max(0, Math.min(1, (t - .09) / .2)); return 'translate3d(' + (x + cx * l * (2 * b - 1)).toFixed(1) + 'px,' + (y + sy * l * (2 * b - 1)).toFixed(1) + 'px,0) rotate(' + an.toFixed(4) + 'rad) scale(' + Math.max(.001, h - b).toFixed(4) + ',1)' });
    var r = el('div', st, 'position:absolute;left:0;top:0;width:0;height:0;will-change:transform'), f = Math.cos(an) < 0 ? -1 : 1, px = 270 * z; r.innerHTML = '<svg viewBox="-255 -25 270 50" width="' + px + '" height="' + 50 * z + '" style="position:absolute;left:' + -255 * z + 'px;top:' + -25 * z + 'px;overflow:visible"><g transform="scale(1 ' + f + ') translate(-118 0)"><path fill="#f4f6ea" d="' + BL + '"/><g transform="rotate(180) scale(1 -1)"><path fill="#b5c492" d="' + HD + '"/></g><circle r="4" fill="#2b2c26"/></g></svg>';
    add(r, at - .09, at + .09, 2, function (t) { var u = (t - at + .09) / .18 * 2 - 1; return tf(x + cx * l * u, y + sy * l * u, an) });
  }
  /* финал: шесть букв садятся на обложку, последний удар проходит по слову */
  function finale(sl, f, ev) {
    var my = sl[0].y - f * .36, a = -8 * Math.PI / 180, t8 = Math.tan(a), LAND = 740, once = function (e, k, o) { o.fill = 'both'; return e.animate(k, o) };
    [-1, 1].forEach(function (sg) {
      var y0 = my - W * .5 * t8, y1 = my + W * .5 * t8, far = sg < 0 ? -H : 2 * H, e = .6 * -sg, h = el('div', st, 'position:absolute;inset:0;will-change:transform;clip-path:polygon(0 ' + (y0 + e) + 'px,100% ' + (y1 + e) + 'px,100% ' + far + 'px,0 ' + far + 'px)');
      sl.forEach(function (s, i) {
        var g = glyph(h, s.ch, f, s.w / f * 1000), x = s.x + s.w / 2, y = s.y - f * .355, k = []; for (var n = 0; n <= 20; n++) { var q = n / 20 - 1, u = 1 + 2.2 * q * q * q + 1.2 * q * q; k.push({ offset: n / 20, opacity: n ? 1 : 0, transform: tf(x + (1 - u) * (i - 2.5) * -W * .05, y + (1 - u) * H * .75, (1 - u) * (i % 2 ? 1.1 : -1.1), (1 + (1 - Math.min(1, u)) * .5).toFixed(3)) }) }
        once(g, k, { duration: 500, delay: i * 45 });
      });
      var k = []; for (var n = 0; n <= 14; n++) { var v = n / 14, q = Math.sin(v * Math.PI) * Math.pow(1 - v, .6) * f * .09; k.push({ transform: 'translate3d(' + -q * sg * .5 + 'px,' + q * sg + 'px,0)' }) } once(h, k, { duration: 340, delay: LAND + 90 });
    });
    blade(W / 2, my, a, W * .75, function (e, t0, t1, n, fn) { var k = []; for (var i = 0; i <= n; i++) k.push({ offset: i / n, opacity: 1, transform: fn(t0 + (t1 - t0) * i / n) }); e.style.opacity = 0; e.animate(k, { duration: (t1 - t0) * 1000, delay: LAND + (t0 + .09) * 1000 }) }, 0);
    setTimeout(ev.slash, LAND + 170); setTimeout(ev.done, LAND + 560); setTimeout(ev.off, LAND + 1000);
  }
  window.NJ = { off: off, active: function () { return !!box && !over },
    /* ready зовёт app.js, когда всё собрано; обещание выполняется, когда пора выпускать 3D-бритву */
    ready: function () { return new Promise(function (res) {
      var S = [].slice.call(document.querySelectorAll('#up .word span')), wd = document.querySelector('#up .word'), f = parseFloat(getComputedStyle(wd).fontSize), b = wd.getBoundingClientRect().bottom - parseFloat(getComputedStyle(D).getPropertyValue('--bl')) * f, top = scrollY < innerHeight * .3, once = function () { if (res) { res(); res = null } };
      if (!top) { box.style.cssText = 'opacity:0;transition:opacity .35s'; setTimeout(off, 380); return once() } /* страницу обновили не на обложке: просто открываем */
      var sl = S.map(function (e) { var r = e.getBoundingClientRect(); return { ch: e.textContent, x: r.left, w: r.width, y: b } });
      /* ждём ближайшего удара, новые буквы больше не взлетают, упавшие долетают сами */
      var now = (clock.currentTime || 0) / 1000, n = Math.max(full ? 2 : 0, Math.ceil((now - CUT) / GAP)); if (now < .05 && !full) n = -1;
      live.forEach(function (q) { var last = Math.floor((n - q.w) / 3) + 1; if (last < 1) q.a.cancel(); else q.a.effect.updateTiming({ iterations: last }) });
      setTimeout(function () { if (!box) return once(); box.classList.add('open'); finale(sl, f, { slash: function () { C.remove('hold'); setTimeout(once, 200) }, done: function () { C.remove('holdw') }, off: function () { once(); off() } }) }, Math.max(0, n < 0 ? 0 : CUT + n * GAP + .2 - now) * 1000);
      setTimeout(function () { if (res) { off(); once() } }, 7000);
    }) } };
  try {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches || sessionStorage.mantis || !Element.prototype.animate) return;
    try { full = /[?&]full/.test(location.search) || !(Date.now() - localStorage.mantisSeen < 432e5); localStorage.mantisSeen = Date.now() } catch (e) {}
    box = document.createElement('div'); box.id = 'nj'; box.setAttribute('aria-hidden', 'true'); document.body.append(box); st = el('div', box); C.add('nj', 'nja', 'hold', 'holdw');
    W = box.clientWidth; H = box.clientHeight; tall = W / H < .8; big = Math.round(tall ? W * .5 : Math.min(H * .47, parseFloat(getComputedStyle(document.querySelector('#up .word')).fontSize) * 1.1)); G = 4 * H;
    /* буквы пары, x, высота броска, снос, наклон, вращение */
    (tall ? [['M', 'A', .32, .68, .8, .74, .02, -.02, -.3, .35, .9, -1.1], ['N', 'T', .7, .32, .75, .82, -.02, .02, .3, -.25, -.8, 1.2], ['I', 'S', .34, .67, .83, .76, .02, -.01, -.4, .2, 1.3, -.9]] : [['M', 'A', .33, .57, .8, .75, .02, -.02, -.3, .35, .9, -1.1], ['N', 'T', .68, .44, .76, .82, -.02, .02, .3, -.25, -.8, 1.2], ['I', 'S', .42, .62, .82, .76, .02, -.01, -.4, .2, 1.3, -.9]]).forEach(function (q, i) { wave(i, q) });
    clock = live[0].a;
  } catch (e) { off() }
})();
