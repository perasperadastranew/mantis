"""Собирает сайт для Тильды: всё лежит внутри HTML-блоков T123, внешних файлов и ссылок на GitHub нет.
python3 tools/build-tilda.py папка_с_лёгкими_видео папка_результата
Страницы: mantis (ru), mantis-en, mantis-core (библиотеки и модель), mantis-media (звук и ролики)."""
import base64, gzip, os, re, sys, json
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); MED, OUT = sys.argv[1], sys.argv[2]
DOM, LIM = 'https://perasperadastra.ru', int(os.environ.get('LIM', 90000))
P = dict(ru='mantis', en='mantis-en', core='mantis-core', media='mantis-media')
rd = lambda p, m='r': open(p, m).read() if 'b' in m else open(p, m, encoding='utf-8').read()
b64 = lambda b: base64.b64encode(b).decode(); gz = lambda b: gzip.compress(b, 9, mtime=0)
uri = lambda p, t: f'data:{t};base64,' + b64(rd(p, 'rb'))
def one(s, a, b, n=None):
    if a not in s: raise SystemExit('нет: ' + a[:70])
    return s.replace(a, b)
css = rd(f'{R}/style.css')
css = re.sub(r'url\((fonts/[^)]+)\)', lambda m: f"url({uri(R + '/' + m[1], 'font/woff2')})", css); css = css.replace('media/clip3.jpg', uri(f'{MED}/clip3.jpg', 'image/jpeg'))
app = rd(f'{R}/app.js')
app = one(app, "poster.src = ROOT + 'media/clip1.jpg'", f"poster.src = '{uri(MED + '/clip1.jpg', 'image/jpeg')}'")
app = one(app, "fetch(ROOT + 'media/sound.mp3').then(q => q.arrayBuffer())", "MNTS.media('sound.mp3').then(b => b.arrayBuffer())")
app = one(app, "{ v.preload = 'auto'; v.load(); }", "MNTS.media(v.dataset.src).then(b => { v.preload = 'auto'; v.src = URL.createObjectURL(b); v.load(); if (!v.dataset.off) v.play().catch(() => {}); }).catch(() => {});")
app = one(app, "const on = (v, y) => y ?", "const on = (v, y) => (v.dataset.off = y ? '' : 1, !v.src) ? 0 : y ?")
app = re.sub(r"ROOT = EN \? '\.\./' : ''", "ROOT = ''", app)
def page(src, lang):
    h = rd(src); h = h.replace('../', '')
    h = re.sub(r'<link rel="(?:preload|stylesheet|canonical|alternate|icon|apple-touch-icon)"[^>]*>', '', h); h = re.sub(r'<meta (?:property|name)="(?:og|twitter|claude):[^>]*>', '', h)
    h = h.replace('</title>', f'</title><link rel="icon" href="{uri(R + "/media/icon.svg", "image/svg+xml")}"><link rel="canonical" href="{DOM}/{P[lang]}"><style>{css}</style>', 1)
    h = re.sub(r'<script defer src="[^"]+"[^>]*></script>\s*', '', h); h = re.sub(r'<script>.*?</script>', "<script>document.documentElement.classList.add('wait')</script>", h, count=1, flags=re.S)
    h = re.sub(r'src="media/(clip\d\.mp4)"', r'data-src="\1"', h); h = re.sub(r'poster="media/(clip\d)\.jpg"', lambda m: f'poster="{uri(MED + "/" + m[1] + ".jpg", "image/jpeg")}"', h)
    h = h.replace('href="en/index.html"', f'href="/{P["en"]}"').replace('href="index.html"', f'href="/{P["ru"]}"')
    h = one(h, '<script src="cut.js"></script>', '<script>' + rd(f'{R}/cut.js') + '</script>')
    left = re.findall(r'(?:href|src|url\()[="(]*(?:media|fonts|en/|index)[^">)]*', h)
    if left or 'github' in h: raise SystemExit(f'осталось: {left} github={"github" in h}')
    return h
def blocks(name, data, L=LIM):
    s = b64(data); n = -(-len(s) // L); return [f'<script type="text/plain" data-mnts="{name}" data-i="{i}" data-n="{n}">{s[i * L:(i + 1) * L]}</script>' for i in range(n)]
LOADER = """<script>
(function () {
  /* собирает файл из блоков страницы; gz: распаковать */
  function join(doc, name) { var a = [].slice.call(doc.querySelectorAll('script[data-mnts="' + name + '"]')); if (!a.length || a.length != +a[0].dataset.n) throw Error('блоки ' + name + ': ' + a.length);
    a.sort(function (x, y) { return x.dataset.i - y.dataset.i }); var s = atob(a.map(function (e) { return e.textContent.trim() }).join('')), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function text(u) { return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
  var pages = {};
  function get(slug, step) { return pages[slug] || (pages[slug] = fetch('/' + slug + '?v=__VER__').then(function (r) { if (!r.ok) throw Error(r.status);
      var len = __SIZE__[slug] || 1, got = 0, rd = r.body.getReader(), parts = []; return (function next() { return rd.read().then(function (q) { if (q.done) return new Blob(parts).text(); parts.push(q.value); got += q.value.length; if (step) step(Math.min(1, got / len)); return next(); }); })(); })
    .then(function (t) { return new DOMParser().parseFromString(t, 'text/html') }).catch(function (e) { delete pages[slug]; throw e; })); }
  window.MNTS = { media: function (n) { return get('__MEDIA__').then(function (d) { return new Blob([join(d, n)], { type: /mp3$/.test(n) ? 'audio/mpeg' : 'video/mp4' }) }) } };
  function grow(p) { document.documentElement.style.setProperty('--load', p) }
  function fail() { try { if (!sessionStorage.mantis) { sessionStorage.mantis = 1; return location.reload() } } catch (e) {} window.NJ && NJ.off(); document.documentElement.classList.add('fail') }
  function run(code) { var s = document.createElement('script'); s.textContent = code; document.body.appendChild(s); }
  function go() { var core = get('__CORE__', function (p) { grow(.12 + p * .75) }); core.catch(function () {});
    if (/mode=edit|tilda\\.(ru|cc)\\/page/.test(location.href)) return;
    text(join(document, 'page')).then(function (html) { /* счётчик Тильды ищет свой контейнер: оставляем ему пустой */ var A = document.querySelector('#allrecords'); A = A && A.cloneNode(false); document.open(); document.write(html); document.close(); if (A) { A.removeAttribute('style'); A.style.cssText = 'display:none'; document.body.appendChild(A) } return core; })
      .then(function (d) { return Promise.all(['three', 'model', 'bits', 'app'].map(function (n) { return text(join(d, n)) })) })
      .then(function (a) { grow(.95); return a.reduce(function (p, c) { return p.then(function () { run(c); return new Promise(function (r) { setTimeout(r, 30) }) }) }, Promise.resolve()); }).then(function () { if (!window.MANTIS) throw Error('не запустилось'); }).catch(function (e) { console.error(e); fail(); }); }
  if (document.readyState == 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
</script>"""
core = sum((blocks(n, gz(d if isinstance(d, bytes) else d.encode())) for n, d in (('three', rd(f'{R}/three.min.js')), ('model', rd(f'{R}/model.js')), ('bits', rd(f'{R}/bits.js')), ('app', app))), [])
media = sum((blocks(n, rd(f'{MED}/{n}', 'rb')) for n in ('sound.mp3', 'clip1.mp4', 'clip2.mp4', 'clip3.mp4')), [])
import hashlib; VER = hashlib.sha1(''.join(core + media).encode()).hexdigest()[:8]  # новые данные получают новый адрес, старые из кеша не подмешаются
LD = LOADER.replace('__VER__', VER).replace('__SIZE__', json.dumps({P['core']: sum(map(len, core)), P['media']: sum(map(len, media))})).replace('__CORE__', P['core']).replace('__MEDIA__', P['media'])
ICO = '<style>html,body{background:#2b2c26!important;color:#e9ebe1}</style><script>document.write("<style>#allrecords{opacity:0}</style>");document.querySelectorAll("link[rel*=icon]").forEach(function(e){e.remove()});document.head.insertAdjacentHTML("beforeend",\'<link rel="icon" href="'+uri(R+'/media/icon.svg','image/svg+xml')+'">\')</script>'
def article(src, lang):
    """обычный текст страницы для поиска и тех, у кого не работают скрипты; сайт заменяет его собой"""
    h = rd(src); b = re.sub(r'<!--[\s\S]*?-->|<(script|style|svg)\b[\s\S]*?</\1>', '', h[h.index('<body'):]); b = re.sub(r'<div id="ld"[\s\S]*?</b></div></div></div>', '', b)
    tx = lambda x: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', x)).strip(); out = []; seen = set()
    for m in re.finditer(r'<(h1|h2|p|dt|dd)\b([^>]*)>([\s\S]*?)</\1>', b):
        t = tx(re.sub(r'(<(?:span|small|i|em)[^>]*>\s*(?:У Mantis|У богомола|Mantis|The insect)\s*</\w+>)', r'\1: ', m[3])).replace(' : ', ': '); k = m[1]
        if k == 'h1': t = 'Mantis'
        if 'aria-hidden' in m[2] or 'id="hint"' in m[2] or 'class="sr"' in m[2] or not t or t in seen: continue
        seen.add(t); k = 'h2' if re.search(r'class="(?:cap|big)', m[2]) else {'dt': 'h3', 'dd': 'p'}.get(k, k); out.append((k, t))
    out.sort(key=lambda q: q[0] != 'h1'); ru = lang == 'ru'
    return f'<main lang="{"ru" if ru else "en"}">' + ''.join(f'<{k}>{t}</{k}>' for k, t in out) + (f'<p><a href="/{P["en"]}" hreflang="en">English version</a></p>' if ru else f'<p><a href="/{P["ru"]}" hreflang="ru">Русская версия</a></p>') + '</main>'
def first(b, src, lang): b[0] = ICO + article(src, lang) + b[0]; return b
sets = {P['ru']: first(blocks('page', gz(page(f'{R}/index.html', 'ru').encode()), 74000), f'{R}/index.html', 'ru') + [LD], P['en']: first(blocks('page', gz(page(f'{R}/en/index.html', 'en').encode()), 74000), f'{R}/en/index.html', 'en') + [LD], P['core']: core, P['media']: media}
os.makedirs(OUT, exist_ok=True)
for slug, bl in sets.items():
    d = f'{OUT}/{slug}'; os.makedirs(d, exist_ok=True); [os.remove(f"{d}/{x}") for x in os.listdir(d)]
    for i, b in enumerate(bl, 1): open(f'{d}/{i:02d}.txt', 'w', encoding='utf-8').write(b)
    print(slug, len(bl), 'блоков', sum(map(len, bl)) // 1024, 'КБ, самый большой', max(map(len, bl)))
json.dump({k: v for k, v in sets.items()}, open(f'{OUT}/blocks.json', 'w'), ensure_ascii=False)
