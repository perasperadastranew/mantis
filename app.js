/* Mantis. Одна трёхмерная модель живёт в двух закреплённых сценах,
   позы заданы ключами KA и KB. Единица прокрутки — высота экрана. */
{
const lite = matchMedia('(pointer:coarse)').matches; /* телефон или планшет */
const T = THREE, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RAD = Math.PI / 180, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, lin = (a, b, v) => clamp((v - a) / (b - a));
let W = 1, H = 1, tall = false;

/* ---------- заготовки в разметке ---------- */
/* тёмный лист режут дважды, поэтому он лежит в четырёх копиях: [сторона первого среза, сторона второго] */
const sheets = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map((side, i) => { let e = $('#up'); if (i) { e = e.cloneNode(true); e.removeAttribute('id'); e.inert = true; e.setAttribute('aria-hidden', 'true'); e.style.visibility = 'hidden'; $('#glint').before(e); } return { e, side }; });
$$('.word span').forEach((e, i) => e.style.setProperty('--i', i % 6));
$$('.sl,.btn span,.sh').forEach(e => e.dataset.t = e.textContent);
/* мелкий текст открывается строками из-под маски: каждое слово в своём окне, номер строки считаем после переноса */
const leadLines = $('#up .lead').innerHTML.replace(/&nbsp;/g, '\u00a0').split(/<br\s*\/?>/); /* строки берём из разметки: у спрятанного листа innerText пустой */
const words = $$('.note[data-r],.parts dt,.parts dd,.cred p,.cred a,.got p').map(e => { const t = e.textContent; e.textContent = ''; return t.split(' ').map((w, i) => { if (i) e.append(' '); const o = document.createElement('span'), q = document.createElement('i'); o.className = 'w'; q.textContent = w; o.append(q); e.append(o); return o; }); });
const lineUp = () => { for (const l of words) { let y = null, n = -1; for (const o of l) { if (y === null || Math.abs(o.offsetTop - y) > 4) { y = o.offsetTop; n++; } o.style.setProperty('--l', Math.min(n, 5)); } } };
const ranged = r => $$('[data-r]', r).map(e => ({ e, r: e.dataset.r.split(' ').map(Number) }));
const RA = ranged($('.a')), RB = ranged($('.b')), RZ = ranged($('.z')), RF = ranged($('.f')), RC = ranged($('.cs'));
/* две версии страницы: / на русском, /en/ на английском. Английскую собирает tools/build-en.py */
const EN = document.documentElement.lang === 'en', ROOT = EN ? '../' : '', L = (ru, en) => EN ? en : ru;
const setRange = (list, p) => { for (const { e, r } of list) {
  const k = p < r[1] ? 1 - step(r[0], r[1], p) : step(r[2], r[3], p);
  e.style.setProperty('--k', k.toFixed(3)); e.style.visibility = k > .995 ? 'hidden' : 'visible'; } };

/* ---------- 3D ---------- */
let renderer = null;
try { renderer = new T.WebGLRenderer({ canvas: $('#gl'), antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { document.documentElement.classList.add('nogl'); }
const scene = new T.Scene(), FOV = 22, DIST = 50 / Math.tan(FOV / 2 * RAD);
const cam = new T.PerspectiveCamera(FOV, 1, 5, 900); cam.position.z = DIST;
const kit = {}, razors = [], FAN = 12, ghosts = [];
let ground, wall, sun, near;

/* студийный свет: полосы и панели вокруг предмета, их видно в металле */
function studio() {
  const s = new T.Scene(); s.background = new T.Color(.06, .062, .055);
  /* софтбокс с мягким краем: яркость спадает от центра, поэтому блики на металле без жёсткой границы */
  const box = (x, y, z, w, h, v, c = [1, 1, .95]) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ side: 2, transparent: true, blending: T.AdditiveBlending, depthWrite: false, uniforms: { c: { value: new T.Vector3(...c.map(q => q * v)) } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying vec2 u;void main(){vec2 q=smoothstep(1.,.25,abs(u));gl_FragColor=vec4(c*q.x*q.y,1.);}' })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(-4, 8, 5, 12, 7, 6.5); box(-9, 1, 2.5, 3, 12, 12); box(8, 1, 6, 5, 10, 2.4, [1, .97, 1]); box(3.2, 1, 9, 1.8, 12, 8); box(-3.4, -3, 9, 4, 7, 1.5); box(0, -9, 3, 13, 6, 1.1, [.8, 1, .6]); box(9, 3, -5, 5, 11, 9); box(-8, 4, -6, 6, 10, 6); box(0, 10, -4, 12, 4, 9);
  const p = new T.PMREMGenerator(renderer), rt = p.fromScene(s, .025); p.dispose(); return rt.texture;
}
/* общая доводка материалов: запечённое затенение, зерно рукояти, шлифовка лезвия. Всё в миллиметрах детали, без текстур */
/* шум лежит в маленькой объёмной текстуре: одно чтение вместо восьми случайных чисел на пиксель, на телефоне это главное */
const NT = { value: null }, noiseTex = () => { const d = new Uint8Array(32 * 32 * 32 * 4); let q = 7; for (let i = 0; i < d.length; i++) { q = (q * 48271) % 2147483647; d[i] = q >> 12 & 255; } const t = new T.Data3DTexture(d, 32, 32, 32); t.wrapS = t.wrapT = t.wrapR = 1000; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
const NOISE = `varying vec3 vMm;varying float vAo;uniform highp sampler3D nT;
vec3 n3v(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(nT,(i+f+.5)/32.).rgb;}float n3(vec3 x){return n3v(x).r;}`;
/* отделка меняется срезом: новая краска идёт от шарнира к концам, uS — где сейчас граница */
const TINT = { uA: { value: new T.Vector3(1, 1, 1) }, uB: { value: new T.Vector3(1, 1, 1) }, mA: { value: new T.Vector3(1, 1, 1) }, mB: { value: new T.Vector3(1, 1, 1) }, uS: { value: 999 } };
/* гравировка: надпись из поля печатается в текстуру и врезается в грань лезвия прямо в шейдере. eF — докуда дошёл луч, мм */
const EBOX = [50, -6.2, 64, 16], engCv = document.createElement('canvas'); engCv.width = 1024; engCv.height = 256; const ENG = { eT: { value: new T.CanvasTexture(engCv) }, eF: { value: 0 }, eH: { value: 0 } }; let name = '', engEnd = 0; const ENGM = { value: new T.Matrix4() };
/* вода: карта высот в мм с наклонами. Капля не рисуется поверх, а меняет сам металл под собой */
const WBOX = [6, -14, 116, 28], WATER = { wT: { value: null }, wG: { value: 0 }, wL: { value: new T.Vector2() } };
const finish = (m, kind) => { m.onBeforeCompile = s => { NT.value ||= noiseTex(); s.uniforms.nT = NT;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao;varying float vAo;varying vec3 vMm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMm=position;vAo=ao;');
  let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE);
  if (kind.startsWith('pom')) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
float px=length(fwidth(vMm)),fg=clamp(1.-px*2.2,0.,1.);float big=n3(vMm*.16),mid=n3(vMm*1.3);roughnessFactor+=(big-.5)*.1+(mid-.5)*.08;diffuseColor.rgb*=1.+(big-.5)*.07+(n3(vMm*4.2)-.5)*.1*fg;`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float e=.12;vec3 q=vMm*3.1;float a0=n3(q);vec3 g=vec3(n3(q+vec3(e,0,0))-a0,n3(q+vec3(0,e,0))-a0,n3(q+vec3(0,0,e))-a0)/e;normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*.085*fg);}`);
  if (kind === 'satin') f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
vec4 wd=vec4(0.);float wM=0.,wS=0.;vec2 sP=vMm.xy;if(wG>.01&&vMm.z>0.){vec2 wu=(vMm.xy-vec2(6.,-14.))/vec2(116.,28.);wd=texture2D(wT,wu);float wh=wd.z-(1.-wG)*1.1;wM=smoothstep(.015,.1,wh);sP+=wd.xy*max(wh,0.)*.55;wS=texture2D(wT,wu+wL).w*smoothstep(.55,1.,wG)*(1.-wM);}
float fw=clamp(1.-fwidth(vMm.y)*3.,0.,1.);/* на обухе штрихов нет, только на плоскостях */ fw*=smoothstep(.45,.8,abs(normalize(cross(dFdx(vMm),dFdy(vMm))).z));float br=n3(vec3(sP*vec2(.05,10.),0.))*.45+n3(vec3(sP*vec2(.11,25.),3.))*.55;roughnessFactor+=(br-.5)*.2*fw;diffuseColor.rgb*=1.+(br-.5)*.08*fw;`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float gy=(n3(vec3(sP*vec2(.05,10.)+vec2(0.,.2),0.))-n3(vec3(sP*vec2(.05,10.),0.)))/.2;normal=normalize(normal-(viewMatrix*vec4(0.,gy,0.,0.)).xyz*.03*fw);}`);
  /* чехол: мелкие складки кожи, строчка вдоль края и вдоль стыка, тиснение; по стыку бежит свет разреза */
  if (kind === 'hide') { Object.assign(s.uniforms, CASEU); s.vertexShader = s.vertexShader.replace('varying float vAo;', 'varying float vAo;attribute float st;varying float vSt;').replace('vAo=ao;', 'vAo=ao;vSt=st;');
    f = f.replace('#include <common>', `#include <common>
varying float vSt;vec3 n3v(vec3 x);float n3(vec3 x);uniform float jF,jG;uniform sampler2D lT;float jd(vec2 p){return abs(p.x-${CXJ.toFixed(1)}-${CK}*p.y)*${(1 / Math.hypot(1, CK)).toFixed(4)};}
float hd(vec3 p){vec3 q=mat3(.8,.48,-.36,-.6,.64,-.48,0.,.6,.8)*p*1.25;q+=(n3v(p*.7)-.5)*2.2;float a=abs(n3(q)-.5),b=abs(n3(q*2.3+7.)-.5);return smoothstep(0.,.2,a)*.7+smoothstep(0.,.22,b)*.3;}
float lg(vec2 p){vec2 u=(p-vec2(92.,-9.))/vec2(30.,7.5);return u.x<0.||u.x>1.||u.y<0.||u.y>1.?0.:texture2D(lT,u).a;}
/* x: нитка, y: канавка под ней */ vec2 sew(vec3 m){if(m.z<1.)return vec2(0.);float d=min(abs(jd(m.xy)-4.6),abs(vSt-.8)*17.),u=abs(jd(m.xy)-4.6)<abs(vSt-.8)*17.?m.y*1.31:m.x;if(jd(m.xy)<4.)d=9.;float k=fract(u/4.2);return vec2(smoothstep(.55,.35,d)*smoothstep(.08,.14,k)*smoothstep(.8,.74,k),smoothstep(1.5,.3,d));}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
float px=length(fwidth(vMm)),fg=clamp(1.-px*1.3,0.,1.),lm=vMm.z>0.?lg(vMm.xy):0.;vec2 sw2=sew(vMm);float h0=hd(vMm);diffuseColor.rgb*=1.+(h0-.6)*.5*fg;diffuseColor.rgb*=(1.-sw2.y*.35)*(1.-lm*.78);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.37,.25),sw2.x);roughnessFactor=mix(roughnessFactor+(.5-h0)*.18*fg,.8,sw2.x);roughnessFactor-=lm*.16;totalEmissiveRadiance+=vec3(1.,1.,.82)*jG*exp(-pow(jd(vMm.xy)/.8,2.))*smoothstep(jF-1.,jF+1.,vMm.y)*2.4;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float e=.16;vec3 q=vMm;float a0=h0;${lite ? 'vec3 dx=dFdx(q),dy=dFdy(q),fn=normalize(cross(dx,dy));vec3 g=(cross(dy,fn)*dFdx(a0)+cross(fn,dx)*dFdy(a0))/max(dot(cross(dx,dy),fn),1e-4);g=clamp(g,-3.,3.);' : 'vec3 g=vec3(hd(q+vec3(e,0,0))-a0,hd(q+vec3(0,e,0))-a0,hd(q+vec3(0,0,e))-a0)/e;'}vec2 l0=vec2(lg(q.xy+vec2(.2,0.))-lg(q.xy-vec2(.2,0.)),lg(q.xy+vec2(0.,.2))-lg(q.xy-vec2(0.,.2)));normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*.075*fg+(viewMatrix*vec4(q.z>0.?l0:vec2(0.),0.,0.)).xyz*.3);}`); }
  if (kind === 'felt') f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
diffuseColor.rgb*=.78+n3(vMm*vec3(2.6,3.4,2.6))*.3+n3(vMm*8.)*.16;`);
  /* затенение приглушает и рассеянный свет, и отражения; в глубине паза оно теплее */
  f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
float oc=pow(clamp(vAo,0.,1.),1.35);vec3 ot=mix(vec3(.05,.065,.02),vec3(1.),oc);reflectedLight.directDiffuse*=mix(vec3(1.),ot,.75);reflectedLight.indirectDiffuse*=ot;reflectedLight.directSpecular*=oc;reflectedLight.indirectSpecular*=oc*oc;`);
  const pom = kind.startsWith('pom'); if (pom || kind === 'satin') { Object.assign(s.uniforms, TINT); f = f.replace('#include <common>', '#include <common>\nuniform vec3 uA,uB,mA,mB;uniform float uS;').replace('#include <color_fragment>', `#include <color_fragment>
float sw=vMm.x+vMm.y*.5;diffuseColor.rgb*=mix(${pom ? 'uB,uA' : 'mB,mA'},smoothstep(uS-.6,uS+.6,sw));`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,1.,.86)*exp(-pow((sw-uS)/1.6,2.))*.9;'); }
  if (kind === 'satin') { Object.assign(s.uniforms, ENG); const B = EBOX.map(q => q.toFixed(2)); f = f.replace('#include <common>', `#include <common>
uniform sampler2D eT,wT;uniform float eF,eH,wG;uniform vec2 wL;float eng(vec3 m){vec2 p=m.xy,u=(p-vec2(${B[0]},${B[1]}))/vec2(${B[2]},${B[3]});return u.x<0.||u.x>1.||u.y<0.||u.y>1.||m.z<0.?0.:texture2D(eT,u).a*smoothstep(eF,eF-.5,p.x);}`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
float eg=eng(vMm);diffuseColor.rgb*=1.-eg*.93;metalnessFactor*=1.-eg*.75;roughnessFactor=mix(roughnessFactor,.62,eg);totalEmissiveRadiance+=vec3(1.,.62,.22)*eg*smoothstep(7.,0.,eF-vMm.x)*eH*3.;`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 q=vMm,wx=vec3(.14,0.,0.),wy=vec3(0.,.14,0.);vec3 g=vec3(eng(q+wx)-eng(q-wx),eng(q+wy)-eng(q-wy),0.);normal=normalize(normal+(viewMatrix*vec4(mat3(eM)*g,0.)).xyz*.55);}`).replace('#include <common>', '#include <common>\nuniform mat4 eM;'); s.uniforms.eM = ENGM; Object.assign(s.uniforms, WATER);
    f = f.replace('#include <opaque_fragment>', `
/* тень от капли и собранный ею свет на металле рядом */
outgoingLight*=1.-wS*.5;
if(wM>.001){vec3 wn=normalize((viewMatrix*vec4(mat3(eM)*vec3(-wd.xy,1.),0.)).xyz);float wl=length(wn.xy);vec2 wv=wn.xy/max(wl,1e-3);float wt=dot(wn.xy,vec2(-.5,.866)),wa=dot(wv,vec2(-.5,.866));
 vec3 c=outgoingLight*min(1.,1.15/max(max(outgoingLight.r,outgoingLight.g),max(outgoingLight.b,1e-3)))*clamp(.86-wt*1.5,.16,1.7);                         /* сверху темнее, снизу свет собран */
 c*=1.-.62*smoothstep(.62,.93,wl)*smoothstep(-.9,.5,wa);                   /* тёмный край там, где вода крутая */
 c+=vec3(1.,1.,.94)*smoothstep(.72,.95,wa)*smoothstep(.5,.6,wl)*smoothstep(.86,.76,wl)*.95; /* блик дугой вдоль края */
 c+=vec3(.9,1.,.75)*smoothstep(.6,.97,-wa)*smoothstep(.8,.9,wl)*.35;     /* тонкий отсвет снизу */
 outgoingLight=mix(outgoingLight,c,wM);}
#include <opaque_fragment>`); }
  /* срез рукояти: сквозь него видны изнанки стенок, их закрашиваем плоско и штрихуем по плоскости среза */
  if (kind === 'pomcut') { s.uniforms.camL = m.userData.camL; f = f.replace('#include <common>', '#include <common>\nuniform vec3 camL;').replace('#include <dithering_fragment>', `#include <dithering_fragment>
if(!gl_FrontFacing){vec3 d=vMm-camL;vec3 q=camL-d*(camL.z/d.z);float w=(q.x+q.y)/2.6,aa=fwidth(w);float ln=1.-smoothstep(.09,.09+aa*1.5,abs(fract(w)-.5));gl_FragColor=vec4(mix(vec3(.875,.9,.8),vec3(.3,.33,.25),ln),1.);}`); }
  s.fragmentShader = f; }; m.customProgramCacheKey = () => 'fin-' + kind; return m; };

/* геометрия лежит сжатой (tools/pack-model.py): распаковываем gzip, собираем числа из байтовых плоскостей и разностей */
async function unpack() {
  const raw = atob(window.MANTIS_BIN), z = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) z[i] = raw.charCodeAt(i); window.MANTIS_BIN = null;
  const bin = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); let o = 0;
  const nums = (n, comps, Kind) => { const out = new Kind(n * comps); for (let c = 0; c < comps; c++) { let v = 0; for (let i = 0; i < n; i++) { const j = o + c * n + i, q = bin[j] | bin[j + n * comps] << 8; v += q & 1 ? -(q + 1) / 2 : q / 2; out[i * comps + c] = v; } } o += n * comps * 2; return out; };
  return window.MANTIS_GEO.map(([part, m, n, x]) => { const pos = nums(n, 3, Float32Array), nor = nums(n, 3, Int16Array); for (let i = 0; i < pos.length; i++) { pos[i] /= 200; nor[i] = clamp(nor[i] * 16, -32767, 32767); } const ao = bin.slice(o, o + n); o += n; return { part, m, pos, nor, ao, ix: nums(x, 1, Uint16Array) }; });
}
async function build(geo) {
  const col = (r, g, b) => new T.Color(r, g, b), std = o => new T.MeshPhysicalMaterial(o), nick = c => finish(std({ color: c, metalness: .74, roughness: .24, envMapIntensity: 1.9, iridescence: .28, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 340 }), 'metal');
  const mats = {
    'POM | Brume': finish(std({ color: col(.345, .405, .232), metalness: 0, roughness: .56, envMapIntensity: .62, sheen: .35, sheenRoughness: .6, sheenColor: col(.55, .65, .36) }), 'pom'),
    'POM | Inner': finish(std({ color: col(.2, .24, .115), metalness: 0, roughness: .66 }), 'pom'),
    'Blade | Satin': finish(std({ color: col(.5, .56, .37), metalness: 1, roughness: .31 }), 'satin'),
    'Edge | Silver': finish(std({ color: col(.95, .93, .96), metalness: 1, roughness: .13 }), 'metal'),
    'MNTS | Inlay': finish(std({ color: col(.05, .06, .025), roughness: .6 }), 'dark'), 'Axle | Nickel': nick(col(.8, .75, .82)), 'Nickel • iris': nick(col(.76, .7, .79)) };
  for (const n in mats) mats[n].name = n;
  for (const { part, m, pos, nor, ao, ix } of geo) { const f = new T.BufferGeometry(); f.setAttribute('position', new T.BufferAttribute(pos, 3)); f.setAttribute('normal', new T.BufferAttribute(nor, 3, true)); f.setAttribute('ao', new T.BufferAttribute(ao, 1, true)); f.setIndex(new T.BufferAttribute(ix, 1)); (kit[part] ||= []).push([f, mats[m]]); }
  for (let i = 0; i < 3; i++) {
    const root = new T.Group(); root.rotation.order = 'ZXY'; const parts = {};
    for (const k in kit) { const g = parts[k] = new T.Group(); for (const [f, m] of kit[k]) { const q = new T.Mesh(f, m); q.castShadow = true; g.add(q); } root.add(g); }
    scene.add(root); razors.push({ root, parts });
  }
  for (let i = 0; i < FAN; i++) { const g = new T.Group(); for (const [f, m] of kit.Blade) g.add(new T.Mesh(f, m)); g.visible = false; razors[0].root.add(g); ghosts.push(g); }
  await rest(); half3d(); lather(); await rest(); buildCase(); await rest();
  scene.environment = studio(); await rest(); buildSheet();
  sun = new T.DirectionalLight('#fffdf0', .72); sun.position.set(-70, 110, 190); sun.castShadow = true;
  { const k = lite ? .5 : 1; sun.shadow.mapSize.set(1024 * k, 1024 * k); sun.shadow.radius = 9 * k; sun.shadow.blurSamples = lite ? 8 : 14; } sun.shadow.bias = -.0004;
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 100, bottom: -100, near: 20, far: 420 }); scene.add(sun);
  /* ближний источник: на плоской рукояти появляется спад от света к тени */ near = new T.PointLight('#fbf8ff', 1, 0, 2); scene.add(near);
  ground = new T.Mesh(new T.PlaneGeometry(600, 400), new T.ShadowMaterial({ color: '#23251e', opacity: .2 })); ground.position.z = -16; ground.receiveShadow = true; scene.add(ground);
  /* невидимая плоскость вёрстки: пишет только глубину и прячет часть бритвы, ушедшую за страницу */ wall = new T.Mesh(new T.PlaneGeometry(600, 400), new T.MeshBasicMaterial({ colorWrite: false })); wall.renderOrder = -5; wall.visible = false; scene.add(wall);
  renderer.toneMapping = T.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = T.VSMShadowMap;
}

/* ---------- позы ----------
   x,y шарнир в долях экрана от центра, s масштаб, rz направление рукояти, a раскрытие,
   rx ry наклон, e разбор, sh тень, er поворот света, f=[x,y] точка лезвия, которую держим в x,y */
let CUT1 = 187, CUT2 = 352; const S = 2, END = 11 + S, PRE = 0; /* PRE — пролог с богомолом до нулевой отметки */ /* S — вставка со сценой «В разрезе» после разбора; углы разрезов; END — момент, когда камера прошла сквозь ось */
const fit = () => tall ? 1 : clamp(W / H / 1.5, .55, 1); /* на узком окне предмет меньше, чтобы не упираться в края */
const cutB = () => tall ? 14 : -78, cutS = () => tall ? .36 : .52 * Math.max(.75, fit());
/* где стоит шарнир, если кромка лежит ровно на линии разреза под углом deg, а razor сдвинут вдоль неё на u */
/* бритва воткнута в экран поперёк разреза: точка DEEP на лезвии лежит в плоскости фона, носик за ним, рукоять торчит на зрителя.
   Кромка смотрит туда, куда бритву тянут; rake — завал кисти, PITCH — насколько она смотрит на зрителя, LEAD — от оси лезвия до кромки */
const DEEP = 84, FACE = .45, PITCH = 38, GRIP = 163, LEAD = 13.6, ROLL = 6.5; /* ROLL доворачивает грань, чтобы её низ лёг вдоль разреза */
/* оба разреза идут по пустому фону между кнопкой и словом MANTIS, wordY — высота их перекрестья в долях экрана от центра */
let wordY = -30, clear = -16; /* clear — верх букв: ниже лист не сдвигается */
const stab = (u, deg, s, y0 = 0, rake = -15, back = false) => { const c = Math.cos(deg * RAD), n = Math.sin(deg * RAD), X = new T.Vector3(1, 0, 0), turn = (back ? deg - 90 - rake : deg + 90 + rake) - GRIP, q = new T.Quaternion(), qz = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), turn * RAD);
  /* обратный ход: бритва перевёрнута вокруг оси лезвия, кромка смотрит вправо, рукоять остаётся сверху */
  const ax = new T.Vector3(Math.cos(GRIP * RAD), Math.sin(GRIP * RAD), 0);
  if (back) qz.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(Math.cos(GRIP * RAD), Math.sin(GRIP * RAD), 0), Math.PI)); qz.multiply(new T.Quaternion().setFromAxisAngle(ax, (back ? ROLL : -ROLL) * RAD));
  /* наклон на зрителя — поворот вокруг самой линии разреза, поэтому место входа всегда лежит на ней */
  q.setFromAxisAngle(new T.Vector3(c, n, 0), PITCH * RAD); if (X.applyQuaternion(qz).applyQuaternion(q).z < 0) q.setFromAxisAngle(new T.Vector3(c, n, 0), -PITCH * RAD); q.multiply(qz);
  const e = new T.Euler().setFromQuaternion(q, 'ZXY'), v = new T.Vector3(Math.cos(GRIP * RAD) * DEEP * s, Math.sin(GRIP * RAD) * DEEP * s, FACE * s).applyQuaternion(q), near360 = (v, t) => v + Math.round((t - v) / 360) * 360;
  return { x: (u * c - v.x) / (50 * W / H), y: (y0 + u * n - v.y) / 50, z: -v.z, s, rx: e.x / RAD, ry: near360(e.y / RAD, back ? 180 : 0), rz: near360(e.z / RAD, deg), a: GRIP, e: 0, sh: .5 }; };
/* два удара: первый справа налево, второй возвращается слева направо. Оба начинаются и кончаются за краем экрана,
   поэтому лезвие уходит за фон только там, где уже есть разрез. Наклон рукояти постоянный */
const HIT1 = [1.07, 1.52], HIT2 = [1.6, 2.2], RAKE = [32, 32];
/* входит с довёрнутой кистью и по инерции проскакивает рабочий угол, потом выравнивается */
const swing = (i, t) => RAKE[i] + (i ? 14 : 20) * Math.exp(-t * 7) * Math.cos(t * 13);
const strike = (o, p) => { [HIT1, HIT2].forEach(([t0, t1], i) => { if (p < t0 || p > t1) return; const deg = i ? CUT2 : CUT1, [u0, u1] = U(deg); Object.assign(o, stab(lerp(u0, u1, lin(t0, t1, p)), deg, cutS(), wordY, swing(i, lin(t0, t1, p)), i === 1)); }); };
const onLine = (u, deg, rake) => { if (deg === CUT1 || deg === CUT2) return { u: 1, ...stab(u, deg, cutS(), wordY, rake, deg === CUT2) }; const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), sc = cutS(), o = 12.6 * sc; return { u: 1, x: (u * c - o * s) / (50 * W / H), y: (u * s + o * c) / 50, s: sc, rz: deg + 180, a: 180 }; };
/* где сейчас кромка на линии */ const lead = deg => deg === CUT1 || deg === CUT2 ? 12 * cutS() - 4 : 125 * cutS(); /* носик щели спрятан под кромкой */
const reach = deg => { const hw = 50 * W / H, c = Math.abs(Math.cos(deg * RAD)), s = Math.abs(Math.sin(deg * RAD)); return Math.min(hw / (c || 1e-3), 50 / (s || 1e-3)) + 8; };
/* сколько от середины слова до края экрана назад и вперёд вдоль разреза */
const exits = deg => { const hw = 50 * W / H, c = Math.cos(deg * RAD), n = Math.sin(deg * RAD), go = s => Math.min(hw / Math.abs(c), (s * n > 0 ? 50 - wordY : 50 + wordY) / Math.max(1e-3, Math.abs(n))); return [go(-1), go(1)]; };
/* ход лезвия вдоль среза: от края до края с запасом на ширину лезвия */
const U = deg => deg === CUT1 || deg === CUT2 ? (([a, b]) => [-a - (deg === CUT1 ? 15 : 150) * cutS() - 3, b + (deg === CUT1 ? 34 : 15) * cutS() + 3])(exits(deg)) : [-reach(deg) - 145 * cutS(), reach(deg) + 175 * cutS()];
let KA = [], KB = [];
function poses() {
  const hw = 50 * W / H, k = (t, d, m) => ({ t, x: 0, y: 0, s: .5, rx: 0, ry: 0, rz: 0, a: 0, e: 0, sh: 0, er: 0, z: 0, ...d, ...(tall && m), ...(!tall && !d.f && !d.u && ((d.s || .5) < .6 || d.s === .8) && { s: (d.s || .5) * fit() }) });
  const fan = { x: .08, y: -.62, s: .55, rz: 360, rx: -24 }, fanM = { x: -.28, y: -.04, s: .218, rz: 300, rx: -24 } /* на телефоне по диагонали: так предмет крупнее */, dialM = { x: 0, y: -.1, s: .25 };
  const [a0, a1] = U(CUT1), [b0, b1] = U(CUT2), [c0, c1] = U(cutB()), full = Math.max(60, Math.hypot(hw, 50) * 1.15);
  const aim = onLine(a0 + (tall ? 30 : 50), CUT1, RAKE[0]);
  KA = [
    k(0, { x: .02, y: -.5, s: .54, rz: 38, a: 36, rx: -14, ry: -24 }, { x: -.42, y: -.36, s: .33, rz: 44, a: 32 }),
    k(.25, { x: .02, y: -.44, s: .54, rz: 46, a: 50, rx: -10, ry: -16, er: 20 }, { x: -.42, y: -.32, s: .33, rz: 50, a: 46 }),
    k(.7, { ...aim, er: 440 }),                                /* нависла над фоном у правого края */
    k(.97, { ...aim, x: aim.x + (tall ? .1 : .06), y: aim.y - (tall ? 0 : .2), rz: aim.rz + (tall ? 34 : 42), er: 400 }), /* замах: лезвие заносится вверх */
    k(1.07, { ...onLine(a0, CUT1, swing(0, 0)), er: 445, l: 1 }), /* рывок вниз за край, отсюда режет */
    k(1.52, { ...onLine(a1, CUT1, RAKE[0]), er: 500, l: 1 }),
    k(1.6, { ...onLine(b0, CUT2, RAKE[1]), er: 540, l: 1 }),   /* за левым краем развернулась */
    k(2.2, { ...onLine(b1, CUT2, RAKE[1]), er: 580 }),
    k(2.74, { x: .12, y: .3, s: .5, rz: 346, a: 74, er: 300, sh: .22 }, { x: -.1, y: .52, s: .24, rz: 318 }),
    k(3.2, { x: 0, y: -.06, s: .5, rz: 360, sh: .22, er: 360 }, { ...dialM, rz: 270 }), /* складывается и садится в центр */
    k(3.201, { x: 0, y: -.06, s: .5, sh: .22 }, { ...dialM, rz: -90 }),
    k(3.4, { x: 0, y: -.06, s: .5, sh: .22, l: 1 }, { ...dialM, rz: -90 }),
    k(4.4, { x: 0, y: -.06, s: .5, a: 180, sh: .22, er: 40, l: 1 }, { ...dialM, rz: -90 }),
    k(5, { x: 0, y: -.06, s: .5, rz: 180, a: 180, er: 70 }, { ...dialM, rz: 90 }),
    k(5.5, { ...fan, a: 3, er: 90, l: 1 }, fanM),           /* захлопнулась, замах */
    k(5.95, { ...fan, a: 180, er: 150 }, fanM),              /* бросок: лезвие оставляет за собой веер */
    k(6.45, { ...fan, rx: -34, ry: -10, a: 180, er: 190 }, { ...fanM, rx: -34 }),
    k(7.2, { x: .1, y: -.1, s: .5, rz: 368, a: 152, rx: -58, ry: 8, e: 1, er: 170 }, { x: -.06, y: -.09, s: .185, rz: 318, a: 150 }),
    k(7.95, { x: .13, y: -.1, s: .5, rz: 384, a: 134, rx: -50, ry: -8, e: 1, er: 210 }, { x: -.06, y: -.09, s: .185, rz: 326, a: 136 }),
    k(8.5, { x: -.62, y: -.16, s: .8, rz: 360, a: 0, rx: -16, ry: -10, er: 215 }, { x: -.78, y: .2, s: .345, rz: 320, a: 0 }),   /* сложилась, сейчас её разрежут вдоль */
    k(8.95, { x: -.62, y: -.16, s: .8, rz: 360, a: 0, rx: -16, ry: -6, er: 225 }, { x: -.78, y: .2, s: .345, rz: 320, a: 0 }),
    k(9.4, { x: -.62, y: -.5, s: .8, rz: 360, a: 0, rx: -24, ry: 4, er: 250 }, { x: -.78, y: .2, s: .345, rz: 320, a: 0 }),
    k(9.7, { x: -.62, y: -.5, s: .8, rz: 360, a: 0, rx: -24, ry: 10, er: 265 }, { x: -.78, y: .2, s: .345, rz: 320, a: 0 }),
    k(10.4, { x: .05, y: .12, s: 1.9, rz: 248, a: 124, rx: -22, ry: -14, er: 250, f: [106, -3] }, { x: 0, y: .1, s: 1 }),   /* полёт от носика к шарниру */
    k(10.85, { x: 0, y: .12, s: 2, rz: 248, a: 124, rx: -16, ry: -8, er: 290, f: [88, -2] }, { x: 0, y: .1, s: 1.05 }),
    k(11.4, { x: .05, y: .1, s: 2.7, rz: 246, a: 124, rx: -10, ry: 12, er: 268, f: [21, 2] }, { x: 0, y: .1, s: 1.35 }),
    k(11.75, { x: .02, y: .08, s: 2.8, rz: 244, a: 124, rx: -6, ry: 8, er: 262, f: [17, 2] }, { x: 0, y: .1, s: 1.4 }),
    k(12.1, { s: 3.6, rz: 236, a: 124, er: 250 }, { s: 2.2 }), k(END, { s: full, rz: 200, a: 124, er: 200 }),               /* сквозь ось */
    k(END + 1, { s: full, rz: 200, a: 124, er: 200 }),
  ];
  const lb = onLine(c0, cutB());
  KB = [
    k(-1, lb), k(.35, { ...lb, er: 40, l: 1 }), k(.95, { ...onLine(c1, cutB()), er: 170, off: 1 }),
    k(2.35, { x: 0, y: -2, s: .5, rz: 20, a: 0, rx: -380, ry: -60 }, { s: .28 }),
    k(3.35, { x: .02, y: -.22, s: .46, rz: 60, a: 26, rx: -8, ry: -22, er: 60 }, { x: -.1, y: .02, s: .25 }),
    k(4.1, { x: .02, y: -.22, s: .46, rz: 56, a: 40, rx: -8, ry: -14, er: 130 }, { x: -.1, y: .02, s: .25 }),
    k(4.75, { x: 0, y: -.42, s: .5, rz: 61, a: 58, er: 200 }, { x: 0, y: -.22, s: .3, rz: 61 }), k(8, { x: 0, y: -.42, s: .5, rz: 61, a: 58, er: 200 }, { x: 0, y: -.22, s: .3, rz: 61 }),
  ];
  for (const q of [...KA, ...KB]) if (q.f) { const o = new T.Vector3(q.f[0], q.f[1], 2).applyAxisAngle(new T.Vector3(0, 0, 1), q.a * RAD).multiplyScalar(q.s).applyEuler(new T.Euler(q.rx * RAD, q.ry * RAD, q.rz * RAD, 'ZXY')); q.x -= o.x / hw; q.y -= o.y / 50; }
}
function pose(K, p) {
  let i = 0; while (i < K.length - 2 && p > K[i + 1].t) i++;
  const a = K[i], b = K[i + 1], u = clamp((p - a.t) / (b.t - a.t)), t = a.l ? u : u * u * (3 - 2 * u), o = {};
  for (const n of ['x', 'y', 'z', 'rx', 'ry', 'rz', 'a', 'e', 'sh', 'er']) o[n] = lerp(a[n], b[n], t);
  o.s = a.s * Math.pow(b.s / a.s, t); o.off = a.off && u < 1; return o;
}
const eul = o => new T.Euler(o.rx * RAD, o.ry * RAD, o.rz * RAD, 'ZXY');
function put(r, o) {
  r.root.visible = !o.off; r.root.position.set(o.x * 50 * W / H, o.y * 50, o.z || 0); r.root.rotation.copy(eul(o)); r.root.scale.setScalar(o.s);
  const { Blade, Axle, Bush } = r.parts; Blade.rotation.z = o.a * RAD;
  Blade.position.set(Math.cos(o.a * RAD) * 46 * o.e, Math.sin(o.a * RAD) * 46 * o.e, 0); Axle.position.z = -46 * o.e; Bush.position.z = 54 * o.e;
}
/* ближний свет висит над дальним концом рукояти и едет вместе с ней, к шарниру он спадает */
function lamp(r, o) { near.position.set(112, 34, 44).applyMatrix4(r.root.matrixWorld); near.intensity = 4.3 * Math.pow(46 * o.s, 2); }
const v3 = new T.Vector3(), px = (r, part, x, y, z) => { v3.set(x, y, z); r.root.updateMatrixWorld(true); r.parts[part].localToWorld(v3); v3.project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };

/* ---------- плоский слой: сектор, деления, выноски ---------- */
const fx = $('#fx'), c = fx.getContext('2d'); let dpr = 1;
const curve = (P, close) => { const o = []; const n = P.length, g = i => close ? P[(i + n) % n] : P[clamp(i, 0, n - 1)];
  for (let i = 0; i < (close ? n : n - 1); i++) { const [a, b, d, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; for (let k = 0; k < 10; k++) { const t = k / 10, q = t * t, w = q * t; o.push([0, 1].map(j => .5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * q + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * w))); } } if (!close) o.push(P[n - 1]); return o; };
const DARK = '#23261e', INK = '#23251e', FG = '#e4e8d4';
const partEls = $$('.parts div'), degEl = $('#deg'), glint = $('#glint');

function drawA(p, o) {
  const X = (o.x + 1) / 2 * W, Y = (1 - o.y) / 2 * H, u = H / 100;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  /* раскрытие как циферблат: фон меняется там, где прошло лезвие */
  const g0 = tall ? -90 : 0, sweep = p < 3.4 ? 0 : p < 4.4 ? o.a : p < 5 ? 180 + (o.rz - g0) : 360;
  if (sweep >= 359.9) { c.fillStyle = DARK; c.fillRect(0, 0, W, H); }
  else if (sweep > 0) { c.fillStyle = DARK; c.beginPath(); c.moveTo(X, Y); c.arc(X, Y, W + H, -g0 * RAD, -(g0 + sweep) * RAD, true); c.fill(); }
  const tick = step(3.15, 3.4, p) * (1 - step(4.8, 5, p));
  if (tick > .01) { const R = 143 * o.s * u; c.lineWidth = 1.5; for (let d = 0; d < 360; d += 3) { const near = Math.exp(-Math.pow(((d - sweep + 540) % 360 - 180) / 11, 2)), L = (d % 45 === 0 ? 15 : 7) + near * 30, A = -(g0 + d) * RAD; c.globalAlpha = tick * (.4 + .6 * near); c.strokeStyle = d < sweep ? FG : INK; c.beginPath(); c.moveTo(X + Math.cos(A) * R, Y + Math.sin(A) * R); c.lineTo(X + Math.cos(A) * (R + L), Y + Math.sin(A) * (R + L)); c.stroke(); } c.globalAlpha = 1; }
  degEl.textContent = Math.round(p < 4.4 ? o.a : 180) + '°'; if (p < 3.4) degEl.textContent = '0°'; { const q = (1 - step(3.15, 3.4, p) * (1 - step(4.75, 4.95, p))) * 1.05; degEl.style.visibility = q > 1.04 ? 'hidden' : 'visible'; degEl.style.transform = `translateY(${q}em)`; degEl.style.clipPath = `inset(-.2em -.2em ${q - .02}em -.2em)`; }
  const hit = lin(4.36, 4.62, p); if (hit > 0 && hit < 1) for (const [col, a0, a1] of [[FG, g0, g0 + sweep], [INK, g0 + sweep, g0 + 360]]) { c.strokeStyle = col; c.globalAlpha = 1 - hit; c.lineWidth = 3 * (1 - hit) + .5; c.beginPath(); c.arc(X, Y, lerp(8, 170, 1 - Math.pow(1 - hit, 3)) * o.s * u, -a0 * RAD, -a1 * RAD, true); c.stroke(); } c.globalAlpha = 1;
  /* сквозь отверстие оси уже виден следующий экран с буквами */
  if (p > 9.9 + S) { const r = 5.9 * o.s * u / Math.max(.02, 1 - 6.3 * o.s / DIST), all = o.s > 28; c.save(); c.beginPath(); if (all) c.rect(0, 0, W, H); else c.arc(X, Y, r, 0, 7); c.clip(); c.fillStyle = accent; c.fillRect(0, 0, W, H); for (const l of lines) c.drawImage(l.im, 0, l.y, CW, l.im.height / cd); c.restore(); }
  /* выноски */
  const ck = step(7.1, 7.35, p) * (1 - step(7.95, 8.08, p));
  const narrow = tall || W < 760;
  if (ck > .01 && razors[0]) { c.strokeStyle = FG; c.lineWidth = 1; { const t = px(razors[0], 'Bush', 0, 0, 4), b = px(razors[0], 'Axle', 0, 0, 0); c.save(); c.globalAlpha = ck * .6; c.setLineDash([3, 7]); c.beginPath(); c.moveTo(...t); c.lineTo(...b); c.stroke(); c.restore(); } const at = { Blade: [92, 0, 2], Bush: [5, 3, 6], Body: [96, -8, 6], Axle: [-5, -3, -5] };
    for (const e of partEls) { const n = e.dataset.p, [ax, ay] = px(razors[0], n, ...at[n]), r = e.getBoundingClientRect(), q = fx.getBoundingClientRect(), right = r.left > W / 2 - 4, sx = narrow ? r.left - q.left + 20 : (right ? r.left - q.left - 14 : r.left - q.left + e.firstElementChild.scrollWidth * 0 + tw(e) + 14), sy = narrow ? (r.top - q.top > H / 2 ? r.top - q.top - 10 : r.bottom - q.top + 10) : r.top - q.top + 14, direct = !narrow && right && ax > r.left - q.left;
      if (direct) { c.globalAlpha = ck * .75; c.beginPath(); c.moveTo(r.left - q.left + 10, r.top - q.top - 12); c.lineTo(lerp(r.left - q.left + 10, ax, ck), lerp(r.top - q.top - 12, ay, ck)); c.stroke(); } else {
      c.globalAlpha = ck * .75; c.beginPath(); c.moveTo(sx, sy); const mx = narrow ? sx : lerp(sx, ax, .45); c.lineTo(mx, narrow ? lerp(sy, ay, .4) : sy); c.lineTo(lerp(mx, ax, ck), lerp(sy, ay, ck)); c.stroke(); } c.globalAlpha = ck; c.fillStyle = FG; c.beginPath(); c.arc(ax, ay, 3.5, 0, 7); c.fill(); } c.globalAlpha = 1; }
}
const tw = e => { const r = document.createRange(); r.selectNodeContents(e.firstElementChild); return r.getBoundingClientRect().width; };
/* второй холст лежит над моделью: угол и осколки */
let over = document.createElement('canvas'), oc = over.getContext('2d'); over.setAttribute('aria-hidden', 'true'); over.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; $('#slotA').append(over);
/* ---------- бритва в разрезе ----------
   Рукоять рисуется дважды: задняя половина на месте, передняя откидывается вверх, как крышка. Каждую обрезает своя плоскость */
let lid = null;
function half3d() { renderer.localClippingEnabled = true; const r = razors[0], mk = sg => { const pl = new T.Plane(), camL = { value: new T.Vector3() }, mats = new Map(); return { pl, camL, sg, mat: m => { if (!m.name.startsWith('POM')) return Object.assign(m.clone(), { clippingPlanes: [pl], onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey }); if (!mats.has(m)) { const q = m.clone(); q.name = m.name; q.side = 2; q.clippingPlanes = [pl]; q.userData.camL = camL; finish(q, 'pomcut'); mats.set(m, q); } return mats.get(m); } }; };
  const back = mk(-1), front = mk(1), hinge = new T.Group(), inner = new T.Group(), Yh = 15; hinge.position.y = Yh; inner.position.y = -Yh; hinge.add(inner); r.root.add(hinge); hinge.visible = false;
  for (const [f, m] of kit.Body) inner.add(new T.Mesh(f, front.mat(m))); for (const [f, m] of kit.Bush) inner.add(new T.Mesh(f, m));
  const swap = r.parts.Body.children.map(q => [q, q.material, back.mat(q.material)]); lid = { hinge, inner, back, front, swap, on: false }; }
const aim3 = (k, obj) => { obj.updateMatrixWorld(true); k.pl.set(new T.Vector3(0, 0, k.sg), 0).applyMatrix4(obj.matrixWorld); k.camL.value.copy(cam.position); obj.worldToLocal(k.camL.value); };
function section(p, o) { const on = p > 8.5 && p < 10, r = razors[0]; if (on !== lid.on) { lid.on = on; lid.hinge.visible = on; r.parts.Bush.visible = !on; for (const [q, a, b] of lid.swap) q.material = on ? b : a; }
  if (!on) return; const t = step(8.97, 9.4, p) * (1 - step(9.56, 9.8, p)); lid.hinge.rotation.x = -t * 180 * RAD; lid.hinge.position.y = 15 + t * 7; r.root.updateMatrixWorld(true); aim3(lid.back, r.parts.Body); aim3(lid.front, lid.inner);
  lid.seam = calm ? 0 : lin(8.56, 9.0, p); }
/* свет пробегает по нижнему шву рукояти от шарнира к концу, и корпус раскрывается */
let rim = null;
function seam() { const k = lid.seam || 0; lid.seam = 0; if (k <= 0 || k >= 1) return;
  if (!rim) { rim = []; const pos = kit.Body[0][0].attributes.position; let lo = 1e9, hi = -1e9; for (let i = 0; i < pos.count; i++) { lo = Math.min(lo, pos.getX(i)); hi = Math.max(hi, pos.getX(i)); } const n = 40, m = new Array(n + 1).fill(1e9); for (let i = 0; i < pos.count; i++) { const q = Math.round((pos.getX(i) - lo) / (hi - lo) * n); m[q] = Math.min(m[q], pos.getY(i)); } for (let q = 0; q <= n; q++) if (m[q] < 1e8) rim.push([lerp(lo, hi, q / n), m[q]]); }
  const e = lerp(0, 1.25, k), at = t => { const f = clamp(t) * (rim.length - 1), i = Math.min(rim.length - 2, Math.floor(f)), A = rim[i], B = rim[i + 1]; return px(razors[0], 'Body', lerp(A[0], B[0], f - i), lerp(A[1], B[1], f - i), 0); };
  oc.save(); oc.lineCap = 'round'; for (let j = 0; j < 28; j++) { const t0 = e - .34 * (j + 1) / 28, t1 = e - .34 * j / 28; if (t1 <= 0 || t0 >= 1) continue; const A = at(t0), B = at(t1); oc.strokeStyle = `rgba(255,255,238,${(1 - j / 28) ** 1.6})`; oc.lineWidth = 2.6 * (1 - j / 34); oc.beginPath(); oc.moveTo(A[0], A[1]); oc.lineTo(B[0], B[1]); oc.stroke(); } oc.restore();
  if (e < 1) { const c = at(e), d = at(e - .02); flare(c[0], c[1], Math.atan2(c[1] - d[1], c[0] - d[0]), Math.min(1, e / .08) * Math.min(1, (1 - e) / .06), H * .12); } }

/* ---------- пена ----------
   Плоскость позади бритвы. Толщина пены считается в шейдере: полосы за кромкой чистые, по краям и перед кромкой валик */
const F = $('#foam'), slotF = $('#slotF'), STR = [[.05, .68], [.72, 1.3], [1.34, 1.94]]; let froth = null;
/* ручное бритьё: сетка 320 на 200 хранит расстояние до выбритого, от −8 до +8 единиц */
const HW = 320, HH = 200, hand1 = new Uint8Array(HW * HH), handTex = new T.DataTexture(hand1, HW, HH, T.RedFormat); handTex.minFilter = handTex.magFilter = T.LinearFilter; handTex.unpackAlignment = 1; handTex.needsUpdate = true;
const fh = { x: 0, y: -70, ph: 0, px: 0, py: 0, pp: 0 }; let faim = null, taken = false, fz = 0, fmove = 0, lastScroll = 0, lastF = null;
function plow(x, y, ph, L) { /* чистим всё ближе двух единиц к кромке */ const w = 100 * W / H + 12, ca = Math.cos(ph * RAD) * L / 2, sa = Math.sin(ph * RAD) * L / 2, ax = x - ca, ay = y - sa, dx = 2 * ca, dy = 2 * sa, LL = dx * dx + dy * dy, R = 10, X = q => (q / w + .5) * HW - .5, Y = q => (q / 112 + .5) * HH - .5;
  const i0 = Math.max(0, Math.floor(X(Math.min(ax, ax + dx) - R))), i1 = Math.min(HW - 1, Math.ceil(X(Math.max(ax, ax + dx) + R))), j0 = Math.max(0, Math.floor(Y(Math.min(ay, ay + dy) - R))), j1 = Math.min(HH - 1, Math.ceil(Y(Math.max(ay, ay + dy) + R)));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const qx = ((i + .5) / HW - .5) * w - ax, qy = ((j + .5) / HH - .5) * 112 - ay, t = clamp((qx * dx + qy * dy) / LL), d = 2 - Math.hypot(qx - dx * t, qy - dy * t), v = clamp((d + 8) / 16) * 255, k = j * HW + i; if (v > hand1[k]) hand1[k] = v; } }
function lather1() { hand1.fill(0); handTex.needsUpdate = true; taken = false; fmove = 0; faim = lastF = null; F.classList.remove('hand'); dirty = true; }
{ const pin = $('.f .pin'); addEventListener('scroll', () => { lastScroll = performance.now(); fmove = 0; }, { passive: true });
  pin.addEventListener('pointermove', e => { if (e.target.closest('button') || !renderer) return; const p = [e.clientX, e.clientY - pin.getBoundingClientRect().top], mouse = e.pointerType === 'mouse'; if (lastF && performance.now() - lastScroll > 250) fmove += mouse ? Math.hypot(p[0] - lastF[0], p[1] - lastF[1]) : Math.abs(p[0] - lastF[0]); lastF = p;
    if (!taken && fmove > (mouse ? 90 : 14)) { taken = true; fz = lastFf; F.classList.add('hand'); fh.x = fh.px = (p[0] - W / 2) / H * 100; fh.y = fh.py = 80; } if (taken) { faim = p; dirty = true; } });
  for (const n of ['pointerleave', 'pointerup', 'pointercancel']) pin.addEventListener(n, e => { lastF = null; if (n !== 'pointerup' || e.pointerType !== 'mouse') { faim = null; dirty = true; } }); $('#suds').addEventListener('click', () => { lather1(); fz = 0; taken = true; F.classList.add('hand'); }); }
let lastFf = 0;
function barber() { /* бритва в руке: кромка поворачивается вперёд по движению */ const s = bandS() * (tall ? .62 : .56), hw = 50 * W / H, L = 72 * s, G = faim ? [(faim[0] - W / 2) / H * 100, 50 - faim[1] / H * 100] : [fh.x, -50 - 40 * s], vx = G[0] - fh.x, vy = G[1] - fh.y, sp = Math.hypot(vx, vy);
  if (sp > .6 && faim) { let g = Math.atan2(vy, vx) / RAD + 90; while (g - fh.ph > 180) g -= 360; while (g - fh.ph < -180) g += 360; fh.ph += (g - fh.ph) * Math.min(.34, sp * .06); } fh.x += vx * (faim ? .42 : .08); fh.y += vy * (faim ? .42 : .08); if (sp > .05) dirty = true;
  const mv = Math.hypot(fh.x - fh.px, fh.y - fh.py) + Math.abs(fh.ph - fh.pp) * L / 120; if (faim && mv > .15) { const n = Math.min(40, Math.ceil(mv / 1.4)); for (let i = 1; i <= n; i++) { const t = i / n; plow(lerp(fh.px, fh.x, t), lerp(fh.py, fh.y, t), lerp(fh.pp, fh.ph, t), L); } handTex.needsUpdate = true; snd.foam(mv / 9); } fh.px = fh.x; fh.py = fh.y; fh.pp = fh.ph;
  const v = new T.Vector3(88, -12.6, 0).multiplyScalar(s).applyAxisAngle(new T.Vector3(0, 0, 1), fh.ph * RAD); return { x: (fh.x - v.x) / hw, y: (fh.y - v.y) / 50, s, rx: 0, ry: 0, rz: fh.ph + 180, a: 180, e: 0, sh: 0, er: 190 + fh.x * .6 }; }
const bandN = () => tall ? 2 : 3, bandS = () => (100 * W / H / bandN() + 5) / 74;
/* рисунок пены не меняется, поэтому считаем его один раз в текстуру: x высота клубов, y пузырьки, z и w неровности */
let suds = null, sudsKey = '';
function bakeSuds() { const hw = 50 * W / H, k = Math.min(1, 1600 / Math.max(W, H) / dpr) * dpr, key = [W, H, k.toFixed(2)].join(); if (key === sudsKey || !froth) return; sudsKey = key; NT.value ||= noiseTex();
  if (!suds) { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { hw: { value: hw } }, vertexShader: 'varying vec2 q;uniform float hw;void main(){q=position.xy*vec2(hw+6.,56.);gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 q;
float h2(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.);}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.6,s=0.;for(int i=0;i<3;i++){s+=a*n2(p);p=mat2(1.5,1.1,-1.1,1.5)*p;a*=.36;}return s;}
/* складка между двумя клубами пены: мягкий верх, узкая ложбина */
float puff(vec2 p){float v=abs(2.*n2(p)-1.);return 1.-exp(-v*4.2);}
/* пузырьки: расстояние до ближайшего центра */
float bub(vec2 p){vec2 i=floor(p),f=fract(p);float d=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(h2(i+g),h2(i+g+17.));d=min(d,length(g+o-f)/(.45+.55*h2(i+g+5.)));}return d;}
void main(){vec2 p=q,w=p+vec2(fb(p*.034),fb(p*.034+9.))*34.;float sm=fb(w*.03),st=sin(w.x*.30+w.y*.16+sm*5.);float bb=bub(p*.55);
 gl_FragColor=vec4(2.4+4.2*sm+.5*st*fb(w*.05+5.),.05*(1.-bub(p*1.7))+.035*(1.-bub(p*3.6))+.10*smoothstep(.34,.0,bb),.75+.5*n2(p*.28),n2(p*.45));}` })); m.frustumCulled = false; const sc = new T.Scene(); sc.add(m); suds = { m, sc, rt: null }; }
  suds.rt?.dispose(); suds.rt = new T.WebGLRenderTarget(Math.round(W * k), Math.round(H * k), { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false }); suds.m.material.uniforms.hw.value = hw;
  renderer.setRenderTarget(suds.rt); renderer.render(suds.sc, cam); renderer.setRenderTarget(null); froth.material.uniforms.bt.value = suds.rt.texture; }
function lather() { froth = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { hw: { value: 80 }, bn: { value: 3 }, ye: { value: new T.Vector3() }, act: { value: 0 }, fade: { value: 1 }, dp: { value: 1 }, hm: { value: handTex }, bt: { value: null }, nT: NT },
    vertexShader: 'varying vec2 q;uniform float hw,dp;void main(){q=position.xy*vec2(hw+4.,54.);gl_Position=projectionMatrix*viewMatrix*vec4(q*dp,-14.,1.);}',
    fragmentShader: `varying vec2 q;uniform float hw,bn,act,fade;uniform vec3 ye;uniform sampler2D hm,bt;uniform highp sampler3D nT;
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(nT,vec3((i+f+.5)/32.,.0156)).g;}
vec4 base(vec2 p){return texture2D(bt,p/vec2(2.*hw+12.,112.)+.5);}
/* d > 0 чисто, d < 0 пена; второе число — валик перед кромкой */
vec2 clean(vec2 p,vec4 B){float d=-99.,lump=0.,bw=2.*hw/bn;for(int i=0;i<3;i++){float fi=float(i);if(fi>=bn)break;float cx=-hw+(fi+.5)*bw,up=mod(fi,2.),y=i==0?ye.x:i==1?ye.y:ye.z;float wob=(n2(vec2(p.y*.16,fi*9.))-.5)*2.2+(n2(vec2(p.y*.7,fi*5.))-.5)*.7;
 float l=i==0?99.:p.x-(cx-bw*.5)+wob+1.2,r=fi>bn-1.5?99.:(cx+bw*.5)-p.x+wob+1.2;float b=up>.5?y-p.y:p.y-y;b+=(n2(vec2(p.x*.5,fi))-.5)*.8-1.5;float m=min(min(l,r),b);d=max(d,m);
 float ah=-b;if(abs(fi-act)<.5)lump=max(lump,smoothstep(0.,1.2,ah)*exp(-ah*.16)*smoothstep(-1.,4.,min(l,r)));}vec2 hu=p/vec2(2.*hw+12.,112.)+.5;float hd=texture2D(hm,hu).r*16.-8.+(B.w-.5)*.9;return vec2(max(d,hd),lump);}
float hgt(vec2 p,out float d){vec4 B=base(p);vec2 k=clean(p,B);d=-k.x;float e=smoothstep(-.1,2.6,d);float ridge=exp(-pow((d-3.2)/2.4,2.))*.9;return e*(B.x+ridge*.8+k.y*4.6*B.z+B.y);}
void main(){float d,a,b;float h=hgt(q,d);const float E=.16;float hx=hgt(q+vec2(E,0.),a),hy=hgt(q+vec2(0.,E),b);vec3 N=normalize(vec3((h-hx)/E,(h-hy)/E,.8));vec3 L=normalize(vec3(-.55,.7,.62));
 float l=dot(N,L)*.5+.5;vec3 c=mix(vec3(.70,.73,.63),vec3(.99,.995,.97),smoothstep(.36,.86,l));c+=pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),40.)*.16;c*=.9+.1*smoothstep(1.,5.,h);
 float al=smoothstep(.12,.5,h);/* тень пены на чистой полосе */vec2 qs=q+vec2(-1.3,1.8);float sd=-clean(qs,base(qs)).x;float sh=smoothstep(-.6,1.6,sd)*(1.-al)*.24;gl_FragColor=vec4(mix(vec3(.09,.1,.06),c,al),max(al,sh)*fade);}` }));
  froth.frustumCulled = false; froth.visible = false; scene.add(froth); }
let strokeF = 0;
function shave(f0) { bakeSuds(); if (f0 < -.6 && taken) lather1(); if (!taken) lastFf = f0; const f = taken ? fz : f0; const K = bandN(), hw = 50 * W / H, s = bandS(), u = froth.material.uniforms, seg = K === 3 ? STR : [[.05, .92], [1, 1.9]], ye = [70, -70, 70]; let act = -1, o = { x: 9, y: 9, s, rx: 0, ry: 0, rz: 0, a: 180, e: 0, sh: 0, er: 200, off: 1 };
  seg.forEach(([t0, t1], i) => { const t = lin(t0, t1, f), up = i % 2, over = 50 + 30 * s, y = up ? lerp(-over, over, t) : lerp(over, -over, t); if (t > 0) ye[i] = y; if (t > 0 && t < 1) { act = i; const cx = -hw + (i + .5) * 2 * hw / K, q = up ? -1 : 1; o = { x: (cx - q * 88 * s) / hw, y: (y + q * 12.6 * s) / 50, s, rx: 0, ry: 0, rz: up ? 360 : 180, a: 180, e: 0, sh: 0, er: 190 + f * 50 }; } });
  if (!taken && act >= 0) snd.foam(.25 + Math.abs(f - strokeF) * 14); strokeF = f;
  froth.visible = true; u.hw.value = hw; u.bn.value = K; u.ye.value.set(...ye); u.act.value = act; u.dp.value = (DIST + 14) / DIST; u.fade.value = 1 - step(1.9, 2.2, f0); if (taken) { u.act.value = -1; return barber(); } return o; }

/* ---------- бритва в руке: режет буквы на экране «Проведи по буквам» ---------- */
const slotS = $('#slotS'), kn = { x: 0, y: -90, ph: 190, a: 172, rx: 0, ry: 0 }; let aim = null, aimed = [0, 0];
function knife() { const s = (tall ? .15 : .32) * (tall ? 1 : Math.max(.75, fit())), hw = 50 * W / H, T1 = aim ? { x: (aim[0] - W / 2) / H * 100, y: 50 - aim[1] / H * 100 } : { x: -132 * s, y: tall ? -25 : -31 };
  const vx = T1.x - kn.x, vy = T1.y - kn.y, k = calm ? 1 : aim ? .5 : .09, G = aim ? { ph: 238 + clamp(vx * 2.2, -34, 34), a: 148, rx: -14 + clamp(vy * 1.5, -22, 22), ry: clamp(vx * 1.6, -26, 26) } : { ph: 184, a: 172, rx: 0, ry: 0 }; let mv = Math.abs(vx) + Math.abs(vy);
  kn.x += vx * k; kn.y += vy * k; for (const n in G) { const d = G[n] - kn[n]; kn[n] += d * (calm ? 1 : aim ? .22 : .1); mv += Math.abs(d); } if (mv > .05) dirty = true;
  const rz = kn.ph - kn.a, v = new T.Vector3(124, -12.6, 0).applyAxisAngle(new T.Vector3(0, 0, 1), kn.a * RAD).multiplyScalar(s).applyEuler(new T.Euler(kn.rx * RAD, kn.ry * RAD, rz * RAD, 'ZXY'));
  return { x: (kn.x - v.x) / hw, y: (kn.y - v.y) / 50, s, rx: kn.rx, ry: kn.ry, rz, a: kn.a, e: 0, sh: .3, er: 40 + kn.x * .5 }; }

/* ---------- разметка поверх модели и стружка ---------- */
/* тишина перед ударом: свет гаснет, зерно замирает. Кромка входит в край экрана — в точке надреза вспышка,
   свет возвращается, блик взбегает по кромке вверх */
const hush = $('#hush'); let quiet = 0;
function flare(x, y, ang, a, R) { oc.save(); oc.globalCompositeOperation = 'lighter'; oc.translate(x, y); oc.globalAlpha = a; const gr = oc.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, 'rgba(255,255,240,.6)'); gr.addColorStop(.18, 'rgba(255,255,240,.15)'); gr.addColorStop(1, 'rgba(255,255,240,0)'); oc.fillStyle = gr; oc.fillRect(-R, -R, 2 * R, 2 * R);
  oc.rotate(ang); oc.scale(1, .012); const g2 = oc.createRadialGradient(0, 0, 0, 0, 0, R * 1.7); g2.addColorStop(0, '#fff'); g2.addColorStop(1, 'rgba(255,255,255,0)'); oc.fillStyle = g2; oc.fillRect(-R * 1.7, -R * 1.7, 3.4 * R, 3.4 * R); oc.restore(); }
function silence(p) { quiet = calm ? 0 : step(.72, .92, p) * (1 - step(HIT1[0] + .025, HIT1[0] + .07, p)); hush.style.opacity = (quiet * .72).toFixed(3); document.documentElement.classList.toggle('still', quiet > .5); if (calm) return;
  [HIT1, HIT2].forEach(([t0, t1], i) => { const deg = i ? CUT2 : CUT1, [u0, u1] = U(deg), s = cutS(), c = Math.cos(deg * RAD), n = Math.sin(deg * RAD), k = H / 100, inn = t0 + (-exits(deg)[0] - u0 - LEAD * s) / (u1 - u0) * (t1 - t0), g = lin(inn, inn + .15, p); if (g <= 0 || g >= 1) return;
    const u = lerp(u0, u1, lin(t0, t1, p)) + LEAD * s, q1 = [W / 2 + u * c * k, H / 2 - (wordY + u * n) * k], q0 = px(razors[0], 'Blade', 51, -12.6, 0), up = step(.38, 1, g), a = Math.min(1, g / .12) * (1 - step(.7, 1, g)) * (i ? .8 : 1), hot = 1 - step(.1, .5, g);
    flare(lerp(q1[0], q0[0], up), lerp(q1[1], q0[1], up), Math.atan2(q1[1] - q0[1], q1[0] - q0[0]), a, H * (.15 + .1 * hot)); if (hot > .02) flare(q1[0], q1[1], Math.atan2(-n, c), a * hot, H * .22); }); }
/* слой искр чистим и показываем, только когда на нём что-то нарисовано */
let inked = false, shown = true; for (const n of ['fill', 'stroke', 'fillRect', 'drawImage', 'fillText', 'putImageData']) { const f = oc[n]; oc[n] = function (...q) { inked = true; return f.apply(this, q); }; }
const wipe = () => { oc.setTransform(dpr, 0, 0, dpr, 0, 0); if (inked) oc.clearRect(0, 0, W, H); inked = false; };
function hud(r, o, w) { /* живой угол между рукоятью и лезвием, построен в плоскости самой модели */
  if (w < .01) return; const at = (deg, R) => { v3.set(Math.cos(deg * RAD) * R, Math.sin(deg * RAD) * R, 0).applyMatrix4(r.root.matrixWorld).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; }; r.root.updateMatrixWorld(true);
  oc.strokeStyle = oc.fillStyle = FG; oc.lineWidth = 1; oc.setLineDash([2, 8]); oc.globalAlpha = w * .3; for (const d of [0, o.a]) { oc.beginPath(); oc.moveTo(...at(d, 140)); oc.lineTo(...at(d, 420)); oc.stroke(); } oc.setLineDash([]);
  if (o.a < 24) { oc.globalAlpha = 1; return; } const R = 108, lo = 9, hi = o.a - 3, m = (lo + hi) / 2, gap = Math.min(7, (hi - lo) / 4); oc.globalAlpha = w * .9;
  for (const [f, t] of [[lo, m - gap], [m + gap, hi]]) { oc.beginPath(); for (let i = 0; i <= 14; i++) { const q = at(lerp(f, t, i / 14), R); i ? oc.lineTo(...q) : oc.moveTo(...q); } oc.stroke(); }
  for (const d of [lo, hi]) { oc.beginPath(); oc.moveTo(...at(d, R - 4)); oc.lineTo(...at(d, R + 4)); oc.stroke(); }
  const q = at(m, R); oc.font = `500 ${tall ? 15 : 18}px Astra,Arial`; oc.textAlign = 'center'; oc.textBaseline = 'middle'; oc.fillText(Math.round(o.a) + '°', q[0] + 3, q[1]); oc.globalAlpha = 1;
}
/* веер броска: через равные углы остаётся лезвие, ступенькой вглубь. Потом все догоняют последнее */
function burst(p, a) { const on = p > 5.5 && p < 6.95; ghosts.forEach((g, i) => { const at = 17 + i * 13.6, back = step(6.4 + i * .012, 6.72 + i * .012, p); g.visible = on && a > at + .5 && back < 1; if (!g.visible) return;
    g.rotation.z = lerp(at, a, back) * RAD; g.position.z = -(FAN - i) * 4.6 * (1 - back) * clamp((a - at) / 26); }); }
const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
/* ---------- лист ----------
   Первый экран перерисован в текстуру и лежит плоскостью на нулевой глубине. Бритва пересекает его, поэтому часть её честно скрыта фоном.
   Четыре копии, по одной на четверть: каждая рисует только свою сторону разрезов */
let sheet = null;
const SHEET = `uniform vec4 c0,c1;uniform vec2 on,ex;uniform float mm,held,sc;
/* под лезвием лист сомкнут, поэтому низ ножа и разрез лежат на одной прямой. Щель начинается от угла обуха и плавно расходится */
float gap(vec4 c,float o,float e,float s,float side){if(side<0.)return 0.;float d=c.z-s;return o*(.42*smoothstep(15.*sc,24.*sc,d)+1.75*mm*smoothstep(0.,1.,clamp((d+e-21.*sc)/62.,0.,1.)));}`;
function buildSheet() { const cvs = document.createElement('canvas'), tex = new T.CanvasTexture(cvs); tex.generateMipmaps = false; tex.minFilter = T.LinearFilter;
  const U0 = { c0: { value: new T.Vector4() }, c1: { value: new T.Vector4() }, on: { value: new T.Vector2() }, ex: { value: new T.Vector2() }, mm: { value: 1 }, held: { value: 100 }, soft: { value: 5 }, sc: { value: .5 }, map: { value: tex }, hw: { value: 80 }, cy: { value: 0 }, dim: { value: 0 }, };
  const geo = new T.PlaneGeometry(2, 2, ...(lite ? [56, 90] : [120, 110])), quads = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(side => { const m = new T.Mesh(geo, new T.ShaderMaterial({ side: 2, alphaToCoverage: true, toneMapped: false, uniforms: { ...U0, sd: { value: new T.Vector2(...side) } },
    vertexShader: SHEET + `uniform float soft;
/* кромка отжимает только край разреза, слово и строки не сдвигаются */ float near(float y){return smoothstep(soft+.3,soft+3.2,y);}
uniform vec2 sd;uniform float hw,cy;varying vec2 q,u;varying vec4 ds;
void main(){q=position.xy*vec2(hw,50.)*1.03;u=position.xy*.515+.5;vec2 D0=vec2(-c0.y,c0.x)*sd.x,D1=vec2(-c1.y,c1.x)*sd.y;vec2 w=q-vec2(0.,cy);float nr=near(q.y);ds.xy=vec2(dot(w,D0),dot(w,c0.xy));vec2 P=q+D0*gap(c0,on.x,ex.x,ds.y,sd.x)*nr;
/* второй разрез идёт по листу, который уже сдвинут первым: линия остаётся под ножом и на верхнем, и на нижнем куске */
w=P-vec2(0.,cy);ds.zw=vec2(dot(w,D1),dot(w,c1.xy));P+=D1*gap(c1,on.y,ex.y,ds.w,-sd.y)*nr;gl_Position=projectionMatrix*modelViewMatrix*vec4(P,-.12*near(q.y),1.) /* отжатый край ложится под слово */;}`,
    fragmentShader: `uniform vec4 c0,c1;uniform vec2 on;uniform float mm;uniform sampler2D map;uniform vec2 sd;uniform float dim;varying vec2 q,u;varying vec4 ds;
void main(){if((on.x<=0.&&sd.x<0.)||(on.y<=0.&&sd.y<0.))discard;float al=1.;if(on.x>0.&&ds.y<c0.z+5.4)al=min(al,clamp(.5+(ds.x+.05)/fwidth(ds.x),0.,1.));if(on.y>0.&&ds.w<c1.z+5.4)al=min(al,clamp(.5+(ds.z+.05)/fwidth(ds.z),0.,1.));if(al<=.02)discard;
 vec3 c=gl_FrontFacing?texture2D(map,u).rgb:vec3(.83,.845,.77);
 /* тонкая тень по губам разреза, иначе щель теряется на светлых буквах */
 float e0=on.x*smoothstep(0.,4.,c0.z-ds.y)*(1.-smoothstep(.0,.5*mm,ds.x)),e1=on.y*smoothstep(0.,4.,c1.z-ds.w)*(1.-smoothstep(.0,.5*mm,ds.z));c*=1.-.72*max(e0,e1);

 c=mix(c,vec3(.051,.059,.039),dim);gl_FragColor=vec4(c,al);}` })); m.frustumCulled = false; m.visible = false; m.rotation.order = 'XYZ'; scene.add(m); return { m, side }; });
  sheet = { cvs, tex, quads, u: U0 }; }
function paintSheet() { /* переносим первый экран на лист: фон, строки, кнопку и слово, пиксель в пиксель */
  if (!sheet) return; const { cvs, tex } = sheet, g = cvs.getContext('2d'), up = $('#up'), root = getComputedStyle(document.documentElement), k = Math.min(dpr, 4096 / Math.max(W, H)); if (cvs.width !== Math.round(W * k) || cvs.height !== Math.round(H * k)) { cvs.width = Math.round(W * k); cvs.height = Math.round(H * k); tex.dispose(); }
  g.setTransform(k, 0, 0, k, 0, 0); g.save(); g.translate(W * .56, H * .44); g.scale(W * .75, H * .85); const rg = g.createRadialGradient(0, 0, 0, 0, 0, 1); rg.addColorStop(0, '#48493d'); rg.addColorStop(.45, '#33342c'); rg.addColorStop(.85, '#2b2c26'); rg.addColorStop(1, '#2b2c26'); g.fillStyle = rg; g.fillRect(-3, -3, 6, 6); g.restore();
  const w = $('.word', up), fs = parseFloat(getComputedStyle(w).fontSize), base = w.offsetTop + w.offsetHeight - parseFloat(root.getPropertyValue('--bl')) * fs; g.fillStyle = '#e4e8d4'; g.font = `500 ${fs}px ${root.getPropertyValue('--df').trim()},Astra,Arial`; for (const e of w.children) g.fillText(e.textContent, w.offsetLeft + e.offsetLeft, base);
  const mid = (txt, x, y, h) => { const m = g.measureText(txt); g.fillText(txt, x, y + (h - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent); };
  const p = $('.lead', up), cs = getComputedStyle(p), lh = parseFloat(cs.lineHeight); g.fillStyle = '#eef0e4'; g.font = `400 ${cs.fontSize} Astra,Arial`; g.letterSpacing = cs.letterSpacing; leadLines.forEach((t, i) => mid(t, p.offsetLeft, p.offsetTop + i * lh, lh));
  const b = $('.btn', up), bs = getComputedStyle(b); g.fillStyle = accent; g.beginPath(); g.roundRect(b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight, b.offsetHeight / 2); g.fill(); g.fillStyle = INK; g.font = `500 ${bs.fontSize} Astra,Arial`; g.letterSpacing = bs.letterSpacing; g.textAlign = 'center'; mid(b.textContent.trim(), b.offsetLeft + b.offsetWidth / 2, b.offsetTop, b.offsetHeight - 1); g.textAlign = 'left'; g.letterSpacing = '0px'; tex.needsUpdate = true; }
const SWAP = .6; /* до этой отметки первый экран — обычная вёрстка, дальше лист */
function slit(p) { const on = p >= SWAP && p < 2.95; sheets[0].e.style.visibility = p < SWAP ? 'visible' : 'hidden'; const solid = p >= HIT1[0] && p <= HIT2[1]; /* вне ударов бритва всегда перед фоном и нигде его не касается */ for (const { m } of sheet.quads) { m.visible = on; m.renderOrder = -6; m.material.depthWrite = solid; } if (!on) return;
  const u = sheet.u, k1 = lin(...HIT1, p), k2 = lin(...HIT2, p), rad = d => [Math.cos(d * RAD), Math.sin(d * RAD)], tipOf = (deg, t) => { const [a, b] = U(deg); return lerp(a, b, t) + lead(deg); }, t1 = tipOf(CUT1, k1), t2 = tipOf(CUT2, k2) , mm = tall ? .62 : 1, sc = cutS();
  u.c0.value.set(...rad(CUT1), t1, 0); u.c1.value.set(...rad(CUT2), t2, 0); u.on.value.set(Math.min(1, k1 / .09), Math.min(1, k2 / .09)); u.ex.value.set(Math.max(0, p - HIT1[1]) * 420, Math.max(0, p - HIT2[1]) * 420); u.c0.value.z += step(HIT1[1], HIT1[1] + .06, p) * 14; u.c1.value.z += step(HIT2[1], HIT2[1] + .06, p) * 14; u.sc.value = sc; u.mm.value = mm; u.held.value = 27 * sc; u.hw.value = 50 * W / H; u.cy.value = wordY; u.soft.value = clear; u.dim.value = quiet * .72;
  
  const fly = lin(2.18, 2.74, p), z = fly * fly * (1.5 - .5 * fly), hw = 50 * W / H;
  for (const { m, side: [a, b] } of sheet.quads) { let nx = -Math.sin(CUT1 * RAD) * a - Math.sin(CUT2 * RAD) * b, ny = Math.cos(CUT1 * RAD) * a + Math.cos(CUT2 * RAD) * b; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl; const D = z * Math.max(hw * 2, 100) * 1.1; m.position.set(nx * D, ny * D, z * 70); m.rotation.set(-ny * z * .95, nx * z * .95, a * b * z * .3); } }

/* ---------- частицы надреза: искры. Остальные варианты лежат в bits.js, меняются одной строкой ---------- */
let bitKind = 'sparks';
function shavings(p) { if (calm || p < 1 || p > 3.2) return; const k = H / 100, sz = clamp(Math.min(W, H) / 810, .6, 1.3);
  [HIT1, HIT2].forEach(([t0, t1], i) => { if (p < t0) return; const deg = i ? CUT2 : CUT1, [u0, u1] = U(deg), [a, b] = exits(deg), c = Math.cos(deg * RAD), n = Math.sin(deg * RAD), from = -a, to = b;
    BITS.draw(oc, bitKind, { t: p, H, k: sz, L: 1, dir: [c, -n], up: [0, -1], at: q => { const u = lerp(from, to, q); return { x: W / 2 + u * c * k, y: H / 2 - (wordY + u * n) * k, /* вылетают из-за обуха, а не поверх лезвия */ t: lerp(t0, t1, (u + 17 * cutS() - u0) / (u1 - u0)) }; } }, i * 1000); }); }

/* ---------- разрезы ----------
   Полуплоскости пересекаются по одной: сторона среза — это лист, обрезанный двумя прямыми,
   от входа до носика (щель раскрывается клином) и от носика дальше (ещё целое). */
function clipBy(P, a, b, n) { let mx = -(b[1] - a[1]), my = b[0] - a[0]; if (mx * n[0] + my * n[1] < 0) { mx = -mx; my = -my; } const d = p => (p[0] - a[0]) * mx + (p[1] - a[1]) * my, o = [];
  P.forEach((p, i) => { const q = P[(i + 1) % P.length], u = d(p), v = d(q); if (u >= 0) o.push(p); if (u * v < 0) { const t = u / (u - v); o.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); } }); return o; }
function cutAt(deg, t) { const [u0, u1] = U(deg), tip = lerp(u0, u1, t) + lead(deg) + (t >= 1 ? 99 : 0), R = reach(deg), k = H / 100, cs = Math.cos(deg * RAD), sn = Math.sin(deg * RAD), at = q => [W / 2 + q * cs * k, H / 2 - q * sn * k], on = t > 0 && tip > -R;
  return { on, deg, A: at(-R), P: at(Math.min(tip, R)), B: at(R), E: at(R * 4), n: [-sn, -cs], g: clamp((tip + R) / (2 * R)) * Math.min(1, t / .1), run: on && tip < R }; }
const side = (P, q, s, gap) => { const n = [q.n[0] * s, q.n[1] * s], a = [q.A[0] + n[0] * gap * q.g, q.A[1] + n[1] * gap * q.g], ov = s < 0 ? 1 : 0; if (q.g > .001) P = clipBy(P, a, [q.P[0] - n[0] * ov * .5, q.P[1] - n[1] * ov * .5], n); return clipBy(P, [q.P[0] - n[0] * ov, q.P[1] - n[1] * ov], [q.E[0] - n[0] * ov, q.E[1] - n[1] * ov], n); };
const css = P => P.length < 3 ? 'polygon(0 0,0 0,0 0)' : `polygon(${P.map(p => p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px').join()})`;
const big = () => { const f = 2 * (W + H); return [[-f, -f], [f, -f], [f, f], [-f, f]]; };
function shine(q) { glint.style.opacity = q && q.run ? .9 : 0; if (q && q.run) glint.style.transform = `translate(${q.P[0] - glint.offsetWidth}px,${q.P[1] - 1}px) rotate(${-q.deg}deg)`; }
function split(p) {
  const q1 = cutAt(CUT1, lin(...HIT1, p)), q2 = cutAt(CUT2, lin(...HIT2, p)), fly = lin(2.22, 2.95, p), z = fly * fly * (1.6 - .6 * fly), gap = H * .05; shine(q2.on ? q2 : q1);
  sheets.forEach(({ e, side: [a, b] }, i) => { const st = e.style;
    if (fly >= 1 || (i && !q1.on) || (b < 0 && !q2.on)) { st.visibility = 'hidden'; return; } st.visibility = 'visible';
    if (!q1.on) { st.clipPath = 'none'; st.transform = 'none'; return; }
    let P = side(big(), q1, a, gap); if (q2.on) P = side(P, q2, b, gap); st.clipPath = css(P);
    const dx = q1.n[0] * a + q2.n[0] * b, dy = q1.n[1] * a + q2.n[1] * b, D = z * Math.max(W, H) * .72; /* осколки летят на зрителя */
    st.transform = z ? `perspective(1400px) translate3d(${dx * D}px,${dy * D}px,${z * 420}px) rotate3d(${dy.toFixed(3)},${(-dx).toFixed(3)},${a * b * .5},${z * 58}deg)` : 'none'; });
}

/* ---------- природа и механизм: три строки, три прохода лезвия ----------
   Верхний лист строки лежит в трёх частях: целое впереди носика и две половины позади, они отгибаются от него */
const N = $('#nature'), slotN = $('#slotN'), PASS = [[.12, .86], [.92, 1.66], [1.72, 2.46]], rowS = () => tall ? .24 : .35 * Math.max(.7, fit());
const pairs = $$('.pair').map(e => { const o = $('.ov', e); return [o, ...[0, 1].map(() => { const q = o.cloneNode(true); q.setAttribute('aria-hidden', 'true'); e.append(q); return q; }), e.appendChild(Object.assign(document.createElement('i'), { className: 'cl' })), $('.un', e)]; });
const rowU = t => { const hw = 50 * W / H, s = rowS(); return lerp(-hw - 60 * s, hw + 90 * s, t); };
/* строка разрезана пополам: пока бритва внутри, половины сомкнуты, вышла — расходятся вверх и вниз */
const RUN = .8;
function rows(n) { pairs.forEach(([a, u, d, c, un], i) => { const t = lin(...PASS[i], n), L = i === 0, tip = (rowU(Math.min(1, t / RUN)) + LEAD * rowS()) * H / 100 + W / 2, X = clamp(L ? tip : W - tip, 0, W), z = lin(RUN - .04, 1, t), up = z * z * (3 - 2 * z) * (H / 6 + 2), g = t > 0 ? 2.5 : 0;
    a.style.clipPath = L ? `inset(0 0 0 ${X}px)` : `inset(0 ${W - X}px 0 0)`; a.style.visibility = tip >= W ? 'hidden' : 'visible';
    /* сначала раскрывается чистая тёмная полоса, буквы идут за краем с отставанием */ un.style.clipPath = t >= 1 ? 'none' : `inset(${Math.max(0, H / 6 - Math.max(0, up * 1.16 - H * .027)).toFixed(1)}px 0)`;
    c.style.visibility = tip > 0 && z < .02 ? 'visible' : 'hidden'; c.style.clipPath = L ? `inset(0 ${W - X}px -1px 0)` : `inset(0 0 -1px ${X}px)`;
    [u, d].forEach((q, j) => { const v = j ? 1 : -1, on = tip > 0 && t < 1; q.style.visibility = on ? 'visible' : 'hidden'; if (!on) return; const x0 = L ? 0 : W - X, x1 = L ? W - X : 0; q.style.clipPath = j ? `inset(50% ${L ? x1 : 0}px 0 ${L ? 0 : X}px)` : `inset(0 ${L ? x1 : 0}px 50% ${L ? 0 : X}px)`; q.style.transform = `translateY(${v * up + (j ? g : 0)}px)`; }); }); }
function rowPose(n) { const i = n < .89 ? 0 : n < 1.69 ? 1 : 2, t = Math.min(1, lin(...PASS[i], n) / RUN), y0 = 50 - (i + .5) * 100 / 3; return { ...stab(rowU(t), i ? 180 : 0, rowS(), y0, lerp(24, -30, t)), er: 440 + n * 25, off: t <= 0 || t >= 1 }; }

/* ролики: кадр с богомолом режется, под ним два других, потом они расходятся веером вокруг точки выхода бритвы */
const film = $('#film'), halves = [$('#f1'), $('#f2')], pans = [$('#p1'), $('#p2')], clip = $('#clip'), poster = new Image(); poster.src = ROOT + 'media/clip1.jpg'; poster.onload = () => paintClip(poster);
let clips = false; const paintClip = src => { for (const h of halves) h.getContext('2d').drawImage(src, 0, 0, 1280, 720); };
let filmState = '';
function films(b) {
  film.style.setProperty('--k', (calm ? 0 : 1 - step(-.8, .05, b)).toFixed(3)); $('.b .pin').classList.toggle('sheet', b < .5);
  const q = cutAt(cutB(), lin(.35, .95, b)), z = Math.pow(lin(.85, 1.55, b), 2), f = step(2.35, 3.1, b), P = [1, -1].map(s => side(big(), q, s, H * .05));
  halves.forEach((h, i) => { const s = i ? -1 : 1, st = h.style; st.visibility = z >= 1 || (i && !q.on) ? 'hidden' : 'visible'; st.clipPath = q.on ? css(P[i]) : 'none'; const D = z * (tall ? H : W) * .75; st.transform = `translate(${q.n[0] * s * D}px,${q.n[1] * s * D}px) rotate(${s * z * 16}deg) scale(${q.on ? 1 : lerp(1.14, 1, step(-.6, .35, b))})`; });
  const w = { ...q, g: 1, P: q.B }, seam = H * .004;
  pans.forEach((e, i) => { const s = i ? -1 : 1, st = e.style; st.visibility = q.on && f < 1 ? 'visible' : 'hidden'; const n = [q.n[0] * s, q.n[1] * s], off = m => [m[0] + n[0] * seam, m[1] + n[1] * seam]; st.clipPath = css(clipBy(big(), off(q.A), off(q.B), n)); st.transformOrigin = `${q.B[0]}px ${q.B[1]}px`; st.transform = `rotate(${s * f * 100}deg)`;
    /* каждый ролик занимает свою половину экрана */ const v = e.firstElementChild.style, pad = .13; if (tall) { v.left = '0'; v.width = '100%'; v.height = 50 + pad * 100 + '%'; v.top = (s > 0 ? -2 : 50 - pad * 100 + 2) + '%'; } else { v.top = '0'; v.height = '100%'; v.width = 50 + pad * 100 + '%'; v.left = (s > 0 ? 50 - pad * 100 : 0) + '%'; } v.transform = `scale(${lerp(1.3, 1, step(.7, 1.7, b))})`; });
  film.style.visibility = f >= 1 ? 'hidden' : 'visible'; film.style.background = b > 2.35 ? 'transparent' : ''; film.style.setProperty('--veil', 1 - step(2.35, 2.7, b)); slotB.style.zIndex = b < 1.6 ? 3 : 1;
  const want = calm ? '' : b > -.9 && b < 1.6 ? 'one' : b >= 1.6 && b < 3.1 ? 'two' : ''; const st = want === 'one' && b > .2 ? 'all' : want;
  if (st !== filmState) { filmState = st; const on = (v, y) => y ? v.play().catch(() => {}) : v.pause(); on(clip, st === 'one' || st === 'all'); pans.forEach(e => on(e.firstElementChild, st === 'two' || st === 'all')); }
}

/* ---------- финал: последний срез проходит по слову ---------- */
const Z = $('.z'), slotZ = $('#slotZ'), lume = $('#lume'), ends = (() => { const e = $('.gone'), q = e.cloneNode(true); e.after(q); return [e, q]; })();
const ZHIT = [.22, .92], cutZ = () => tall ? 197 : 188, sZ = () => tall ? .34 : .56 * Math.max(.75, fit());
/* край слова, ход лезвия и точка, до которой лист уже разрезан */
const zU = () => { const hw = 50 * W / H / Math.abs(Math.cos(cutZ() * RAD)), s = sZ(); return [-hw - 15 * s - 3, hw + 34 * s + 3]; };
const zTip = z => lerp(...zU(), lin(...ZHIT, z)) + 12 * sZ() - 4;
function endPose(z) { const [t0, t1] = ZHIT;
  if (z < t1) return { ...stab(lerp(...zU(), lin(t0, t1, z)), cutZ(), sZ(), 0, swing(0, lin(t0, t1, z))), er: 440 + z * 60, off: z <= t0 };
  const k = 1 - Math.pow(1 - lin(1.15, 1.75, z), 3), v = lin(1.4, 1.95, z), P = tall ? { x: -.62, y: -.37, s: .28, rz: 20 } : { x: -.24, y: -.24, s: .54 * fit(), rz: 3 };
  return { ...P, y: P.y + (1 - k) * 2.6, rx: (1 - k) * 200, ry: (1 - k) * -70, rz: P.rz - (1 - k) * 60, a: 28 * step(0, 1, v), e: 0, sh: .22 * k, er: 160 + z * 60, off: z < 1.15 }; }
function finale(z) { setRange(RZ, z);
  const u = H / 100, d = cutZ() * RAD, dx = Math.cos(d), dy = -Math.sin(d), T = calm ? (z > .5 ? 999 : -999) : zTip(z), far = Math.hypot(W, H), at = (q, o = 0) => [W / 2 + dx * q + dy * o, H / 2 + dy * q - dx * o];
  /* o > 0 — ниже линии. За кромкой края расходятся клином, перед ней лист целый */
  const tip = clamp(T * u, -far, far), open = z <= ZHIT[0] ? 0 : Math.min(1, (tip + far * .6) / far) * H * .012, m = Math.pow(lin(.9, 1.5, z), 2) * (3 - 2 * lin(.9, 1.5, z));
  ends.forEach((e, i) => { const s = i ? 1 : -1, st = e.style; st.visibility = m >= 1 ? 'hidden' : 'visible'; const a = at(-far, s * open), b = at(tip, i ? -1 : 0), c = at(far, i ? -1 : 0), p = at(far, s * far * 1.5), q = at(-far, s * far * 1.5);
    st.clipPath = z <= ZHIT[0] ? (i ? 'inset(100%)' : 'none') : `polygon(${[a, b, c, p, q].map(w => w.map(v => v.toFixed(1) + 'px').join(' ')).join(',')})`;
    st.transform = m ? `translate(${(s * m * W * .04).toFixed(1)}px,${(s * m * H * .86).toFixed(1)}px) rotate(${(s * m * 7).toFixed(2)}deg)` : 'none'; }); }
function endBits(z) { if (calm || z < ZHIT[0] || z > 1.3) return; const [u0, u1] = zU(), d = cutZ() * RAD, k = H / 100, off = 12 * sZ() - 4, dir = [Math.cos(d), -Math.sin(d)], hw = 50 * W / H, at = q => { const u = lerp(-hw, hw, q); return { x: W / 2 + u * dir[0] * k, y: H / 2 + u * dir[1] * k, t: lerp(...ZHIT, (u - off - u0) / (u1 - u0)) }; };
  BITS.draw(oc, 'sparks', { at, t: z, dir, up: [0, -1], H, k: H / 900, L: 1 }, 40);
  const g = lin(at(0).t, at(0).t + .22, z); if (g > 0 && g < 1) { const q = at(0); flare(q.x, q.y, Math.atan2(dir[1], dir[0]), 1 - g, H * .22); } }
/* свет в тёмных сценах */
function glow(a) { const w = step(4.7, 5.3, a) * (1 - step(9.9 + S, 10.2 + S, a)); lume.style.visibility = w > .01 ? 'visible' : 'hidden'; if (w <= .01) return;
  const [x, y] = px(razors[0], 'Body', 45, 0, 0), hit = step(5.5, 5.75, a) * (1 - step(5.8, 6.5, a)); lume.style.opacity = (w * (.62 + .38 * hit)).toFixed(3); lume.style.transform = `translate(${(clamp(x, 0, W) - W / 2).toFixed(1)}px,${(clamp(y, 0, H) - H / 2).toFixed(1)}px) scale(${((tall ? .72 : 1) * (1 + hit * .35)).toFixed(3)})`; }

/* три угла: сложенные бритвы раскрываются по очереди и защёлкиваются каждая на своём угле */
const TRIO = [24, 58, 96].map((to, i) => ({ to, at: 3.42 + i * .17, a: 0, v: 0, go: false })); let trioT = 0;
function trio(b) { const now = performance.now(), dt = clamp((now - trioT) / 1000, .001, .033); trioT = now; TRIO.forEach((q, i) => { const go = b > q.at; if (go !== q.go) { q.go = go; if (b < 4.8) snd.play(go ? 'open' : 'click', .75, 1.08 - i * .08, (i - 1) * .5); } const to = go ? q.to : 0;
  if (calm || window.HOLD) { q.a = to; q.v = 0; } else for (let k = 0; k < 4; k++) { q.v += ((to - q.a) * 260 - q.v * 17) * dt / 4; q.a += q.v * dt / 4; } if (Math.abs(q.a - to) + Math.abs(q.v) > .02) dirty = true; else { q.a = to; q.v = 0; } }); }

/* ---------- кадр ---------- */
const A = $('.a'), B = $('.b'), canvas = $('#gl'), slotA = $('#slotA'), slotB = $('#slotB'), corners = $('.corners'), open = $('#open'), openv = $('#openv');
const pinA = $('.a .pin'); let opened = false, passed = false, sy = scrollY, pa = -9, pb = -9, mx = 0, my = 0, tx = 0, ty = 0, intro = calm ? 1 : 0, t0 = 0, dirty = true, hand = 58, yaw = 0, pitch = 0, vyaw = 0, held = false, live = false, handA = 58;
function size() {
  const pin = $('.a .pin'); W = pin.clientWidth; H = pin.clientHeight; tall = W / H < .8; bar = tall ? $('#bar').offsetHeight / H : 0; dpr = Math.max(lite ? Math.min(1.15, devicePixelRatio || 1) : 1, Math.min(devicePixelRatio || 1, lite ? 1.75 : 2) * quality);
  for (const q of [fx, over]) { q.width = W * dpr; q.height = H * dpr; }
  if (renderer) { renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); }
  cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); poses(); dirty = true;
}
/* если выходит меньше 26 кадров в секунду (30 — это режим экономии, его не трогаем), снижаем плотность холста по шагам: 2 → 1,6 → 1,3 → 1 */
const fine = matchMedia('(pointer:fine)').matches; let bar = 0, tickT = 0, drawn = false, quality = 1, slow = 0, seenF = -20, lastT = 0, even = 0; try { if (lite) quality = clamp(+localStorage.mantisQ || 1, .6, 1); } catch (e) {}
/* если кадры не успевают, холст становится чуть грубее. Ровные 30 в секунду это экономия заряда, тут картинку не портим */
function pace(now) { const d = now - lastT; lastT = now; if (!drawn || d > 400) return; if (++seenF <= 0) return; slow += d; if (d > 31 && d < 36) even++;
  if (seenF < (lite ? 24 : 50)) return; const m = slow / seenF, cap = even > seenF * .85; seenF = slow = even = 0; if (cap || m < (lite ? 20.5 : 30) || dpr <= (lite ? 1.16 : 1)) return;
  quality *= m > 30 ? .72 : .85; seenF = -6; try { localStorage.mantisQ = quality.toFixed(2); } catch (e) {} size(); paintSheet(); dirty = true; }
function frame(now) {
  requestAnimationFrame(frame); if (window.HOLD) return; drawn = false; tick(now); pace(now);
}
function tick(now) {
  t0 ||= now; const jump = Math.abs(scrollY - sy) > H * 2.5;
  const ease = 1 - Math.pow(1 - (fine ? .13 : .3), clamp((now - tickT) / 16.7, .5, 4)); tickT = now; /* палец уже даёт свою инерцию, поэтому на телефоне догоняем быстрее */
  sy = calm || jump ? scrollY : Math.abs(scrollY - sy) < .3 ? scrollY : lerp(sy, scrollY, ease);
  if ((filmState === 'one' || filmState === 'all') && clip.readyState > 1) paintClip(clip);
  if (ordering) ordStep(now);
  const past = scrollY >= A.offsetTop + (END + PRE) * H - 1; if (past !== passed) { passed = past; pinA.style.opacity = past ? 0 : 1; pinA.inert = past; if (past) firstCut(); dirty = true; }
  const a = (sy - A.offsetTop) / H - PRE, b = (sy - B.offsetTop) / H, vel = calm ? 0 : clamp((scrollY - sy) / H, -.6, .6), inA = !ordering && a < END && !past, n = (sy - N.offsetTop) / H, inB = !ordering && b > -1.05 && past && sy < B.offsetTop + B.offsetHeight;
  const f = (sy - F.offsetTop) / H, inF = !ordering && past && !inB && f > -1.05 && b <= -1.05, inN = !ordering && past && !inB && !inF && sy < F.offsetTop && n > -.35, z = (sy - Z.offsetTop) / H, inZ = !ordering && past && z >= 0, cc = (sy - CS.offsetTop) / H, inC = !ordering && past && cc >= 0 && !inZ, inS = !ordering && past && !inB && !inF && !inN && !inZ && !inC;
  if (inA) cues('a', a); if (inN) cues('n', n); if (inB) { cues('b', b); trio(b); } if (z > -1 && !ordering) cues('z', z); if (cc > -1 && z < 0 && !ordering) cues('c', cc);
  if (intro < 1 && opened) { intro = clamp((now - t0) / 2300); dirty = true; }
  const px0 = mx, py0 = my; if (!calm) { const g = fine || live ? 1 : .3; mx = lerp(mx, tx * g, .07); my = lerp(my, ty * g, .07); }
  const moved = Math.abs(mx - px0) + Math.abs(my - py0) > .0004;
  if (!held && live && Math.abs(vyaw) > .02) { yaw += vyaw; vyaw *= .94; dirty = true; }
  if (Math.abs(handA - hand) > .1) { handA = calm ? hand : lerp(handA, hand, .16); dirty = true; }
  engStep(); const alive = inA && intro < 1; if (a === pa && b === pb && !dirty && !moved && !alive) return; dirty = false;
  path();
  /* ролики грузим с пены и дальше, в том числе если сюда прыгнули через меню */
  if (!clips && !ordering && !inA && !inS && !inN) { clips = true; for (const v of [clip, ...pans.map(e => e.firstElementChild)]) { v.preload = 'auto'; v.load(); } }
  if (ordering) { if (canvas.parentNode !== slotO) slotO.append(canvas, over); }
  else if (inA) { if (canvas.parentNode !== slotA) slotA.append(canvas, over); setRange(RA, a); if (!sheet) split(a); }
  else if (inS) { if (canvas.parentNode !== slotS) { slotS.append(canvas, over); kn.y = -90; } rows(n); }
  else if (inF) { if (canvas.parentNode !== slotF) slotF.append(canvas, over); }
  else if (inN) { if (canvas.parentNode !== slotN) slotN.append(canvas, over); rows(n); }
  else if (inB) { if (canvas.parentNode !== slotB) slotB.append(canvas, over); setRange(RB, b); films(b); corners.style.setProperty('--k', Math.max(1 - step(4.3, 4.85, b), near1).toFixed(3)); const l = b > 4.75 && b < 6.05; if (l !== live) { live = l; B.classList.toggle('live', l); } }
  else if (inC && canvas.parentNode !== slotC) slotC.append(canvas, over);
  if (f > -1.1 && f < 3.5) setRange(RF, f); if (cc > -1.1 && z < .2) setRange(RC, cc);
  if (z > -1.1) { finale(z); if (inZ && canvas.parentNode !== slotZ) slotZ.append(canvas, over); }
  if (razors.length && (ordering || inA || inB || inC || inN || inS || inF || inZ)) {
    razors[1].root.visible = razors[2].root.visible = caseG.visible = false;
    let o; froth.visible = false; if (!inA) { slit(9); section(0); quiet = 0; }
    if (inA) { o = pose(KA, Math.max(0, a)); if (intro < 1 && a < .6) { /* появление: взлетает снизу сложенной, чуть проскакивает место, оседает и раскрывается с пружиной */
        const i = 1 - step(.2, .6, a), t = clamp(intro / .62), q = t - 1, z = 1 + 2.1 * q * q * q + 1.1 * q * q, v = clamp((intro - .3) / .7), open = v ? 1 - Math.pow(2, -9 * v) * Math.cos(v * 13) : 0;
        o.y -= (1 - z) * 2.5 * i; o.x -= (1 - z) * .16 * i; o.rz -= (1 - z) * 74 * i; o.ry -= (1 - Math.min(1, z)) * 150 * i; o.a = lerp(o.a, Math.max(0, o.a * open), i); }
      const w = (1 - step(.35, .85, a)) + step(6.8, 7.2, a) * (1 - step(9.7 + S, 10 + S, a)); o.rx += vel * 60 * w; o.ry += mx * 9 * w; o.a += mx * 13 * (1 - step(.25, .7, a)); o.rx += my * 7 * w; o.er += mx * 26;
      if (tall) o.s *= 1 - bar * step(2.3, 2.8, a) * (1 - step(9 + S, 9.7 + S, a)); /* на телефоне под адресной строкой запас: модель меньше на его долю */
      strike(o, a); if (!tall) o.y += .38 * step(.3, .56, a) * (1 - step(.58, .7, a)); /* на подлёте проходит выше слова */ if (a > .2 && a < 3) o.z += 24 * cutS() * (step(.2, .7, a) - step(1, 1.07, a) + step(2.2, 2.32, a) * (1 - step(2.42, 2.9, a))); /* висит над экраном, втыкается, проходит, выходит */
      put(razors[0], o); burst(a, o.a); wipe(); shavings(a); drawA(a, o); hud(razors[0], o, step(0, .12, a) * (1 - step(.28, .42, a))); silence(a); if (sheet) slit(a); section(a, o); seam(); glow(a); }
    else if (ordering) { burst(0, 0); o = ordPose(); put(razors[0], o); wipe(); ordBits(); }
    else if (inC) { burst(0, 0); o = casePose(cc); put(razors[0], o); wipe(); caseBits(cc); }
    else if (inS || inF) { burst(0, 0); o = inS ? knife() : shave(f); o.er += mx * 26; put(razors[0], o); wipe(); }
    else if (inZ) { burst(0, 0); o = endPose(z); if (z > 1.1) { o.ry += mx * 16; o.rx += my * 10; } o.er += mx * 26; put(razors[0], o); wipe(); endBits(z); }
    else if (inN) { burst(0, 0); o = rowPose(n); o.er += mx * 26; put(razors[0], o); wipe(); }
    else { burst(0, 0); o = pose(KB, b); const f = step(4.2, 4.85, b), sp = .52, fade = step(4.15, 4.7, b); if (b > 3) o.rx += vel * 60 * (1 - f); if (b > 2.35) o.a = Math.max(0, TRIO[1].a);
      if (f > 0) { o.a = lerp(o.a, handA + (180 - handA) * 0, f); const sway = f; o.ry += yaw * sway; o.rx = clamp(o.rx + pitch * sway, -80, 80); if (!tall) o.s *= lerp(1, .94, f); o.rz = lerp(o.rz, 90 - o.a / 2, f); o.y = lerp(o.y, (tall ? -.13 : -.27) + clamp((o.a - 60) / 120) * (tall ? .22 : .42), f); }
      /* три угла: две соседние бритвы вылетают следом за первой и уходят в стороны */
      if (tall) { o.s *= 1 - bar; o.y += bar * 2 * step(4.2, 4.85, b); }
      if (fade < 1 && b > 2.35) for (const j of [-1, 1]) { const q = { ...o }; q.x += j * sp * (1 + fade * 3); q.y += j * (tall || j < 0 ? .2 : .3) + j * fade * 1.6; q.z = (q.z || 0) - j * 34 * q.s; /* соседи лежат на разной глубине и не пересекаются */ const late = 1 - step(2.5 + (j + 1) * .1, 3.4 + (j + 1) * .12, b); q.a = Math.max(0, TRIO[j + 1].a); q.ry += j * 6 + late * 300 * j; q.y -= late * .9; q.rz -= j < 0 ? 0 : q.a * .35; put(razors[j < 0 ? 1 : 2], q); }
      o.er += mx * 26; const back = step(5.9, 6.2, b); if (back) { o.a = lerp(o.a, 0, back); o.ry = lerp(o.ry, 0, back); o.rx = lerp(o.rx, 0, back); } if (near1 > .001) { /* крупный план лезвия, пока набирают имя */ const q = near1 * near1 * (3 - 2 * near1), hw = 50 * W / H, sc = tall ? hw / 40 : Math.min(1.25, hw * 1.72 / 125), T1 = { s: sc, rz: -168, a: 180, rx: -8, ry: mx * 14 }; o.s = lerp(o.s, T1.s, q); o.a = lerp(o.a, T1.a, q); o.rz = lerp(o.rz, T1.rz, q); o.rx = lerp(o.rx, T1.rx, q); o.ry = lerp(((o.ry + 180) % 360 + 360) % 360 - 180, T1.ry, q); const an = (o.rz + o.a) * RAD; o.x = lerp(o.x, -Math.cos(an) * 80 * sc / hw, q); o.y = lerp(o.y, (tall ? .44 : .2) - Math.sin(an) * 80 * sc / 50, q); }
      put(razors[0], o); wipe(); hud(razors[0], o, step(4.85, 5.15, b) * (1 - back) * (1 - near1)); if (back >= 1 !== folded) { folded = back >= 1; snd.play(folded ? 'click' : 'open', .7); } }
    scene.environmentRotation.set(0, o.er * RAD * .5, o.er * RAD * .25); scene.environmentIntensity = .84 * (1 - quiet * .72); sun.intensity = .72 * (1 - quiet * .8);
    { WATER.wG.value = inA ? step(8.05 + S, 8.5 + S, a) * (1 - step(9.95 + S, 10.3 + S, a)) : 0; /* тень падает на экране вправо-вниз, как бы ни лежало лезвие */ if (WATER.wG.value) { const e = razors[0].parts.Blade.matrixWorld.elements, q = Math.hypot(e[0], e[1], e[2]), X = -.32, Y = .42; WATER.wL.value.set((e[0] * X + e[1] * Y) / q / WBOX[2], (e[4] * X + e[5] * Y) / q / WBOX[3]); } }
    ENGM.value.extractRotation(razors[0].parts.Blade.matrixWorld); wall.visible = (ordering && ord.cutting) || inN || (inZ && z < ZHIT[1]) || (inA && a >= HIT1[0] && a <= HIT2[1]); /* во время ударов тоже: спрятанная часть лезвия не просвечивает в щелях */ ground.position.z = ordering && !ord.cutting ? -5 : ordering || inN || (inZ && z < 1) ? .06 : inA && a > .5 && a < 2.74 ? lerp(.06, -16, step(2.3, 2.74, a)) : -16; ground.visible = o.sh > .01; ground.material.opacity = o.sh; razors[0].root.updateMatrixWorld(true); lamp(razors[0], o); near.intensity *= 1 - quiet * .86; renderer.shadowMap.needsUpdate = o.sh > .01;
    renderer.render(scene, cam);
  }
  if (inked !== shown) { shown = inked; over.style.visibility = shown ? 'visible' : 'hidden'; }
  drawn = true; pa = a; pb = b;
}

/* ---------- звук: media/sound.mp3, грузится только по кнопке. Куски собирает tools/sounds.py ---------- */
const SOUND = {"slash": [0.1, 0.7], "paper": [0.92, 0.5], "paper2": [1.54, 0.34], "click": [2.0, 0.265], "open": [2.385, 0.3], "tick": [2.805, 0.048], "part": [2.973, 0.92], "zap": [4.013, 0.62], "foam": [4.753, 3.0]};
const snd = (() => { let ac = null, out = null, buf = null, on = false, foam = null, foamT = 0; const last = {};
  const load = () => fetch(ROOT + 'media/sound.mp3').then(q => q.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { buf = b; if (on) api.play('click', .7); }).catch(() => {});
  const src = (n, rate = 1) => { const s = ac.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; return s; };
  const api = { get on() { return on && !!buf; },
    toggle() { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); load(); } ac.resume(); on = !on; if (on) api.play('click', .7); else if (foam) foam.gain.gain.setTargetAtTime(0, ac.currentTime, .03); return on; },
    /* один и тот же звук каждый раз чуть другой высоты, подряд чаще 45 мс не повторяется */
    play(n, v = .6, rate = 1, pan = 0) { if (!api.on || document.hidden) return; const t = ac.currentTime; if (t - (last[n] ?? -1) < .045) return; last[n] = t; const s = src(n, rate * (.96 + Math.random() * .08)), g = ac.createGain(); g.gain.value = v; let end = g; if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); end = p; } s.connect(g); end.connect(out); s.start(t, ...SOUND[n]); },
    /* шорох пены звучит, пока лезвие едет, громкость идёт за скоростью */
    foam(v) { if (!api.on) return; if (!foam) { const s = src('foam'), g = ac.createGain(); g.gain.value = 0; s.loop = true; s.loopStart = SOUND.foam[0] + .01; s.loopEnd = SOUND.foam[0] + SOUND.foam[1] - .01; s.connect(g).connect(out); s.start(0, s.loopStart); foam = { gain: g, s }; } foam.gain.gain.setTargetAtTime(clamp(v) * .5, ac.currentTime, .05); foam.s.playbackRate.setTargetAtTime(.85 + clamp(v) * .35, ac.currentTime, .1); clearTimeout(foamT); foamT = setTimeout(() => foam.gain.gain.setTargetAtTime(0, ac.currentTime, .07), 90); } }; return api; })();
/* звуки привязаны к точкам прокрутки и срабатывают в обе стороны. Быстрый прыжок по меню молчит */
const CUES = {
  a: [[HIT1[0] + .06, 'slash', .9, 1, .5], [HIT2[0] + .12, 'slash', .85, 1.12, -.5], [2.3, 'part', .6], [4.39, 'click', .8, .9], [5.42, 'click', .5, 1.1], [5.62, 'slash', .45, 1.25], [5.93, 'open', .8], [6.95, 'open', .4, .85], [8.42, 'click', .7], [8.98, 'part', .3, 1.3], ...Array.from({ length: 11 }, (_, i) => [3.4 + (i + 1) / 12, 'tick', .3, 1 + i * .02])],
  c: [[.3, 'click', .7, .8], [.47, 'slash', .8, 1.05], [.7, 'paper', .7, .9], [1.15, 'part', .6, .9], [1.7, 'open', .7]],
  n: PASS.map(([t0], i) => [t0 + .12, i ? 'paper' : 'paper2', .5, 1 + i * .05, i ? .3 : -.3]), b: [[.42, 'paper', .7, .9], [1, 'part', .5]], z: [[ZHIT[0] + .08, 'slash', .8, .95, .5], [ZHIT[0] + .2, 'paper', .55, .85], [.98, 'part', .8, .9], [1.62, 'open', .6]] };
const cueAt = {}; function cues(k, v) { const p = cueAt[k]; cueAt[k] = v; if (p === undefined || !snd.on || Math.abs(v - p) > .9) return; for (const [t, n, vol, rate, pan] of CUES[k]) if ((p < t) !== (v < t)) snd.play(n, vol, rate, v < p ? -(pan || 0) : pan); }
$('#snd').addEventListener('click', e => { try { e.currentTarget.setAttribute('aria-pressed', snd.toggle()); } catch (x) {} });

/* ---------- разделы: подчёркивание в меню и звуки на переходах ---------- */
const inB2 = b => () => B.offsetTop + b * H, inA2 = a => () => (a ? a + PRE : 0) * H;
const chapters = [[L('Начало', 'Start'), inA2(0)], [L('Два удара', 'Two strikes'), inA2(1.36)], [L('Жест', 'Gesture'), inA2(3.42)], [L('Бросок', 'Strike'), inA2(5.95)], [L('Устройство', 'Parts'), inA2(7.4)], [L('Шарнир', 'Hinge'), inA2(9.5 + S)], [L('Буквы', 'Type'), inA2(END + .01)], [L('Сравнение', 'Anatomy'), () => N.offsetTop], [L('Пена', 'Foam'), () => F.offsetTop], [L('Кадры', 'Footage'), inB2(.2)], [L('Три угла', 'Three angles'), inB2(3.9)], [L('Модель', 'Model'), inB2(5.3)], [L('Чехол', 'Case'), () => CS.offsetTop], [L('Финал', 'End'), () => Z.offsetTop + H * .5]];
let chap = -1;
function path() {
  const y = sy;
  let i = 0; while (i < chapters.length - 1 && y >= chapters[i + 1][1]() - H * .45) i++;
  if (i !== chap) { chap = i;
    $$('nav a').forEach(a => a.classList.toggle('on', +a.dataset.ch === i)); }
}

/* ---------- отделка: четыре цвета, сайт перекрашивается следом ---------- */
const HUES = [['#b5c492', [1, 1, 1], [1, 1, 1]], ['#dcd4c2', [1.95, 1.55, 2.2], [1.12, .99, 1.42]], ['#8d9389', [.115, .1, .17], [.5, .45, .66]], ['#e07b52', [1.5, .4, .28], [1.45, .86, 1.0]]]; let accent = HUES[0][0], hueT = 0;
$$('.hues input').forEach(e => e.addEventListener('change', () => { const [css, p, m] = HUES[+e.value]; accent = css; if (lining) { lining.color.set(css); lining.color.multiplyScalar(.72); } paintSheet(); document.documentElement.style.setProperty('--pist', css); if (TINT.uS.value > 900) { TINT.uA.value.copy(TINT.uB.value); TINT.mA.value.copy(TINT.mB.value); } TINT.uB.value.set(...p); TINT.mB.value.set(...m); const from = performance.now(), id = ++hueT; snd.play('part', .5, 1.4);
  const run = now => { if (id !== hueT) return; const k = calm ? 1 : clamp((now - from) / 760); TINT.uS.value = k >= 1 ? 999 : lerp(-22, 146, k * k * (3 - 2 * k)); dirty = true; if (k < 1) requestAnimationFrame(run); else TINT.uA.value.copy(TINT.uB.value), TINT.mA.value.copy(TINT.mB.value); }; run(from); }));

/* ---------- гравировка: печатаешь имя, луч врезает его в лезвие ---------- */
const engIn = $('#eng'); let near1 = 0, engOn = false, engOff = 0;
function engrave() { const g = engCv.getContext('2d'), df = getComputedStyle(document.documentElement).getPropertyValue('--df').trim(); g.clearRect(0, 0, 1024, 256); let px = 172; g.font = `500 ${px}px ${df},Astra,Arial`; g.fontKerning = 'normal'; const w = g.measureText(name).width; if (w > 990) { px *= 990 / w; g.font = `500 ${px}px ${df},Astra,Arial`; } g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.fillText(name, 14, 128 + px * .36); ENG.eT.value.needsUpdate = true;
  engEnd = name ? EBOX[0] + (Math.min(w, 990) + 34) / 1024 * EBOX[2] : EBOX[0]; ENG.eF.value = Math.min(ENG.eF.value || EBOX[0], engEnd); if (calm) ENG.eF.value = engEnd + 9; dirty = true; }
const setName = v => { name = v; engrave(); const t = $('#take span'); t.textContent = t.dataset.t = t.dataset.t.replace(/\$\d+/, total()); };
const typed = raw => { const v = raw.toUpperCase().trim(); if (v.length < name.length || !v.startsWith(name)) ENG.eF.value = v.startsWith(name.slice(0, v.length)) ? 999 : EBOX[0]; else if (v !== name) snd.play('zap', .5, 1.1); setName(v); };
engIn.addEventListener('input', () => typed(engIn.value));
engIn.addEventListener('focus', () => { engOn = true; clearTimeout(engOff); dirty = true; }); engIn.addEventListener('blur', () => { engOff = setTimeout(() => { engOn = false; dirty = true; }, 350); }); engIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); snd.play('click', .7); setTimeout(() => engIn.blur(), 900); } });
/* каждый кадр: луч догоняет конец надписи, модель подъезжает и отъезжает */
function engStep() { const want = engOn && live ? 1 : 0; if (Math.abs(near1 - want) > .002) { near1 = calm ? want : lerp(near1, want, .09); dirty = true; } else near1 = want; const end = engEnd + 9, u = ENG.eF; if (name && u.value < end) { u.value = Math.min(end, u.value + .5); ENG.eH.value = 1; dirty = true; } else ENG.eH.value = 0; }

/* ---------- телефон в руке: наклон двигает свет, взмах раскрывает ---------- */
if (matchMedia('(pointer:coarse)').matches && !calm) { let g0 = null, b0 = 0, shook = 0; const tiltBtn = $('#tilt');
  const listen = () => { addEventListener('deviceorientation', e => { if (e.gamma == null) return; if (g0 === null) { g0 = e.gamma; b0 = e.beta; } g0 = lerp(g0, e.gamma, .004); b0 = lerp(b0, e.beta, .004); tx = clamp((e.gamma - g0) / 24, -1.3, 1.3); ty = clamp((e.beta - b0) / 24, -1.3, 1.3); if (live) { yaw = lerp(yaw, tx * 34, .2); dirty = true; } });
    addEventListener('devicemotion', e => { const q = e.acceleration; if (!q || !live) return; const v = Math.hypot(q.x || 0, q.y || 0, q.z || 0), now = performance.now(); if (v > 16 && now - shook > 700) { shook = now; const to = hand > 90 ? 0 : 180; open.value = to; setOpen(to); snd.play('slash', .7); setTimeout(() => snd.play('click', .8), 180); } }); $('#hint').textContent = L('Наклони телефон или резко взмахни им', 'Tilt the phone or flick it sharply'); };
  if (window.DeviceOrientationEvent?.requestPermission) { tiltBtn.hidden = false; tiltBtn.addEventListener('click', async () => { try { if (await DeviceOrientationEvent.requestPermission() === 'granted') { await window.DeviceMotionEvent?.requestPermission?.(); listen(); } } catch (e) {} tiltBtn.hidden = true; }); }
  else if (window.DeviceOrientationEvent) addEventListener('deviceorientation', function first(e) { if (e.gamma == null) return; removeEventListener('deviceorientation', first); listen(); }); }

/* ---------- вкладка: значок складывается, когда с неё уходят ---------- */
{ const link = document.createElement('link'); link.rel = 'icon'; document.head.append(link); const q = document.createElement('canvas'); q.width = q.height = 64; const g = q.getContext('2d'); let ang = 74, id = 0;
  const draw = a => { g.clearRect(0, 0, 64, 64); g.lineCap = 'round'; const X = 20, Y = 48; for (const [d, col, w] of [[24 + a, '#eef0e4', 9], [24, accent, 13]]) { g.strokeStyle = '#1d211a'; g.lineWidth = w + 5; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(d * RAD) * 36, Y - Math.sin(d * RAD) * 36); g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); } g.fillStyle = '#1d211a'; g.beginPath(); g.arc(X, Y, 4, 0, 7); g.fill(); link.href = q.toDataURL(); };
  draw(ang); document.addEventListener('visibilitychange', () => { clearInterval(id); if (document.hidden) { ang = 0; draw(0); return; } id = setInterval(() => { ang = Math.min(74, ang + 12); draw(ang); if (ang >= 74) clearInterval(id); }, 45); }); }

/* зерно: одна плитка шума */
{ const n = document.createElement('canvas'); n.width = n.height = 180; const g = n.getContext('2d'), d = g.createImageData(180, 180); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() < .5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random() * 255; } g.putImageData(d, 0, 0); n.toBlob(b => $('#grain').style.background = `url(${URL.createObjectURL(b)}) 0 0/140px`); }

/* слово в подвале разрезано, линия среза идёт за указателем */

let folded = false, ordering = false;

/* ---------- капли на лезвии, видны на крупном плане ----------
   Несколько крупных, немного средних и россыпь мелочи возле них. Контур у каждой свой, чуть вытянут вниз */
/* места подобраны заранее лучом по сетке лезвия: x, y в сотых мм, радиус в тысячных, номер формы */
const DROPS = [8817,-553,1118,102,7450,981,1517,104,5407,361,1537,105,4704,518,1768,106,4599,-169,1555,107,6938,-570,1561,109,10172,316,1191,113,6755,718,1986,115,8886,-942,442,402,11339,79,691,403,7352,-55,497,406,10435,865,583,407,9765,-441,638,408,4908,-281,390,409,3996,334,636,410,3665,95,508,413,11390,548,467,418,9627,-322,469,422,11179,-175,497,425,10370,-33,656,426,8296,990,496,427,6040,-1042,441,429,5105,176,426,430,9133,-344,550,433,11843,189,71,900,3938,568,200,901,7582,-203,114,904,10260,-68,81,905,8852,808,92,906,1484,-276,200,907,6292,-569,163,908,5222,-58,72,909,5826,-369,123,910,6063,-753,248,911,10540,166,92,912,10623,66,257,913,8446,-535,83,914,8809,264,121,915,4969,552,172,916,3539,168,73,917,10051,-141,72,919,5086,-599,220,920,9074,-410,71,924,11891,236,147,925,7697,-219,87,926,11729,-676,207,927,5896,508,70,928,4771,233,175,929,8992,-1031,85,931,9265,374,72,932,6717,-630,82,933,8986,968,179,934,7349,-249,191,935,9169,-1148,81,936,8764,140,113,937,11702,-376,107,938,3882,276,70,939,11552,-68,75,940,11133,-247,105,941,10293,-133,81,942,7194,-139,235,943,8357,364,201,945,8266,428,78,946,4789,-311,72,949,6340,15,83,950,11189,-1151,64,951,10270,773,255,952,11309,-355,138,953,4858,806,199,955,9239,419,95,956,5480,-497,60,957,8307,1137,96,959,11246,-90,216,960,9649,-428,77,961,11513,-449,104,962,11974,212,213,963,10696,606,256,964,5218,40,157,965,3816,290,70,966,3602,339,163,967,6957,-921,96,968,11750,375,229,969,9977,179,204,970,6908,162,279,971,9680,568,98,972,9757,-999,288,973,9405,-478,61,975,11773,739,182,977,5345,-238,80,978,9203,-477,234,979,11000,-117,106,982,4979,21,87,987,4030,2,220,988,9549,-829,260,989,11362,303,286,990,9376,-436,70,991,9584,-207,125,992,10134,-318,106,993,4379,449,82,994,9474,-434,72,996,10500,501,244,997,9256,-40,74,999,9058,-727,90,1000,6142,-1051,155,1001,11150,-20,77,1002,4745,-362,241,1003,8499,1203,71,1004,9710,376,76,1005,4958,-412,96,1008,11580,-352,155,1009,10100,111,227,1011,9816,-531,88,1012,10808,1127,189,1014,11532,690,202,1015,8095,958,253,1016,4813,79,131,1017,10131,-199,156,1019,9738,192,74,1021,4159,-46,84,1022,5168,-28,287,1023,7143,739,161,1024,9495,418,103,1025,8402,-483,295,1026,5119,-225,139,1027,10453,1011,78,1030,10027,-196,71,1031,4008,501,71,1033,5398,23,97,1034,5001,-476,105,1035,4676,-406,60,1036,10032,-495,88,1037,11459,110,70,1041,8718,-338,154,1042,9429,-966,140,1044,4900,-489,211,1045,5022,-284,73,1046,6843,363,60,1047,8309,841,72,1048,9033,74,87,1049,7826,1015,290,1051,5116,662,139,1052,7472,-811,84,1053,6948,252,84,1054,8034,1175,73,1057];
const rest = () => new Promise(r => setTimeout(r)); /* пауза между кусками тяжёлой работы: страница успевает ответить на палец */
async function wet() {
  const w = 2048, h = 512, [X0, Y0, BW, BH] = WBOX, kx = w / BW, ky = h / BH, H = new Float32Array(w * h);
  const add = (x, y, r, i) => {
    const big = clamp((r - .3) / 1.4), a2 = rnd(i, 21) * 6.28, a3 = rnd(i, 22) * 6.28, e2 = .05 + rnd(i, 23) * .13 * (.4 + big), e3 = rnd(i, 24) * .035 * big, tail = .03 * big + rnd(i, 25) * .05 * big, P = 2.1 + big * 1.3, top = r * (.62 - .24 * big), R = r * 1.45;
    for (let j = Math.max(0, Math.floor((y - R - Y0) * ky)); j <= Math.min(h - 1, (y + R - Y0) * ky); j++) for (let q = Math.max(0, Math.floor((x - R - X0) * kx)); q <= Math.min(w - 1, (x + R - X0) * kx); q++) { const dx = X0 + (q + .5) / kx - x, dy = Y0 + (j + .5) / ky - y, t = Math.atan2(dy, dx), rr = r * (1 + e2 * Math.cos(2 * (t - a2)) + e3 * Math.cos(3 * (t - a3)) + tail * -Math.sin(t)), d = Math.hypot(dx, dy) / rr; if (d < 1) { const v = top * Math.pow(1 - Math.pow(d, P), .72), n = j * w + q; if (v > H[n]) H[n] = v; } } };
  for (let i = 0; i < DROPS.length; i += 4) add(DROPS[i] / 100, DROPS[i + 1] / 100, DROPS[i + 2] / 1000, DROPS[i + 3]);
  await rest();
  /* размытая маска для тени */
  let S = Float32Array.from(H, v => v > .02 ? 1 : 0); for (const [rad, step] of [[4, 1], [4, w]]) { const o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) { let a = 0; for (let d = -rad; d <= rad; d++) a += S[clamp(i + d * step, 0, S.length - 1)]; o[i] = a / (2 * rad + 1); } S = o; await rest(); }
  const F = T.DataUtils.toHalfFloat, data = new Uint16Array(w * h * 4), at = (x, y) => H[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)];
  for (let y = 0, i = 0; y < h; y++) { if (y % 128 === 127) await rest(); for (let x = 0; x < w; x++, i += 4) { if (!S[y * w + x]) continue; data[i] = F(clamp((at(x + 1, y) - at(x - 1, y)) * kx / 2, -6, 6)); data[i + 1] = F(clamp((at(x, y + 1) - at(x, y - 1)) * ky / 2, -6, 6)); data[i + 2] = F(H[y * w + x]); data[i + 3] = F(S[y * w + x]); } }
  const tex = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType); tex.minFilter = tex.magFilter = T.LinearFilter; tex.needsUpdate = true; WATER.wT.value = tex; }

/* ---------- управление моделью ---------- */
const scale = $('#scale'); scale.innerHTML = '<i></i>'.repeat(37); const marks = [...scale.children];
const setOpen = v => { const was = hand; hand = +v; marks.forEach((e, i) => { const d = Math.abs(i * 180 / (marks.length - 1) - v), n = Math.exp(-d * d / 420); e.style.height = 9 + n * 26 + 'px'; e.style.opacity = i * 180 / (marks.length - 1) <= v ? .95 : .35; }); if (Math.floor(v / 5) !== Math.floor(was / 5)) snd.play('tick', .4, .9 + v / 600); if (was !== hand && (hand === 0 || hand === 180)) snd.play('click', .7); openv.textContent = v + '°'; dirty = true; };
open.addEventListener('input', () => setOpen(open.value)); setOpen(open.value);
let last = null;
slotB.addEventListener('pointerdown', e => { if (!live) return; held = true; last = [e.clientX, e.clientY]; slotB.setPointerCapture(e.pointerId); });
slotB.addEventListener('pointermove', e => { if (!held) return; vyaw = (e.clientX - last[0]) * .4; yaw += vyaw; if (e.pointerType === 'mouse') pitch = clamp(pitch + (e.clientY - last[1]) * .3, -70, 70); last = [e.clientX, e.clientY]; dirty = true; });
for (const n of ['pointerup', 'pointercancel']) slotB.addEventListener(n, () => held = false);
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / W * 2 - 1; ty = e.clientY / H * 2 - 1; } }, { passive: true });
document.addEventListener('click', e => { const l = e.target.closest('[data-go]'); if (!l) return; e.preventDefault(); const g = l.dataset.go; scrollTo({ top: g === 'b' ? B.offsetTop + H * 5.3 : A.offsetTop + (+g ? +g + PRE : 0) * H, behavior: calm || g === 'b' || +g > 3 ? 'auto' : 'smooth' }); });

/* ---------- буквы, которые режутся ---------- */
const cv = $('#cut'), k2 = cv.getContext('2d'), sec = $('#slice'), cutsEl = $('#cuts');
let CW = 1, CH = 1, cd = 1, lines = [], pieces = [], trail = [], cuts = 0, seen = false, mending = false, demo = null, active = false, prev = null, cutLast = 0;
const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
const mid = P => { let x = 0, y = 0; for (const q of P) { x += q[0]; y += q[1]; } return [x / P.length, y / P.length]; };
const piece = (l, P) => ({ l, P, c: mid(P), x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, fall: false, big: area(P) });
function layout() {
  CW = sec.clientWidth; CH = sec.clientHeight; cd = Math.min(devicePixelRatio || 1, 2); cv.width = CW * cd; cv.height = CH * cd;
  const words = L(['Проведи', 'по буквам'], ['Slice', 'the type']), m = parseFloat(getComputedStyle(cv.nextElementSibling.nextElementSibling).left) || 24, root = getComputedStyle(document.documentElement), font = s => `500 ${s}px ${root.getPropertyValue('--df').trim()},Astra,Arial`; if (root.getPropertyValue('--tt').trim() === 'uppercase') words.forEach((w, i) => words[i] = w.toUpperCase()); k2.letterSpacing = '0px';
  k2.font = font(100); const fs = words.map(w => { const q = k2.measureText(w); return 100 * (CW - 2 * m) / (q.actualBoundingBoxRight + q.actualBoundingBoxLeft); }), gap = .16;
  const FS = Math.min(...fs) * (CW < 760 ? 1 : .64), hs = words.map(() => FS * 1.0), tot = hs.reduce((a, b) => a + b, 0), room = CH - 190, z = Math.min(1, room / tot); let y = 86 + (room - tot * z) / 2;
  lines = words.map((w, i) => { const f = FS * z, h = hs[i] * z, im = document.createElement('canvas'); im.width = CW * cd; im.height = Math.ceil(h * cd); const g = im.getContext('2d'); g.scale(cd, cd); g.font = font(f); g.fillStyle = '#23251e'; const q = g.measureText(w); const x = (CW - q.width) / 2; g.fillText(w, x, h * .77); const o = { im, y, h, t: w, f, tx: x, x: Math.max(0, x - 8), w: Math.min(CW, x + q.width + 8) }; y += h; return o; });
  whole();
}
function whole() { if (cuts && !mending) cutsEl.textContent = L('Курсором или\u00a0пальцем', 'With cursor or\u00a0finger'); pieces = lines.map((l, i) => piece(l, [[l.x, l.y], [l.w, l.y], [l.w, l.y + l.h], [l.x, l.y + l.h]])); cuts = 0; mending = false; sec.classList.remove('cutted'); }
const local = (q, p) => { const x = p[0] - q.c[0] - q.x, y = p[1] - q.c[1] - q.y, a = Math.cos(-q.r), b = Math.sin(-q.r); return [x * a - y * b + q.c[0], x * b + y * a + q.c[1]]; };
const inside = (P, p) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], z = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (Math.abs(z) < 1e-6) continue; if (s && Math.sign(z) !== s) return false; s = Math.sign(z); } return true; };
function chop(q, a, b) { /* a,b в координатах куска; бесконечная прямая делит выпуклый многоугольник на два */
  const nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny), d = p => ((p[0] - a[0]) * nx + (p[1] - a[1]) * ny) / L, U = [], V = [];
  q.P.forEach((p, i) => { const n = q.P[(i + 1) % q.P.length], dp = d(p), dn = d(n); (dp >= 0 ? U : V).push(p); if (dp * dn < 0) { const t = dp / (dp - dn), m = [lerp(p[0], n[0], t), lerp(p[1], n[1], t)]; U.push(m); V.push(m); } });
  if (U.length < 3 || V.length < 3 || area(U) < 60 || area(V) < 60) return null;
  const ca = Math.cos(q.r), sa = Math.sin(q.r), wx = (nx * ca - ny * sa) / L, wy = (nx * sa + ny * ca) / L, tx = wy, ty = -wx;
  return [[U, 1], [V, -1]].map(([P, s]) => { const n = piece(q.l, P), ox = n.c[0] - q.c[0], oy = n.c[1] - q.c[1]; n.x = q.x + ox * ca - oy * sa - ox; n.y = q.y + ox * sa + oy * ca - oy; n.r = q.r;
    const f = clamp(2.2e4 / n.big, .22, 1.5); n.vx = q.vx + (wx * 2.6 + tx * 1.5) * s * f; n.vy = q.vy + (wy * 2.6 + ty * 1.5) * s * f; n.vr = s * .0035 * f * (ox > 0 ? 1 : -1); n.fall = n.big < q.l.h * q.l.h * .22; return n; });
}
function slash(p) { /* пока указатель внутри куска, помним вход; на выходе режем по прямой вход-выход */
  aim = p; dirty = true; trail.push([p[0], p[1], performance.now()]); if (!prev) { prev = p; for (const q of pieces) q.in = null; return; }
  if (Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 2 && !mending) { const out = []; let did = false; const n = Math.ceil(Math.hypot(p[0] - prev[0], p[1] - prev[1]) / 10);
    for (const q of pieces) { let res = null; for (let i = 1; i <= n && !res; i++) { const w = [lerp(prev[0], p[0], i / n), lerp(prev[1], p[1], i / n)], l = local(q, w), is = !q.fall && inside(q.P, l); if (is && !q.in) q.in = l; else if (!is && q.in) { if (Math.hypot(l[0] - q.in[0], l[1] - q.in[1]) > 34 && pieces.length + out.length < 170) res = chop(q, q.in, l); q.in = null; } } if (res) { out.push(...res); did = true; } else out.push(q); }
    pieces = out; if (did) { cuts++; sec.classList.add('cutted'); snd.play('paper2', .55, 1.1); cutsEl.textContent = cuts + ' ' + cutWord(cuts); wake(); } }
  prev = p; wake();
}
const loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointermove', e => { demo = null; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) slash(loc(q)); });
cv.addEventListener('pointerdown', e => { demo = null; prev = null; slash(loc(e)); }); for (const n of ['pointerleave', 'pointerup', 'pointercancel']) cv.addEventListener(n, e => { prev = null; if (n !== 'pointerup' || e.pointerType !== 'mouse') { aim = null; dirty = true; } });
$('#mend').addEventListener('click', () => { mending = true; demo = null; cutsEl.textContent = L('Можно резать заново', 'Ready to cut again'); wake(); });
function wake() { if (!active) { active = true; cutLast = 0; requestAnimationFrame(cutFrame); } }
function cutFrame(now) {
  if (window.HOLD) { active = false; return; } const go = cutStep(now); if (go) requestAnimationFrame(cutFrame); else active = false;
}
function cutStep(now) {
  const dt = cutLast ? Math.min(2.2, (now - cutLast) / 16.7) : 1; cutLast = now; let busy = false;
  if (demo) { demo.t += dt / 26; const t = clamp(demo.t), q = demo.p[demo.i]; slash([lerp(q[0], q[2], t), lerp(q[1], q[3], t)]); busy = true; if (demo && demo.t >= 1) { prev = null; demo.t = 0; if (++demo.i >= demo.p.length) { demo = null; aim = null; dirty = true; } } }
  k2.setTransform(cd, 0, 0, cd, 0, 0); k2.clearRect(0, 0, CW, CH); let far = 0;
  for (const q of pieces) {
    if (mending) { const e = 1 - Math.pow(.84, dt); q.x -= q.x * e; q.y -= q.y * e; q.r -= q.r * e; q.vx = q.vy = q.vr = 0; far = Math.max(far, Math.abs(q.x) + Math.abs(q.y)); }
    else { if (q.fall) q.vy += .55 * dt; else { const f = Math.pow(.9, dt); q.vx *= f; q.vy *= f; q.vr *= f; } q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; if (Math.abs(q.vx) + Math.abs(q.vy) > .02 && q.y < CH * 1.5) busy = true; }
    if (q.y > CH * 1.5) { q.vx = q.vy = 0; q.y = CH * 1.5; continue; }
    k2.save(); k2.translate(q.c[0] + q.x, q.c[1] + q.y); k2.rotate(q.r); k2.translate(-q.c[0], -q.c[1]); k2.beginPath(); q.P.forEach((p, i) => i ? k2.lineTo(...p) : k2.moveTo(...p)); k2.closePath(); k2.clip(); k2.drawImage(q.l.im, 0, q.l.y, CW, q.l.im.height / cd); k2.restore();
  }
  if (mending) { if (far < .5) { whole(); busy = true; } else busy = true; }
  const T0 = performance.now(); trail = trail.filter(t => T0 - t[2] < 190); if (trail.length > 1) { busy = true; k2.fillStyle = '#fbfcf4'; k2.beginPath(); const L = [], R = []; trail.forEach((t, i) => { const a = trail[Math.max(0, i - 1)], b = trail[Math.min(trail.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = 5 * Math.sin(i / (trail.length - 1) * Math.PI * .85); L.push([t[0] - (b[1] - a[1]) / d * w, t[1] + (b[0] - a[0]) / d * w]); R.unshift([t[0] + (b[1] - a[1]) / d * w, t[1] - (b[0] - a[0]) / d * w]); }); [...L, ...R].forEach((p, i) => i ? k2.lineTo(...p) : k2.moveTo(...p)); k2.fill(); }
  return busy;
}
/* ---------- плакат: осколки, бритва и число срезов, 1080 на 1920 ---------- */
const dlg = $('#poster'); let posterUrl = '', posterBlob = null;
function makePoster() { const Q = document.createElement('canvas'), PW = Q.width = 1080, PH = Q.height = 1920, g = Q.getContext('2d'), df = getComputedStyle(document.documentElement).getPropertyValue('--df').trim(); g.fillStyle = accent; g.fillRect(0, 0, PW, PH);
  /* осколки набираются заново шрифтом, поэтому на плакате они резкие */
  const vis = pieces.filter(q => q.y < CH * .6 && q.c[1] + q.y < CH * .95), pts = vis.flatMap(q => { const ca = Math.cos(q.r), sa = Math.sin(q.r); return q.P.map(([X, Y]) => { X -= q.c[0]; Y -= q.c[1]; return [q.c[0] + q.x + X * ca - Y * sa, q.c[1] + q.y + X * sa + Y * ca]; }); });
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), z = Math.min(970 / (x1 - x0), 640 / (y1 - y0)), num = String(cuts); g.save(); g.translate(PW / 2, name ? 660 : 560); g.scale(z, z); g.translate(-(x0 + x1) / 2, -(y0 + y1) / 2); g.fillStyle = INK;
  for (const q of vis) { g.save(); g.translate(q.c[0] + q.x, q.c[1] + q.y); g.rotate(q.r); g.translate(-q.c[0], -q.c[1]); g.beginPath(); q.P.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.clip(); g.font = `500 ${q.l.f}px ${df},Astra,Arial`; g.fillText(q.l.t, q.l.tx, q.l.y + q.l.h * .77); g.restore(); } g.restore();
  g.fillStyle = INK; g.font = `500 ${num.length > 2 ? 520 : 720}px ${df},Astra,Arial`; g.textBaseline = 'alphabetic'; const nm = g.measureText(num); g.fillText(num, 64 - nm.actualBoundingBoxLeft * -1 - 0, 1800); const nw = nm.width;
  g.font = '500 52px Astra,Arial'; if (!name) g.fillText('MNTS', 64, 128); else { /* имя во всю ширину, короткое не крупнее 250 */ g.font = `500 100px ${df},Astra,Arial`; const w = g.measureText(name), k = Math.min(250, 95200 / w.width); g.font = `500 ${k}px ${df},Astra,Arial`; g.fillText(name, 64, 84 + w.actualBoundingBoxAscent * k / 100); g.font = '500 52px Astra,Arial'; } g.textAlign = 'right'; g.fillText(cutWord(cuts), PW - 64, 1800); g.textAlign = 'left';
  shoot(g, PW, PH, { x: .62, y: -.42, s: .3, rx: -10, ry: 16, rz: 118, a: 122, e: 0 });
  return Q; }
/* снимок бритвы на чужой холст нужного размера */
function shoot(g, PW, PH, o) { if (renderer) { const keep = [W, H, tall]; renderer.setPixelRatio(1); renderer.setSize(PW, PH, false); cam.aspect = PW / PH; cam.updateProjectionMatrix(); W = PW; H = PH; slit(9); wall.visible = false; ground.position.z = -16; put(razors[0], o); razors[1].root.visible = razors[2].root.visible = froth.visible = caseG.visible = false; ground.visible = true; ground.material.opacity = .28; razors[0].root.updateMatrixWorld(true); lamp(razors[0], o); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); g.drawImage(renderer.domElement, 0, 0); [W, H, tall] = keep; size(); tick(performance.now()); } }
const cutWord = n => { if (EN) return n === 1 ? 'cut' : 'cuts'; const e = n % 10, h = n % 100; return e === 1 && h !== 11 ? 'срез' : e > 1 && e < 5 && (h < 12 || h > 14) ? 'среза' : 'срезов'; };
const who = $('#who'); let whoT = 0;
const printPoster = then => makePoster().toBlob(b => { URL.revokeObjectURL(posterUrl); posterBlob = b; posterUrl = URL.createObjectURL(b); $('img', dlg).src = posterUrl; then?.(); }, 'image/png');
$('#post').addEventListener('click', () => { who.value = name; printPoster(() => { if (!dlg.open) dlg.showModal(); snd.play('part', .5, 1.2); }); });
/* имя с плаката остаётся и в гравировке на лезвии */
who.addEventListener('input', () => { const v = who.value.toUpperCase().trim(); if (v === name) return; engIn.value = who.value; setName(v); snd.play('tick', .4); clearTimeout(whoT); whoT = setTimeout(() => printPoster(), 260); }); who.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); who.blur(); } });
$('#shut').addEventListener('click', () => dlg.close()); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
$('#save').addEventListener('click', () => keep(posterBlob, `mantis-${cuts}.png`));
/* ---------- чехол: две половины сходятся по косому срезу ----------
   Форма снята с самой рукояти: средняя линия и ширина плюс зазор. Размеры в миллиметрах бритвы */
const CX0 = -20, CX1 = 142, CK = .85, CXJ = 60; let caseG = null, halvesG = [], lining = null; const CASEU = { jF: { value: -1 }, jG: { value: 0 }, lT: { value: null } };
function buildCase() {
  const n = 40, lo = new Float32Array(n).fill(99), hi = new Float32Array(n).fill(-99), xi = x => clamp(Math.round((x - CX0) / (CX1 - CX0) * (n - 1)), 0, n - 1);
  for (const [f] of [...kit.Body, ...kit.Blade]) { const p = f.attributes.position; for (let i = 0; i < p.count; i++) { const j = xi(p.getX(i)), y = p.getY(i); if (y < lo[j]) lo[j] = y; if (y > hi[j]) hi[j] = y; } }
  for (let j = 0; j < n; j++) if (hi[j] < -50) { let q = 0; while (q < n && hi[clamp(j + q, 0, n - 1)] < -50 && hi[clamp(j - q, 0, n - 1)] < -50) q++; const g = hi[clamp(j + q, 0, n - 1)] > -50 ? j + q : j - q; hi[j] = hi[g]; lo[j] = lo[g]; }
  for (let k = 0; k < 2; k++) { const l = lo.slice(), h = hi.slice(); for (let i = 0; i < n; i++) for (const d of [-1, 1]) { const q = clamp(i + d, 0, n - 1); lo[i] = Math.min(lo[i], l[q]); hi[i] = Math.max(hi[i], h[q]); } }
  let mid = Array.from(lo, (v, i) => (v + hi[i]) / 2), wid = Array.from(lo, (v, i) => (hi[i] - v) / 2); for (let k = 0; k < 9; k++) for (const A of [mid, wid]) { const o = A.slice(); for (let i = 0; i < n; i++) A[i] = (o[Math.max(0, i - 1)] + o[i] * 2 + o[Math.min(n - 1, i + 1)]) / 4; }
  const at = (A, x) => { const q = clamp((x - CX0) / (CX1 - CX0)) * (n - 1), i = Math.min(n - 2, Math.floor(q)); return lerp(A[i], A[i + 1], q - i); };
  const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  /* w: толщина стенки, 0 снаружи */
  const ring = (x, v, w) => { const t = clamp((2 * x - CX0 - CX1) / (CX1 - CX0 - 2 * w), -1, 1), e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 9)), .5), h = (at(wid, x) + 5.5 - w) * e, th = (11 - w) * e; return [x, at(mid, x) + h * pw(Math.cos(v), .74), th * pw(Math.sin(v), .74)]; };
  const pt = (sd, s, v, w) => { const end = sd < 0 ? CX0 + w : CX1 - w; let xc = CXJ; for (let k = 0; k < 6; k++) xc = CXJ + CK * ring(xc, v, w)[1]; return ring(end + (xc - end) * (1 - Math.cos(s * Math.PI / 2)), v, w); };
  const U = lite ? 26 : 44, V = lite ? 44 : 72, mesh = (sd, w, mat) => { const P = [], N = [], A = [], S = [], I = [], e = 1e-3; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const s = clamp(i / U, .004, 1), v = (j + .5) / V * Math.PI * 2, p = pt(sd, s, v, w), a = pt(sd, Math.max(.001, s - e), v, w), b = pt(sd, Math.min(1, s + e), v, w), c = pt(sd, s, v - e, w), d = pt(sd, s, v + e, w), du = b.map((q, k) => q - a[k]), dv = d.map((q, k) => q - c[k]);
      let m = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]]; const l = Math.hypot(...m) || 1, g = ((p[1] - at(mid, p[0])) * m[1] + p[2] * m[2] + (p[0] - CXJ) * m[0] * .2 < 0 ? -1 : 1) * (w ? -1 : 1) / l; m = m.map(q => q * g); P.push(...p); N.push(...m);
      const dj = Math.abs(p[0] - CXJ - CK * p[1]) / Math.hypot(1, CK); A.push(w ? .1 + .8 * Math.exp(-dj / 26) : 1); S.push(Math.abs(p[1] - at(mid, p[0])) / (at(wid, p[0]) + 5.5)); }
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + 1, c = a + V + 1, d = c + 1; I.push(a, c, b, b, c, d); }
    return part(P, N, A, S, I, mat); };
  const part = (P, N, A, S, I, mat) => { const f = new T.BufferGeometry(), at = (n, a, k) => f.setAttribute(n, new T.BufferAttribute(new Float32Array(a), k)); at('position', P, 3); at('normal', N, 3); at('ao', A, 1); at('st', S, 1); f.setIndex(new T.BufferAttribute(new Uint16Array(I), 1)); return new T.Mesh(f, mat); };
  const rim = (sd, mat) => { const P = [], N = [], A = [], S = [], I = [], l = Math.hypot(1, CK), nn = [-sd / l, sd * CK / l, 0]; for (let j = 0; j <= V; j++) for (const w of [0, 2.4]) { P.push(...pt(sd, 1, (j + .5) / V * Math.PI * 2, w)); N.push(...nn); A.push(.9); S.push(0); } for (let j = 0; j < V; j++) { const a = j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } return part(P, N, A, S, I, mat); };
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = 512; cv.height = 128; const tex = new T.CanvasTexture(cv); CASEU.lT.value = tex; const print = () => { g.clearRect(0, 0, 512, 128); g.font = '500 116px AstraRound,Astra,Arial'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('MNTS', 256, 106); tex.needsUpdate = true; dirty = true; }; print(); document.fonts.load('500 40px AstraRound', 'MNTS').then(print).catch(() => {});
  const std = o => new T.MeshPhysicalMaterial({ side: 2, ...o }), hide = finish(std({ color: new T.Color(.034, .038, .026), roughness: .58, envMapIntensity: .6, sheen: .15, sheenRoughness: .5, sheenColor: new T.Color(.3, .34, .2) }), 'hide'), edge = finish(std({ color: new T.Color(.16, .135, .085), roughness: .8 }), 'edge');
  lining = finish(std({ color: accent, roughness: 1, envMapIntensity: .5 }), 'felt'); lining.color.multiplyScalar(.72);
  caseG = new T.Group(); caseG.rotation.order = 'ZXY'; for (const sd of [-1, 1]) { const h = new T.Group(), o = mesh(sd, 0, hide), li = mesh(sd, 2.4, lining); o.castShadow = true; h.li = li; h.add(o, li, rim(sd, edge)); caseG.add(h); halvesG.push(h); } caseG.visible = false; scene.add(caseG); }
const CS = $('#case'), slotC = $('#slotC'), word2 = $('#case .bare b');
/* поза чехла: середина чехла стоит в точке x, y экрана */
function caseAt(o) { const hw = 50 * W / H, v = new T.Vector3(o.mx, o.my, 0).multiplyScalar(o.s).applyEuler(eul(o)); return { ...o, x: o.x - v.x / hw, y: o.y - v.y / 50 }; }
function casePose(c) { const wide = 100 * W / H, s0 = tall ? Math.min(.44, wide / 104) : Math.min(.74, wide * .68 / 155), t = lin(0, .42, c), q = t - 1, z = calm ? 1 : 1 + 2 * q * q * q + q * q, o = step(.64, 1.2, c), r = step(1.12, 1.8, c), rz = tall ? 58 : 8, tick = calm ? 0 : Math.sin(c * 210) * step(.42, .6, c) * (1 - step(.6, .66, c));
  const P = { x: 0, y: (1 - z) * 2.6, mx: CXJ, my: -2, s: s0, rx: -10 + (1 - t) * 70 + my * 8, ry: mx * 12 - (1 - t) * 60, rz: rz + (1 - z) * 50 + tick * .7, a: 0, e: 0, sh: .32 * step(.12, .4, c), er: 200 + c * 70 + mx * 26 };
  const C = caseAt({ ...P, s: s0 * lerp(1, tall ? .86 : .74, r) }); caseG.visible = true; caseG.position.set(C.x * 50 * W / H, C.y * 50, -8 * r); caseG.rotation.copy(eul(C)); caseG.scale.setScalar(C.s);
  /* сначала половины снимаются строго вдоль бритвы, как колпачки, и только потом расходятся */ halvesG.forEach((h, i) => { h.li.visible = o > 0; const g = i ? 1 : -1, w = r * (g > 0 ? 9 : -6) * RAD, px0 = g > 0 ? 100 : 18, X = g * lerp(o * 92, tall ? 14 : 62, r), Y = g * r * (tall ? -56 : 56); h.rotation.set(0, 0, w); h.position.set(X + px0 - px0 * Math.cos(w), Y - px0 * Math.sin(w), -10 * r); });
  const f = lin(.46, .64, c); CASEU.jF.value = lerp(34, -34, f); CASEU.jG.value = f > 0 ? 1 - step(.62, .9, c) : 0;
  word2.parentNode.style.setProperty('--o', (calm ? step(.7, .9, c) : Math.pow(lin(.6, 1.15, c), 2)).toFixed(4));
  /* бритва лежит сложенной, потом всплывает и раскрывается */
  return caseAt({ ...P, mx: lerp(CXJ, 4, step(1.25, 1.9, c)), my: lerp(-2, 4, r), s: s0 * lerp(1, tall ? .58 : .78, r), z: 22 * r, rx: P.rx - 8 * r, rz: P.rz + r * (tall ? -2 : 1), a: 164 * step(1.25, 1.9, c), sh: P.sh, off: c < .62 }); }
function caseBits(c) { if (calm || c < .46 || c > .95) return; const at = q => { const y = lerp(22, -26, q); v3.set(CXJ + CK * y, y, 11); caseG.updateMatrixWorld(true); caseG.localToWorld(v3); v3.project(cam); return { x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H, t: lerp(.46, .64, q) }; }, a = at(0), b = at(1), l = Math.hypot(b.x - a.x, b.y - a.y);
  BITS.draw(oc, 'sparks', { at, t: c, dir: [(b.x - a.x) / l, (b.y - a.y) / l], up: [0, -1], H, k: H / 900, L: 1 }, 77); const g = lin(.46, .62, c); if (g > 0 && g < 1) { const q = at(g); flare(q.x, q.y, Math.atan2(b.y - a.y, b.x - a.x), 1 - g * .7, H * .15); } }

/* ---------- заказ: экран становится талоном, бритва отрезает корешок ---------- */
const odlg = $('#order'), slotO = $('#slotO'), perf = $('#perf'), slitO = $('#slitO'), tkMain = $('#tkMain'), tkStub = $('#tkStub'), got = $('#got'), oname = $('#oname'), osum = $('#osum'), ohues = $$('#order .hues input'), mhues = $$('#ctrl .hues input');
const PRICE = 100, ENGRAVE = 10, OTG = 'https://t.me/suchkowww';
/* leave: бритва улетает с талона, T: ход по пунктиру, back: возвращается на место */
const ord = { leave: 0, T: 0, want: 0, back: 1, cutting: false, state: 'idle', code: '', drag: false, m: [0, 0, 1, 1], ln: [0, 0, 1], vert: true };
const total = () => '$' + (PRICE + (name ? ENGRAVE : 0)), hueName = () => ohues.find(e => e.checked).parentNode.textContent.trim();
function ordBox() { const q = slotO.getBoundingClientRect(), a = tkMain, s = tkStub; ord.vert = s.offsetLeft > a.offsetLeft + a.offsetWidth / 2; ord.m = [a.offsetLeft, a.offsetTop, a.offsetWidth, a.offsetHeight]; ord.ln = ord.vert ? [s.offsetLeft, s.offsetTop, s.offsetHeight] : [s.offsetTop, s.offsetLeft, s.offsetWidth];
  const o = $('.opts', a), h = $('h2', a); ord.free = [h.offsetTop + h.offsetHeight, o.offsetTop]; for (const e of [perf, slitO]) { const w = e === perf ? 44 : 5; e.style.cssText = ord.vert ? `left:${ord.ln[0] - w / 2}px;top:${ord.ln[1]}px;width:${w}px;height:${ord.ln[2]}px` : `top:${ord.ln[0] - w / 2}px;left:${ord.ln[1]}px;height:${w}px;width:${ord.ln[2]}px`; } dirty = true; }
function ordInfo() { const v = total(); $('#ocode').textContent = ord.code; $('#ohue').textContent = hueName(); $('#oeng').textContent = name || L('Без имени', 'No name'); if (osum.dataset.t !== v) { osum.textContent = osum.dataset.t = v; if (!calm) try { osum.animate([{ '--k': 1 }, { '--k': 0 }], { duration: 620, easing: 'cubic-bezier(.2,.75,.15,1)' }); } catch (e) {} }
  $('#otg').href = OTG + '?text=' + encodeURIComponent(L(`Привет! Бронирую Mantis из первой партии.\nТалон: ${ord.code}\nЦвет: ${hueName()}\nГравировка: ${name || 'без имени'}\nЦена: ${v}`, `Hi! I'd like to reserve a Mantis from the first batch.\nTicket: ${ord.code}\nColour: ${hueName()}\nEngraving: ${name || 'none'}\nPrice: ${v}`)); }
const newCode = () => 'MNTS-' + Array.from({ length: 4 }, () => '23456789ABCDEFGHKMNPRTUVWXYZ'[Math.random() * 28 | 0]).join('');
function ordReset() { Object.assign(ord, { leave: 0, T: 0, want: 0, back: 1, cutting: false, state: 'idle', drag: false }); odlg.classList.remove('torn'); got.classList.remove('on'); got.inert = true; tkMain.inert = false; slitO.style.setProperty('--t', 0); }
function openOrder() { if (odlg.open) return; if (!ord.code || ord.state === 'done') ord.code = newCode(); ordReset(); mhues.forEach((e, i) => ohues[i].checked = e.checked); oname.value = name; ordInfo(); odlg.classList.remove('off'); odlg.showModal(); odlg.scrollTop = 0; ordering = true; ordBox(); lineUp(); snd.play('slash', .6);
  try { if (location.hash !== '#order') history.pushState({ order: 1 }, '', '#order'); } catch (e) {} }
function shutOrder(pop) { if (!odlg.open || odlg.classList.contains('off')) return; odlg.classList.add('off'); snd.play('paper', .5); try { if (pop !== true) { if (history.state?.order) history.back(); else if (location.hash === '#order') history.replaceState(null, '', location.pathname + location.search); } } catch (e) {}
  setTimeout(() => { ordering = false; odlg.close(); odlg.classList.remove('off'); dirty = true; }, calm ? 0 : 380); }
document.addEventListener('click', e => { if (e.target.closest('[data-order]')) { e.preventDefault(); openOrder(); } });
addEventListener('popstate', () => { if (location.hash !== '#order') shutOrder(true); else openOrder(); });
odlg.addEventListener('cancel', e => { e.preventDefault(); shutOrder(); }); $('#oshut').addEventListener('click', shutOrder);
/* страница под талоном не листается, сам талон листается, только если не поместился */
for (const n of ['wheel', 'touchmove']) odlg.addEventListener(n, e => { if (odlg.scrollHeight <= odlg.clientHeight + 1 && e.cancelable) e.preventDefault(); }, { passive: false });
ohues.forEach((e, i) => e.addEventListener('change', () => { mhues[i].checked = true; ordInfo(); })); mhues.forEach((e, i) => e.addEventListener('change', () => ohues[i].checked = true));
oname.addEventListener('input', () => { engIn.value = oname.value; typed(oname.value); ordInfo(); }); oname.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); oname.blur(); } });
/* рез: рукой вдоль пунктира или кнопкой */
const tear = () => { if (ord.state === 'done') return; ord.state = 'cut'; ord.want = 1; dirty = true; if (calm || !razors.length) finishCut(); };
function finishCut() { if (ord.state === 'done') return; ord.state = 'done'; ord.T = ord.want = 1; ord.cutting = false; ord.back = calm ? 1 : 0; slitO.style.setProperty('--t', 1); odlg.classList.add('torn'); odlg.scrollTop = 0; tkMain.inert = true; got.inert = false; got.classList.add('on'); lineUp(); snd.play('part', .8, .9); setTimeout(() => $('#otg').focus({ preventScroll: true }), 700); dirty = true; }
$('#otear').addEventListener('click', tear);
const along = e => { const q = slotO.getBoundingClientRect(); return clamp(((ord.vert ? e.clientY - q.top : e.clientX - q.left) - ord.ln[1]) / ord.ln[2]); };
perf.addEventListener('pointerdown', e => { if (ord.state !== 'idle') return; if (!razors.length) return tear(); ord.drag = true; ord.state = 'cut'; ord.want = Math.max(.02, along(e)); perf.setPointerCapture(e.pointerId); dirty = true; });
perf.addEventListener('pointermove', e => { if (ord.drag) { ord.want = Math.max(ord.want, along(e)); dirty = true; } });
for (const n of ['pointerup', 'pointercancel']) perf.addEventListener(n, () => { if (ord.drag) { ord.drag = false; ord.want = 1; dirty = true; } });
let ordT = 0; function ordStep(now) { const dt = clamp((now - ordT) / 1000, .001, .04); ordT = now; if (ord.state === 'cut') { dirty = true; if (ord.leave < 1) ord.leave = Math.min(1, ord.leave + dt / .32); else { if (!ord.cutting) { ord.cutting = true; ord.T = -.35; snd.play('slash', .8, .95); }
      const to = ord.want >= 1 ? 1.45 : ord.want; ord.T = Math.min(to, ord.T + Math.min(dt * 2.6, Math.max(dt * .5, (to - ord.T) * dt * 12))); slitO.style.setProperty('--t', clamp(ord.T).toFixed(4)); if (ord.T >= 1.44) finishCut(); } }
  else if (ord.state === 'done' && ord.back < 1) { ord.back = Math.min(1, ord.back + dt / 1.1); dirty = true; } }
const cutSO = () => tall ? .24 : .34 * Math.max(.75, fit());
function ordPose() { const u = 100 / H, hw = 50 * W / H, [mx0, my0, mw, mh] = ord.m, done = ord.state === 'done';
  if (ord.cutting) { const s = cutSO(), [at, from, len] = ord.ln, tip = from + ord.T * len, deg = ord.vert ? 270 : 0, uu = (ord.vert ? tip - H / 2 : tip - W / 2) * u - LEAD * s, o = stab(uu, deg, s, ord.vert ? 0 : (H / 2 - at) * u, 24 + 8 * Math.sin(ord.T * 3)); if (ord.vert) o.x += (at - W / 2) * u / hw; return { ...o, er: 440 + ord.T * 60, off: false }; }
  const [f0, f1] = ord.free, cx = mx0 + mw / 2, cy = done ? my0 + mh * (tall ? .2 : .26) : my0 + (f0 + f1) / 2, sc = Math.min(mw * (tall ? .94 : .9) * u / 254, (done ? mh * .4 : (f1 - f0) * (tall ? 1 : 1.25)) * u / 70);
  const k = ord.back === 1 ? 1 : 1 - Math.pow(1 - ord.back, 3), g = ord.leave * ord.leave * (done ? 0 : 1);
  return { x: (cx - W / 2) * u / hw, y: (H / 2 - cy) * u / 50 + g * 2.4 + (1 - k) * 2.4, z: 0, s: sc, rx: -12 + my * 14 + (1 - k) * 200, ry: mx * 18 - g * 40, rz: -169 + g * 50 - (1 - k) * 70, a: 166, e: 0, sh: done ? 0 : .3 * (1 - g), er: 300 + mx * 26, off: ord.state === 'cut' && ord.leave >= 1 }; }
function ordBits() { if (calm || !ord.cutting || ord.T <= 0) return; const [at, from, len] = ord.ln, v = ord.vert; BITS.draw(oc, 'sparks', { at: q => v ? { x: at, y: from + len * q, t: q } : { x: from + len * q, y: at, t: q }, t: ord.T, dir: v ? [0, 1] : [1, 0], up: v ? [-1, 0] : [0, -1], H, k: H / 900, L: 1 }, 40); }
/* талон картинкой, 1080 на 1350 */
function makeTicket() { const Q = document.createElement('canvas'), PW = Q.width = 1080, PH = Q.height = 1350, g = Q.getContext('2d'), df = getComputedStyle(document.documentElement).getPropertyValue('--df').trim(), F = n => `500 ${n}px ${df},Astra,Arial`, w = PW - 128; g.fillStyle = '#1d211a'; g.fillRect(0, 0, PW, PH); g.fillStyle = accent; g.fillRect(0, 40, PW, PH - 40); g.fillStyle = '#1d211a'; for (let x = 20; x < PW; x += 40) { g.beginPath(); g.arc(x, 40, 11, 0, 7); g.fill(); }
  g.fillStyle = INK; g.textBaseline = 'alphabetic'; g.font = F(100); const ttl = name || 'MANTIS', k = Math.min(230, w / g.measureText(ttl).width * 100); g.font = F(k); g.fillText(ttl, 64, 130 + k * .72);
  g.font = F(330); g.fillText(total(), 52, 1130); g.font = '500 40px Astra,Arial'; g.fillText(ord.code, 64, 1206); g.textAlign = 'right'; g.fillText(hueName(), PW - 64, 1206); g.textAlign = 'left'; g.font = '400 34px Astra,Arial'; g.fillText(L('Концепт. Первая партия, когда наберём 300\u00a0броней', 'A concept. First batch starts at 300 reservations'), 64, 1286);
  shoot(g, PW, PH, { x: 0, y: .16, s: .27, rx: -12, ry: 8, rz: -164, a: 166, e: 0, sh: .28 }); return Q; }
$('#osave').addEventListener('click', () => makeTicket().toBlob(b => keep(b, `${ord.code}.png`), 'image/png'));
async function keep(b, n) { const f = new File([b], n, { type: 'image/png' }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4e3); }

/* первый срез показываем сами, когда камера вышла из оси */
function firstCut() { if (seen || calm) return; seen = true; const l = lines, a = l[0].y, b = l[l.length - 1].y + l[l.length - 1].h; setTimeout(() => { if (!cuts) { prev = null; demo = { i: 0, t: 0, p: [[CW * .7, a - 40, CW * .28, b + 40], [CW * .2, a - 30, CW * .82, b + 30]] }; wake(); } }, 350); }

/* ---------- обычные секции ---------- */
const seeIO = new IntersectionObserver(E => E.forEach(e => e.isIntersecting && e.target.classList.add('on')), { threshold: .35 }); $$('.see').forEach(e => seeIO.observe(e));
/* лист со сравнением наезжает косой кромкой, а разрезанные буквы под ним осыпаются */
const nature = $('#nature'); let dropped = false;
function slant() { const t = nature.getBoundingClientRect().top / innerHeight; if (t > 1.1 && !dropped || t < -.2) return; nature.style.setProperty('--k', calm ? 0 : step(.12, .85, t).toFixed(3));
  if (t < .72 && !dropped && cuts) { dropped = true; for (const q of pieces) { q.fall = true; q.vx += (Math.random() - .5) * 5; q.vy -= Math.random() * 5; q.vr += (Math.random() - .5) * .05; } wake(); } if (t > .97 && dropped) { dropped = false; whole(); wake(); } }
addEventListener('scroll', slant, { passive: true });

/* ---------- шрифт ---------- */
function metrics() { lineUp(); /* базовая линия и рост прописных у выбранного шрифта, ширина слова на обложке */
  const st = getComputedStyle(document.documentElement); k2.font = `500 100px ${st.getPropertyValue('--df').trim()},Astra,Arial`; const q = k2.measureText('H'), a = q.fontBoundingBoxAscent / 100, d = q.fontBoundingBoxDescent / 100, cap = q.actualBoundingBoxAscent / 100, R = document.documentElement.style;
  R.setProperty('--bl', ((.86 - a - d) / 2 + d).toFixed(4)); R.setProperty('--cap', cap.toFixed(4)); R.setProperty('--bc', ((cap - a - d) / 2 + d).toFixed(4));
  const w = $('.word'), sum = [...'MANTIS'].reduce((s, ch) => s + k2.measureText(ch).width, 0) / 100, fs = Math.min(w.clientWidth / sum * 1.012, H * .44 / cap); $$('.word').forEach(e => e.style.fontSize = fs + 'px'); { const wd = $('#up .word'), bt = $('#up .btn'), top = wd.offsetTop + wd.offsetHeight - parseFloat(st.getPropertyValue('--bl')) * fs - cap * fs, low = bt.offsetTop + bt.offsetHeight; wordY = 50 - (low * .5 + top * .5 + H * .005) / H * 100; clear = 50 - top / H * 100; { /* на широком экране крест положе, чтобы не задеть слово */ const g = clamp(Math.atan((top - low) * .66 / W) / RAD, 4, 8); CUT1 = 180 + g; CUT2 = 360 - g; } poses(); } paintSheet();
}

/* ---------- старт ---------- */
let lastW = 0; let sizeKey = ''; const onSize = () => { const pin = $('.a .pin'), key = [pin.clientWidth, pin.clientHeight, devicePixelRatio].join(); if (key === sizeKey) return; sizeKey = key; /* адресная строка телефона меняет окно, но не сцену: холст не трогаем */ size(); if (sec.clientWidth !== lastW) { lastW = sec.clientWidth; metrics(); layout(); wake(); } slant(); };
addEventListener('resize', onSize); onSize(); document.fonts.load("500 40px AstraRound", 'MПроведи').catch(() => {}).then(() => { metrics(); layout(); if (name) engrave(); wake(); dirty = true; });
addEventListener('resize', () => ordering && ordBox());
window.MANTIS = { order: openOrder, ord, ticket: makeTicket, poster: makePoster, tick, cutStep, jump: v => { scrollTo(0, v); sy = v; dirty = true; intro = 1; }, H: () => H };
/* сначала под загрузкой собираем все шейдеры и рисуем пробные кадры, потом открываем сайт: появление бритвы не с чем делить кадр */
const wait = ms => new Promise(r => setTimeout(r, ms)), beat = () => new Promise(r => requestAnimationFrame(r));
const start = async () => { const D = document.documentElement, C = D.classList;
  if (renderer) try { await wet(); const seenM = new Set(), todo = []; scene.traverse(o => { if (o.material && !seenM.has(o.material)) { seenM.add(o.material); todo.push(o); } }); for (const o of todo) { renderer.compile(o, cam, scene); await rest(); } /* шейдеры по одному */ bakeSuds(); await rest(); await Promise.race([renderer.compileAsync ? renderer.compileAsync(scene, cam) : renderer.compile(scene, cam), wait(4000)]); for (let i = 0; i < 3; i++) { dirty = true; tick(await beat()); } dirty = true; } catch (e) { console.error(e); }
  try { delete sessionStorage.mantis; } catch (e) {}
  if (window.NJ && NJ.active() && !C.contains('fail')) { C.remove('wait'); metrics(); await NJ.ready(); }
  else { window.NJ && NJ.off(); if (!calm && !C.contains('fail')) { D.style.setProperty('--load', 1); await wait(980); await beat(); C.add('cut'); }
    C.remove('wait', 'fail'); await wait(calm ? 0 : 380); }
  t0 = await beat(); opened = true; frame(t0); window.MANTIS.ready = true; if (location.hash === '#order') openOrder();
  await wait(1000); C.remove('cut'); $('#ld')?.remove(); };
/* старый браузер без распаковки или без WebGL получает кадр вместо модели */
const flat = () => { renderer = null; document.documentElement.classList.add('nogl'); start(); };
if (renderer) unpack().catch(() => null).then(async geo => { if (!geo) return flat(); await rest(); await build(geo); size(); await rest(); paintSheet(); await rest(); dirty = true; start(); });
else start();
}
