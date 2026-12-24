/* Шаветка собирается из сплатов: мягкие эллипсы посеяны по её поверхности,
   в начале они висят облаком, потом встают на места, и поверх проступает точная модель. */
window.createDust = (T, kit, N) => {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const tri = []; let area = 0; { const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(); for (const k in kit) for (const [g, m] of kit[k]) { const P = g.attributes.position, I = g.index; for (let i = 0; i < I.count; i += 3) { const q = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; a.fromBufferAttribute(P, q[0]); b.fromBufferAttribute(P, q[1]); c.fromBufferAttribute(P, q[2]); area += b.sub(a).cross(c.sub(a)).length() / 2; tri.push([area, g, q, m, k === 'Blade' ? 1 : 0]); } } }
  const S = { tPos: 3, tNrm: 3, tCol: 3, iRnd: 4 }, F = {}; for (const k in S) F[k] = new Float32Array(N * S[k]);
  for (let i = 0; i < N; i++) { const r = rnd() * area; let lo = 0, hi = tri.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (tri[m][0] < r) lo = m + 1; else hi = m; } const [, g, q, m, bl] = tri[lo]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const f = (A, j) => A.getComponent(q[0], j) * (1 - u - v) + A.getComponent(q[1], j) * u + A.getComponent(q[2], j) * v;
    for (let j = 0; j < 3; j++) { F.tPos[i * 3 + j] = f(g.attributes.position, j); F.tNrm[i * 3 + j] = f(g.attributes.normal, j); } F.tCol.set([m.color.r, m.color.g, m.color.b], i * 3); F.iRnd.set([rnd(), rnd(), rnd(), bl], i * 4); }
  const geo = new T.InstancedBufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = N; for (const k in S) geo.setAttribute(k, new T.InstancedBufferAttribute(F[k], S[k]));
  const uni = { R: { value: [new T.Matrix4(), new T.Matrix4()] }, k: { value: 0 }, thin: { value: 1 }, unit: { value: 1 } };
  const mat = new T.ShaderMaterial({ uniforms: uni, side: 2, toneMapped: false, vertexShader: `uniform mat4 R[2];uniform float k,thin,unit;attribute vec3 tPos,tNrm,tCol;attribute vec4 iRnd;varying vec2 q;varying vec3 vC;varying float vS;
void main(){q=position.xy*1.75;int r=int(iRnd.w+.5);float t=clamp(k*1.7-iRnd.x*.35-length(tPos.xy)*.0026,0.,1.);t=1.-pow(1.-t,3.4);float o=1.-t;
 vec3 c=R[0][3].xyz,p=(R[r]*vec4(tPos,1.)).xyz-c,rd=iRnd.xyz*2.-1.;float an=o*(2.4+iRnd.y*1.6);p=vec3(p.x*cos(an)-p.y*sin(an),p.x*sin(an)+p.y*cos(an),p.z)*(1.+o*.7)+rd*o*vec3(34.,26.,46.)+c;
 vec3 n=normalize(mat3(R[r])*tNrm),V=normalize(cameraPosition-p);n=normalize(mix(n,V,o*.8));vec3 u=normalize(cross(n,vec3(.13,.98,.1))),w=cross(n,u);
 float s=unit*(.75+iRnd.z*.6)*thin*mix(1.,.6,o);p+=u*position.x*s*1.3+w*position.y*s;vec3 L=normalize(vec3(-.55,.75,.6));
 vC=tCol*(.2+1.1*pow(clamp(dot(n,L)*.6+.4,0.,1.),1.6))+vec3(.9,1.,.75)*pow(max(dot(n,normalize(L+V)),0.),30.)*.12;vS=iRnd.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 q;varying vec3 vC;varying float vS;void main(){float a=exp(-dot(q,q)*1.35),h=fract(52.9829189*fract(dot(gl_FragCoord.xy+vS*61.,vec2(.06711056,.00583715))));if(a<.1+h*.62)discard;gl_FragColor=vec4(pow(vC,vec3(.4545)),1.);}` });
  const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; return { mesh, uni };
};
