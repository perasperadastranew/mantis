// упрощение сетки: node tools/simplify-model.mjs <полный model.js> <новый model.js> [ошибка, мм]. Нужен npm i meshoptimizer
import fs from 'fs'; import zlib from 'zlib'; import { MeshoptSimplifier as S } from 'meshoptimizer'; await S.ready;
const src=fs.readFileSync(process.argv[2],'utf8'); const w={}; new Function('window',src.replace(/^\s*MANTIS/gm,'window.MANTIS'))(w);
const bin=zlib.gunzipSync(Buffer.from(w.MANTIS_BIN,'base64')); let o=0;
const nums=(n,k,K)=>{const out=new K(n*k);for(let c=0;c<k;c++){let v=0;for(let i=0;i<n;i++){const j=o+c*n+i,q=bin[j]|bin[j+n*k]<<8;v+=q&1?-(q+1)/2:q/2;out[i*k+c]=v}}o+=n*k*2;return out};
const parts=w.MANTIS_GEO.map(([part,m,n,x])=>{const pos=nums(n,3,Float32Array),nor=nums(n,3,Int16Array);const ao=bin.subarray(o,o+n);o+=n;return{part,m,n,pos,nor,ao,ix:Uint32Array.from(nums(x,1,Uint16Array))}});
const E=+process.argv[4]||.01, NW=.5, AW=.3; let T0=0,T1=0; const out=[];
for(const p of parts){const P=Float32Array.from(p.pos,v=>v/200),A=new Float32Array(p.n*4);for(let i=0;i<p.n;i++){const l=Math.hypot(p.nor[i*3],p.nor[i*3+1],p.nor[i*3+2])||1;for(let k=0;k<3;k++)A[i*4+k]=p.nor[i*3+k]/l;A[i*4+3]=p.ao[i]/255}
 const sc=S.getScale(P,3); const keep=/Nickel/.test(p.m); /* кольца видны крупно, их не трогаем */ const [ix,err]=keep?[p.ix,0]:S.simplifyWithAttributes(p.ix,P,3,A,4,[NW,NW,NW,AW],null,Math.floor(p.ix.length*.03/3)*3,E/sc,[]);
 T0+=p.ix.length/3;T1+=ix.length/3; const map=new Int32Array(p.n).fill(-1);let c=0;const I=new Uint16Array(ix.length);for(let i=0;i<ix.length;i++){const v=ix[i];if(map[v]<0)map[v]=c++;I[i]=map[v]}
 const pos=new Array(c*3),nor=new Array(c*3),ao=new Array(c);for(let v=0;v<p.n;v++){const q=map[v];if(q<0)continue;for(let k=0;k<3;k++){pos[q*3+k]=p.pos[v*3+k];nor[q*3+k]=p.nor[v*3+k]}ao[q]=p.ao[v]} out.push({part:p.part,m:p.m,n:c,x:I.length,pos,nor,ao,ix:[...I]}); console.log(p.part,p.m,p.ix.length/3,'→',ix.length/3,'верш',p.n,'→',c,'ошибка мм',(err*sc).toFixed(3))}
console.log('всего',T0,'→',T1);
const buf=[];const put=(a,n,k)=>{const lo=[],hi=[];for(let c=0;c<k;c++){let prev=0;for(let i=0;i<n;i++){const d=a[i*k+c]-prev;prev=a[i*k+c];const q=(d<0?-d*2-1:d*2)&65535;lo.push(q&255);hi.push(q>>8)}}buf.push(Buffer.from(lo),Buffer.from(hi))};
for(const p of out){put(p.pos,p.n,3);put(p.nor,p.n,3);buf.push(Buffer.from(p.ao));put(p.ix,p.x,1)}
const z=zlib.gzipSync(Buffer.concat(buf),{level:9}); fs.writeFileSync(process.argv[3],src.slice(0,src.indexOf('MANTIS_GEO')).replace(/window\.$/,'')+'window.MANTIS_GEO='+JSON.stringify(out.map(p=>[p.part,p.m,p.n,p.x]))+';\nwindow.MANTIS_BIN="'+z.toString('base64')+'";\n'); console.log('файл',fs.statSync(process.argv[3]).size);
