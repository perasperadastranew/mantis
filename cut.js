/* загрузка «Нарезка»: буквы взлетают, шаветка режет их на лету, рубить можно и самому.
   Всё рисует отдельный поток на своём холсте, поэтому сборка 3D-модели анимацию не дёргает.
   Не умеет браузер, поток молчит или уже была ошибка: остаётся раскрытие из #ld */
(function () {
  var D = document.documentElement, C = D.classList, cv, w, up = false, over = false, full = true, on = {};
  function work(PM, root) {
    var GL = {"M":[720,"M27 0V710H173L360 176L547 710H693V0H572V454L418 28H303L148 454V0Z"],"A":[800,"M352 710H448L773 0H637L581 121H219L163 0H27ZM535 220 400 511 265 220Z"],"N":[604,"M27 0V710H162L456 197V710H577V0H442L148 513V0Z"],"T":[643,"M261 0V609H27V710H616V609H382V0Z"],"I":[175,"M27 0V710H148V0Z"],"S":[586,"M543 524H427Q423 553 406 577Q388 601 360 616Q333 630 298 630Q269 630 244 622Q219 614 201 599Q183 584 173 564Q163 545 163 523Q163 490 180 469Q196 448 224 434Q253 420 288 410Q323 399 361 388Q399 376 434 362Q469 348 498 326Q526 304 542 273Q559 242 559 197Q559 147 538 108Q517 70 480 43Q443 16 394 2Q345 -11 290 -11Q215 -11 157 14Q99 38 65 86Q31 135 27 206H143Q147 180 158 157Q170 134 189 117Q208 100 234 90Q259 80 290 80Q323 80 350 88Q378 96 399 111Q420 126 432 146Q443 166 443 189Q443 223 426 244Q409 266 381 280Q353 295 318 306Q282 318 244 330Q207 341 172 356Q137 371 108 393Q80 415 64 446Q47 478 47 523Q47 562 64 598Q80 634 112 662Q144 689 191 705Q238 721 298 721Q369 721 422 696Q475 670 506 626Q537 581 543 524Z"]}, BL = 'M125.0,12.1 123.9,5.5 122.1,-0.5 119.9,-5.4 117.4,-8.2 113.6,-10.1 110.1,-11.1 98.6,-13.0 86.8,-13.6 75.5,-13.4 61.8,-11.9 45.4,-9.2 34.1,-8.1 22.1,-7.8 -0.8,-7.9 -3.8,-7.0 -5.5,-5.8 -7.5,-2.8 -7.9,-0.9 -7.6,2.2 -6.4,4.6 -4.0,6.8 -1.2,7.8 1.5,7.8 6.1,6.9 16.0,2.5 21.9,1.1 30.5,0.2 35.2,0.2 39.4,0.9 43.4,2.5 46.2,4.6 48.9,7.6 51.5,12.4 52.8,13.2 124.0,13.2 124.9,12.6Z', HD = 'M-8.0,-1.4 -7.8,2.4 -6.6,4.6 -4.4,6.8 -1.2,7.9 10.5,8.4 27.8,10.4 58.0,15.1 75.9,17.4 88.9,18.0 104.5,17.5 111.2,16.9 119.6,15.4 123.4,14.0 125.1,12.5 126.8,9.1 128.0,3.1 128.8,-4.0 129.0,-11.4 128.5,-13.0 127.0,-14.0 30.1,-14.0 29.5,-13.5 29.5,-12.8 31.6,-10.6 32.2,-8.9 32.1,-6.9 30.6,-4.4 27.9,-2.9 23.9,-2.2 18.8,-2.5 13.8,-3.8 4.0,-7.5 1.8,-8.0 -1.2,-8.0 -2.9,-7.6 -5.2,-6.2 -7.1,-4.0Z';
    var c, W, H, D, tall, big, G, pb, ph, tm = 0, last = 0, P = [], dots = [], trail = [], hand = [], auto = null, shake = 0, stop = 0, lastHand = -9, fin = null, fs, word, slots = null, dead = false, speed = 1, waiters = [];
    var TAU = Math.PI * 2, INK = '#e4e8d4', rnd = function (a, b) { return a + Math.random() * (b - a) }, glyph = {};
    function till(s) { return new Promise(function (r) { waiters.push([tm + s, r]) }) }
    function setup(m) {
      W = m.W; H = m.H; D = m.D; tall = W / H < .8; big = tall ? W * .5 : Math.min(H * .47, m.fs * 1.1); G = 4 * H; var x = m.cv; x.width = W * D; x.height = H * D; c = x.getContext('2d'); pb = new Path2D(BL); ph = new Path2D(HD);
      'MANTIS'.split('').forEach(function (ch) { glyph[ch] = new Path2D(GL[ch][1]) });
    }
    function put(q, ch, x, y, f) { q.save(); q.translate(x, y); q.scale(f / 1000, -f / 1000); q.fillStyle = INK; q.fill(glyph[ch]); q.restore() }
    function toss(ch, x, dx) { P.push({ ch: ch, cuts: [], x: x * W, y: H + big * .45, vx: dx * W, vy: -Math.sqrt(2 * G * rnd(.72, .84) * H), a: rnd(-.5, .5), va: rnd(-1.6, 1.6), r: big * .36, ox: 0, oy: 0, lv: 0, cd: 0 }) }
    function splash(x, y, ang, n) { while (n--) { var a = ang + rnd(-.5, .5) + (Math.random() < .5 ? 0 : .38), v = rnd(.25, 1.5) * H; dots.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rnd(0, .3) * H, r: rnd(.0025, .011) * Math.max(W * .5, H), l: rnd(.35, .8), t: 0, c: Math.random() < .7 ? '#b5c492' : '#e9eddb' }) } }
    /* режем букву прямой через центр куска: половина помнит свои разрезы и рисуется контуром с обрезкой.
       Новых холстов нет: движок Safari падал, когда их создавали в потоке десятками */
    function slice(o, ang) {
      var la = ang - o.a;
      P.splice.apply(P, [P.indexOf(o), 1].concat([1, -1].map(function (sg) {
        var n = [-Math.sin(ang) * sg, Math.cos(ang) * sg], ln = [-Math.sin(la) * sg, Math.cos(la) * sg], k = o.r * .42;
        return { ch: o.ch, cuts: o.cuts.concat([[o.ox, o.oy, la, sg]]), x: o.x, y: o.y, vx: o.vx + n[0] * H * .42 + Math.cos(ang) * H * .12, vy: o.vy * .35 + n[1] * H * .42 - H * .22, a: o.a, va: o.va + sg * rnd(1.2, 3.2), r: o.r * .72, ox: o.ox + ln[0] * k, oy: o.oy + ln[1] * k, lv: o.lv + 1, cd: .14 };
      }))); shake = 1; stop = .045;
    }
    function piece(o) {
      var L = big * 2; c.save(); c.translate(o.x, o.y); c.rotate(o.a);
      o.cuts.forEach(function (q) { c.translate(q[0], q[1]); c.rotate(q[2]); c.beginPath(); c.rect(-L, q[3] > 0 ? 0 : -L, 2 * L, L); c.rotate(-q[2]); c.translate(-q[0], -q[1]); c.clip() });
      var gx = -GL[o.ch][0] / 2000 * big, gy = big * .355, z = big / 1000; if (!o.cuts.length) { put(c, o.ch, gx, gy, big); c.restore(); return }
      c.translate(gx, gy); c.scale(z, -z); c.clip(glyph[o.ch]); c.scale(1 / z, -1 / z); c.translate(-gx, -gy); c.fillStyle = INK; c.fillRect(-big, -big, 2 * big, 2 * big);
      o.cuts.forEach(function (q) { c.save(); c.translate(q[0], q[1]); c.rotate(q[2]); c.fillStyle = '#b5c492'; c.fillRect(-L, -big * .035, 2 * L, big * .07); c.fillStyle = '#8ea065'; c.fillRect(-L, -big * .0075, 2 * L, big * .015); c.restore() }); c.restore();
    }
    function seg(a, b) {
      var dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; if (L < 36) return;
      P.slice().forEach(function (o) { if (o.lv > 2 || o.cd > 0) return; var s = Math.sin(o.a), k = Math.cos(o.a), x = o.x + o.ox * k - o.oy * s, y = o.y + o.ox * s + o.oy * k, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)), qx = a[0] + dx * t - x, qy = a[1] + dy * t - y; if (qx * qx + qy * qy < o.r * o.r) { var an = Math.atan2(dy, dx); slice(o, an); splash(x, y, an, o.lv ? 9 : 18) } });
    }
    function slash() { /* клинок сам проходит через тех, кто сейчас в воздухе */
      var T = P.filter(function (o) { return !o.lv && o.y < H * .9 }), n = T.length; if (!n) return; var x = 0, y = 0; T.forEach(function (o) { x += o.x / n; y += o.y / n });
      var dir = Math.random() < .5 ? 1 : -1, a = n > 1 ? Math.atan((T[1].y - T[0].y) / ((T[1].x - T[0].x) || 1)) : rnd(-.6, .6); a = Math.max(-.75, Math.min(.75, a)) + rnd(-.08, .08); go(x, y, a, Math.max(W, H) * .75 * dir);
    }
    function go(x, y, a, L, dry) { auto = { x0: x - Math.cos(a) * L, y0: y - Math.sin(a) * L, x1: x + Math.cos(a) * L, y1: y + Math.sin(a) * L, t: 0, p: null, dry: dry, an: L > 0 ? a : a + Math.PI } }
    function ribbon(q, w) {
      q = q.filter(function (p) { return tm - p[2] < .17 }); if (q.length < 2) return;
      [[w * 2.6, '#d9e6b433'], [w, '#fbfcf4']].forEach(function (z) { var A = [], B = []; q.forEach(function (p, i) { var n = q[Math.min(i + 1, q.length - 1)], m = q[Math.max(i - 1, 0)], a = Math.atan2(n[1] - m[1], n[0] - m[0]), k = z[0] * Math.pow(i / (q.length - 1), 1.3) * Math.min(1, (1 - (tm - p[2]) / .17) * 1.6); A.push([p[0] - Math.sin(a) * k, p[1] + Math.cos(a) * k]); B.push([p[0] + Math.sin(a) * k, p[1] - Math.cos(a) * k]) }); c.beginPath(); A.concat(B.reverse()).forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]) }); c.closePath(); c.fillStyle = z[1]; c.fill() });
    }
    function razor(x, y, a, z) { c.save(); c.translate(x, y); c.rotate(a); c.scale(z, Math.cos(a) < 0 ? -z : z); c.translate(-118, 0); c.fillStyle = '#f4f6ea'; c.fill(pb); c.rotate(Math.PI); c.scale(1, -1); c.fillStyle = '#b5c492'; c.fill(ph); c.fillStyle = '#2b2c26'; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill(); c.restore() }
    function draw() {
      c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); if (shake > .02) c.translate(rnd(-1, 1) * shake * H * .007, rnd(-1, 1) * shake * H * .007);
      P.forEach(piece);
      dots.forEach(function (d) { c.fillStyle = d.c; c.globalAlpha = Math.min(1, (1 - d.t / d.l) * 3); c.beginPath(); c.ellipse(d.x, d.y, d.r * (1 + Math.min(1.6, Math.hypot(d.vx, d.vy) / H * 1.1)), d.r, Math.atan2(d.vy, d.vx), 0, TAU); c.fill() }); c.globalAlpha = 1;
      if (fin && slots) { /* шесть букв садятся на обложку, последний удар проходит по слову */
        var B = slots[0].y, LAND = .74; if (fin.t < LAND) slots.forEach(function (s, i) { var u = Math.max(0, Math.min(1, (fin.t - i * .045) / .5)); if (!u) return; var q = u - 1, e = 1 + 2.2 * q * q * q + 1.2 * q * q, z = 1 + (1 - Math.min(1, e)) * .5; c.save(); c.translate(s.x + s.w / 2 + (1 - e) * (i - 2.5) * -W * .05, s.y - fs * .355 + (1 - e) * H * .75); c.rotate((1 - e) * (i % 2 ? 1.1 : -1.1)); c.scale(z, z); put(c, s.ch, -s.w / 2, fs * .355, fs); c.restore() });
        else { var v = Math.max(0, Math.min(1, (fin.t - LAND - .09) / .34)), g = Math.sin(v * Math.PI) * Math.pow(1 - v, .6) * fs * .09, a = -8 * Math.PI / 180, my = B - fs * .36; [-1, 1].forEach(function (sg) { c.save(); c.translate(W / 2, my); c.rotate(a); c.beginPath(); c.rect(-W * 2, sg < 0 ? -H * 2 : 0, W * 4, H * 2); c.rotate(-a); c.translate(-W / 2, -my); c.clip(); slots.forEach(function (s) { put(c, s.ch, s.x - g * sg * .5, s.y + g * sg, fs) }); c.restore() }) }
      }
      var zR = Math.max(W * .16, Math.min(H, W) * .3) / 125, th = Math.max(5, H * .011), h = hand[hand.length - 1], h2 = hand[hand.length - 4] || hand[0]; ribbon(trail, th); ribbon(hand, th); if (auto && auto.p) razor(auto.p[0], auto.p[1], auto.an, zR); if (h && tm - lastHand < .1 && h !== h2) razor(h[0], h[1], Math.atan2(h[1] - h2[1], h[0] - h2[0]), zR * .8);
    }
    function step(dt) {
      tm += dt; if (auto) { auto.t += dt / .17; var u = Math.min(1, auto.t), n = [auto.x0 + (auto.x1 - auto.x0) * u, auto.y0 + (auto.y1 - auto.y0) * u, tm]; if (auto.p && !auto.dry) seg(auto.p, n); auto.p = n; trail.push(n); if (auto.t >= 1) auto = null }
      if (fin) fin.t += dt; if (stop > 0) { stop -= dt; dt *= .12 } shake *= Math.pow(.0006, dt);
      P.forEach(function (o) { o.vy += G * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.va * dt; o.cd -= dt }); P = P.filter(function (o) { return o.y < H + big || o.vy < 0 });
      dots.forEach(function (d) { d.t += dt; d.vy += G * .6 * dt; d.vx *= 1 - 1.6 * dt; d.x += d.vx * dt; d.y += d.vy * dt }); dots = dots.filter(function (d) { return d.t < d.l }); trail = trail.filter(function (p) { return tm - p[2] < .2 }); if (hand.length > 40) hand = hand.slice(-40);
      waiters = waiters.filter(function (q) { if (tm >= q[0]) { q[1](); return false } return true });
    }
    var raf = root.requestAnimationFrame ? function (f) { root.requestAnimationFrame(f) } : function (f) { setTimeout(function () { f(performance.now()) }, 16) };
    function loop(t) { if (dead) return; var dt = Math.min(.05, (t - (last || t)) / 1000) * speed; last = t; for (var i = 0; i < 3; i++) step(dt / 3); draw(); if (!loop.up) { loop.up = 1; PM('up') } raf(loop) }
    async function show(full) {
      if (full) { var q = tall ? [['M', 'A', .32, .68], ['N', 'T', .7, .34], ['I', 'S', .35, .66]] : [['M', 'A', .3, .55], ['N', 'T', .7, .46], ['I', 'S', .4, .64]]; for (var i = 0; i < 3; i++) { toss(q[i][0], q[i][2], rnd(-.03, .05)); toss(q[i][1], q[i][3], rnd(-.05, .03)); await till(.5); if (tm - lastHand > .5) slash(); await till(.06) } }
      else { speed = 1.25; for (var j = 0; j < 14 && !slots; j++) await till(.05) }
      while (!slots) { var n = 1 + (Math.random() * 3 | 0); for (var k = 0; k < n; k++) toss('MANTIS'[Math.random() * 6 | 0], (k + .8 + rnd(-.2, .2)) / (n + .6), rnd(-.06, .06)); await till(.58); if (tm - lastHand > .6) slash(); await till(rnd(.15, .45)) }
      /* режет сам: даём дорубить то, что в воздухе, но не дольше секунды с небольшим */
      for (var z = 0; z < 24 && tm - lastHand < .5 && P.some(function (o) { return !o.lv }); z++) await till(.05);
      await till(.08); PM('fin'); fin = { t: 0 }; await till(.72); var a = -8 * Math.PI / 180, my = slots[0].y - fs * .36; go(W / 2, my, a, W * .75, 1); shake = 1; await till(.16); splash(W / 2, my, a, 16); PM('slash'); await till(.4); PM('done'); await till(.9); dead = true; PM('off');
    }
    root.onmessage = function (e) { var m = e.data; if (m.cv) { setup(m); raf(loop); show(m.full) } else if (m.slots) { fs = m.fs; slots = m.slots } else if (m.x != null) { var n = [m.x, m.y, tm], l = hand[hand.length - 1]; if (m.dn) { hand = []; l = null } if (l && tm - l[2] < .12) seg(l, n); if (!l || Math.hypot(m.x - l[0], m.y - l[1]) > 2) { hand.push(n); lastHand = tm } } };
  }
  function off() { over = true; C.remove('nj', 'hold', 'holdw'); if (w) w.terminate(); if (cv) cv.parentNode.remove(); w = cv = null }
  window.NJ = { off: off, active: function () { return !!w && !over },
    /* ready зовёт app.js, когда всё собрано; обещание выполняется, когда пора выпускать 3D-бритву */
    ready: function () { return new Promise(function (res) {
      var S = [].slice.call(document.querySelectorAll('#up .word span')), wd = document.querySelector('#up .word'), f = parseFloat(getComputedStyle(wd).fontSize), b = wd.getBoundingClientRect().bottom - parseFloat(getComputedStyle(D).getPropertyValue('--bl')) * f, top = scrollY < innerHeight * .3, once = function () { if (res) { res(); res = null } };
      if (!top) { cv.parentNode.style.cssText = 'opacity:0;transition:opacity .35s'; setTimeout(off, 380); return once() } /* страницу обновили не на обложке: просто открываем */
      on = { fin: function () { cv.parentNode.classList.add('open') }, slash: function () { C.remove('hold'); setTimeout(once, 200) }, done: function () { C.remove('holdw') }, off: function () { once(); off() } };
      w.postMessage({ fs: f, slots: S.map(function (e) { var r = e.getBoundingClientRect(); return { ch: e.textContent, x: r.left, w: r.width, y: b } }) });
      setTimeout(function () { if (res) { off(); once() } }, 7000);
    }) } };
  try {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches || sessionStorage.mantis) return;
    /* движок Safari (это и все браузеры на айфоне) роняет вкладку, когда холст рисует поток. Там рисуем на самой странице */
    var ua = navigator.userAgent, thread = !(/AppleWebKit/.test(ua) && !/Chrom(e|ium)\/|Android/.test(ua)) && window.Worker && window.OffscreenCanvas && HTMLCanvasElement.prototype.transferControlToOffscreen && new OffscreenCanvas(1, 1).getContext('2d');
    try { full = /[?&]full/.test(location.search) || !(Date.now() - localStorage.mantisSeen < 432e5); localStorage.mantisSeen = Date.now() } catch (e) {}
    var box = document.createElement('div'); box.id = 'nj'; box.setAttribute('aria-hidden', 'true'); cv = document.createElement('canvas'); box.append(cv); if (full) { var p = document.createElement('p'); p.textContent = D.lang == 'en' ? 'Slice while it loads' : 'Пока грузится, режь'; box.append(p) } document.body.append(box); C.add('nj', 'nja', 'hold', 'holdw');
    var W = box.clientWidth, H = box.clientHeight, o = cv, got = function (m) { if (m == 'up') up = true; else if (on[m]) on[m]() };
    if (thread) { o = cv.transferControlToOffscreen(); w = new Worker(URL.createObjectURL(new Blob(['(' + work + ')(function (m) { postMessage(m) }, self)'], { type: 'text/javascript' }))); w.onerror = off; w.onmessage = function (e) { got(e.data) } }
    else { var gone = false, room = { requestAnimationFrame: function (f) { requestAnimationFrame(function (t) { if (!gone) f(t) }) } }; work(function (m) { setTimeout(function () { if (!gone) got(m) }) }, room); w = { postMessage: function (m) { if (!gone) room.onmessage({ data: m }) }, terminate: function () { gone = true } } }
    w.postMessage({ cv: o, W: W, H: H, D: Math.min(2, devicePixelRatio || 1), fs: parseFloat(getComputedStyle(document.querySelector('#up .word')).fontSize), full: full }, thread ? [o] : undefined);
    /* страница могла быть занята и не прочитать ответ потока, поэтому проверяем в два шага */ setTimeout(function () { setTimeout(function () { if (!up && !document.hidden) off() }, 700) }, 1500);
    var mv = function (e) { if (w) w.postMessage({ x: e.clientX, y: e.clientY, dn: e.type == 'pointerdown' }) }; box.addEventListener('pointermove', mv); box.addEventListener('pointerdown', mv);
  } catch (e) { off() }
})();
