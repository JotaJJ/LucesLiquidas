const PT=[1.2,.35,1.2,.1,.6,.15,9],UM={B:[1.2,.15,.06],N:[1.2,.15,.05],J:[1.2,.08,.05]};
// Oreja: el motor que escucha la música. Corre en su propio hilo de audio, así que el dibujo no lo retrasa.
// Cada 5 ms mira el espectro y saca: golpes (graves, medios y agudos, sabiendo si son percusión o nota), notas largas,
// tempo y próximo pulso, intensidad de la canción y voz.
class FFT{constructor(n){this.n=n;this.c=new Float32Array(n/2);this.s=new Float32Array(n/2);for(let i=0;i<n/2;i++){this.c[i]=Math.cos(2*Math.PI*i/n);this.s[i]=-Math.sin(2*Math.PI*i/n)}this.r=new Uint32Array(n);const b=Math.log2(n);for(let i=0;i<n;i++){let x=i,y=0;for(let j=0;j<b;j++){y=y<<1|x&1;x>>=1}this.r[i]=y}this.w=new Float32Array(n);let q=0;for(let i=0;i<n;i++)q+=this.w[i]=.5-.5*Math.cos(2*Math.PI*i/n);for(let i=0;i<n;i++)this.w[i]*=2/q;this.a=new Float32Array(n);this.b=new Float32Array(n);this.m=new Float32Array(n/2+1)}
 // magnitudes de las últimas n muestras de un búfer circular
 mide(x,fin){const{n,c,s,r,w,a,b,m}=this,k=x.length-1;for(let i=0;i<n;i++){const j=r[i];a[j]=x[fin-n+i&k]*w[i]}b.fill(0);for(let l=2;l<=n;l<<=1){const h=l>>1,t=n/l;for(let i=0;i<n;i+=l)for(let j=0,q=0;j<h;j++,q+=t){const u=i+j,v=u+h,x1=a[v]*c[q]-b[v]*s[q],y1=a[v]*s[q]+b[v]*c[q];a[v]=a[u]-x1;b[v]=b[u]-y1;a[u]+=x1;b[u]+=y1}}
  for(let i=0;i<=n/2;i++)m[i]=Math.hypot(a[i%n],b[i%n]);return m}}
// Detector de golpes de un canal: umbral que se adapta a lo reciente y disparo justo en la cima
class Golpe{constructor(gap,hz,[k1,k2,min]){this.g=gap*hz;this.k1=k1;this.k2=k2;this.min=min;this.rf=0;this.fz=0;this.n=Math.round(hz*1.1);this.h=new Float32Array(this.n);this.i=0;this.a=0;this.b=0;this.t=1e9;this.ref=min*3;this.dec=Math.exp(-1/(hz*7));this.last=0}
 paso(x,sen,fu){this.fz=Math.max(fu,this.fz*.72);this.rf*=this.dec;const{h,n}=this;let m=0,q=0;for(let i=0;i<n;i++){m+=h[i];q+=h[i]*h[i]}m/=n;const d=Math.sqrt(Math.max(0,q/n-m*m)),u=Math.max(this.min,m+d*this.k1)*sen+this.ref*this.k2*sen;h[this.i]=Math.min(x,u*2.5);this.i=(this.i+1)%n;this.t++;this.ref=Math.max(this.min*3,this.ref*this.dec);
  let r=0;const p=this.a;if(p>u&&p>=this.b&&p>x&&(this.t>this.g||this.t>this.g*.45&&p>this.last*1.7)){this.ref+=Math.max(0,p-this.ref)*.5;this.rf=Math.max(this.fz,this.rf);r=Math.max(.12,Math.min(1.1,(this.fz/(this.rf+1e-9))**.6));this.t=0;this.last=p}this.b=this.a;this.a=x;return r}}
// Nivel de una banda entre su mínimo y su máximo recientes, en decibelios
class Nivel{constructor(){this.lo=null;this.hi=0}
 paso(v,dt,suelo){if(this.lo===null){this.lo=v-6;this.hi=v}this.hi=v>this.hi?this.hi+(v-this.hi)*Math.min(1,dt*30):this.hi+(v-this.hi)*dt/9;this.lo=v<this.lo?this.lo+(v-this.lo)*Math.min(1,dt*10):this.lo+(v-this.lo)*dt/7;
  const s=this.hi-this.lo,viva=Math.max(0,Math.min(1,(this.hi-suelo)/8));return Math.max(0,Math.min(1,(v-this.lo-1)/Math.max(s-1,9)))*Math.max(0,Math.min(1,(s-2.5)/4))*viva}}
class Biq{constructor(t,f,sr){const w=2*Math.PI*f/sr,c=Math.cos(w),a=Math.sin(w)/1.414,k=1+a;if(t==='h'){this.b0=(1+c)/2/k;this.b1=-(1+c)/k}else{this.b0=(1-c)/2/k;this.b1=(1-c)/k}this.b2=this.b0;this.a1=-2*c/k;this.a2=(1-a)/k;this.x=this.y=this.u=this.v=0}
 p(x){const y=this.b0*x+this.b1*this.x+this.b2*this.u-this.a1*this.y-this.a2*this.v;this.u=this.x;this.x=x;this.v=this.y;this.y=y;return y}}
class Motor{constructor(sr){this.sr=sr;this.H=256;this.hz=sr/this.H;this.x=new Float32Array(8192);this.p=0;this.q=0;this.f1=new FFT(1024);this.f2=new FFT(4096);this.sen=1;
  // bandas logarítmicas para los golpes, tres por octava
  const b=[];for(let f=43;f<15000&&f<sr*.45;f*=2**(1/3))b.push([f,f*2**(1/3)]);const r=sr/1024;this.b=b.map(([a,z])=>[Math.max(1,Math.round(a/r)),Math.max(Math.round(a/r)+1,Math.round(z/r)),a]).filter((v,i,l)=>!i||v[0]>l[i-1][0]);
  const n=this.b.length;this.y=[0,1,2,3].map(()=>new Float32Array(n));this.en=[0,1,2,3].map(()=>new Float32Array(n));this.pk=new Float32Array(n).fill(1e-4);this.max=1e-3;this.k=0;
  this.g={B:new Golpe(.12,this.hz,UM.B),N:new Golpe(.085,this.hz,UM.N),J:new Golpe(.06,this.hz,UM.J)};this.niv=[0,1,2].map(()=>new Nivel());this.nv=[0,1,2].map(()=>new Float32Array(24));this.fn=Array.from({length:16},()=>new Nivel());this.F=new Float32Array(16);this.nota=[0,0,0];this.lv=[0,0,0];this.ev=[];this.E=0;this.pend=[];
  // pulso
  this.D=2;this.oz=this.hz/2;this.NO=Math.round(this.oz*10);this.o=new Float32Array(this.NO);this.C=new Float32Array(this.NO);this.om=0;this.of=0;this.oc=0;this.bpm=0;this.conf=0;this.tau=this.oz*.5;this.sig=1e9;this.sh=0;this.vt=new Map();this.tt=0;
  // intensidad
  this.ld=-90;this.lc=-90;this.ll=-90;this.lmax=-60;this.lmin=-70;this.I=.6;this.tD=0;
  // voz
  this.vh=new Biq('h',170,sr);this.vl=new Biq('l',1100,sr);this.vl2=new Biq('l',1500,sr);this.vd=Math.max(1,Math.round(sr/8000));this.vx=new Float32Array(1024);this.vp=0;this.vc=0;this.me=0;this.se=0;this.vn=new Nivel();this.VZ=0;this.VF=.5;this.pu=0;this.vo=0}
 push(L,Rr,n){for(let i=0;i<n;i++){const l=L[i],r=Rr?Rr[i]:l,m=(l+r)*.5;this.x[this.p&8191]=m;this.p++;const v=this.vl2.p(this.vl.p(this.vh.p(m)));if(++this.vc>=this.vd){this.vc=0;this.vx[this.vp&1023]=v;this.vp++}if(Rr){const s=(l-r)*.5;this.me+=m*m;this.se+=s*s;this.es=1}if(++this.q>=this.H){this.q=0;this.paso()}}}
 paso(){const dt=1/this.hz,t=this.p/this.sr,m=this.f1.mide(this.x,this.p),B=this.b,n=B.length,cur=this.y[this.k&3],ant=this.y[this.k+1&3],an2=this.y[this.k+2&3],ec=this.en[this.k&3],ea=this.en[this.k+1&3];this.k++;let zb=0,zm=0,zh=0;
  // energía por banda, comprimida respecto a lo que esa banda suele dar (y nunca por debajo de -50 dB de la más fuerte)
  this.max=Math.max(1e-5,this.max*Math.exp(-dt/12));let tot=0;for(let i=0;i<n;i++){let e=0;for(let j=B[i][0];j<B[i][1];j++)e+=m[j]*m[j];e=Math.sqrt(e);tot+=e*e;if(e>this.max)this.max=e;this.pk[i]=Math.max(e,this.pk[i]*Math.exp(-dt/6),this.max*(B[i][2]>5000?.0035:.012),2e-5);{const f=B[i][2],q=Math.max(0,e-ea[i]);if(f<115)zb+=q;else if(f>=200&&f<3200)zm+=q;else if(f>=6000)zh+=q;ec[i]=e}cur[i]=Math.log1p(14*e/this.pk[i])*.37}
  // subida del espectro contra hace 10-15 ms; mirar también las bandas vecinas evita que un vibrato parezca un golpe
  let fb=0,fl=0,fm=0,fh=0,nb=0,nl=0,nm=0,nh=0,anc=0,na=0;for(let i=0;i<n;i++){const o=Math.max(ant[i],an2[i],i?ant[i-1]:0,i<n-1?ant[i+1]:0),d=Math.max(0,cur[i]-o),d0=Math.max(0,cur[i]-ant[i]),f=B[i][2];
   if(f<115){fb+=d0;nb++}else if(f<260){fl+=d0;nl++}if(f>=260&&f<3200){fm+=d;nm++}if(f>=6000){fh+=d;nh++}if(f>=1200){anc+=d;na++}}
  fb/=nb;fl/=nl;fm/=nm;fh/=nh;anc/=na;const seco=Math.min(1,anc*3.2);
  const vivo=this.E>.04?1:0,sen=this.sen,kb=this.g.B.paso(fb*.8+fl*.2,sen,zb),kn=this.g.N.paso(fm*.62+fl*.13+anc*.25,sen,zm),kj=this.g.J.paso(Math.max(0,fh*1.1-fm*.25),sen,zh);
  // percusión: el golpe sacude también la zona alta. Se guarda el máximo cercano porque la cima no llega a la vez en todas
  this.sc=Math.max(seco,(this.sc||0)*.86);if(vivo){if(kb)this.ev.push(['B',kb,this.sc,t]);if(kn)this.ev.push(['N',kn*(.72+.28*Math.min(1,this.sc*1.3)),this.sc,t]);if(kj)this.ev.push(['J',kj,this.sc,t])}
  // pulso: se acumula lo que cambia, dando peso a los graves
  this.om=Math.max(this.om,fb*1.25+fl*.5+fm*.8+fh*.35);if(this.k%2===0){this.pulso(this.om,t);this.om=0}
  if(this.k%2===0)this.lento(dt*2,tot);if(this.k%4===0)this.canto(dt*4)}
 // Notas largas, espectro e intensidad: no necesitan tanta prisa, sí más finura en los graves
 lento(dt,tot){const m=this.f2.mide(this.x,this.p),r=this.sr/4096,en=(a,z)=>{let e=0;for(let i=Math.max(1,Math.round(a/r));i<z/r;i++)e+=m[i]*m[i];return 10*Math.log10(e+1e-11)},L=[en(40,220),en(220,2600)-0,en(4200,13000)],top=Math.max(this.niv[0].hi,this.niv[1].hi);
  for(let i=0;i<3;i++){const su=Math.max(-78,top-[34,34,52][i]),v=this.niv[i].paso(L[i],dt,su),h=this.nv[i];this.lv[i]=v;h.copyWithin(1,0);h[0]=v;let s=9;for(let j=0;j<11;j++)s=Math.min(s,h[j]);const q=.75*s+.25*v*Math.min(1,s*3);this.nota[i]+=(q-this.nota[i])*(1-Math.exp(-dt*(q>this.nota[i]?16:7)))}
  for(let i=0;i<16;i++){const v=this.fn[i].paso(en(45*1.42**i,45*1.42**(i+1)),dt,Math.max(-85,top-40));this.F[i]+=(v-this.F[i])*(1-Math.exp(-dt*(v>this.F[i]?45:9)))}
  const l=10*Math.log10(tot+1e-11);this.E+=((l>-72&&(this.niv.some(q=>q.hi-q.lo>4)||l>-50)?1:0)-this.E)*Math.min(1,dt*2.5);
  if(l>-72){const s=(k,T)=>this[k]+=(l-this[k])*Math.min(1,dt/T);if(this.ld<-85)this.ld=this.lc=this.ll=l;s('ld',.35);s('lc',1.6);s('ll',9);this.lmax=Math.max(this.lc,this.lmax+(this.lc-this.lmax)*dt/45);this.lmin=Math.min(this.lc,this.lmin+(this.lc-this.lmin)*dt/45);if(this.lmin<this.lmax-24)this.lmin=this.lmax-24}
  const w=Math.max(6,this.lmax-this.lmin),I=Math.max(0,Math.min(1,(this.lc-this.lmax+w)/w));this.I+=((w<6.5?.75:I)-this.I)*Math.min(1,dt*1.5);
  // estallido: vuelve la fuerza después de un pasaje más flojo
  this.tD+=dt;if(this.ld-this.ll>4.5&&this.tD>8&&this.ld>this.lmax-3){this.tD=0;this.ev.push(['D',1,1,this.p/this.sr])}}
 // Tempo por autocorrelación y pulso por puntuación acumulada (programación dinámica): cada pulso hereda la confianza del anterior
 pulso(x,t){const{o,C,NO}=this;this.of+=(x-this.of)*.012;const v=Math.max(0,x-this.of);o.copyWithin(0,1);o[NO-1]=v;C.copyWithin(0,1);const T=this.tau;let b=0;for(let d=Math.round(T*.5);d<=T*2;d++){const w=Math.log(d/T)*PT[6];const s=C[NO-1-d]*Math.exp(-.5*w*w);if(s>b)b=s}C[NO-1]=PT[5]*v+(1-PT[5])*b;this.oc++;this.sig--;this.sh++;
  if(this.oc%Math.round(this.oz*.25)===0&&this.oc>this.oz*2.5)this.tempo();
  // a mitad de camino entre dos pulsos se decide cuándo caerá el siguiente
  if(this.sig>1e8&&this.sh>=T*.5){let bs=-1,bi=T*.5;const F=Math.round(T),X=new Float32Array(F+1);for(let i=1;i<=F;i++){let z=0;for(let d=Math.round(T*.5);d<=T*2;d++){const j=i-d,q=j>0?X[j]:C[NO-1+j]||0,w=Math.log(d/T)*PT[6],s=q*Math.exp(-.5*w*w);if(s>z)z=s}X[i]=(1-PT[5])*z;const g=(i-T*.5)/(T*.25),s=X[i]*Math.exp(-.5*g*g);if(s>bs){bs=s;bi=i}}this.sig=bi;this.avisa=t+bi/this.oz}
  if(this.sig<=0){this.sh=0;this.sig=1e9;this.ev.push(['P',this.conf,1,t])}}
 tempo(){const{o,NO}=this,n=Math.min(NO,this.oc),i0=NO-n;let m=0;for(let i=i0;i<NO;i++)m+=o[i];m/=n;const y=new Float32Array(n),K=[.06,.24,.4,.24,.06];let z=1e-9;for(let i=0;i<n;i++){let q=0;for(let j=-2;j<3;j++)q+=K[j+2]*(o[Math.max(i0,Math.min(NO-1,i0+i+j))]-m);y[i]=q;z+=q*q}const M=Math.min(n-2|0,Math.round(this.oz*4.2)),A=new Float32Array(M+2);for(let l=1;l<=M;l++){let s=0;for(let i=l;i<n;i++)s+=y[i]*y[i-l];A[l]=s/z*n/(n-l*.6)}
  const at=l=>{if(l>=M)return 0;const i=l|0,f=l-i;return A[i]*(1-f)+A[i+1]*f},R=[];let sum=0,best=null;for(let b=58;b<=196;b*=1.012){const l=60*this.oz/b;let s=0,w=0;for(let k=1;k<=4;k++)if(k*l<M){const q=[0,1,PT[0],PT[1],PT[2]][k];s+=q*Math.max(at(k*l),at(k*l-1),at(k*l+1));w+=q}s=s/w-PT[3]*Math.max(0,at(l*1.5));const k=Math.round(Math.log(b/58)/Math.log(1.012)),pr=Math.exp(-.5*(Math.log2(b/118)/PT[4])**2),ob=Math.max(0,s)*pr;
   // memoria: el tempo cambia despacio, así que cada candidato conserva lo que ya había reunido
   const a=Math.max(this.vt.get(k)||0,(this.vt.get(k-1)||0)*.9,(this.vt.get(k+1)||0)*.9),v=a*.86+ob*.14;R.push([k,v,b,s]);if(!best||v>best[1])best=[k,v,b,s]}
  this.vt=new Map(R.map(r=>[r[0],r[1]]));if(best[1]>1e-4){const i=R.indexOf(R.find(r=>r[0]===best[0])),a=R[i-1]?.[1]??best[1],c=R[i+1]?.[1]??best[1],d=(a-c)/(2*(a-2*best[1]+c)||1),b=58*1.012**(best[0]+Math.max(-.5,Math.min(.5,isFinite(d)?d:0)));this.bpm=b;this.tau=60*this.oz/b;this.conf+=(Math.max(0,Math.min(1,(best[3]-.08)*2.6))-this.conf)*.3}else this.conf*=.8}
 // Voz: melodía afinada en la zona del canto, y en el centro si el sonido es estéreo
 canto(dt){const x=this.vx,n=342,p=this.vp,fs=this.sr/this.vd,g=i=>x[p-n+i&1023];const y=this._y||(this._y=new Float32Array(n));let e=0;for(let i=0;i<n;i++){y[i]=g(i);e+=y[i]*y[i]}let br=0,bl=0;const l0=Math.floor(fs/850),l1=Math.ceil(fs/115),c=this._c||(this._c=new Float32Array(l1+3));if(e>1e-7)for(let l=l0-1;l<=l1+1;l++){let a=0,b=0,d=0;for(let i=0;i<n-l;i++){a+=y[i]*y[i+l];b+=y[i]*y[i];d+=y[i+l]*y[i+l]}c[l]=a/Math.sqrt(b*d+1e-14)}else c.fill(0);
  for(let l=l0;l<=l1;l++)if(c[l]>c[l-1]&&c[l]>=c[l+1]&&c[l]>br+.04){br=c[l];bl=l}const db=10*Math.log10(e/n+1e-11),nv=this.vn.paso(db,dt,-80);let cen=1;if(this.es){const q=10*Math.log10((this.me+1e-9)/(this.se+1e-9));this.cq=(this.cq??q)+(q-(this.cq??q))*Math.min(1,dt*6);if(this.se>1e-7)cen=.3+.7*Math.max(0,Math.min(1,(this.cq-1)/9));this.me=this.se=0}
  const per=Math.max(0,Math.min(1,(br-.5)/.3)),v=Math.min(1,(.3+.8*nv)*per*per*(3-2*per)*cen*Math.min(1,this.E*2));this.pu+=(per-this.pu)*Math.min(1,dt*9);const q=v*Math.min(1,this.pu*1.5);this.VZ+=(q-this.VZ)*(1-Math.exp(-dt*(q>this.VZ?11:3.2)));if(bl&&per>.3){const f=Math.max(0,Math.min(1,Math.log2(fs/bl/115)/2.8));this.VF+=(f-this.VF)*Math.min(1,dt*9)}
  if(this.VZ>.3&&!this.vo){this.vo=1;this.ev.push(['Z',this.VZ,1,this.p/this.sr])}else if(this.VZ<.14)this.vo=0}
 lee(){const e=this.ev;this.ev=[];return{ev:e,n:[...this.nota],lv:[...this.lv],F:Array.from(this.F),E:this.E,I:this.I,VZ:this.VZ,VF:this.VF,bpm:this.bpm,conf:this.conf,sig:this.avisa||0,t:this.p/this.sr}}}
if(typeof registerProcessor==='function')registerProcessor('oreja',class extends AudioWorkletProcessor{constructor(){super();this.m=new Motor(sampleRate);this.c=0;this.port.onmessage=e=>{if(typeof e.data.sen==='number')this.m.sen=e.data.sen}}
 process(i){const a=i[0];if(a&&a[0])this.m.push(a[0],a[1],a[0].length);if(++this.c>=4){this.c=0;const l=this.m.lee();l.ct=currentTime;this.port.postMessage(l)}return true}});
if(typeof window!=='undefined')window.Oreja=Motor;
if(typeof module!=='undefined')module.exports={Motor,PT,UM};
