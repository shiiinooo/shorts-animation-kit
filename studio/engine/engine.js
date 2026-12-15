// Engine: runtime helpers, builders, camera, host character, captions, frame loop. Episodes call these from EPISODE.setup().
const INK='#18181c', INDIGO='#2A13B5', ORANGE='#F28C18', RED='#D9363E', GREEN='#1FA855', ACCENT='#FF6B2C', LIME='#C9F04E', CREAM='#EFE6D2';
const G={violet:'linear-gradient(150deg,#D7A6FF,#8B4CF0 45%,#5A1FC2)', indigo:'linear-gradient(150deg,#7C6CFF,#3B22D6 45%,#220E96)',
  orange:'linear-gradient(150deg,#FFD08A,#F98A1E 50%,#D9630A)', teal:'linear-gradient(150deg,#8BF3E2,#16B3A0 50%,#0A7F72)',
  accent:'linear-gradient(150deg,#FFB27A,#FF6B2C 50%,#D9480F)', lime:'linear-gradient(150deg,#F2FFC0,#C9F04E 50%,#86B21C)',
  steel:'linear-gradient(150deg,#C9CCD3,#8E929C 50%,#5E626C)'};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), lerp=(a,b,t)=>a+(b-a)*t;
const eo=t=>1-Math.pow(1-clamp(t),3), ei=t=>Math.pow(clamp(t),3); // entrances ease out, exits ease in
const eio=t=>{t=clamp(t);return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2};
const bo=t=>{t=clamp(t);const c1=1.6,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)};
const P=(t,a,d)=>clamp((t-a)/d);
const S=document.getElementById('stage'), UI=document.getElementById('ui'), BG=document.getElementById('bg'); const items=[];
// stage size: portrait 1080x1920 by default; an episode opts into another frame with EPISODE.stage = {w: 1920, h: 1080} (landscape long-form)
const STW=(typeof EPISODE!=='undefined'&&EPISODE.stage&&EPISODE.stage.w)||1080, STH=(typeof EPISODE!=='undefined'&&EPISODE.stage&&EPISODE.stage.h)||1920, STX=STW/1080, STY=STH/1920;
if(STW!==1080||STH!==1920)for(const el of [document.documentElement,document.body,S,UI]){el.style.width=STW+'px';el.style.height=STH+'px'}
function mk(html,cls='abs',parent=S){const d=document.createElement('div');d.className=cls;d.innerHTML=html;parent.appendChild(d);return d}
function pos(el,x,y){el.style.left=x+'px';el.style.top=y+'px'}
function show(el,on){el.style.display=on?'block':'none';return on}
// sound cue from anywhere in setup(): sfx('pop', 3.2, .3, 900)
// BANNED sounds are dropped project-wide (user, 2026-11-12: "i dont like this sfx, remove it from the whole project" = the dive 'shrink')
const SFX_BANNED=new Set(['shrink']);
function sfx(type,t,g=.3,p){if(SFX_BANNED.has(type))return;(EPISODE.sfx=EPISODE.sfx||[]).push(p===undefined?[type,+t.toFixed(3),g]:[type,+t.toFixed(3),g,p])}
// automatic sounds added by builders (every visual event gets one). Turn off with EPISODE.autoSfx=false.
function asfx(type,t,g,p){if(EPISODE.autoSfx!==false&&t>=0)sfx(type,t,g,p)}
let _popN=0;

// ---------- icons ----------
const sv=(p)=>`<svg viewBox="0 0 100 100" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const IC={
 person:sv('<circle cx="50" cy="33" r="15"/><path d="M20 84 Q50 46 80 84"/>'),
 waiter:sv('<circle cx="50" cy="31" r="14"/><path d="M20 84 Q50 46 80 84"/><path d="M38 60 L50 66 L62 60 L62 72 L50 66 L38 72Z" fill="#fff" stroke-width="3"/>'),
 pot:sv('<rect x="20" y="48" width="60" height="32" rx="9"/><path d="M10 48H90"/><path d="M38 36q7-8 0-16M62 36q7-8 0-16"/>'),
 phone:sv('<rect x="30" y="12" width="40" height="76" rx="10"/><path d="M45 77H55"/>'),
 braces:sv('<path d="M40 18Q27 18 29 33Q31 48 20 50Q31 52 29 67Q27 82 40 82"/><path d="M60 18Q73 18 71 33Q69 48 80 50Q69 52 71 67Q73 82 60 82"/>'),
 server:sv('<rect x="18" y="14" width="64" height="20" rx="6"/><rect x="18" y="40" width="64" height="20" rx="6"/><rect x="18" y="66" width="64" height="20" rx="6"/><circle cx="70" cy="24" r="2" fill="#fff"/><circle cx="70" cy="50" r="2" fill="#fff"/><circle cx="70" cy="76" r="2" fill="#fff"/>'),
 pin:sv('<path d="M50 88Q24 58 24 40A26 26 0 0 1 76 40Q76 58 50 88Z"/><circle cx="50" cy="40" r="9"/>'),
 card:sv('<rect x="14" y="26" width="72" height="50" rx="8"/><path d="M14 42H86M26 62H44"/>'),
 chat:sv('<path d="M18 24H82V66H44L28 80V66H18Z"/>'),
 wifi:sv('<path d="M14 40Q50 8 86 40"/><path d="M27 54Q50 32 73 54"/><path d="M40 68Q50 59 60 68"/><circle cx="50" cy="80" r="3" fill="#fff"/>'),
 bolt:sv('<path d="M56 10L24 56H48L42 90L76 42H52Z" fill="#fff" stroke-width="5"/>'),
 lock:sv('<rect x="22" y="44" width="56" height="42" rx="9"/><path d="M34 44V32A16 16 0 0 1 66 32V44"/>'),
 bank:sv('<path d="M14 38L50 16L86 38Z"/><path d="M24 44V74M42 44V74M58 44V74M76 44V74M14 82H86"/>'),
 battery:sv('<rect x="16" y="30" width="62" height="40" rx="8"/><path d="M84 42V58"/><path d="M28 50H50" stroke-width="10"/>'),
 globe:sv('<circle cx="50" cy="50" r="34"/><ellipse cx="50" cy="50" rx="15" ry="34"/><path d="M16 50H84M22 32H78M22 68H78"/>'),
 cloud:sv('<path d="M30 74H72A16 16 0 0 0 72 42A22 22 0 0 0 30 40A17 17 0 0 0 30 74Z"/>'),
 key:sv('<circle cx="32" cy="50" r="16"/><path d="M48 50H86M74 50V64M84 50V60"/>'),
 envelope:sv('<rect x="14" y="26" width="72" height="50" rx="8"/><path d="M16 30L50 56L84 30"/>'),
 speaker:sv('<path d="M18 40H32L52 22V78L32 60H18Z"/><path d="M66 36Q76 50 66 64M76 26Q92 50 76 74"/>'),
 bell:sv('<path d="M26 70V46A24 24 0 0 1 74 46V70L82 78H18Z"/><path d="M42 86Q50 94 58 86"/>'),
 gear:sv('<circle cx="50" cy="50" r="14"/><path d="M50 12V24M50 76V88M12 50H24M76 50H88M23 23L31 31M69 69L77 77M77 23L69 31M31 69L23 77"/>'),
 shield:sv('<path d="M50 12L82 24V48Q82 74 50 88Q18 74 18 48V24Z"/><path d="M36 50L46 60L64 40"/>'),
 search:sv('<circle cx="44" cy="44" r="24"/><path d="M62 62L84 84"/>'),
 radar:sv('<circle cx="50" cy="50" r="34"/><circle cx="50" cy="50" r="16"/><path d="M50 50L76 26"/>'),
 signal:sv('<path d="M22 82V68M40 82V54M58 82V38M76 82V20" stroke-width="11"/>'),
 laptop:sv('<rect x="22" y="20" width="56" height="40" rx="6"/><path d="M10 76H90L82 64H18Z"/>'),
 plane:sv('<path d="M50 12Q56 12 56 26V42L86 58V66L56 58V76L66 84V90L50 86L34 90V84L44 76V58L14 66V58L44 42V26Q44 12 50 12Z" fill="#fff" stroke-width="3"/>'),
 shoe:sv('<path d="M12 74V40Q12 33 20 35Q30 40 40 38L47 30Q53 26 59 32L66 44Q76 56 90 58Q97 61 95 69L93 74Z"/><path d="M8 84H96"/><path d="M45 42L53 46M51 35L59 39"/>'),
 racket:sv('<g transform="rotate(32 50 50)"><ellipse cx="50" cy="34" rx="22" ry="27"/><path d="M42 14V54M58 14V54M31 28H69M31 42H69" stroke-width="4"/><path d="M50 61V94" stroke-width="11"/></g>'),
 check:'<svg viewBox="0 0 100 100" width="46" height="46" style="vertical-align:-4px;margin-right:12px"><circle cx="50" cy="50" r="46" fill="#1FA855"/><path d="M30 52L45 66L71 36" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 // 006: generic line icons (no product logos)
 calendar:sv('<rect x="16" y="22" width="68" height="62" rx="9"/><path d="M16 40H84M34 14V28M66 14V28"/><circle cx="34" cy="56" r="3" fill="#fff"/><circle cx="50" cy="56" r="3" fill="#fff"/><circle cx="66" cy="56" r="3" fill="#fff"/><circle cx="34" cy="71" r="3" fill="#fff"/><circle cx="50" cy="71" r="3" fill="#fff"/><circle cx="66" cy="71" r="3" fill="#fff"/>'),
 contact:sv('<rect x="12" y="22" width="76" height="56" rx="9"/><circle cx="36" cy="44" r="9"/><path d="M22 66Q36 52 50 66M58 42H76M58 56H72"/>'),
 folder:sv('<path d="M12 30Q12 22 20 22H40L48 32H80Q88 32 88 40V74Q88 82 80 82H20Q12 82 12 74Z"/>'),
 bookmark:sv('<path d="M28 12H72V88L50 70L28 88Z"/>'),
 moon:sv('<path d="M62 14A36 36 0 1 0 86 62A28 28 0 1 1 62 14Z"/>'),
 // 027: car seat (side view: headrest, backrest, cushion) and an air horn with two sound arcs
 seat:sv('<rect x="30" y="8" width="24" height="16" rx="7"/><path d="M34 28L28 70Q27 76 33 76H44L50 30Q51 26 46 26H38Q34 26 34 28Z"/><path d="M33 76H80Q86 76 86 70Q86 62 78 62H44"/><path d="M50 76V90M38 90H66"/>'),
 horn:sv('<circle cx="22" cy="54" r="12"/><path d="M34 54H44L74 32V76L44 56"/><path d="M84 40Q90 54 84 68M92 30Q102 54 92 78" stroke-width="7"/>'),
 renew:sv('<path d="M78 48A28 28 0 1 1 66 26"/><path d="M58 12L70 26L54 34"/>'),
 scissors:sv('<circle cx="28" cy="72" r="12"/><circle cx="72" cy="72" r="12"/><path d="M36 63L74 14M64 63L26 14"/>'),
 // 010: two rounded chain links at 45 deg (tied to, linked)
 link:sv('<g transform="rotate(-45 50 50)"><rect x="6" y="36" width="50" height="28" rx="14"/><rect x="44" y="36" width="50" height="28" rx="14"/></g>'),
 coins:sv('<ellipse cx="50" cy="26" rx="30" ry="11"/><path d="M20 26V44C20 50 33 55 50 55C67 55 80 50 80 44V26"/><path d="M20 44V62C20 68 33 73 50 73C67 73 80 68 80 62V44"/><path d="M20 62V76C20 82 33 87 50 87C67 87 80 82 80 76V62"/>'),
 // 014: no-electronics icons (sensor = dot with two arcs, cpu = chip with pins, wire = cable with a two-prong plug)
 sensor:sv('<circle cx="50" cy="62" r="7" fill="#fff"/><path d="M34 48A22 22 0 0 1 66 48"/><path d="M22 36A38 38 0 0 1 78 36"/>'),
 cpu:sv('<rect x="28" y="28" width="44" height="44" rx="6"/><rect x="41" y="41" width="18" height="18" rx="2" stroke-width="5"/><path d="M40 28V16M60 28V16M40 84V72M60 84V72M28 40H16M28 60H16M84 40H72M84 60H72" stroke-width="6"/>'),
 wire:sv('<path d="M12 70Q30 40 52 56T70 48"/><rect x="66" y="34" width="18" height="28" rx="4"/><path d="M84 41H92M84 55H92" stroke-width="6"/>'),
 // 015: tv (flat screen on a stand), webcam (lens on a little stand), satellite (body + 2 panels + signal arcs), barcode (bars)
 tv:sv('<rect x="12" y="18" width="76" height="50" rx="6"/><path d="M36 84H64M50 68V84"/>'),
 webcam:sv('<circle cx="50" cy="40" r="26"/><circle cx="50" cy="40" r="9" fill="#fff"/><path d="M50 66V78M30 86Q50 76 70 86"/>'),
 satellite:sv('<g transform="rotate(-35 50 46)"><rect x="40" y="32" width="20" height="28" rx="3"/><rect x="6" y="36" width="26" height="20" rx="2"/><rect x="68" y="36" width="26" height="20" rx="2"/><path d="M32 46H40M60 46H68M19 36V56M81 36V56" stroke-width="5"/></g><path d="M58 74Q66 78 68 88M68 66Q80 72 82 86" stroke-width="6"/>'),
 barcode:sv('<path d="M16 20V80M84 20V80" stroke-width="9"/><path d="M30 20V80M60 20V80" stroke-width="5"/><path d="M44 20V80M72 20V80" stroke-width="10"/>'),
};
// same icon with an ink stroke, for light chips (G.lime, white tiles): icInk(IC.key)
const icInk=ic=>ic.replace('stroke="#fff"','stroke="#18181c"');
let _starN=0;const starSVG=()=>STAR.replace(/\bsg\b/g,'sg'+(++_starN));
const STAR=`<svg viewBox="0 0 100 100" width="100%" height="100%"><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E487F5"/><stop offset=".55" stop-color="#9A47C9"/><stop offset="1" stop-color="#4A1F6E"/></linearGradient></defs><path d="M50 0C54 36 64 46 100 50C64 54 54 64 50 100C46 64 36 54 0 50C36 46 46 36 50 0Z" fill="url(#sg)"/></svg>`;

// ---------- camera ----------
// camKey(t, zoom, focusX, focusY, dur): glide the camera so (focusX,focusY) sits mid-frame. punch/shake/whip/dive are one-shot moves.
const CAM={keys:[],punches:[],shakes:[],whips:[],dives:[],rots:[]};
function camKey(t,z,fx=STW/2,fy=STH/2,d=.6){CAM.keys.push([t,z,fx,fy,d])}
// stage swing: glide the whole stage (world + the host, not the captions/UI) to `deg` around screen point (px,py). camRot(t, 0) = level.
function camRot(t,deg,d=.35,px=-300,py=800){CAM.rots.push([t,deg,d,px,py])}
function rotAt(t){let a=0,px=-300,py=800;for(const [kt,kd,du,kx,ky] of CAM.rots){if(t<kt)continue;const p=eio((t-kt)/du);a=lerp(a,kd,p);px=kx;py=ky}return {a,px,py}}
function punch(t,a=.05){CAM.punches.push([t,a])}
function shake(t,a=16,d=.35){CAM.shakes.push([t,a,d])}
function whip(t,dir=1){CAM.whips.push([t,dir]);sfx('whip',t-.16,.45)}
function dive(t,x,y,o={}){CAM.dives.push([t,x,y,o]);sfx('shrink',t-(o.dur||.5),.45)}   // zoom INTO (x,y) ending at t; the next scene starts at t. o: {zoom=5, blur=1 (multiplier), dur=.5}
function camAt(t){
  let z=1,fx=STW/2,fy=STH/2,ox=0,oy=0,blur=0;
  for(const [kt,kz,kx,ky,kd] of CAM.keys){if(t<kt)continue;const p=eio((t-kt)/kd);z=lerp(z,kz,p);fx=lerp(fx,kx,p);fy=lerp(fy,ky,p)}
  for(const [pt,a] of CAM.punches){const d=t-pt;if(d>=0&&d<.7)z*=1+a*(d<.07?d/.07:Math.exp(-(d-.07)*7))}
  for(const [st,a,du] of CAM.shakes){const d=t-st;if(d>=0&&d<du){const k=Math.pow(1-d/du,2);ox+=a*k*Math.sin(d*83);oy+=a*k*Math.cos(d*71)}}
  for(const [wt,dir] of CAM.whips){const d=t-wt;
    if(d>=-.18&&d<0){const p=eio((d+.18)/.18);ox-=dir*p*900*STX;blur=Math.max(blur,p*16)}
    else if(d>=0&&d<.2){const p=eo(d/.2);ox+=dir*(1-p)*900*STX;blur=Math.max(blur,(1-p)*16)}}
  for(const [dt,x,y,o={}] of CAM.dives){const d=t-dt,D=o.dur||.5,B=o.blur??1;
    if(d>=-D&&d<0){const p=eio((d+D)/D);z*=lerp(1,o.zoom||5,p*p);fx=lerp(fx,x,p);fy=lerp(fy,y,p);blur=Math.max(blur,p*p*18*B)}
    else if(d>=0&&d<.4){const p=eo(d/.4);z*=lerp(.6,1,p);blur=Math.max(blur,(1-p)*12*B)}}
  return {z,fx,fy,ox,oy,blur};
}

// ---------- builders ----------
function line(x,y,t0,t1,words,st=.16){
  const d=mk('');pos(d,x,y);d.style.whiteSpace='nowrap';
  const spans=words.map(([txt,cls,size,color])=>{const s=document.createElement('span');s.className='w '+cls;s.textContent=txt;
    s.style.fontSize=size+'px';if(color)s.style.color=color;s.style.marginRight=(cls==='anton'?.14:.24)+'em';d.appendChild(s);return s});
  if(words.some(w=>w[1]==='anton'))asfx('thud',t0+.08,.32);else asfx('swoosh',t0,.14);
  items.push(t=>{if(!show(d,t>=t0-.01&&t<=t1+.45))return;const out=ei((t-t1)/.35);
    spans.forEach((s,i)=>{const p=eo((t-(t0+(Array.isArray(st)?(st[i]??0):i*st)))/.42);s.style.opacity=(p*(1-out)).toFixed(3);
      s.style.filter=`blur(${((1-p)*18+out*16).toFixed(2)}px)`;
      s.style.transform=`translate(${((1-p)*-30).toFixed(1)}px,${(out*-34).toFixed(1)}px)`;});});
  return d;}
function pop(el,x,y,t0,t1,o={}){
  if(!o.silent)asfx('pop',t0+.04,.24,[740,880,990,1175][_popN++%4]);
  items.push(t=>{if(!show(el,t>=t0&&t<=t1+.45))return;
    const p=bo((t-t0)/(o.d||.55)),a=eo((t-t0)/.25),out=ei((t-t1)/.35);
    pos(el,x+(o.dx?o.dx(t):0),y+(o.dy?o.dy(t):0));
    const sc=Math.max(p,0)*(1-out*.2)*(o.sc?o.sc(t):1);
    el.style.opacity=(a*(1-out)).toFixed(3);
    el.style.transform=`scale(${sc.toFixed(3)}) rotate(${(o.rot?o.rot(t):0).toFixed(2)}deg)`;
    el.style.filter=`blur(${((1-a)*10+out*14).toFixed(1)}px)`;});
  return el;}
// image from the episode's assets/ folder (logos, product shots, screenshots). Animate it with pop().
function img(src,w,o={}){return mk(`<img src="assets/${src}" style="width:${w}px;display:block;${o.round?`border-radius:${o.round}px;`:''}${o.shadow===false?'':'filter:drop-shadow(0 30px 40px rgba(20,20,40,.35))'}">`)}
// a logo on a glossy white tile, same family as chip()
function logo(src,size,o={}){return mk(`<div class="chip" style="width:${size}px;height:${size}px;border-radius:${size*.3}px;background:${o.bg||'linear-gradient(150deg,#ffffff,#EEF0F5)'}"><img src="assets/${src}" style="width:${(o.fill||.6)*100}%;height:${(o.fill||.6)*100}%;object-fit:contain;position:relative;z-index:1"></div>`)}
function chip(size,grad,icon){return mk(`<div class="chip" style="width:${size}px;height:${size}px;border-radius:${size*.3}px;background:${grad}">${icon}</div>`)}
function dotbox(inner){return mk(`<div class="dot">${inner}<i style="left:-9px;top:-9px"></i><i style="right:-9px;top:-9px"></i><i style="left:-9px;bottom:-9px"></i><i style="right:-9px;bottom:-9px"></i></div>`)}
function bigPill(x,y,t0,t1,html,size){
  const el=mk(`<div class="bigpill" style="font-size:${size}px"><div class="in">${html}</div></div>`);
  asfx('swoosh',t0,.3);asfx('pop',t0+.2,.25,660);
  const inner=el.querySelector('.in');
  items.push(t=>{if(!show(el,t>=t0&&t<=t1+.45))return;pos(el,x,y);
    const p=eo((t-t0)/.45),q=eo((t-t0-.18)/.4),out=ei((t-t1)/.35);
    el.style.clipPath=`inset(0 ${((1-p)*100).toFixed(1)}% 0 0 round 46px)`;
    el.style.opacity=1-out;el.style.filter=`blur(${(out*16).toFixed(1)}px)`;el.style.transform=`translateY(${(out*-30).toFixed(1)}px)`;
    inner.style.transform=`translateY(${((1-q)*60).toFixed(1)}px)`;inner.style.opacity=q;});
  return el;}
function travel(label,bg,fg,x,kf,t1){
  const el=mk(`<div class="pill" style="background:${bg};color:${fg}">${label}</div>`);
  const t0=kf[0][0];kf.forEach(([kt],i)=>asfx(i?'swoosh':'pop',kt,i?.18:.22,i?undefined:1100));
  items.push(t=>{if(!show(el,t>=t0-.02&&t<=t1+.3))return;
    let y=kf[0][1],blur=0;
    for(let i=0;i<kf.length-1;i++){const [ta,ya]=kf[i],[tb,yb]=kf[i+1];
      if(t>=ta&&t<tb){const p=(t-ta)/(tb-ta);y=lerp(ya,yb,eio(p));if(ya!==yb)blur=5*Math.sin(Math.PI*p);break}
      if(t>=tb)y=yb;}
    const a=clamp((t-t0)/.15)*(1-clamp((t-t1)/.25)),sc=bo((t-t0)/.35);
    pos(el,x-el.offsetWidth/2,y-el.offsetHeight/2);el.style.opacity=a;
    el.style.transform=`scale(${Math.max(sc,0).toFixed(3)})`;el.style.filter=`blur(${blur.toFixed(1)}px)`;});
  return el;}
function counter(x,y,t0,t1,from,to,c0,dur,fmt,size){
  const el=mk('','abs counter');el.style.fontSize=size+'px';
  items.push(t=>{if(!show(el,t>=t0&&t<=t1+.45))return;pos(el,x,y);
    el.textContent=fmt(Math.round(lerp(from,to,eo((t-c0)/dur))));
    const a=eo((t-t0)/.35),out=ei((t-t1)/.35);el.style.opacity=a*(1-out);
    el.style.filter=`blur(${((1-a)*14+out*16).toFixed(1)}px)`;
    el.style.transform=`translateX(${((1-a)*-30).toFixed(1)}px)`;});
  for(let k=0;k<6;k++)sfx('tick',c0+dur*eo(k/6)*.9,.12,1800+k*120);
  return el;}
function star(x,y,size,wins,rot0=0){
  wins.forEach(([a])=>asfx('ding',a+.05,.08,2093));
  const el=mk(`<div style="width:${size}px;height:${size}px;filter:drop-shadow(0 20px 22px rgba(60,20,90,.35))">${starSVG()}</div>`);
  items.push(t=>{const w=wins.find(([a,b])=>t>=a&&t<=b+.4);if(!show(el,!!w))return;const [a,b]=w;
    const p=bo((t-a)/.6),out=ei((t-b)/.35);pos(el,x,y+Math.sin(t*1.3)*10);
    el.style.opacity=clamp((t-a)/.3)*(1-out);el.style.transform=`scale(${Math.max(p,0)*(1-out*.3)}) rotate(${rot0+t*12}deg)`;});}
function sweep(t0){
  asfx('whoosh',t0-.05,.45);
  const arc=mk('<div class="arc"></div>'),st=mk(`<div style="width:260px;height:260px">${starSVG()}</div>`),sp=mk('<div class="sphere" style="width:120px;height:120px"></div>');
  items.push(t=>{const p=(t-t0)/.85;const on=p>=0&&p<=1;show(arc,on);show(st,on);show(sp,on);if(!on)return;
    const e=eio(p);pos(arc,lerp(-1700,900,e)*STX,lerp(1500,-1300,e)*STY);arc.style.transform=`rotate(${e*40}deg)`;
    const e2=eio(clamp(p*1.3-.15));pos(st,lerp(-300,1150,e2)*STX,lerp(1500,200,e2)*STY);
    st.style.transform=`rotate(${e2*300}deg)`;st.style.filter=`blur(${(6*Math.sin(Math.PI*e2)).toFixed(1)}px)`;
    const e3=eio(clamp(p*1.4-.3));pos(sp,lerp(1150,-200,e3)*STX,lerp(600,1100,e3)*STY);sp.style.filter=`blur(${(5*Math.sin(Math.PI*e3)).toFixed(1)}px)`;});}

const SER=(...ws)=>ws.map(w=>[w,'serif',86]);
// standard headline; the key word lands with a small camera punch (pattern interrupt every scene)
const L3=(t0,t1,a,key,col,b)=>{line(90,250,t0,t1,SER(...a),.14);line(90,335,t0+.3,t1,[[key,'anton',180,col]]);punch(t0+.38,.025);if(b)line(90,525,t0+.6,t1,b.map(w=>[w,'serif',76]),.12)};

// ---------- everyday-tech builders ----------
// svg overlay covering the whole stage, for paths and lines
function svgLayer(inner=''){const d=mk(`<svg width="${STW}" height="${STH}" viewBox="0 0 ${STW} ${STH}" style="position:absolute;left:0;top:0;overflow:visible">${inner}</svg>`);d.style.width=STW+'px';d.style.height=STH+'px';return d}
// glowing signal path that draws on, then sends pulses along it. d = SVG path data in stage px.
function flow(d,t0,t1,o={}){
  const col=o.color||LIME,w=o.width||14,n=o.pulses??3,per=o.every||.55,draw=o.draw||.5;
  const L=svgLayer(`<path class="glow" d="${d}" fill="none" stroke="${col}" stroke-width="${w*2.4}" stroke-linecap="round" opacity=".28" filter="blur(8px)"/>
    <path class="core" d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>
    ${Array.from({length:n},()=>`<circle r="${w*1.25}" fill="#fff" stroke="${col}" stroke-width="${w*.55}"/>`).join('')}`);
  const paths=L.querySelectorAll('path'),dots=L.querySelectorAll('circle');let len=0;
  asfx('swoosh',t0,.2);for(let k=t0+draw;k<t1;k+=per)asfx('tick',k,.1,1600);
  items.push(t=>{if(!show(L,t>=t0&&t<=t1+.4))return;if(!len)len=paths[1].getTotalLength();
    const p=eio((t-t0)/draw),out=ei((t-t1)/.35);L.style.opacity=1-out;
    paths.forEach(pa=>{pa.style.strokeDasharray=len;pa.style.strokeDashoffset=len*(1-p)});
    dots.forEach((c,i)=>{const k=((t-t0-draw-i*per/n*n)/(per*n));const ph=k-Math.floor(k);const on=t>t0+draw+i*per;
      c.style.display=on?'':'none';if(!on)return;const pt=paths[1].getPointAtLength(len*(o.reverse?1-ph:ph));
      c.setAttribute('cx',pt.x);c.setAttribute('cy',pt.y);c.setAttribute('opacity',Math.sin(Math.PI*ph).toFixed(2))});});
  return L;}
// radio waves (wifi, NFC, bluetooth) radiating from (x,y). dir in degrees (0 = right), spread = arc width.
function waves(x,y,t0,t1,o={}){
  const col=o.color||LIME,R=o.r||220,dir=o.dir??0,spread=Math.min(o.spread??70,359.5),n=4,big=spread>180?1:0;   // 360 = full ring
  const a0=(dir-spread/2)*Math.PI/180,a1=(dir+spread/2)*Math.PI/180;
  const arc=r=>`M${x+r*Math.cos(a0)} ${y+r*Math.sin(a0)} A${r} ${r} 0 ${big} 1 ${x+r*Math.cos(a1)} ${y+r*Math.sin(a1)}`;
  const L=svgLayer(Array.from({length:n},()=>`<path fill="none" stroke="${col}" stroke-width="16" stroke-linecap="round"/>`).join(''));
  const ps=L.querySelectorAll('path');
  for(let k=t0;k<t1;k+=1.1/n)asfx('bloop',k,.07);
  items.push(t=>{if(!show(L,t>=t0&&t<=t1+.3))return;const out=1-ei((t-t1)/.3),inn=eo((t-t0)/.3);
    ps.forEach((p,i)=>{const ph=((t-t0)/1.1+i/n)%1;p.setAttribute('d',arc(30+ph*R));p.setAttribute('opacity',(Math.sin(Math.PI*ph)*out*inn).toFixed(2))});});
  return L;}
// label with a leader line to a target point. side: label sits at (x,y), line runs to (tx,ty).
function callout(x,y,tx,ty,t0,t1,html,o={}){
  const col=o.color||INK;
  const L=svgLayer(`<path fill="none" stroke="${col}" stroke-width="5" stroke-dasharray="4 12" stroke-linecap="round"/><circle r="12" fill="${o.dot||ACCENT}" stroke="#fff" stroke-width="5"/>`);
  const ln=L.querySelector('path'),c=L.querySelector('circle');c.setAttribute('cx',tx);c.setAttribute('cy',ty);
  const lab=mk(`<div class="callout">${html}</div>`);
  items.push(t=>{const on=t>=t0&&t<=t1+.4;show(L,on);if(!show(lab,on))return;
    const p=eo((t-t0)/.35),q=bo((t-t0-.2)/.45),out=ei((t-t1)/.3);
    const lw=lab.offsetWidth,lh=lab.offsetHeight,ax=x+lw/2,ay=y+lh/2;
    ln.setAttribute('d',`M${tx} ${ty} L${lerp(tx,ax,p)} ${lerp(ty,ay,p)}`);c.setAttribute('r',12*bo((t-t0)/.3));
    L.style.opacity=1-out;pos(lab,x,y);lab.style.opacity=clamp((t-t0-.2)/.2)*(1-out);
    lab.style.transform=`scale(${Math.max(q,0).toFixed(3)})`;});
  sfx('blip',t0+.2,.25);
  return lab;}
// dims everything drawn before it except a circle around (x,y)
function spotlight(x,y,r,t0,t1){
  const el=mk('');el.style.cssText+=`width:${STW}px;height:${STH}px`;
  items.push(t=>{if(!show(el,t>=t0&&t<=t1+.35))return;const p=eio((t-t0)/.45),out=ei((t-t1)/.35);
    const rr=lerp(1500,r,p);el.style.background=`radial-gradient(circle at ${x}px ${y}px,rgba(10,10,20,0) ${rr}px,rgba(10,10,20,.48) ${rr+30}px)`;
    el.style.opacity=1-out;});
  return el;}
// TRUE / FALSE / KINDA verdict slam (with camera punch, shake and sound)
function stamp(x,y,t0,t1,text,color=RED,size=150){
  const el=mk(`<div class="stamp" style="color:${color};font-size:${size}px">${text}</div>`);
  items.push(t=>{if(!show(el,t>=t0&&t<=t1+.35))return;const p=eo((t-t0)/.16),out=ei((t-t1)/.3);
    pos(el,x,y);el.style.opacity=clamp((t-t0)/.08)*(1-out);
    el.style.transform=`scale(${lerp(2.6,1,p).toFixed(3)}) rotate(-8deg)`;el.style.filter=`blur(${(out*12).toFixed(1)}px)`;});
  punch(t0+.14,.06);shake(t0+.14,22,.4);sfx('stamp',t0+.13,.6);
  return el;}
// chapter progress pips in the fixed UI layer: times = start of each step. Viewers stay when they can see "3 of 5".
function steps(times,t1,o={}){
  const n=times.length,y=o.y||175,gap=18,W=o.w||40;
  const el=mk(times.map(()=>`<i style="display:inline-block;height:20px;border-radius:10px;margin:0 ${gap/2}px;vertical-align:middle"></i>`).join(''),'abs',UI);
  el.style.textAlign='center';el.style.width=STW+'px';
  const pips=el.querySelectorAll('i');
  items.push(t=>{if(!show(el,t>=times[0]-.2&&t<=t1+.3))return;pos(el,0,y);el.style.opacity=clamp((t-times[0]+.2)/.3)*(1-eo((t-t1)/.3));
    let cur=-1;times.forEach((s,i)=>{if(t>=s)cur=i});
    pips.forEach((p,i)=>{const act=i===cur,k=act?eo((t-times[i])/.3):0;
      p.style.width=(W+k*60)+'px';p.style.background=i<cur?INDIGO:act?ACCENT:'rgba(40,40,60,.18)';});});
  times.forEach((s,i)=>i&&sfx('blip',s,.2,1500+i*90));
  return el;}
// cutaway reveal: the outer shell is scanned away top-to-bottom (glowing scan bar) to show the inner layer.
// outer/inner = HTML strings sized w x h (e.g. DEV.phone(w,h)). o.scan = scan start time, o.close = time it closes again.
function xray(x,y,w,h,t0,t1,outer,inner,o={}){
  const scan=o.scan??t0+.7,dur=o.dur||.8;
  const el=mk(`<div style="position:relative;width:${w}px;height:${h}px">
     <div class="in" style="position:absolute;inset:0">${inner}</div><div class="out" style="position:absolute;inset:0">${outer}</div>
     <div class="bar" style="position:absolute;left:-40px;width:${w+80}px;height:14px;border-radius:7px;background:${LIME};box-shadow:0 0 30px 10px rgba(201,240,78,.75)"></div></div>`);
  const out=el.querySelector('.out'),bar=el.querySelector('.bar');
  items.push(t=>{if(!show(el,t>=t0&&t<=t1+.45))return;
    const p=bo((t-t0)/.6),a=clamp((t-t0)/.25),fo=eo((t-t1)/.35);pos(el,x,y);
    el.style.opacity=a*(1-fo);el.style.transform=`scale(${Math.max(p,0)*(1-fo*.15)})`;el.style.filter=`blur(${((1-a)*10+fo*14).toFixed(1)}px)`;
    let s=eio((t-scan)/dur);if(o.close!==undefined)s*=1-eio((t-o.close)/dur);
    out.style.clipPath=`inset(${(s*100).toFixed(2)}% 0 0 0)`;
    const sb=t>=scan&&s<.999&&s>.001;bar.style.display=sb?'block':'none';bar.style.top=(s*h-7)+'px';});
  sfx('zap',scan,.35);if(o.close!==undefined)sfx('zap',o.close,.25);
  return el;}

// red strike-through bar drawn diagonally across a size x size box at (x,y): "no GPS", "can't read". Adds a small shake + thud.
function strike(x,y,size,t0,t1,color=RED){
  const a=size*.08,b=size*.92,d=`M${x+a} ${y+a} L${x+b} ${y+b}`,len=(b-a)*Math.SQRT2;
  const L=svgLayer(`<path d="${d}" fill="none" stroke="#fff" stroke-width="28" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="16" stroke-linecap="round"/>`);
  const ps=L.querySelectorAll('path');
  items.push(t=>{if(!show(L,t>=t0&&t<=t1+.35))return;const p=eo((t-t0)/.18),out=ei((t-t1)/.3);
    ps.forEach(pa=>{pa.style.strokeDasharray=len;pa.style.strokeDashoffset=(len*(1-p)).toFixed(1)});L.style.opacity=1-out;
    L.style.filter=out>0?`blur(${(out*12).toFixed(1)}px)`:'';});
  shake(t0+.1,8,.3);asfx('thud',t0+.1,.35);
  return L;}
// finger-tap mark at (x,y): lime dot shrinks while a white ring expands and fades (.45 s). Adds a click.
function tap(x,y,t0){
  const el=mk(`<div style="position:relative;width:0;height:0"><i style="position:absolute;display:block;border-radius:50%;border:7px solid #fff;box-sizing:border-box;box-shadow:0 0 0 3px rgba(24,24,28,.3),inset 0 0 0 3px rgba(24,24,28,.3)"></i><i style="position:absolute;display:block;border-radius:50%;background:${LIME};box-shadow:0 0 0 5px ${INK}"></i></div>`);
  const [ring,dot]=el.querySelectorAll('i');
  items.push(t=>{if(!show(el,t>=t0&&t<=t0+.5))return;pos(el,x,y);el.style.opacity=1;const p=clamp((t-t0)/.45);
    const r=lerp(30,110,eo(p)),d=lerp(40,24,eo(p*1.6));
    Object.assign(ring.style,{left:-r/2+'px',top:-r/2+'px',width:r+'px',height:r+'px',opacity:(1-p).toFixed(2)});
    Object.assign(dot.style,{left:-d/2+'px',top:-d/2+'px',width:d+'px',height:d+'px',opacity:(1-clamp((p-.65)/.35)).toFixed(2)});});
  asfx('click',t0,.3);
  return el;}
// generic toy map (no street names, no app UI) as an <svg> filling its parent. o.pin=[fx,fy] adds a red pin with a key glyph.
function MAP(w,h,o={}){const s=Math.min(w,h),X=f=>(f*w).toFixed(1),Y=f=>(f*h).toFixed(1);
  const road=(d,wd,col,cas)=>`<path d="${d}" fill="none" stroke="${cas}" stroke-width="${(wd*1.5).toFixed(1)}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${wd.toFixed(1)}" stroke-linecap="round"/>`;
  const small=[...[.16,.4,.64,.86].map(f=>`M${X(f)} ${Y(-.05)} L${X(f+.04)} ${Y(1.05)}`),...[.2,.44,.7,.9].map(f=>`M${X(-.05)} ${Y(f)} L${X(1.05)} ${Y(f-.03)}`)];
  let pin='';if(o.pin){const [fx,fy]=o.pin,k=s*.0024;
    pin=`<g transform="translate(${X(fx)} ${Y(fy)}) scale(${k.toFixed(3)})"><ellipse cx="0" cy="4" rx="22" ry="8" fill="rgba(0,0,0,.25)"/>
      <path d="M0 0C-30 -40 -40 -55 -40 -72A40 40 0 0 1 40 -72C40 -55 30 -40 0 0Z" fill="${RED}" stroke="#fff" stroke-width="7"/><circle cy="-72" r="23" fill="#fff"/>
      <circle cx="-7" cy="-72" r="9" fill="none" stroke="${INK}" stroke-width="5"/><path d="M2 -72H18M14 -72V-63" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/></g>`}
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style="position:absolute;left:0;top:0;width:100%;height:100%;display:block">
    <rect width="${w}" height="${h}" fill="#F3EFE4"/>
    <ellipse cx="${X(.76)}" cy="${Y(.8)}" rx="${X(.15)}" ry="${Y(.09)}" fill="#CDE8B5"/><ellipse cx="${X(.2)}" cy="${Y(.86)}" rx="${X(.12)}" ry="${Y(.07)}" fill="#CDE8B5"/><ellipse cx="${X(.62)}" cy="${Y(.12)}" rx="${X(.11)}" ry="${Y(.06)}" fill="#CDE8B5"/>
    <path d="M${X(-.05)} ${Y(.3)} C${X(.3)} ${Y(.16)} ${X(.5)} ${Y(.46)} ${X(1.05)} ${Y(.33)}" fill="none" stroke="#A9D4F5" stroke-width="${(s*.06).toFixed(1)}" stroke-linecap="round"/>
    ${small.map(d=>road(d,s*.025,'#fff','#DAD5C8')).join('')}
    ${road(`M${X(-.05)} ${Y(.6)} C${X(.3)} ${Y(.5)} ${X(.6)} ${Y(.68)} ${X(1.05)} ${Y(.56)}`,s*.045,'#FFD58A','#E9C27A')}
    ${road(`M${X(.3)} ${Y(-.05)} C${X(.36)} ${Y(.4)} ${X(.24)} ${Y(.7)} ${X(.38)} ${Y(1.05)}`,s*.045,'#FFD58A','#E9C27A')}
    ${pin}</svg>`}

// toy-like device art for cutaways. Each returns {outer, inner, parts} where parts = named points as fractions of w,h.
const DEV={
 phone(w,h,screen=''){const r=w*.16,b=w*.045;
  return {outer:`<div style="position:absolute;inset:0;border-radius:${r}px;background:linear-gradient(150deg,#3a3a46,#16161c);box-shadow:0 50px 70px -30px rgba(20,20,40,.55),inset 0 0 0 ${w*.012}px #55556a">
     <div style="position:absolute;inset:${b}px;border-radius:${r-b}px;overflow:hidden;background:linear-gradient(165deg,#5B47FF,#2A13B5 55%,#16B3A0)">
      ${screen||`<div style="position:absolute;left:12%;right:12%;top:16%;display:grid;grid-template-columns:repeat(4,1fr);gap:${w*.05}px">${Array.from({length:16},(_,i)=>`<i style="aspect-ratio:1;border-radius:28%;background:${['#FF6B2C','#C9F04E','#fff','#8BF3E2'][i%4]};opacity:.9"></i>`).join('')}</div>`}
      <div style="position:absolute;left:36%;right:36%;top:${b*.6}px;height:${w*.075}px;border-radius:99px;background:#0d0d12"></div></div></div>`,
   inner:`<div style="position:absolute;inset:0;border-radius:${r}px;background:linear-gradient(150deg,#2b2b36,#121218);box-shadow:0 50px 70px -30px rgba(20,20,40,.55)">
     <div style="position:absolute;inset:${b}px;border-radius:${r-b}px;background:#1E6B52;overflow:hidden;background-image:linear-gradient(rgba(255,255,255,.06) 2px,transparent 2px),linear-gradient(90deg,rgba(255,255,255,.06) 2px,transparent 2px);background-size:${w*.06}px ${w*.06}px">
      <div style="position:absolute;left:12%;top:6%;width:22%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#4b6bff 0 30%,#111 32% 60%,#555 62%)"></div>
      <div style="position:absolute;left:44%;top:7%;width:40%;height:15%;border-radius:${w*.03}px;background:linear-gradient(150deg,#55556a,#22222c);box-shadow:inset 0 0 0 ${w*.01}px #77778a"><div style="position:absolute;inset:28%;border-radius:6px;background:#C9F04E;opacity:.85"></div></div>
      <div style="position:absolute;left:14%;right:14%;top:27%;height:22%;border-radius:${w*.04}px;border:${w*.022}px solid #E8A15A;box-shadow:inset 0 0 0 ${w*.03}px #1E6B52,inset 0 0 0 ${w*.052}px #E8A15A"></div>
      <div style="position:absolute;left:10%;right:10%;top:54%;height:38%;border-radius:${w*.05}px;background:linear-gradient(150deg,#FFB27A,#FF6B2C 50%,#D9480F);box-shadow:inset 0 -10px 20px rgba(0,0,0,.2)"><div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font:800 ${w*.2}px DM;color:#fff;opacity:.9">+</div></div>
     </div></div>`,
   parts:{camera:[.23,.12],chip:[.64,.145],nfc:[.5,.38],battery:[.5,.73],screen:[.5,.4]}}},
 card(w,h){const r=w*.07;
  return {outer:`<div style="position:absolute;inset:0;border-radius:${r}px;background:linear-gradient(140deg,#7C6CFF,#2A13B5 60%,#1a0b7a);box-shadow:0 40px 60px -26px rgba(20,20,60,.55)">
     <div style="position:absolute;left:9%;top:34%;width:16%;height:24%;border-radius:${w*.02}px;background:linear-gradient(135deg,#FFE29A,#D9A441)"></div>
     <svg viewBox="0 0 100 100" style="position:absolute;right:8%;top:30%;width:14%" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"><path d="M30 25Q48 50 30 75M50 15Q74 50 50 85M70 5Q100 50 70 95"/></svg>
     <div style="position:absolute;left:9%;bottom:12%;font:700 ${w*.06}px Mono;color:#fff;letter-spacing:${w*.01}px">•••• •••• •••• 4242</div></div>`,
   inner:`<div style="position:absolute;inset:0;border-radius:${r}px;background:#F4F1E8;box-shadow:0 40px 60px -26px rgba(20,20,60,.4)">
     <div style="position:absolute;inset:8%;border-radius:${r*.6}px;border:${w*.018}px solid #E8A15A;box-shadow:inset 0 0 0 ${w*.025}px #F4F1E8,inset 0 0 0 ${w*.043}px #E8A15A"></div>
     <div style="position:absolute;left:9%;top:34%;width:16%;height:24%;border-radius:${w*.02}px;background:linear-gradient(135deg,#FFE29A,#D9A441);box-shadow:0 0 0 ${w*.012}px #C9F04E"></div></div>`,
   parts:{chip:[.17,.46],antenna:[.85,.12]}}},
 terminal(w,h){const r=w*.12;
  return {outer:`<div style="position:absolute;inset:0;border-radius:${r}px;background:linear-gradient(150deg,#4a4a58,#1d1d25);box-shadow:0 50px 70px -30px rgba(20,20,40,.55)">
     <div style="position:absolute;left:10%;right:10%;top:7%;height:38%;border-radius:${r*.5}px;background:linear-gradient(160deg,#16B3A0,#0A7F72);display:flex;align-items:center;justify-content:center">
      <svg viewBox="0 0 100 100" style="width:42%" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"><path d="M30 25Q48 50 30 75M50 15Q74 50 50 85M70 5Q100 50 70 95"/></svg></div>
     <div style="position:absolute;left:12%;right:12%;top:52%;bottom:8%;display:grid;grid-template-columns:repeat(3,1fr);gap:${w*.04}px">${Array.from({length:12},()=>`<i style="border-radius:${w*.03}px;background:#5d5d6e;box-shadow:inset 0 -4px 0 rgba(0,0,0,.3)"></i>`).join('')}</div></div>`,
   inner:'',parts:{reader:[.5,.26]}}},

 // round tracker tag (toy shape, no logo). outer = white face, back = steel side, inner = open top-down view.
 // Parts carry data-part="battery|speaker|chip|uwb" so an episode can light them: el.querySelector('[data-part=chip]')
 airtag(w,h=w){const D=Math.min(w,h),c=`position:absolute;left:${(w-D)/2}px;top:${(h-D)/2}px;width:${D}px;height:${D}px;border-radius:50%`,sh='0 40px 60px -26px rgba(20,20,40,.45)',A='position:absolute;';
  const pins=side=>[0,1,2].map(i=>`<i style="${A}${side}:-14%;top:${22+i*22}%;width:14%;height:12%;background:#E8C15A;border-radius:2px"></i>`).join('');
  return {outer:`<div style="${c};background:radial-gradient(circle at 35% 30%,#ffffff 0 40%,#EEF0F4 70%,#D9DCE3 100%);box-shadow:${sh},inset 0 0 0 ${D*.035}px #F7F8FA,inset 0 -${D*.04}px ${D*.08}px rgba(0,0,0,.08)">
     <div style="${A}left:18%;top:14%;width:40%;height:22%;border-radius:50%;background:#fff;opacity:.8;filter:blur(${Math.max(2,D*.014).toFixed(1)}px)"></div></div>`,
   back:`<div style="${c};background:#F4F5F7;box-shadow:${sh}"><div style="${A}inset:7%;border-radius:50%;background:conic-gradient(from 20deg,#F4F5F7,#B7BAC2,#EEF0F3,#A4A7B0,#F4F5F7);box-shadow:inset 0 0 0 ${D*.01}px rgba(0,0,0,.12)"></div></div>`,
   inner:`<div style="${c};background:#F4F5F7;box-shadow:${sh}">
     <div style="${A}inset:6%;border-radius:50%;background:#1E6B52;background-image:linear-gradient(rgba(255,255,255,.06) 2px,transparent 2px),linear-gradient(90deg,rgba(255,255,255,.06) 2px,transparent 2px);background-size:${D*.06}px ${D*.06}px"></div>
     <div data-part="speaker" style="${A}inset:10%;border-radius:50%;border:${D*.022}px solid #E8A15A;box-shadow:inset 0 0 0 ${D*.025}px #1E6B52,inset 0 0 0 ${D*.045}px #E8A15A"></div>
     <div data-part="battery" style="${A}left:28%;top:38%;width:44%;height:44%;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFFFFF,#C9CCD3 55%,#8E929C);box-shadow:0 ${D*.015}px ${D*.03}px rgba(0,0,0,.35)">
      <div style="${A}inset:15%;border-radius:50%;background:radial-gradient(circle at 40% 35%,#FAFBFC,#D5D8DE);box-shadow:inset 0 0 0 ${D*.006}px rgba(0,0,0,.15);display:flex;flex-direction:column;align-items:center;justify-content:center">
       <b style="font:800 ${D*.08}px/1 DM;color:#3a3a44">+</b><b style="font:600 ${D*.045}px/1.2 Mono;color:#555">CR2032</b></div></div>
     <div data-part="chip" style="${A}left:24.5%;top:20.5%;width:17%;height:17%;border-radius:${D*.025}px;background:linear-gradient(150deg,#55556a,#22222c);box-shadow:0 ${D*.01}px ${D*.02}px rgba(0,0,0,.4)">
      ${pins('left')}${pins('right')}<div style="${A}inset:28%;border-radius:${D*.01}px;background:#0082FC;opacity:.85"></div></div>
     <div data-part="uwb" style="${A}left:61%;top:25.5%;width:14%;height:9%"><i style="${A}left:0;top:0;width:100%;height:${D*.05}px;background:#FF6B2C;border-radius:${D*.01}px"></i><i style="${A}right:0;top:0;width:${D*.05}px;height:${D*.09}px;background:#FF6B2C;border-radius:${D*.01}px"></i></div></div>`,
   parts:{battery:[.5,.60],speaker:[.90,.50],chip:[.33,.29],uwb:[.68,.28],center:[.5,.5]}}},
 // key bundle (split ring, brass + steel key, white loop holder, a tag puck). Box w x 1.1w. Returns {html}.
 keys(w){const H=w*1.1,ks=w*.5,T=DEV.airtag(w*.46).outer;
  const key=(col,x,y,rot)=>`<svg viewBox="0 0 40 100" style="position:absolute;left:${x-ks*.2}px;top:${y-ks*.16}px;width:${ks*.4}px;height:${ks}px;overflow:visible;transform:rotate(${rot}deg);transform-origin:50% 16%;filter:drop-shadow(0 ${w*.02}px ${w*.03}px rgba(0,0,0,.3))"><path fill="${col}" fill-rule="evenodd" d="M20 2A14 14 0 1 1 20 30A14 14 0 1 1 20 2ZM20 11A5 5 0 1 0 20 21A5 5 0 1 0 20 11Z"/><path fill="${col}" d="M15 28H25V88L20 94L15 88V80H10V74H15V66H9V60H15Z"/></svg>`;
  const r=w*.16,cx=w*.42,cy=w*.30,g0=-60*Math.PI/180,g1=-40*Math.PI/180;
  return {html:`<div style="position:relative;width:${w}px;height:${H}px">
    ${key('#B7BAC2',w*.55,w*.47,-58)}
    <div style="position:absolute;left:${w*.24}px;top:${w*.36}px;width:${w*.12}px;height:${w*.26}px;border-radius:${w*.05}px;background:#F4F5F7;box-shadow:inset 0 0 0 ${w*.008}px rgba(0,0,0,.12);transform:rotate(8deg)"></div>
    <div style="position:absolute;left:${w*.07}px;top:${w*.55}px;width:${w*.46}px;height:${w*.46}px">${T}</div>
    <svg width="${w}" height="${H}" style="position:absolute;left:0;top:0;overflow:visible"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#C9CCD3" stroke-width="${w*.035}"/>
     <path d="M${cx+r*Math.cos(g0)} ${cy+r*Math.sin(g0)} A${r} ${r} 0 0 1 ${cx+r*Math.cos(g1)} ${cy+r*Math.sin(g1)}" fill="none" stroke="#9EA2AB" stroke-width="${w*.035}"/></svg>
    ${key('#E8C15A',w*.5,w*.5,-16)}</div>`}},
 // taxi back seat backdrop band (dark seat, yellow door strip with a checker band, rear window). Returns {html}.
 taxiSeat(w,h){const q=h*.04;
  return {html:`<div style="position:relative;width:${w}px;height:${h}px">
    <div style="position:absolute;left:0;top:0;width:${w*.9}px;height:${h*.58}px;border-radius:${w*.05}px;background:linear-gradient(180deg,#3A3A44,#26262E);box-shadow:0 30px 50px -30px rgba(0,0,0,.5)">
     <i style="position:absolute;left:33%;top:8%;bottom:6%;border-left:4px dashed rgba(255,255,255,.12)"></i><i style="position:absolute;left:66%;top:8%;bottom:6%;border-left:4px dashed rgba(255,255,255,.12)"></i></div>
    <div style="position:absolute;left:0;top:${h*.52}px;width:${w*.9}px;height:${h*.48}px;border-radius:${w*.05}px;background:linear-gradient(180deg,#4A4A55,#2E2E37);box-shadow:inset 0 ${h*.03}px 0 rgba(255,255,255,.08),0 30px 50px -24px rgba(0,0,0,.5)"></div>
    <div style="position:absolute;left:${w*.88}px;top:-${h*.08}px;width:${w*.14}px;height:${h*1.08}px;border-radius:${w*.03}px 0 0 ${w*.03}px;background:linear-gradient(90deg,#FFD24D,#FFC629 40%,#E5A800);overflow:hidden">
     <div style="position:absolute;left:12%;right:0;top:6%;height:30%;border-radius:${w*.02}px 0 0 ${w*.02}px;background:linear-gradient(170deg,#2B3352,#141826);overflow:hidden">
      ${[['#FF9A3C',22,30],['#C9F04E',58,55],['#fff',36,72],['#FFB27A',75,24]].map(([c,x,y])=>`<i style="position:absolute;left:${x}%;top:${y}%;width:${w*.02}px;height:${w*.02}px;border-radius:50%;background:${c};filter:blur(4px);opacity:.9"></i>`).join('')}</div>
     <div style="position:absolute;left:0;right:0;top:52%;height:${2*q}px;background:conic-gradient(#18181c 25%,#fff 0 50%,#18181c 0 75%,#fff 0);background-size:${2*q}px ${2*q}px"></div></div></div>`}},
 // tote bag with a front pocket; inner shows wallet, phone and a small tag (data-part="tag") in the pocket.
 bag(w,h){const T=DEV.airtag(w*.2).outer,A='position:absolute;';
  const straps=`<svg width="${w}" height="${h}" style="${A}left:0;top:0;overflow:visible" fill="none" stroke="#8A6A3E" stroke-width="${w*.05}" stroke-linecap="round">
     <path d="M${w*.24} ${h*.26}C${w*.24} ${-h*.04} ${w*.46} ${-h*.04} ${w*.46} ${h*.26}"/><path d="M${w*.54} ${h*.26}C${w*.54} ${-h*.04} ${w*.76} ${-h*.04} ${w*.76} ${h*.26}"/></svg>`;
  const body=(bg,inner)=>`<div style="${A}inset:0;filter:drop-shadow(0 30px 30px rgba(20,20,40,.35))"><div style="${A}inset:0;clip-path:polygon(6% 22%,94% 22%,100% 100%,0 100%);background:${bg}">${inner}</div></div>`;
  return {outer:`<div style="${A}inset:0">${straps}${body('linear-gradient(160deg,#E4C796,#C49A63)',
      `<div style="${A}left:20%;top:62%;width:60%;height:30%;border-radius:${w*.03}px;background:rgba(0,0,0,.06);border:4px dashed rgba(0,0,0,.18);box-sizing:border-box"></div>`)}</div>`,
   inner:`<div style="${A}inset:0">${straps}${body('#3A2F25;background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.04) 0 6px,transparent 6px 14px)',
      `<div style="${A}left:14%;top:36%;width:36%;height:20%;border-radius:${w*.03}px;background:linear-gradient(150deg,#7C6CFF,#2A13B5);transform:rotate(-8deg)"></div>
       <div style="${A}left:56%;top:30%;width:16%;height:30%;border-radius:${w*.03}px;background:linear-gradient(150deg,#3a3a46,#16161c);box-shadow:inset 0 0 0 3px #55556a"></div>
       <div style="${A}left:20%;top:62%;width:60%;height:30%;border-radius:${w*.03}px;border:4px dashed rgba(255,255,255,.22);box-sizing:border-box"></div>
       <div data-part="tag" style="${A}left:${66-10}%;top:calc(74% - ${w*.1}px);width:${w*.2}px;height:${w*.2}px">${T}</div>`)}</div>`,
   parts:{tag:[.66,.74],pocket:[.5,.78]}}},
 // hard-shell suitcase (toy shape): telescoping handle, ribbed shell, two wheels, a small white tag on a loop (no logo).
 // o.color = shell gradient, o.tag=false hides the tag. Returns {html, parts} with parts.tag / parts.handle as fractions of w,h.
 suitcase(w,h,o={}){const A='position:absolute;',top=h*.17,bh=h-top-w*.06,sh=o.color||'linear-gradient(160deg,#8C7DFF,#3B22D6 55%,#22109A)';
  const tx=.72,ty=(top+bh*.2)/h,ts=w*.2,T=DEV.airtag(ts).outer;
  return {html:`<div style="position:relative;width:${w}px;height:${h}px">
    <i style="${A}left:${w*.3}px;top:${w*.02}px;width:${w*.05}px;height:${top}px;background:linear-gradient(90deg,#9EA2AB,#D7DAE0,#8E929C)"></i>
    <i style="${A}left:${w*.65}px;top:${w*.02}px;width:${w*.05}px;height:${top}px;background:linear-gradient(90deg,#9EA2AB,#D7DAE0,#8E929C)"></i>
    <i style="${A}left:${w*.25}px;top:0;width:${w*.5}px;height:${w*.075}px;border-radius:${w*.04}px;background:#2B2B33"></i>
    <i style="${A}left:${w*.16}px;bottom:0;width:${w*.13}px;height:${w*.13}px;border-radius:50%;background:#2B2B33;box-shadow:inset 0 0 0 ${w*.03}px #4a4a55"></i>
    <i style="${A}right:${w*.16}px;bottom:0;width:${w*.13}px;height:${w*.13}px;border-radius:50%;background:#2B2B33;box-shadow:inset 0 0 0 ${w*.03}px #4a4a55"></i>
    <div style="${A}left:0;top:${top}px;width:${w}px;height:${bh}px;border-radius:${w*.13}px;background:${sh};
      box-shadow:0 34px 44px -24px rgba(20,20,40,.5),inset 0 ${w*.04}px ${w*.05}px rgba(255,255,255,.35),inset 0 -${w*.05}px ${w*.08}px rgba(0,0,0,.25)">
     ${[.3,.5,.7].map(f=>`<i style="${A}left:${f*100}%;top:12%;bottom:12%;width:${w*.03}px;margin-left:-${w*.015}px;border-radius:${w*.02}px;background:rgba(255,255,255,.16)"></i>`).join('')}
     <i style="${A}left:6%;right:6%;top:46%;height:${w*.02}px;background:rgba(0,0,0,.18);border-radius:${w*.01}px"></i></div>
    ${o.tag===false?'':`<i style="${A}left:${tx*w-ts*.12}px;top:${top-w*.02}px;width:${ts*.24}px;height:${ty*h-top-ts*.3}px;border-radius:${w*.02}px;background:#EDEEF2;box-shadow:inset 0 0 0 2px rgba(0,0,0,.1)"></i>
    <div style="${A}left:${tx*w-ts/2}px;top:${ty*h-ts/2}px;width:${ts}px;height:${ts}px">${T}</div>`}</div>`,
   parts:{tag:[tx,ty],handle:[.5,.02]}}},
 // generic toy smartwatch (no logo, no OS UI). html = side view, box w x .3w = the case; the glass face leans back above it
 // (top: -.36w, perspective rotateX(o.tilt=35deg)) and the sensor bump sticks out .05w below. back = underside view, box .7w square.
 // data-part: face, bpm (number), heart, led1, led2, sensorL, sensorR, bump (side view); bled1, bled2, bsens (back view).
 // parts = fractions of the case box (w, .3w).
 watch(w,o={}){const h=w*.3,A='position:absolute;',fw=w*.95,fh=w*.43,b=w*.7,LEDOFF='#1E5236';
  const heart=s=>`<svg data-part="heart" viewBox="0 0 100 90" width="${s}" height="${s*.9}" style="display:block;transform-origin:50% 50%"><path d="M50 86C20 62 6 46 6 28A21 21 0 0 1 50 18A21 21 0 0 1 94 28C94 46 80 62 50 86Z" fill="#3DF58A"/></svg>`;
  const nub=(part,f,col,ww)=>`<i data-part="${part}" style="${A}left:${w*f-ww/2}px;bottom:${-h*.13}px;width:${ww}px;height:${h*.09}px;border-radius:${ww/2}px ${ww/2}px ${ww*.3}px ${ww*.3}px;background:${col}"></i>`;
  return {html:`<div style="position:relative;width:${w}px;height:${h}px">
    <div data-part="face" style="${A}left:${(w-fw)/2}px;bottom:${h-2}px;width:${fw}px;height:${fh}px;transform-origin:50% 100%;transform:perspective(900px) rotateX(${o.tilt??35}deg);border-radius:${w*.08}px;background:#0E0F12;box-shadow:inset 0 0 0 ${w*.014}px #3A3D46,inset 0 ${w*.02}px 0 ${w*.014}px #55586273;overflow:hidden">
     <i style="${A}inset:0;background:linear-gradient(118deg,rgba(255,255,255,.13) 0 26%,rgba(255,255,255,0) 26.5%)"></i>
     <div style="${A}inset:0;display:flex;align-items:center;justify-content:center;gap:${w*.025}px">${heart(w*.1)}
      <b data-part="bpm" style="font:800 ${w*.27}px/1 DM;color:#fff;letter-spacing:-.02em;display:inline-block;min-width:${w*.36}px;text-align:center">92</b>
      <b style="font:600 ${w*.068}px Mono;color:rgba(255,255,255,.6);align-self:center;margin-top:${w*.07}px">BPM</b></div></div>
    <div data-part="bump" style="${A}left:${w*.26}px;width:${w*.48}px;bottom:${-h*.08}px;height:${h*.3}px;border-radius:${w*.03}px ${w*.03}px ${w*.12}px ${w*.12}px/${w*.03}px ${w*.03}px ${h*.14}px ${h*.14}px;background:linear-gradient(180deg,#2A2C33,#141519)">
     <i style="${A}left:12%;right:12%;bottom:${h*.03}px;height:${h*.05}px;border-radius:${h*.03}px;background:#3A3D46"></i></div>
    ${nub('sensorL',.341,'#8E929C',w*.05)}${nub('sensorR',.659,'#8E929C',w*.05)}${nub('led1',.4545,LEDOFF,w*.04)}${nub('led2',.5455,LEDOFF,w*.04)}
    <div style="${A}left:0;top:0;width:${w}px;height:${h}px;border-radius:${h*.36}px;background:linear-gradient(180deg,#4A4D57 0,#2A2C33 16%,#24262C 80%,#1B1C21 100%);box-shadow:0 ${h*.12}px ${h*.18}px -${h*.06}px rgba(0,0,0,.35)"></div>
    <i style="${A}left:${w*.995}px;top:${h*.2}px;width:${w*.06}px;height:${h*.4}px;border-radius:${w*.012}px ${w*.02}px ${w*.02}px ${w*.012}px;background:repeating-linear-gradient(180deg,#6A6E79 0 ${h*.04}px,#454852 ${h*.04}px ${h*.08}px)"></i>
    <i style="${A}left:${w*.99}px;top:${h*.68}px;width:${w*.03}px;height:${h*.2}px;border-radius:${w*.01}px;background:#4A4D57"></i></div>`,
   back:`<div style="position:relative;width:${b}px;height:${b}px;border-radius:${b*.3}px;background:linear-gradient(150deg,#4A4D57,#2A2C33 50%,#1D1E23);box-shadow:0 30px 40px -20px rgba(0,0,0,.45)">
    <div style="${A}left:14%;top:14%;width:72%;height:72%;border-radius:50%;background:radial-gradient(circle at 40% 35%,#2B2E36,#0E0F12 70%);box-shadow:inset 0 0 0 ${b*.012}px #55586A">
     <div style="${A}inset:8%;border-radius:50%;background:repeating-conic-gradient(rgba(255,255,255,.10) 0 2deg,transparent 2deg 15deg);-webkit-mask:radial-gradient(circle,transparent 62%,#000 63% 72%,transparent 73%)"></div>
     ${[[.5,.2],[.8,.5],[.5,.8],[.2,.5]].map(([x,y])=>`<i data-part="bsens" style="${A}left:${x*100}%;top:${y*100}%;width:${b*.09}px;height:${b*.09}px;margin:-${b*.045}px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#B7BAC2,#6A6E79)"></i>`).join('')}
     <i data-part="bled1" style="${A}left:42%;top:50%;width:${b*.08}px;height:${b*.08}px;margin:-${b*.04}px;border-radius:50%;background:${LEDOFF}"></i>
     <i data-part="bled2" style="${A}left:58%;top:50%;width:${b*.08}px;height:${b*.08}px;margin:-${b*.04}px;border-radius:50%;background:${LEDOFF}"></i></div></div>`,
   parts:{led1:[.4545,1.05],led2:[.5455,1.05],sensorL:[.341,1.05],sensorR:[.659,1.05],crown:[1.03,.4],face:[.5,-.6]}}}, // 006: festival wristband seen flat, box w x h (h = o.h || .42w). outer = closed band (woven stripes, white snap clasp left,
 // hang tag right with o.tag, white print o.label='TOKEN' or a white o.icon in the middle; data-part="print").
 // inner = same silhouette as a cream sleeve with field rows: o.fields = [[label, value, part, 'clock'?], ...], o.avatar (drawn
 // person, data-part="photo"), o.footer (data-part="footer"), o.corner (small corner tag). Each row is data-part=<part> and has a
 // <b class="hl"> highlight bar (scaleX 0 -> 1 to light it). A 'clock' row gets a ring (data-part="clock") + text (data-part="clocktxt").
 // mini = a small band (o.mw = 60 px wide, .37 tall) for door handles and list rows.
 band(w,o={}){const h=o.h||w*.42,col=o.color||ORANGE,A='position:absolute;',r=Math.min(h*.24,w*.08),st=Math.max(4,w*.012);
  const weave=c=>`repeating-linear-gradient(135deg,rgba(0,0,0,.09) 0 ${st}px,rgba(0,0,0,0) ${st}px ${2*st}px),${c}`;
  const fs=o.fs||w*.038,rh=fs*1.95,top=h*.08,lx=o.avatar?w*.25:w*.06;
  const rows=(o.fields||[]).map(([k,v,part,kind],i)=>`<div data-part="${part||'f'+i}" style="${A}left:${i<3||!o.avatar?lx:w*.06}px;right:${w*.05}px;top:${top+i*rh}px;height:${rh*.86}px;display:flex;align-items:center;font:600 ${fs}px Mono;color:${INK};white-space:nowrap">
     <b class="hl" style="${A}left:-${fs*.4}px;right:0;top:0;bottom:0;border-radius:${fs*.3}px;background:rgba(201,240,78,.55);transform:scaleX(0);transform-origin:0 50%"></b>
     <span style="position:relative;display:inline-block;min-width:${fs*.62*8.2}px;opacity:.55">${k}</span><span style="position:relative">${v}</span>
     ${kind==='clock'?`<svg viewBox="0 0 100 100" style="position:relative;width:${fs*1.5}px;height:${fs*1.5}px;margin-left:${fs*.6}px;overflow:visible"><circle cx="50" cy="50" r="40" fill="none" stroke="rgba(0,0,0,.12)" stroke-width="14"/><circle data-part="clock" cx="50" cy="50" r="40" fill="none" stroke="#86B21C" stroke-width="14" stroke-linecap="round" stroke-dasharray="251.3" stroke-dashoffset="0" transform="rotate(-90 50 50)"/></svg><span data-part="clocktxt" style="position:relative;margin-left:${fs*.4}px;font-size:${fs*.85}px;color:#5E7F12">60:00</span>`:''}</div>`).join('');
  const av=o.avatar?`<div data-part="photo" style="${A}left:${w*.05}px;top:${top+rh*.15}px;width:${w*.16}px;height:${w*.16}px;border-radius:50%;overflow:hidden;background:#DCEBFF;box-shadow:0 0 0 ${w*.006}px ${INK}">
     <i style="${A}left:30%;top:20%;width:40%;height:40%;border-radius:50%;background:#E2A57E"></i><i style="${A}left:26%;top:12%;width:48%;height:24%;border-radius:50% 50% 30% 30%;background:#2B2233"></i>
     <i style="${A}left:12%;top:64%;width:76%;height:60%;border-radius:50% 50% 0 0;background:#8BF3E2"></i></div>`:'';
  const clasp=`<div style="${A}left:${w*.03}px;top:${h*.14}px;width:${Math.max(w*.09,h*.22)}px;height:${h*.72}px;border-radius:${Math.max(3,w*.022)}px;background:linear-gradient(160deg,#fff,#E2E4EA);box-shadow:0 ${h*.03}px ${h*.06}px rgba(0,0,0,.25)"><i style="${A}left:50%;top:50%;width:${h*.16}px;height:${h*.16}px;margin:-${h*.08}px;border-radius:50%;background:${LIME};box-shadow:0 0 0 ${Math.max(1,h*.02)}px #6E9417"></i></div>`;
  const tag=o.tag?`<div style="${A}left:${w*.8}px;top:${h*.2}px;width:${w*.165}px;height:${h*.6}px;border-radius:${w*.02}px;background:#fff;box-shadow:0 ${h*.03}px ${h*.06}px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;font:700 ${w*.026}px DM;color:${INK}">${o.tag}</div>`:'';
  const mid=o.icon?`<div data-part="print" style="${A}left:50%;top:50%;width:${h*.6}px;height:${h*.6}px;margin:-${h*.3}px">${o.icon.replace('<svg','<svg width="100%" height="100%"')}</div>`
    :`<div data-part="print" style="${A}left:0;right:0;top:0;bottom:0;display:flex;align-items:center;justify-content:center;font:800 ${h*.26}px DM;color:#fff;letter-spacing:${h*.02}px;text-shadow:0 ${h*.02}px 0 rgba(0,0,0,.18)">${o.label??'TOKEN'}</div>`;
  const mw=o.mw||60,mh=mw*.37,ms=Math.max(2,mw*.03);
  return {h,
   outer:`<div style="${A}inset:0;border-radius:${r}px;background:${weave(col)};box-shadow:inset 0 ${h*.05}px 0 rgba(255,255,255,.35),inset 0 -${h*.05}px 0 rgba(0,0,0,.15),0 ${h*.08}px ${h*.12}px -${h*.04}px rgba(20,20,40,.45)">${clasp}${mid}${tag}</div>`,
   inner:`<div style="${A}inset:0;border-radius:${r}px;background:rgba(255,249,238,.97);box-shadow:inset 0 0 0 ${Math.max(3,h*.016)}px ${col},0 ${h*.08}px ${h*.12}px -${h*.04}px rgba(20,20,40,.35)">
     ${av}${rows}${o.footer?`<div data-part="footer" style="${A}left:${w*.06}px;bottom:${h*.06}px;font:600 ${fs*.66}px Mono;color:rgba(24,24,28,.7)">${o.footer}</div>`:''}
     ${o.corner?`<div style="${A}right:${w*.03}px;top:${h*.05}px;padding:${fs*.15}px ${fs*.5}px;border-radius:99px;background:rgba(255,255,255,.85);box-shadow:0 0 0 2px rgba(0,0,0,.1);font:600 ${fs*.55}px Mono;color:rgba(24,24,28,.6)">${o.corner}</div>`:''}</div>`,
   mini:`<div style="position:relative;width:${mw}px;height:${mh}px;border-radius:${mh*.3}px;background:repeating-linear-gradient(135deg,rgba(0,0,0,.1) 0 ${ms}px,rgba(0,0,0,0) ${ms}px ${2*ms}px),${col};box-shadow:inset 0 ${mh*.08}px 0 rgba(255,255,255,.35),0 ${mh*.15}px ${mh*.3}px -${mh*.1}px rgba(20,20,40,.45)">
     <i style="${A}left:${mw*.05}px;top:${mh*.18}px;width:${mw*.16}px;height:${mh*.64}px;border-radius:${mh*.12}px;background:#fff"></i>
     ${o.icon?`<div style="${A}left:50%;top:50%;width:${mh*.8}px;height:${mh*.8}px;margin:-${mh*.4}px 0 0 -${mh*.3}px">${o.icon.replace('<svg','<svg width="100%" height="100%"')}</div>`:''}</div>`}},
 // 006: toy app building (flat shapes): roof with a pixel-heart sign + o.sign, window (data-part="win", with data-part="eyes"),
 // arched door (data-part="door", swings on its left hinge with rotateY), round handle (data-part="handle"), door scanner lens
 // (data-part="scanner"). Box w x h. parts = fractions of w,h. o: {color, roof, door, sign} (sign: '' = plain roof, add your own plate).
 house(w,h,o={}){const A='position:absolute;',col=o.color||'#8C7DFF',roof=o.roof||'#5B47FF',px=h*.016;
  const heart=[[1,0],[3,0],[0,1],[1,1],[2,1],[3,1],[4,1],[0,2],[1,2],[2,2],[3,2],[4,2],[1,3],[2,3],[3,3],[2,4]].map(([x,y])=>`<i style="${A}left:${x*px}px;top:${y*px}px;width:${px}px;height:${px}px;background:#fff"></i>`).join('');
  return {html:`<div style="position:relative;width:${w}px;height:${h}px">
    <i style="${A}left:-${w*.08}px;top:${h*.94}px;width:${w*1.16}px;height:${h*.12}px;border-radius:50%;background:radial-gradient(ellipse,rgba(20,40,30,.28),rgba(20,40,30,0) 70%)"></i>
    <div style="${A}left:0;top:${h*.2}px;width:${w}px;height:${h*.8}px;border-radius:${w*.05}px ${w*.05}px ${w*.03}px ${w*.03}px;background:linear-gradient(180deg,${col},${col} 85%,rgba(0,0,0,.08) 85%),${col};box-shadow:0 ${h*.04}px ${h*.06}px -${h*.03}px rgba(20,20,40,.4)"></div>
    <div style="${A}left:-${w*.06}px;top:0;width:${w*1.12}px;height:${h*.24}px;border-radius:${w*.07}px ${w*.07}px ${w*.03}px ${w*.03}px;background:${roof};display:flex;align-items:center;justify-content:center;gap:${w*.04}px">
     ${o.sign===''?'':`<div style="position:relative;width:${5*px}px;height:${5*px}px">${heart}</div><b style="font:600 ${h*.09}px Mono;color:#fff">${o.sign??'PixelPlay'}</b>`}</div>
    <div data-part="win" style="${A}left:${w*.08}px;top:${h*.32}px;width:${w*.3}px;height:${h*.24}px;border-radius:${w*.03}px;background:#E4ECFF;box-shadow:inset 0 0 0 ${w*.018}px #4B39D9;overflow:hidden">
     <div data-part="eyes" style="${A}inset:0;opacity:0"><i style="${A}left:24%;top:30%;width:18%;height:34%;border-radius:50%;background:${INK}"></i><i style="${A}left:58%;top:30%;width:18%;height:34%;border-radius:50%;background:${INK}"></i></div></div>
    <div style="${A}left:${w*.44}px;top:${h*.42}px;width:${w*.41}px;height:${h*.58}px;border-radius:${w*.2}px ${w*.2}px 0 0;background:#2B2F4A"></div>
    <div data-part="door" style="${A}left:${w*.44}px;top:${h*.42}px;width:${w*.41}px;height:${h*.58}px;border-radius:${w*.2}px ${w*.2}px 0 0;background:${o.door||'#FFF2D8'};box-shadow:inset 0 0 0 ${w*.018}px rgba(120,90,30,.28);transform-origin:0 50%">
     <i data-part="handle" style="${A}left:72%;top:52%;width:${w*.07}px;height:${w*.07}px;border-radius:50%;background:#F2C94C;box-shadow:0 0 0 ${w*.012}px #B88A1C"></i></div>
    <i data-part="scanner" style="${A}left:${w*.6}px;top:${h*.33}px;width:${w*.09}px;height:${w*.09}px;border-radius:50%;background:#7E8F4A;box-shadow:0 0 0 ${w*.014}px ${INK}"></i></div>`,
   parts:{door:[.645,.71],handle:[.76,.75],win:[.23,.44],scanner:[.645,.37]}}},
 // 006: toy gatehouse tower (white wall, steel trim, INDIGO roof strip, plain-text sign plate o.sign). Layers: data-part="inside"
 // (lime scanner arch data-part="arch" with a bar data-part="scanbar", a steel safe data-part="safe" with a data-part="vault" slot and
 // a hinged data-part="safedoor"), then data-part="front" (wall, window with roll-down data-part="blind", hinged data-part="door")
 // that can fade to show the inside. parts = fractions of w,h.
 gatehouse(w,h,o={}){const A='position:absolute;',S0='#8E929C';
  return {html:`<div style="position:relative;width:${w}px;height:${h}px">
    <i style="${A}left:-${w*.08}px;top:${h*.96}px;width:${w*1.16}px;height:${h*.07}px;border-radius:50%;background:radial-gradient(ellipse,rgba(20,40,30,.28),rgba(20,40,30,0) 70%)"></i>
    <div data-part="inside" style="${A}left:${w*.02}px;top:${h*.12}px;width:${w*.96}px;height:${h*.88}px;border-radius:${w*.04}px;background:linear-gradient(180deg,#E7E9F2,#D5D8E4);box-shadow:inset 0 0 0 ${w*.025}px ${S0}">
     <div data-part="arch" style="${A}left:${w*.02}px;top:${h*.3}px;width:${w*.5}px;height:${h*.58}px;border:${w*.035}px solid ${LIME};border-bottom:none;border-radius:${w*.25}px ${w*.25}px 0 0;box-sizing:border-box;opacity:0;box-shadow:0 0 ${w*.08}px ${LIME}">
      <i data-part="scanbar" style="${A}left:0;right:0;top:0;height:${w*.03}px;background:${LIME};box-shadow:0 0 ${w*.08}px ${w*.03}px rgba(201,240,78,.8);opacity:0"></i></div>
     <div data-part="safe" style="${A}left:${w*.52}px;top:${h*.6}px;width:${w*.42}px;height:${h*.25}px;border-radius:${w*.04}px;background:#4A4D57;box-shadow:inset 0 0 0 ${w*.02}px #6A6E79">
      <div data-part="vault" style="${A}left:12%;top:14%;right:12%;bottom:14%;border-radius:${w*.02}px;background:#2A2C33"></div>
      <div data-part="safedoor" style="${A}inset:0;border-radius:${w*.04}px;background:${G.steel};box-shadow:inset 0 0 0 ${w*.015}px rgba(0,0,0,.2);transform-origin:0 50%">
       <div data-part="dial" style="${A}left:50%;top:50%;width:${w*.17}px;height:${w*.17}px;margin:-${w*.085}px;border-radius:50%;background:radial-gradient(circle,#F4F5F7 0 30%,#8E929C 32%);box-shadow:0 0 0 ${w*.012}px #4A4D57">
        <i style="${A}left:46%;top:4%;width:8%;height:30%;background:#2A2C33;border-radius:2px"></i></div></div></div></div>
    <div data-part="front" style="${A}left:0;top:0;width:${w}px;height:${h}px">
     <div style="${A}left:0;top:${h*.12}px;width:${w}px;height:${h*.88}px;border-radius:${w*.04}px;background:linear-gradient(180deg,#FFFFFF,#F1F2F6);box-shadow:inset 0 0 0 ${w*.025}px ${S0},0 ${h*.03}px ${h*.04}px -${h*.02}px rgba(20,20,40,.4)"></div>
     <div data-part="win" style="${A}left:${w*.52}px;top:${h*.3}px;width:${w*.38}px;height:${h*.19}px;border-radius:${w*.03}px;background:#CFE3FF;box-shadow:inset 0 0 0 ${w*.022}px ${S0};overflow:hidden">
      <div data-part="blind" style="${A}left:0;right:0;top:0;height:100%;background:repeating-linear-gradient(180deg,#B7BAC2 0 ${h*.016}px,#8E929C ${h*.016}px ${h*.024}px);transform:scaleY(0);transform-origin:50% 0"></div></div>
     <div style="${A}left:${w*.06}px;top:${h*.58}px;width:${w*.4}px;height:${h*.42}px;border-radius:${w*.2}px ${w*.2}px 0 0;background:#2B2F4A"></div>
     <div data-part="door" style="${A}left:${w*.06}px;top:${h*.58}px;width:${w*.4}px;height:${h*.42}px;border-radius:${w*.2}px ${w*.2}px 0 0;background:#E3E6EE;box-shadow:inset 0 0 0 ${w*.02}px ${S0};transform-origin:0 50%">
      <i style="${A}left:72%;top:55%;width:${w*.06}px;height:${w*.06}px;border-radius:50%;background:${S0}"></i></div></div>
    <div style="${A}left:-${w*.05}px;top:0;width:${w*1.1}px;height:${h*.13}px;border-radius:${w*.06}px ${w*.06}px ${w*.02}px ${w*.02}px;background:${INDIGO}"></div>
    <div style="${A}left:${w*.12}px;top:${h*.155}px;width:${w*.76}px;height:${h*.11}px;border-radius:${w*.03}px;background:#fff;box-shadow:inset 0 0 0 ${w*.015}px ${S0};display:flex;align-items:center;justify-content:center;font:700 ${h*.07}px DM;color:${INK}">${o.sign??'Google'}</div></div>`,
   parts:{door:[.26,.79],win:[.71,.395],safe:[.75,.84],arch:[.27,.68]}}},
 // 010: toy steel safe (no logo). outer = closed: steel box, hinged front door (data-part="door", transform-origin left: swing it
 // with rotateY(-100deg)), round dial (data-part="dial"), 3 bolt studs, handle, a chunky orange padlock hanging on the handle
 // (data-part="lock", its svg shackle data-part="shackle" can lift). Behind the door: dark indigo interior (data-part="interior")
 // with a lime light (data-part="glow", opacity 0 -> 1) and an empty dashed slot (data-part="slot"). inner = the same safe already
 // open (door swung, lock off, glow on). Box w x h. parts = fractions of w,h.
 vault(w,h=w){const A='position:absolute;',r=w*.12,dr=w*.08,lw=Math.max(2,w*.012);
  const html=open=>`<div style="position:relative;width:${w}px;height:${h}px">
    <i style="${A}left:${w*.04}px;right:${w*.04}px;bottom:-${h*.05}px;height:${h*.1}px;border-radius:50%;background:radial-gradient(ellipse,rgba(20,20,40,.3),rgba(20,20,40,0) 70%)"></i>
    <div style="${A}inset:0;border-radius:${r}px;background:${G.steel};box-shadow:0 ${h*.06}px ${h*.1}px -${h*.04}px rgba(20,20,40,.5),inset 0 ${w*.02}px 0 rgba(255,255,255,.45),inset 0 -${w*.03}px ${w*.05}px rgba(0,0,0,.25)"></div>
    <div data-part="interior" style="${A}left:${w*.1}px;top:${h*.1}px;width:${w*.8}px;height:${h*.8}px;border-radius:${dr}px;overflow:hidden;background:radial-gradient(circle at 50% 50%,#3B2AA8,#14122B 72%);box-shadow:inset 0 0 ${w*.08}px rgba(0,0,0,.65)">
     <div data-part="glow" style="${A}inset:0;background:radial-gradient(circle at 50% 50%,rgba(201,240,78,.6),rgba(201,240,78,0) 66%);opacity:${open?1:0}"></div>
     <div data-part="slot" style="${A}left:${w*.17}px;top:${h*.08}px;width:${w*.46}px;height:${h*.64}px;border-radius:${w*.05}px;border:${lw}px dashed rgba(201,240,78,.7);box-sizing:border-box"></div></div>
    <div data-part="door" style="${A}left:${w*.06}px;top:${h*.06}px;width:${w*.88}px;height:${h*.88}px;border-radius:${dr}px;background:linear-gradient(150deg,#DDE0E6,#A4A8B1 55%,#70747E);box-shadow:inset 0 0 0 ${w*.015}px rgba(0,0,0,.18),inset 0 ${w*.02}px 0 rgba(255,255,255,.55);transform-origin:0 50%;transform:perspective(${w*4}px) rotateY(${open?-100:0}deg)">
     ${[.2,.5,.8].map(f=>`<i style="${A}right:${w*.035}px;top:${f*100}%;width:${w*.06}px;height:${w*.06}px;margin-top:-${w*.03}px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#8E929C 70%);box-shadow:0 0 0 ${w*.006}px rgba(0,0,0,.25)"></i>`).join('')}
     <div data-part="dial" style="${A}left:${w*.13}px;top:50%;width:${w*.36}px;height:${w*.36}px;margin-top:-${w*.18}px;border-radius:50%;background:radial-gradient(circle,#F4F5F7 0 26%,#9EA2AB 28% 60%,#5E626C 62%);box-shadow:0 0 0 ${w*.016}px #4A4D57,0 ${w*.02}px ${w*.03}px rgba(0,0,0,.3)">
      <i style="${A}left:46%;top:6%;width:8%;height:26%;background:#2A2C33;border-radius:2px"></i></div>
     <i style="${A}left:${w*.6}px;top:${h*.34}px;width:${w*.07}px;height:${h*.32}px;border-radius:${w*.035}px;background:linear-gradient(90deg,#4A4D57,#2A2C33);box-shadow:0 ${w*.01}px ${w*.02}px rgba(0,0,0,.35)"></i></div>
    <div data-part="lock" style="${A}left:${w*.55}px;top:${h*.5}px;width:${w*.3}px;height:${w*.345}px;${open?'opacity:0;':''}filter:drop-shadow(0 ${w*.015}px ${w*.02}px rgba(0,0,0,.35))">
     <svg viewBox="0 0 100 115" width="100%" height="100%" style="overflow:visible;display:block"><path data-part="shackle" d="M28 50V30A22 22 0 0 1 72 30V50" fill="none" stroke="#C9CCD3" stroke-width="13" stroke-linecap="round"/>
      <rect x="8" y="44" width="84" height="68" rx="17" fill="#FF6B2C" stroke="#18181c" stroke-width="5"/><rect x="16" y="50" width="68" height="14" rx="7" fill="#FFB27A" opacity=".7"/>
      <circle cx="50" cy="76" r="9" fill="#18181c"/><path d="M50 80V96" stroke="#18181c" stroke-width="8" stroke-linecap="round"/></svg></div></div>`;
  return {outer:html(false),inner:html(true),parts:{dial:[.37,.5],lock:[.7,.67],slot:[.5,.5],center:[.5,.5]}}},
 // 012: toy server tower (graphite, no logo). Box w x h. data-part: screen (dark glass, top 30 %, empty: fill it from the episode),
 // led0..led3 (green drive-bay LEDs, blink them from the episode), slot (dashed lime slot on the face), sign (plain mono tag on top,
 // text o.sign = 'server'). parts = fractions of w,h.
 server(w,h,o={}){const A='position:absolute;',r=w*.1;
  return {html:`<div style="position:relative;width:${w}px;height:${h}px">
    <i style="${A}left:-${w*.12}px;right:-${w*.12}px;bottom:-${h*.045}px;height:${h*.09}px;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.5),rgba(0,0,0,0) 70%)"></i>
    <div style="${A}inset:0;border-radius:${r}px;background:linear-gradient(150deg,#3A3E4C,#191B23);box-shadow:inset 0 0 0 2px #55586A,inset 0 ${w*.03}px ${w*.04}px rgba(255,255,255,.08),0 ${h*.05}px ${h*.08}px -${h*.03}px rgba(0,0,0,.55)">
     <div data-part="screen" style="${A}left:${w*.08}px;right:${w*.08}px;top:${w*.08}px;height:${h*.3-w*.08}px;border-radius:${w*.06}px;background:#0B0D12;box-shadow:inset 0 0 0 2px rgba(255,255,255,.08);overflow:hidden"></div>
     ${[0,1,2,3].map(i=>`<div style="${A}left:${w*.08}px;right:${w*.08}px;top:${h*(.35+i*.1)}px;height:${h*.075}px;border-radius:${w*.03}px;background:#262935;box-shadow:inset 0 3px 6px rgba(0,0,0,.5)">
      <i style="${A}left:${w*.06}px;top:50%;width:${w*.36}px;height:${Math.max(2,w*.016)}px;margin-top:-${w*.008}px;background:rgba(255,255,255,.08)"></i>
      <i data-part="led${i}" style="${A}right:${w*.06}px;top:50%;width:${w*.045}px;height:${w*.045}px;margin-top:-${w*.0225}px;border-radius:50%;background:#1FA855;box-shadow:0 0 ${w*.04}px #1FA855"></i></div>`).join('')}
     <div data-part="slot" style="${A}left:${w*.22}px;width:${w*.56}px;top:${h*.8}px;height:${w*.09}px;border-radius:${w*.045}px;border:${Math.max(2,w*.012)}px dashed rgba(201,240,78,.75);box-sizing:border-box"></div></div>
    <div data-part="sign" style="${A}left:50%;top:-${w*.21}px;transform:translateX(-50%);padding:${w*.02}px ${w*.07}px;border-radius:${w*.05}px;background:#262935;box-shadow:inset 0 0 0 2px #55586A;font:600 ${w*.11}px Mono;color:#F4EFE3;white-space:nowrap">${o.sign??'server'}</div></div>`,
   parts:{screen:[.5,.15],slot:[.5,.82],sign:[.5,-.13],center:[.5,.5]}}},

 // 013: generic toy QWERTY phone keyboard (no logos, no globe/emoji keys, plain "space"). Native layout at w = 1080 (all px scale with w):
 // tray w x .62w; keys 96 x 140 on a 108 x 160 pitch. Row 1 Q-P centres 54 + 108 i (y 40-180), row 2 A-L +54 (y 200-340), row 3 Z-M
 // centred (y 360-500) with shift / delete, row 4 "123" / space (270-810) / return (y 520-640).
 // Returns {html, w, h, key(L), cell(L)} (rects {x0, x1, y0, y1, cx, cy} in keyboard px) and mount(parent, x, y) -> live keyboard K with
 // two layers: painted keys (never move) and the hit boxes (one per letter, filling its pitch cell). See STYLE.md for K's methods.
 keyboard(w,o={}){const k=w/1080,H=w*.62,A='position:absolute;',R1='QWERTYUIOP',R2='ASDFGHJKL',R3='ZXCVBNM',L={};
  R1.split('').forEach((c,i)=>L[c]={cx:54+108*i,y0:40,y1:180});R2.split('').forEach((c,i)=>L[c]={cx:108+108*i,y0:200,y1:340});R3.split('').forEach((c,i)=>L[c]={cx:216+108*i,y0:360,y1:500});
  const key=c=>{const q=L[c];return {x0:(q.cx-48)*k,x1:(q.cx+48)*k,y0:q.y0*k,y1:q.y1*k,cx:q.cx*k,cy:(q.y0+70)*k}};
  const cell=c=>{const q=L[c];return {x0:(q.cx-54)*k,x1:(q.cx+54)*k,y0:(q.y0-10)*k,y1:(q.y1+10)*k,cx:q.cx*k,cy:(q.y0+70)*k}};
  const kst=`border-radius:${14*k}px;background:linear-gradient(180deg,#2C303B,#1F222A);box-shadow:inset 0 ${1.5*k}px 0 rgba(255,255,255,.10),0 ${4*k}px ${6*k}px rgba(0,0,0,.45);`;
  const fk=(x0,x1,y0,y1,lab,fs=.032)=>`<div style="${A}left:${x0*k}px;top:${y0*k}px;width:${(x1-x0)*k}px;height:${(y1-y0)*k}px;${kst}display:flex;align-items:center;justify-content:center;font:700 ${fs*w}px DM;color:rgba(244,239,227,.75)">${lab}</div>`;
  const keys=Object.keys(L).map(c=>{const r=key(c);return `<div data-key="${c}" style="${A}left:${r.x0}px;top:${r.y0}px;width:${r.x1-r.x0}px;height:${r.y1-r.y0}px;${kst}">
     <span style="${A}left:0;right:0;top:0;bottom:0;display:flex;align-items:center;justify-content:center;font:700 ${.055*w}px DM;color:#F4EFE3">${c}</span></div>`}).join('');
  const html=`<div style="position:relative;width:${w}px;height:${H}px">
    <div style="${A}inset:0;border-radius:${.03*w}px;background:#15171E;box-shadow:inset 0 ${2*k}px 0 rgba(255,255,255,.05),0 ${30*k}px ${60*k}px rgba(0,0,0,.5)"></div>
    <div data-part="paint" style="${A}inset:0">${keys}${fk(12,150,360,500,'⇧',.045)}${fk(930,1068,360,500,'⌫',.04)}${fk(12,258,520,640,'123')}${fk(270,810,520,640,'space')}${fk(822,1068,520,640,'return')}</div>
    <div data-part="boxes" style="${A}inset:0">${Object.keys(L).map(c=>`<div data-box="${c}" style="${A}left:0;top:0;box-sizing:border-box;border-radius:${10*k}px">
      <span style="${A}left:${7*k}px;top:${3*k}px;font:${20*k}px Mono;color:rgba(160,240,215,.8)">${c}</span></div>`).join('')}</div>
    <div data-part="bar" style="${A}left:-${40*k}px;width:${w+80*k}px;height:${14*k}px;border-radius:${7*k}px;background:${LIME};box-shadow:0 0 ${30*k}px ${10*k}px rgba(201,240,78,.75);display:none"></div></div>`;
  const kb={html,w,h:H,key,cell,letters:Object.keys(L)};
  kb.mount=(parent,x,y)=>{const el=mk(html,'abs',parent);el.style.display='block';pos(el,x,y);
   const keyEl={},lab={},box={},boxLab={};
   el.querySelectorAll('[data-key]').forEach(d=>{keyEl[d.dataset.key]=d;lab[d.dataset.key]=d.firstElementChild});
   el.querySelectorAll('[data-box]').forEach(d=>{box[d.dataset.box]=d;boxLab[d.dataset.box]=d.firstElementChild});
   const bar=el.querySelector('[data-part=bar]');
   const ST={norm:{bc:[92,242,194,1],fc:[92,242,194,.16],bw:3,gl:.45},win:{bc:[201,240,78,1],fc:[201,240,78,.3],bw:4,gl:.95},
     lose:{bc:[255,77,90,.9],fc:[217,54,62,.12],bw:3,gl:.25},dim:{bc:[92,242,194,.3],fc:[92,242,194,.04],bw:3,gl:.05},bright:{bc:[150,255,220,1],fc:[92,242,194,.24],bw:3.5,gl:.85}};
   const KF={},FL=[],RG=[],XR=[],PF=[];kb.letters.forEach(c=>KF[c]=[]);
   const K={el,kb,ST,mods:[],keyEl,box,
    at:(c,cel)=>{const r=(cel?cell:key)(c);return {x0:r.x0+x,x1:r.x1+x,y0:r.y0+y,y1:r.y1+y,cx:r.cx+x,cy:r.cy+y}},
    // animate one box's edges (keyboard px) and/or style; rect null keeps the edges, style null keeps the look
    boxTo(c,t,d=.35,rect=null,st=null,o={}){KF[c].push({t,d:Math.max(d,.001),r:rect,s:st?ST[st]||st:null});
      if(!o.silent&&d>.05)asfx(st==='lose'||st==='dim'?'tick':'bloop',t,o.gain??(st==='lose'?.22:.14),st==='lose'||st==='dim'?600:undefined);return K},
    grow(c,t,d,px,st=null,o={}){const r=cell(c);return K.boxTo(c,t,d,{x0:r.x0-px*k,x1:r.x1+px*k,y0:r.y0-px*k,y1:r.y1+px*k},st,o)},
    stateReset(t,d=.3){kb.letters.forEach(c=>K.boxTo(c,t,d,cell(c),'norm',{silent:true}));return K},
    // seeded random small layout (the grid "breathes" after a typed letter); o.big / o.small = letters that win / lose a little more
    breathe(t,seed=1,o={}){let s=seed*9301+49297;const rnd=()=>(s=(s*9301+49297)%233280)/233280;
      kb.letters.forEach(c=>{const r=cell(c),g=(o.big||'').includes(c)?18+rnd()*10:(o.small||'').includes(c)?-22-rnd()*8:(rnd()-.5)*24;
        const sx=(rnd()-.5)*14;K.boxTo(c,t,.12,r,'norm',{silent:true});
        K.boxTo(c,t+.12,.26,{x0:r.x0-(g+sx)*k,x1:r.x1+(g-sx)*k,y0:r.y0-g*.6*k,y1:r.y1+g*.6*k},(o.big||'').includes(c)?'bright':(o.small||'').includes(c)?'dim':'norm',{silent:true})});
      asfx('bloop',t+.12,.18);return K},
    flash(c,t,o={}){FL.push([c,t,o.box!==false,!!o.key,o.amt??1,o.color||[255,255,255]]);return K},
    ring(c,t0,t1,col){RG.push([c,t0,t1,col]);return K},
    xrayOn(t,d=.6){XR.push([t,1,d]);asfx('zap',t,.35);return K},
    xrayOff(t,d=.6){XR.push([t,0,d]);asfx('zap',t,.22);return K},
    paintFade(t0,t1,op=.35,d=.4){PF.push([t0,t1,op,d]);return K}};
   const lerpS=(a,b,p)=>({bc:a.bc.map((v,i)=>lerp(v,b.bc[i],p)),fc:a.fc.map((v,i)=>lerp(v,b.fc[i],p)),bw:lerp(a.bw,b.bw,p),gl:lerp(a.gl,b.gl,p)});
   const lerpR=(a,b,p)=>({x0:lerp(a.x0,b.x0,p),x1:lerp(a.x1,b.x1,p),y0:lerp(a.y0,b.y0,p),y1:lerp(a.y1,b.y1,p)});
   const rgba=(c,m=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${(c[3]*m).toFixed(3)})`;
   items.push(t=>{
    // x-ray: a scan bar sweeps down; above it the paint drops to .35 and the boxes show
    const XS=XR.slice().sort((a,b)=>a[0]-b[0]);let barY=null;
    for(const [xt,on,d] of XS){const s=(t-xt)/d;if(s>0&&s<1.12)barY=clamp(s)*H}
    show(bar,barY!==null);if(barY!==null)bar.style.top=(barY-7*k)+'px';
    const vis=f=>{let v=0;for(const [xt,on,d] of XS){if(t<xt)break;const e=clamp(((t-xt)/d-f)/.12);v=lerp(v,on,e)}return v};
    let pf=1;for(const [a,b,op,d] of PF){if(t<a)continue;pf*=t<b?lerp(1,op,eio((t-a)/d)):lerp(lerp(1,op,eio((b-a)/d)),1,eio((t-b)/d))}
    for(const c of kb.letters){const kr=key(c),v=vis(kr.cy/H);
     // painted key
     let dx=0,bl=0,sk=0,op=lerp(1,.35,v)*pf,fl=0,rc=null;
     for(const m of K.mods){const r=m(t,c,kr);if(r){dx+=r.dx||0;bl+=r.blur||0;sk+=r.skew||0;if(r.op!==undefined)op*=r.op}}
     for(const [fc,ft,,fk] of FL)if(fc===c&&fk&&t>=ft&&t<ft+.45)fl=Math.max(fl,1-(t-ft)/.45);
     for(const [rc0,a,b,col] of RG)if(rc0===c&&t>=a&&t<=b+.3)rc=[col,eo((t-a)/.2)*(1-eo((t-b)/.3))];
     const ke=keyEl[c];ke.style.opacity=op.toFixed(3);
     ke.style.background=fl>0?`linear-gradient(180deg,rgba(255,255,255,${(.25+.6*fl).toFixed(2)}),rgba(230,240,255,${(.15+.5*fl).toFixed(2)}))`:'';
     ke.style.boxShadow=rc?`inset 0 ${1.5*k}px 0 rgba(255,255,255,.10),0 0 0 ${(5*k*rc[1]).toFixed(1)}px ${rc[0]},0 0 ${18*k}px ${rc[0]}`:'';
     lab[c].style.transform=dx||sk?`translateX(${dx.toFixed(1)}px) skewX(${sk.toFixed(1)}deg)`:'';lab[c].style.filter=bl>.2?`blur(${bl.toFixed(1)}px)`:'';
     // hit box
     const b=box[c];if(!show(b,v>.002))continue;
     let st=ST.norm,r=cell(c);for(const f of KF[c]){if(t<f.t)continue;const p=eio((t-f.t)/f.d);if(f.r)r=lerpR(r,f.r,p);if(f.s)st=lerpS(st,f.s,p)}
     let bf=0,bcol=[255,255,255];for(const [fc,ft,fb,,fa,fcol] of FL)if(fc===c&&fb&&t>=ft&&t<ft+.4&&fa*(1-(t-ft)/.4)>bf){bf=fa*(1-(t-ft)/.4);bcol=fcol}
     Object.assign(b.style,{left:r.x0+'px',top:r.y0+'px',width:Math.max(0,r.x1-r.x0)+'px',height:Math.max(0,r.y1-r.y0)+'px',opacity:v.toFixed(3),
      border:`${(st.bw*k).toFixed(1)}px solid ${rgba(st.bc)}`,background:bf>0?`rgba(${bcol.join(',')},${(.7*bf).toFixed(2)})`:rgba(st.fc),
      boxShadow:`0 0 ${(18*k).toFixed(1)}px ${rgba(st.bc,st.gl)},inset 0 0 ${(14*k).toFixed(1)}px ${rgba(st.bc,st.gl*.5)}`});
     boxLab[c].style.opacity=(r.x1-r.x0)>34*k?1:0;}});
   return K};
  return kb},
 // 013: generic toy first-generation phone (no logo): silver rim, black face, grille slot, round home button with a rounded-square glyph.
 // Screen 2:3 (data-part="screen") with a toy DEV.keyboard in its bottom part. -> {html, h, screen: {x, y, w, h}, kb, kbX, kbY, parts}
 phone2007(w,o={}){const A='position:absolute;',h=w*1.9,sw=w*.8,sh=w*1.2,sx=w*.1,sy=w*.35,KB=DEV.keyboard(sw),ky=sh-KB.h;
  const bub=(l,t,ww,c)=>`<i style="${A}${l}top:${t}px;width:${ww}px;height:${sw*.075}px;border-radius:${sw*.04}px;background:${c}"></i>`;
  return {html:`<div style="position:relative;width:${w}px;height:${h}px">
    <div style="${A}inset:0;border-radius:${w*.14}px;background:linear-gradient(150deg,#F2F3F6,#B9BDC6 45%,#8E929C);box-shadow:0 ${w*.12}px ${w*.16}px -${w*.06}px rgba(0,0,0,.6)"></div>
    <div style="${A}inset:${w*.022}px;border-radius:${w*.125}px;background:linear-gradient(160deg,#25262B,#0A0A0C 60%);box-shadow:inset 0 0 0 ${w*.006}px rgba(255,255,255,.12)"></div>
    <i style="${A}left:${w*.39}px;top:${w*.17}px;width:${w*.22}px;height:${w*.03}px;border-radius:${w*.015}px;background:#3A3B42;box-shadow:inset 0 1px 2px rgba(0,0,0,.8)"></i>
    <div data-part="screen" style="${A}left:${sx}px;top:${sy}px;width:${sw}px;height:${sh}px;background:#0E1016;overflow:hidden;box-shadow:0 0 0 ${w*.006}px #000">
     ${bub(`left:${sw*.06}px;`,sw*.1,sw*.46,'#2A2E3A')}${bub(`right:${sw*.06}px;`,sw*.22,sw*.38,'#2F6FD8')}${bub(`left:${sw*.06}px;`,sw*.34,sw*.3,'#2A2E3A')}
     <div style="${A}left:0;top:${ky}px">${KB.html}</div></div>
    <div style="${A}left:${w*.42}px;top:${sy+sh+(h-sy-sh-w*.16)/2}px;width:${w*.16}px;height:${w*.16}px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#2A2B31,#0C0C0F);box-shadow:inset 0 0 0 ${w*.006}px #44454C">
     <i style="${A}left:30%;top:30%;width:40%;height:40%;box-sizing:border-box;border:${Math.max(1.5,w*.007)}px solid #8E929C;border-radius:${w*.014}px"></i></div></div>`,
   h,screen:{x:sx,y:sy,w:sw,h:sh},kb:KB,kbX:sx,kbY:sy+ky,parts:{screen:[.5,(sy+sh/2)/h],keyboard:[.5,(sy+ky+KB.h/2)/h],home:[.5,(sy+sh+(h-sy-sh)/2)/h]}}},
};
// 013: giant top-down thumb (ref01's thumb in toy form), sibling of finger(). Skin #E2A57E, highlight, nail near the tip, one knuckle crease,
// widening into the palm off-screen (no sleeve). keys = [[t, x, y, press 0..1], ...]: (x, y) = the contact point under the pad (the tip
// reaches ~75 px past it). It glides between keys (eio); press squashes the tip, darkens the nail and grows a contact shadow; lifted = 4 %
// bigger with a wider, softer shadow. Click on every press > .8. o: {angle=24 (deg, direction from tip to palm, below horizontal), parent, scale=1}
let _thumbN=0;
function thumb(keys,o={}){
  const ang=o.angle??24,sc=o.scale||1,id='thf'+(++_thumbN);
  const shape='M-75 0C-75-78-22-112 55-114L500-122C640-128 820-150 1400-200L1400 230C820 176 640 134 500 124L55 114C-22 112-75 78-75 0Z';
  const el=mk(`<svg viewBox="-110 -280 1520 560" width="1520" height="560" style="display:block;overflow:visible">
    <defs><filter id="${id}" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="22"/></filter></defs>
    <path class="sh" d="${shape}" fill="rgba(0,0,0,.6)" filter="url(#${id})"/>
    <ellipse class="ct" cx="0" cy="8" rx="80" ry="60" fill="rgba(0,0,0,.55)" filter="url(#${id})"/>
    <g class="th"><path d="${shape}" fill="#E2A57E"/>
     <path d="M-50-30C-40-82 10-100 60-102L500-110C640-116 820-136 1400-184L1400-120C820-80 640-66 500-62L60-58C10-56-30-50-50-30Z" fill="#EDBB98" opacity=".9"/>
     <path d="M470-92Q492 0 470 92" fill="none" stroke="#C98762" stroke-width="7" stroke-linecap="round" opacity=".7"/>
     <path d="M505-80Q522 0 505 80" fill="none" stroke="#C98762" stroke-width="5" stroke-linecap="round" opacity=".45"/>
     <path d="M520 120C700 140 900 150 1400 200" fill="none" stroke="#C98762" stroke-width="6" opacity=".35"/>
     <g class="nl"><rect class="nail" x="-56" y="-66" width="172" height="132" rx="62" fill="#F6DCCB"/>
      <path d="M96-50Q122 0 96 50" fill="none" stroke="#FFF3EA" stroke-width="10" stroke-linecap="round" opacity=".8"/>
      <rect x="-40" y="-52" width="110" height="26" rx="13" fill="#fff" opacity=".35"/></g></g></svg>`,'abs',o.parent||S);
  const sh=el.querySelector('.sh'),ct=el.querySelector('.ct'),th=el.querySelector('.th'),nail=el.querySelector('.nail');el.style.transformOrigin='110px 280px';
  const K=keys.slice().sort((a,b)=>a[0]-b[0]);
  K.forEach((k,i)=>{if(i&&k[3]>.8&&K[i-1][3]<=.8)asfx('click',k[0]-.03,.32)});
  const at=t=>{if(t<=K[0][0])return K[0].slice(1);for(let i=0;i<K.length-1;i++){const [ta,...a]=K[i],[tb,...b]=K[i+1];
    if(t<tb){const p=eio((t-ta)/Math.max(tb-ta,.001));return a.map((v,j)=>lerp(v,b[j],p))}}return K[K.length-1].slice(1)};
  items.push(t=>{if(!show(el,t>=K[0][0]-.01&&t<=K[K.length-1][0]+.01))return;const [x,y,pr]=at(t),up=1-clamp(pr);
    pos(el,x-110,y-280);el.style.transform=`rotate(${ang}deg) scale(${(sc*(1+.04*up)).toFixed(4)})`;
    th.setAttribute('transform',`scale(${(1-.03*pr).toFixed(3)} ${(1+.03*pr).toFixed(3)})`);
    sh.setAttribute('transform',`translate(${(10+40*up).toFixed(1)} ${(22+60*up).toFixed(1)})`);sh.setAttribute('opacity',(.75-.35*up).toFixed(2));
    ct.setAttribute('opacity',clamp(pr).toFixed(2));ct.setAttribute('transform',`scale(${(.6+.5*clamp(pr)).toFixed(3)})`);
    nail.setAttribute('fill',pr>.5?'#E9B8A0':'#F6DCCB');});
  return {el,at};}
// 006: toy pointing hand coming in from the right edge (index finger, curled fist, INDIGO sleeve running off-screen).
// keys = [[t, tipX, tipY, press 0..1], ...] in the parent's coordinates (stage by default); it glides between keys with eased lerp.
// press squashes the fingertip 8 % and darkens the nail. o: {angle=27 (deg, sleeve direction below horizontal), parent, scale=1}
function finger(keys,o={}){
  const ang=o.angle??27,sc=o.scale||1;
  const el=mk(`<svg viewBox="-40 -200 1200 520" width="1200" height="520" style="display:block;overflow:visible;filter:drop-shadow(0 26px 22px rgba(20,20,40,.35))">
    <g class="f"><rect x="-2" y="-27" width="190" height="54" rx="27" fill="#E2A57E"/><rect x="10" y="-25" width="160" height="16" rx="8" fill="#EDBB98"/>
     <rect class="nail" x="4" y="-22" width="36" height="22" rx="10" fill="#F6DCCB"/></g>
    <rect x="140" y="-48" width="200" height="170" rx="56" fill="#E2A57E"/><rect x="150" y="-46" width="170" height="22" rx="11" fill="#EDBB98"/>
    <path d="M170 40Q205 30 240 40M172 78Q207 68 242 78" fill="none" stroke="#C98762" stroke-width="7" stroke-linecap="round"/>
    <rect x="168" y="-10" width="130" height="40" rx="20" fill="#EDBB98" stroke="#C98762" stroke-width="4"/>
    <rect x="318" y="-70" width="900" height="214" rx="30" fill="${INDIGO}"/><rect x="318" y="-70" width="44" height="214" rx="20" fill="#5B47FF"/></svg>`,'abs',o.parent||S);
  const f=el.querySelector('.f'),nail=el.querySelector('.nail');el.style.transformOrigin='40px 200px';
  const K=keys.slice().sort((a,b)=>a[0]-b[0]);
  const at=t=>{if(t<=K[0][0])return K[0].slice(1);for(let i=0;i<K.length-1;i++){const [ta,...a]=K[i],[tb,...b]=K[i+1];
    if(t<tb){const p=eio((t-ta)/Math.max(tb-ta,.001));return a.map((v,j)=>lerp(v,b[j],p))}}return K[K.length-1].slice(1)};
  items.push(t=>{if(!show(el,t>=K[0][0]-.01&&t<=K[K.length-1][0]+.01))return;const [x,y,pr]=at(t);
    pos(el,x-40,y-200);el.style.transform=`rotate(${ang}deg) scale(${sc})`;
    f.setAttribute('transform',`translate(${(8*pr).toFixed(1)} 0) scale(${(1-.08*pr).toFixed(3)} ${(1+.04*pr).toFixed(3)})`);
    nail.setAttribute('fill',pr>.5?'#E9B8A0':'#F6DCCB');});
  return {el,at};}
// 006: tap celebration at (x,y): 12 rays (lime / the host orange), 8 confetti squares with gravity + spin, 2 parked stars.
// o: {parent, scale=1, colors, stars=true, silent}
function burst(x,y,t0,o={}){
  const k=o.scale||1,cols=o.colors||[LIME,ACCENT],par=o.parent||S;
  const L=mk(`<svg width="1" height="1" style="overflow:visible;display:block">${Array.from({length:12},(_,i)=>`<path stroke="${cols[i%cols.length]}" stroke-width="${(i%2?12:16)*k}" stroke-linecap="round" fill="none"/>`).join('')}</svg>`,'abs',par);
  const rays=L.querySelectorAll('path');
  const conf=Array.from({length:8},(_,i)=>{const c=mk(`<i style="display:block;width:${18*k}px;height:${12*k}px;border-radius:3px;background:${['#8C7DFF',LIME,ACCENT,'#16B3A0'][i%4]}"></i>`,'abs',par);
    const a=(-150+i*17+(i%3)*9)*Math.PI/180,v=(520+(i*97)%260)*k;return {c,vx:Math.cos(a)*v,vy:Math.sin(a)*v,sp:(i%2?1:-1)*(400+i*60)}});
  items.push(t=>{const d=t-t0;const on=d>=0&&d<.9;show(L,on&&d<.5);
    if(on&&d<.5){pos(L,x,y);const p=eo(d/.45);rays.forEach((r,i)=>{const a=i/12*Math.PI*2+.13,r0=(40+30*p)*k,r1=(70+90*p)*k*(i%2?.8:1);
      r.setAttribute('d',`M${(Math.cos(a)*r0).toFixed(1)} ${(Math.sin(a)*r0).toFixed(1)}L${(Math.cos(a)*r1).toFixed(1)} ${(Math.sin(a)*r1).toFixed(1)}`)});
      L.style.opacity=(1-clamp((d-.25)/.2)).toFixed(3)}
    conf.forEach(({c,vx,vy,sp})=>{if(!show(c,on))return;pos(c,x+vx*d,y+vy*d+1400*k*d*d);c.style.transform=`rotate(${(sp*d).toFixed(1)}deg)`;c.style.opacity=(1-clamp((d-.6)/.3)).toFixed(3)})});
  if(o.stars!==false&&par===S){star(x-150*k,y-130*k,70*k,[[t0+.05,t0+.9]],10);star(x+140*k,y-90*k,50*k,[[t0+.1,t0+.85]],-20)}
  if(!o.silent){asfx('pop',t0,.32,1200);asfx('tick',t0+.03,.2,2600)}
  return L;}


// ---------- story-world builders (002 v2: one continuous scene, one anchor chip) ----------
// world(t0, t1, keys, {fadeIn, fadeOut}): a scene layer with its own slow camera, so the host (bottom-left) stays put while the
// world zooms and pans. keys = [t, zoom, fx, fy, dur, sx=fx, sy=fy, opacity=1]: world point (fx,fy) lands on screen (sx,sy).
// Put pieces inside with mk(html,'abs',W) / pop(...) on those elements, or move a builder's layer in: W.appendChild(waves(...)).
function world(t0,t1,keys=[],o={}){
  const W=mk('');W.style.width=STW+'px';W.style.height=STH+'px';W.style.transformOrigin='0 0';
  const fi=o.fadeIn??.4,fo=o.fadeOut??.4;
  const cam=t=>{let z=1,fx=STW/2,fy=STH/2,sx=STW/2,sy=STH/2,op=1;
    for(const [kt,kz,kx,ky,kd=.6,ksx=kx,ksy=ky,kop=1] of keys){if(t<kt)continue;const p=eio((t-kt)/Math.max(kd,.001));
      z=lerp(z,kz,p);fx=lerp(fx,kx,p);fy=lerp(fy,ky,p);sx=lerp(sx,ksx,p);sy=lerp(sy,ksy,p);op=lerp(op,kop,p)}
    return {z,fx,fy,sx,sy,op}};
  W.cam=cam;W.toScreen=(x,y,t)=>{const c=cam(t);return [c.sx+(x-c.fx)*c.z,c.sy+(y-c.fy)*c.z]};   // world point -> stage point at time t
  items.push(t=>{if(!show(W,t>=t0&&t<=t1+fo))return;
    const {z,fx,fy,sx,sy,op}=cam(t);
    W.style.transform=`translate(${(sx-fx*z).toFixed(2)}px,${(sy-fy*z).toFixed(2)}px) scale(${z.toFixed(4)})`;
    const a=(fi?clamp((t-t0)/fi):1)*(fo?1-clamp((t-t1)/fo):1)*op;W.style.opacity=a.toFixed(3);W.style.visibility=a<.005?'hidden':'visible';});
  return W;}
// always-visible state chip in the fixed UI layer (top-left): statusTag([[t,'OFFLINE'],[t,'DETECTED'],...,[t,null]]).
// Dot colour per state (STATUS_COL, override with o.colors); a small pop + blip on every change; null hides it.
const STATUS_COL={OFFLINE:'#8E929C',BROADCASTING:'#0082FC',DETECTED:'#F28C18',REPORTED:'#1FA855','LAST SEEN':'#2A13B5',NEARBY:'#0082FC',PRECISE:'#FF6B2C'};
function statusTag(keys,o={}){
  const x=o.x??60,y=o.y??186,cols=Object.assign({},STATUS_COL,o.colors||{});
  const el=mk(`<div style="display:flex;align-items:center;gap:16px;background:#fff;border-radius:999px;padding:13px 30px 13px 22px;white-space:nowrap;
    font:800 32px DM;letter-spacing:4px;color:${INK}"><i style="display:block;width:24px;height:24px;border-radius:50%"></i><span></span></div>`,'abs',UI);
  const box=el.firstElementChild,dot=el.querySelector('i'),tx=el.querySelector('span');
  keys.forEach(([t,s],i)=>{if(s)asfx('blip',t,i?.22:.15,s==='OFFLINE'?900:1400)});
  items.push(t=>{let k=-1;keys.forEach(([kt],i)=>{if(t>=kt)k=i});
    if(k<0)return show(el,false);
    const [kt,s]=keys[k],d=t-kt;let a=1,sc=1,txt=s,c=cols[s]||INK;
    if(!s){const prev=k>0?keys[k-1][1]:null;if(!prev||d>.3)return show(el,false);a=1-eo(d/.3);txt=prev;c=cols[prev]||INK;}
    else if(k===0||!keys[k-1][1]){const p=bo(d/.4);sc=Math.max(p,0);a=clamp(d/.2)}
    else sc=1+.14*Math.sin(Math.PI*clamp(d/.32));
    show(el,true);pos(el,x,y);tx.textContent=txt;dot.style.background=c;
    const pulse=.5+.5*Math.sin(t*4);dot.style.boxShadow=`0 0 0 ${(4+5*pulse).toFixed(1)}px ${c}33`;
    box.style.boxShadow=`0 14px 26px -12px rgba(20,20,40,.35),0 0 0 ${d<.6&&k?(4-4*clamp(d/.6)).toFixed(1):0}px ${c},0 0 0 3px rgba(24,24,28,.08)`;
    el.style.opacity=a.toFixed(3);el.style.transformOrigin='0 50%';el.style.transform=`scale(${sc.toFixed(3)})`;});
  return el;}
// simple grey person holding a phone. person(w, feetY, t0, t1, xs=[[t, feetX], ...], {color, dark, parent, face, steps})
// walks between the x keyframes (legs swing with the distance covered), faces its direction of travel (o.face = 1/-1 to force).
// Returns {el, x(t), phone(t) -> [x, y] of the phone in stage coords, h}. Height = 3.3 w.
function person(w,feetY,t0,t1,xs,o={}){
  const h=w*3.3,col=o.color||'#878B97',dk=o.dark||'#686C77',scr=o.screen||'#8FD3FF';
  const el=mk(`<svg viewBox="0 0 100 330" width="${w}" height="${h}" style="display:block;overflow:visible">
    <ellipse cx="50" cy="328" rx="34" ry="5" fill="rgba(20,20,40,.18)"/>
    <g class="fl"><g class="b"><rect class="l2" x="47" y="150" width="15" height="176" rx="7.5" fill="${dk}"/><rect class="a2" x="33" y="62" width="12" height="90" rx="6" fill="${dk}"/>
     <rect x="31" y="54" width="38" height="114" rx="18" fill="${col}"/><rect class="l1" x="38" y="150" width="15" height="176" rx="7.5" fill="${col}"/>
     <circle cx="50" cy="28" r="21" fill="${col}"/>
     <path d="M58 70 L69 120 L85 104" fill="none" stroke="${col}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
     <rect x="80" y="83" width="15" height="27" rx="3.5" fill="#26262E"/><rect class="sc" x="82" y="86" width="11" height="20" rx="2" fill="${scr}"/></g></g></svg>`,'abs',o.parent||S);
  const fl=el.querySelector('.fl'),b=el.querySelector('.b'),l1=el.querySelector('.l1'),l2=el.querySelector('.l2'),a2=el.querySelector('.a2');
  const X=t=>{if(t<=xs[0][0])return xs[0][1];for(let i=0;i<xs.length-1;i++){const [ta,xa]=xs[i],[tb,xb]=xs[i+1];if(t<tb)return lerp(xa,xb,eio((t-ta)/(tb-ta)))}return xs[xs.length-1][1]};
  const dirAt=t=>{if(o.face)return o.face;let d=xs.length>1&&xs[1][1]<xs[0][1]?-1:1;for(let i=0;i<xs.length-1;i++){if(xs[i+1][1]!==xs[i][1]&&t>=xs[i][0]-.01)d=Math.sign(xs[i+1][1]-xs[i][1])}return d};
  if(o.steps!==false)for(let i=0;i<xs.length-1;i++){const [ta,xa]=xs[i],[tb,xb]=xs[i+1];if(xa===xb)continue;
    for(let k=ta+.15;k<tb-.1;k+=.42)if(k>=t0&&k<=t1)asfx('tick',k,.05,520)}
  items.push(t=>{if(!show(el,t>=t0&&t<=t1+.4))return;const x=X(t),dir=dirAt(t),ph=x/(w*1.1)*Math.PI;
    const moving=Math.abs(X(t+.03)-X(t-.03))>.4,sw=moving?Math.sin(ph):0;
    l1.setAttribute('transform',`rotate(${(22*sw).toFixed(2)} 45 158)`);l2.setAttribute('transform',`rotate(${(-22*sw).toFixed(2)} 54 158)`);
    a2.setAttribute('transform',`rotate(${(-16*sw).toFixed(2)} 39 66)`);b.setAttribute('transform',`translate(0 ${(-3*Math.abs(sw)).toFixed(2)})`);
    fl.setAttribute('transform',dir<0?'translate(100 0) scale(-1 1)':'');
    pos(el,x-w/2,feetY-h);el.style.opacity=(clamp((t-t0)/.35)*(1-clamp((t-t1)/.35))).toFixed(3);});
  return {el,h,x:X,phone:t=>[X(t)+(dirAt(t)>0?.375:-.375)*w,feetY-h+.29*h]};}
// translucent range bubble: bubble(x, y, r, t0, t1, {dome, color, parent, pulse}). dome: true = a dome standing on the floor
// line y (with a floor ellipse and two wire arcs); otherwise a circle centred on (x,y). Grows in, breathes, and a soft ring sweeps out.
function bubble(x,y,r,t0,t1,o={}){
  const col=o.color||'#0082FC',dome=!!o.dome,per=o.pulse??1.6,fe=r*.2;
  const shape=k=>dome?`M${x-r*k} ${y} A${r*k} ${r*k} 0 0 1 ${x+r*k} ${y}`:`M${x-r*k} ${y} A${r*k} ${r*k} 0 1 1 ${x+r*k} ${y} A${r*k} ${r*k} 0 1 1 ${x-r*k} ${y}`;
  const L=svgLayer(`<g class="g">
     <path d="${shape(1)}${dome?'Z':''}" fill="${col}" fill-opacity=".10" stroke="${col}" stroke-opacity=".55" stroke-width="5"/>
     ${dome?`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${fe}" fill="${col}" fill-opacity=".10" stroke="${col}" stroke-opacity=".4" stroke-width="4" stroke-dasharray="10 12"/>
       <path d="M${x-r*.45} ${y} A${r*.45} ${r} 0 0 1 ${x+r*.45} ${y}" fill="none" stroke="${col}" stroke-opacity=".25" stroke-width="3"/>
       <ellipse cx="${x}" cy="${y-r*.5}" rx="${r*.866}" ry="${fe*.866}" fill="none" stroke="${col}" stroke-opacity=".22" stroke-width="3"/>`
      :`<circle cx="${x}" cy="${y}" r="${r*.62}" fill="none" stroke="${col}" stroke-opacity=".25" stroke-width="3" stroke-dasharray="8 12"/>`}
     <path class="ring" d="${shape(1)}" fill="none" stroke="${col}" stroke-width="6"/></g>`,);
  if(o.parent)o.parent.appendChild(L);
  const g=L.querySelector('.g'),ring=L.querySelector('.ring');
  asfx('bloop',t0,.22);if(per)for(let k=t0+.6;k<t1;k+=per)asfx('bloop',k,.05);
  items.push(t=>{if(!show(L,t>=t0&&t<=t1+.4))return;const gr=eo((t-t0)/.6),s=Math.max(gr,.001)*(1+.012*Math.sin(t*2.2));
    g.setAttribute('transform',`translate(${x} ${y}) scale(${s.toFixed(4)}) translate(${-x} ${-y})`);
    L.style.opacity=(clamp((t-t0)/.3)*(1-clamp((t-t1)/.4))).toFixed(3);
    if(per&&t>t0+.6){const ph=((t-t0-.6)/per)%1;ring.setAttribute('d',shape(.15+.85*ph));ring.setAttribute('stroke-opacity',(.45*Math.sin(Math.PI*ph)).toFixed(2))}
    else ring.setAttribute('stroke-opacity','0');});
  return L;}

// ---------- 3D-layer HUD kit (011): small mono overlays for full-bleed 3D episodes (world3d.js), all in the fixed UI layer ----------
const HUD_BG='rgba(10,14,30,.6)', HUD_GREY='#8b93ad';
// keyed text swapper: keys [[t, value], ..., [t, null]] -> the active key (and the time since it started)
function _keyAt(keys,t){let k=-1;keys.forEach(([kt],i)=>{if(t>=kt)k=i});return k}
// top-centre mono pill: hudPill([[t, 'AVERAGE SPEED CHECK', dotColor], [t, null]], {y})
function hudPill(keys,o={}){
  const y=o.y??225,el=mk(`<div style="display:inline-flex;align-items:center;gap:14px;background:${HUD_BG};border-radius:999px;padding:11px 26px 11px 18px;white-space:nowrap;
    font:22px Mono;letter-spacing:.22em;color:#fff;text-transform:uppercase;box-shadow:0 0 0 1.5px rgba(255,255,255,.08)"><i style="display:block;width:16px;height:16px;border-radius:50%;box-shadow:0 0 0 4px rgba(255,255,255,.9)"></i><span></span></div>`,'abs',UI);
  const dot=el.querySelector('i'),tx=el.querySelector('span');
  keys.forEach(([t,s],i)=>{if(s)asfx('blip',t,i?.14:.1,1500)});
  items.push(t=>{const k=_keyAt(keys,t);if(k<0)return show(el,false);
    let [kt,s,c]=keys[k],d=t-kt,a=1,sc=1;
    if(!s){const pv=k>0?keys[k-1]:null;if(!pv||!pv[1]||d>.3)return show(el,false);a=1-eo(d/.3);s=pv[1];c=pv[2]}
    else if(k===0||!keys[k-1][1]){a=clamp(d/.2);sc=.8+.2*Math.max(bo(d/.35),0)}else sc=1+.08*Math.sin(Math.PI*clamp(d/.3));
    show(el,true);tx.textContent=s;dot.style.background=c||'#ff3d8b';dot.style.boxShadow=`0 0 12px 2px ${c||'#ff3d8b'}`;
    pos(el,STW/2-el.offsetWidth/2,y-el.offsetHeight/2);el.style.opacity=a.toFixed(3);el.style.transform=`scale(${sc.toFixed(3)})`;});
  return el;}
// tiny grey disclaimer line under the captions: tagLine([[t, 'INFRARED SHOWN IN COLOUR'], [t, null]], {y})
function tagLine(keys,o={}){
  const y=o.y??1540,el=mk('','abs',UI);el.style.cssText+=`font:20px Mono;letter-spacing:.14em;color:${HUD_GREY};white-space:nowrap;text-transform:uppercase;text-shadow:0 1px 6px rgba(0,0,0,.6)`;
  items.push(t=>{const k=_keyAt(keys,t);if(k<0)return show(el,false);let [kt,s]=keys[k],d=t-kt,a=clamp(d/.3);
    if(!s){const pv=k>0?keys[k-1][1]:null;if(!pv||d>.3)return show(el,false);s=pv;a=1-d/.3}
    show(el,true);el.textContent=s;pos(el,(o.x??STW/2)-el.offsetWidth/2,y);el.style.opacity=a.toFixed(3)});
  return el;}
// speed chip (bottom-left): thin coloured bar, big number, unit, grey note. keys [[t, value, note, {pre, unit, bar, noteColor, roll, fmt}], [t, null]]
// numbers roll from the previous number over `roll` s; fmt: 'int' (default) | '1' (one decimal) | '2' (money: two decimals) | 'time' (seconds -> m:ss); a string value shows as is
function hudSpeed(keys,o={}){
  const x=o.x??60,y=o.y??1260,sz=o.size??64;
  const el=mk(`<div style="display:flex;align-items:center;gap:14px;background:rgba(10,14,30,.5);border-radius:12px;padding:10px 22px 10px 16px;white-space:nowrap">
    <b style="display:block;width:6px;align-self:stretch;border-radius:3px"></b><span class="pre" style="font:20px Mono;letter-spacing:.12em;color:${HUD_GREY}"></span>
    <span class="v" style="font:800 ${sz}px/1 DM;color:#fff;letter-spacing:-1px"></span><span class="u" style="font:700 ${sz*.4}px DM;color:#fff;opacity:.9;margin-left:-6px"></span>
    <span class="n" style="font:20px Mono;color:${HUD_GREY};margin-left:4px"></span></div>`,'abs',UI);
  const bar=el.querySelector('b'),pre=el.querySelector('.pre'),v=el.querySelector('.v'),u=el.querySelector('.u'),n=el.querySelector('.n');
  const F=(x,f)=>f==='time'?`${Math.floor(x/60)}:${String(Math.floor(x%60)).padStart(2,'0')}`:f==='1'?x.toFixed(1):f==='2'?x.toFixed(2):String(Math.round(x));
  keys.forEach(([t,val],i)=>{if(val!==null&&i)asfx('tick',t,.08,1900)});
  items.push(t=>{const k=_keyAt(keys,t);if(k<0)return show(el,false);
    let [kt,val,note,op={}]=keys[k],d=t-kt,a=1,sc=1;
    if(val===null){const pv=k>0?keys[k-1]:null;if(!pv||pv[1]===null||d>.3)return show(el,false);a=1-eo(d/.3);[kt,val,note,op={}]=pv;d=9}
    else if(k===0||keys[k-1][1]===null){a=clamp(d/.2);sc=.85+.15*Math.max(bo(d/.35),0)}
    let txt=val;if(typeof val==='number'){let from=val;for(let j=k-1;j>=0;j--){if(keys[j][1]===null)break;if(typeof keys[j][1]==='number'){from=keys[j][1];break}}
      txt=F(lerp(from,val,eio(d/(op.roll??.6))),op.fmt)}
    show(el,true);pos(el,x,y);v.textContent=txt;u.textContent=op.unit??'mph';pre.textContent=op.pre||'';pre.style.display=op.pre?'':'none';
    n.textContent=note||'';n.style.color=op.noteColor||HUD_GREY;bar.style.background=op.bar||LIME;
    el.style.opacity=a.toFixed(3);el.style.transformOrigin='0 50%';el.style.transform=`scale(${sc.toFixed(3)})`;});
  return el;}
// camera viewfinder: four corner brackets, REC dot + label top-left, clock top-right; o.gray turns the 3D layer (#w3) grayscale meanwhile
const _VF=[];
function viewfinder(t0,t1,label,time,o={}){
  const [x0,y0,x1,y1]=o.box||[60,330,1020,1380],L=70;
  const br=(x,y,sx,sy)=>`<path d="M${x} ${y+sy*L}V${y}H${x+sx*L}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
  const el=svgLayer(br(x0,y0,1,1)+br(x1,y0,-1,1)+br(x0,y1,1,-1)+br(x1,y1,-1,-1)+`<circle class="rec" cx="${x0+40}" cy="${y0+42}" r="9" fill="#ff3344"/>
    <text x="${x0+62}" y="${y0+50}" font-family="Mono" font-size="24" letter-spacing="3" fill="#fff">${label}</text>
    <text x="${x1-36}" y="${y0+50}" text-anchor="end" font-family="Mono" font-size="24" letter-spacing="2" fill="#fff">${time}</text>`);
  UI.appendChild(el);const rec=el.querySelector('.rec');
  if(o.gray!==false){_VF.push([t0,t1]);if(_VF.length===1)items.push(t=>{const c=document.getElementById('w3');if(!c)return;
    const on=_VF.find(([a,b])=>t>=a&&t<=b);c.style.filter=on?'grayscale(1) contrast(1.25) brightness(1.05)':''})}
  asfx('click',t0,.25);
  items.push(t=>{if(!show(el,t>=t0&&t<=t1))return;const a=clamp((t-t0)/.15);el.style.opacity=a;rec.style.opacity=(t*2%1)<.6?1:.15;
    el.style.transform=`scale(${(1.04-.04*eo((t-t0)/.3)).toFixed(4)})`;el.style.transformOrigin='540px 855px'});
  return el;}
// stopwatch dial: ring, crown, lime hand, mono readout. keys [[t, seconds], ...] (linear between keys). o: {color, label, fmt:'ms'|'mss'}
function stopwatch(x,y,r,t0,t1,keys,o={}){
  const col=o.color||LIME,ticks=Array.from({length:12},(_,i)=>{const a=i/12*Math.PI*2;return `<path d="M${x+Math.sin(a)*r*.82} ${y-Math.cos(a)*r*.82}L${x+Math.sin(a)*r*.94} ${y-Math.cos(a)*r*.94}" stroke="#fff" stroke-width="${i%3?3:5}" opacity=".8"/>`}).join('');
  const el=svgLayer(`<g class="g"><circle cx="${x}" cy="${y}" r="${r}" fill="rgba(10,14,30,.55)" stroke="#fff" stroke-width="${Math.max(4,r*.05)}"/>
    <rect x="${x-r*.12}" y="${y-r*1.22}" width="${r*.24}" height="${r*.16}" rx="${r*.04}" fill="#fff"/><path d="M${x} ${y-r*1.06}V${y-r}" stroke="#fff" stroke-width="${r*.08}"/>${ticks}
    <path class="arc" fill="${col}" opacity=".22"/><path class="h" d="M${x} ${y+r*.12}L${x} ${y-r*.78}" stroke="${col}" stroke-width="${Math.max(4,r*.06)}" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="${r*.07}" fill="${col}"/>
    <text class="rd" x="${x}" y="${y+r+r*.42+8}" text-anchor="middle" font-family="Mono" font-size="${Math.max(24,r*.34)}" fill="#fff"></text>
    ${o.label?`<text x="${x}" y="${y-r*1.36}" text-anchor="middle" font-family="Mono" font-size="${Math.max(18,r*.22)}" letter-spacing="3" fill="${o.labelColor||HUD_GREY}">${o.label}</text>`:''}</g>`);
  const h=el.querySelector('.h'),rd=el.querySelector('.rd'),arc=el.querySelector('.arc'),g=el.querySelector('.g');
  const sec=t=>{if(t<=keys[0][0])return keys[0][1];for(let i=0;i<keys.length-1;i++){const [a,va]=keys[i],[b,vb]=keys[i+1];if(t<b)return lerp(va,vb,(t-a)/(b-a))}return keys[keys.length-1][1]};
  asfx('pop',t0+.04,.2,990);
  items.push(t=>{if(!show(el,t>=t0&&t<=t1+.35))return;const s=Math.max(0,sec(t)),a=clamp((t-t0)/.25)*(1-eo((t-t1)/.35)),p=Math.max(bo((t-t0)/.45),0);
    el.style.opacity=a.toFixed(3);g.setAttribute('transform',`translate(${x} ${y}) scale(${p.toFixed(3)}) translate(${-x} ${-y})`);
    const ang=(s%60)/60*360;h.setAttribute('transform',`rotate(${ang.toFixed(2)} ${x} ${y})`);
    const A=ang*Math.PI/180,R=r*.8;arc.setAttribute('d',ang<.5?'':`M${x} ${y}L${x} ${y-R}A${R} ${R} 0 ${ang>180?1:0} 1 ${x+Math.sin(A)*R} ${y-Math.cos(A)*R}Z`);
    rd.textContent=o.fmt==='ms'?`${Math.floor(s/60)}:${(s%60).toFixed(1).padStart(4,'0')}`:`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;});
  return el;}
// instant photo: white frame, image (dataURL or assets/ path), mono caption, a tick badge (el.tick) that can be animated
function polaroid(src,caption,w=300,o={}){
  const el=mk(`<div style="background:#f6f5f0;padding:${w*.045}px ${w*.045}px ${w*.2}px;width:${w}px;box-sizing:border-box;box-shadow:0 30px 50px -18px rgba(0,0,0,.6);position:relative">
    <img src="${src}" style="width:100%;display:block;aspect-ratio:${o.aspect||1.2};object-fit:cover;background:#111">
    <div style="position:absolute;left:${w*.05}px;right:${w*.05}px;bottom:${w*.06}px;font:${Math.round(w*.06)}px Mono;color:#2a2a30;white-space:nowrap;overflow:hidden">${caption}</div>
    <div class="tk" style="position:absolute;right:${-w*.06}px;top:${-w*.06}px;width:${w*.2}px;height:${w*.2}px;border-radius:50%;background:${GREEN};box-shadow:0 0 0 ${w*.018}px #fff,0 10px 20px -6px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center">
      <svg viewBox="0 0 100 100" width="62%" height="62%"><path d="M22 54L42 72L78 32" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>`,'abs',o.parent||S);
  el.tick=el.querySelector('.tk');return el;}
// reference-style part label for 3D scenes: small dark mono pill with a coloured square, thin white leader to a moving target.
// at(t) -> [x, y] target in stage px (e.g. from W3.toScreen); o.off = [dx, dy] pill offset from the target; o.light = white pill
// chapter marker (024, ref01 look): top-left glowing diamond + mono "03 SUICA" label + a progress rail with n ticks and a pill knob that slides
// to the current chapter. keys [[t, '01 RUSH HOUR'], ..., [t, null]] (chapter number = its position in keys unless the label starts with digits).
// o: {x: 64, y: 232, n: keys.length, color: '#3fd8ff', w: 900 (rail end x), size: 30}
function chapters(keys,o={}){
  const x=o.x??64,y=o.y??232,col=o.color||'#3fd8ff',n=o.n||keys.filter(k=>k[1]).length,r0=x+100,r1=o.w??1000,sz=o.size??34;
  const tx=i=>r0+(r1-r0)*(n<2?0:i/(n-1));
  const el=svgLayer(`<g class="g"><path d="M${x+38} ${y-30}L${x+76} ${y}L${x+38} ${y+30}L${x} ${y}Z" fill="${col}" opacity=".95" style="filter:drop-shadow(0 0 14px ${col})"/>
    <path d="M${x+38} ${y-18}L${x+60} ${y}L${x+38} ${y+18}L${x+16} ${y}Z" fill="#fff" opacity=".55"/>
    <text class="lb" x="${r0}" y="${y-8}" font-family="Mono" font-size="${sz}" letter-spacing="2" fill="#fff"></text>
    <path d="M${r0} ${y+42}H${r1}" stroke="#fff" stroke-opacity=".28" stroke-width="3"/><path class="done" d="M${r0} ${y+42}H${r0}" stroke="#fff" stroke-width="3.5"/>
    ${Array.from({length:n},(_,i)=>`<path d="M${tx(i)} ${y+32}V${y+52}" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>`).join('')}
    <rect class="kn" y="${y+28}" width="44" height="28" rx="14" fill="#e9eef6" style="filter:drop-shadow(0 0 8px rgba(255,255,255,.5))"/></g>`);
  UI.appendChild(el);const lb=el.querySelector('.lb'),kn=el.querySelector('.kn'),dn=el.querySelector('.done'),g=el.querySelector('.g');
  const idx=keys.map(([t,s],i)=>s?(/^\d+/.test(s)?parseInt(s)-1:keys.slice(0,i+1).filter(k=>k[1]).length-1):-1);
  keys.forEach(([t,s])=>{if(s)asfx('tick',t,.12,2200)});
  items.push(t=>{const k=_keyAt(keys,t);if(k<0)return show(el,false);let [kt,s]=keys[k],d=t-kt,a=1;
    if(!s){if(d>.3||k===0||!keys[k-1][1])return show(el,false);a=1-eo(d/.3);s=keys[k-1][1]}else if(k===0||!keys[k-1][1])a=clamp(d/.25);
    show(el,true);el.style.opacity=a.toFixed(3);
    const i=idx[s===keys[k][1]?k:k-1],pi=k>0&&keys[k-1][1]?idx[k-1]:i,kx=lerp(tx(pi),tx(i),eio(d/.5));
    kn.setAttribute('x',(kx-22).toFixed(1));dn.setAttribute('d',`M${r0} ${y+42}H${kx.toFixed(1)}`);
    const nc=Math.min(s.length,Math.floor(d/.035)+2);lb.textContent=s.slice(0,nc);   // mono type-on
    const pz=1+.25*Math.max(0,1-d/.3);g.querySelector('path').setAttribute('transform',`translate(${x+38} ${y}) scale(${pz.toFixed(3)}) translate(${-x-38} ${-y})`);});
  return el;}
// floating translucent label card (024, ref01 "Suica / JR East IC card" look): big DM title + small mono subline on a frosted pale card.
// at = [x, y] (card centre) or t => [x, y]; o: {size: 64 (title px), sub: 26, w (min width), dark (dark glass variant), accent (title colour), rot}
function infoCard(t0,t1,title,sub,at,o={}){
  const sz=o.size??64,dk=o.dark;
  const el=mk(`<div style="display:inline-block;text-align:center;padding:${sz*.22}px ${sz*.5}px ${sz*.26}px;min-width:${o.w||0}px;box-sizing:border-box;border-radius:${sz*.2}px;
    background:${dk?'rgba(12,18,32,.82)':'rgba(214,223,236,.84)'};box-shadow:0 0 0 1.5px rgba(255,255,255,${dk?.16:.28}),0 18px 40px -16px rgba(0,0,0,.6);backdrop-filter:blur(2px);white-space:nowrap">
    <div style="font:800 ${sz}px/1.05 DM;letter-spacing:-1px;color:${o.accent||(dk?'#fff':'#1b2333')}">${title}</div>
    ${sub?`<div style="font:${o.sub??26}px/1.3 Mono;letter-spacing:.06em;margin-top:${sz*.08}px;color:${dk?'#9fb0c8':'#2c3a52'}">${sub}</div>`:''}</div>`,'abs',UI);
  items.push(t=>{if(!show(el,t>=t0&&t<=t1+.3))return;const [cx,cy]=typeof at==='function'?at(t):at,p=Math.max(bo((t-t0)/.4),0),out=ei((t-t1)/.3);
    pos(el,cx-el.offsetWidth/2,cy-el.offsetHeight/2);el.style.opacity=(clamp((t-t0)/.15)*(1-out)).toFixed(3);
    el.style.transform=`translateY(${(Math.sin((t-t0)*1.6)*5).toFixed(1)}px) scale(${((.7+.3*p)*(1-.08*out)).toFixed(3)}) rotate(${o.rot||0}deg)`;});
  return el;}
function label3(t0,t1,text,at,o={}){
  const col=o.color||LIME,[dx,dy]=o.off||[-160,-120];
  const L=svgLayer('<path fill="none" stroke="#fff" stroke-width="2.2" opacity=".85"/><circle r="7" fill="none" stroke="#fff" stroke-width="2.5"/>');UI.appendChild(L);
  const ln=L.querySelector('path'),c=L.querySelector('circle');
  const el=mk(`<div style="display:inline-flex;align-items:center;gap:12px;background:${o.light?'#f4f4f0':'rgba(10,14,30,.72)'};color:${o.light?INK:'#fff'};border-radius:${o.light?999:10}px;
    padding:9px 18px;font:${o.size||22}px Mono;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap;box-shadow:0 0 0 1.5px rgba(255,255,255,.12)">${o.light?'':`<i style="display:block;width:12px;height:12px;background:${col}"></i>`}${text}</div>`,'abs',UI);
  asfx('blip',t0+.1,.18,1700);
  items.push(t=>{const on=t>=t0&&t<=t1+.3;show(L,on);if(!show(el,on))return;const [tx,ty]=at(t),p=eo((t-t0)/.3),out=ei((t-t1)/.3),a=(1-out);
    const w=el.offsetWidth,h=el.offsetHeight,px=tx+dx,py=ty+dy,ax=px+(dx<0?w/2:-w/2)*0+(0),ay=o.edge?py+(dy<0?h/2:-h/2):py;   // o.edge: leader stops at the pill's edge
    pos(el,px-w/2,py-h/2);el.style.opacity=(clamp((t-t0-.12)/.2)*a).toFixed(3);
    const ex=lerp(tx,ax,p),ey=lerp(ty,ay,p);ln.setAttribute('d',`M${tx} ${ty}L${ex} ${ey}`);c.setAttribute('cx',tx);c.setAttribute('cy',ty);L.style.opacity=a.toFixed(3);});
  return el;}


// ---------- 015: router, envelope, lock card, match bar ----------
// toy home router (no logo). outer: cream shell, graphite face with an LED row, two antennas. inner: teal PCB with three inbound lanes (left),
// a funnel into the stamp pad (centre), ONE exit pipe (right) and a stamp arm above the pad. data-part: lane1..3, funnel, pad, arm (translateY / rotate it
// to slam; hinge at its top), head, exit, led0..4. parts (fractions of w,h): lane1..3 (envelope centre in each lane), stampPt (pad centre), exit (pipe end), hinge.
DEV.router=function(w,h){const A='position:absolute;',L=[.32,.54,.76],SX=.50,SY=.54,lw=Math.max(3,w*.004);
  const lane=(y,i)=>`<div data-part="lane${i+1}" style="${A}left:${w*.02}px;width:${w*.30}px;top:${h*y-h*.085}px;height:${h*.17}px;border-radius:${w*.02}px;border:${lw}px dashed rgba(201,240,78,.55);box-sizing:border-box;background:rgba(0,0,0,.18)"></div>`;
  const fun=L.map(y=>`<path d="M${w*.32} ${h*y} C${w*.40} ${h*y} ${w*.38} ${h*SY} ${w*.42} ${h*SY}" stroke="#5CF2C2" stroke-width="${w*.012}" fill="none" stroke-linecap="round" opacity=".7"/>`).join('');
  const trace=Array.from({length:14},(_,i)=>`<path d="M${w*(.05+i*.068)} ${h*.06} V${h*.12} H${w*(.08+i*.068)}" stroke="#2f7d70" stroke-width="${lw}" fill="none"/>`).join('');
  return {outer:`<div style="${A}inset:0">
      ${[-1,1].map(s=>`<i style="${A}left:${w*(.5+s*.36)-w*.012}px;top:0;width:${w*.024}px;height:${h*.26}px;border-radius:${w*.012}px;background:linear-gradient(90deg,#2c3438,#4a555a);transform:rotate(${s*8}deg);transform-origin:50% 100%"></i>`).join('')}
      <div style="${A}left:0;right:0;top:${h*.22}px;bottom:0;border-radius:${w*.06}px;background:linear-gradient(170deg,#FBF6EA,#E7DECB 60%,#CFC4AD);box-shadow:inset 0 ${h*.012}px 0 rgba(255,255,255,.7),inset 0 -${h*.02}px ${h*.04}px rgba(0,0,0,.12),0 ${h*.06}px ${h*.08}px -${h*.03}px rgba(0,0,0,.6)">
       <div style="${A}left:${w*.05}px;right:${w*.05}px;bottom:${h*.07}px;height:${h*.2}px;border-radius:${w*.03}px;background:linear-gradient(170deg,#2b3236,#14191c);box-shadow:inset 0 0 0 ${lw}px #3c474c">
        ${[0,1,2,3,4].map(i=>`<i data-part="led${i}" style="${A}left:${w*(.1+i*.07)}px;top:50%;width:${w*.028}px;height:${w*.028}px;margin-top:-${w*.014}px;border-radius:50%;background:#5CF2C2;box-shadow:0 0 ${w*.02}px #5CF2C2"></i>`).join('')}
        <i style="${A}right:${w*.06}px;top:50%;width:${w*.22}px;height:${Math.max(3,h*.012)}px;margin-top:-${h*.006}px;border-radius:9px;background:rgba(255,255,255,.12)"></i></div></div></div>`,
   inner:`<div style="${A}inset:0;top:${h*.0}px;border-radius:${w*.06}px;overflow:hidden;background:#0E3B36;box-shadow:inset 0 0 0 ${lw*1.5}px #2f7d70,0 ${h*.06}px ${h*.08}px -${h*.03}px rgba(0,0,0,.6);background-image:linear-gradient(rgba(92,242,194,.07) 2px,transparent 2px),linear-gradient(90deg,rgba(92,242,194,.07) 2px,transparent 2px);background-size:${w*.04}px ${w*.04}px">
      <svg width="${w}" height="${h}" style="${A}left:0;top:0">${trace}${fun}
       <path data-part="exit" d="M${w*.60} ${h*SY} H${w}" stroke="#5CF2C2" stroke-width="${h*.075}" stroke-linecap="butt" opacity=".22"/>
       <path d="M${w*.60} ${h*SY} H${w}" stroke="#5CF2C2" stroke-width="${w*.01}" stroke-dasharray="${w*.02} ${w*.02}" opacity=".9"/></svg>
      ${L.map(lane).join('')}
      <div data-part="pad" style="${A}left:${w*SX-w*.13}px;top:${h*SY-h*.13}px;width:${w*.26}px;height:${h*.26}px;border-radius:${w*.02}px;background:#141a1c;box-shadow:inset 0 0 0 ${lw}px #3c474c,0 0 0 ${w*.008}px rgba(201,240,78,.35)">
       ${Array.from({length:6},(_,i)=>`<i style="${A}top:-${h*.025}px;left:${w*(.02+i*.04)}px;width:${w*.012}px;height:${h*.025}px;background:#8a949a"></i><i style="${A}bottom:-${h*.025}px;left:${w*(.02+i*.04)}px;width:${w*.012}px;height:${h*.025}px;background:#8a949a"></i>`).join('')}</div>
      <div data-part="arm" style="${A}left:${w*SX-w*.07}px;top:${h*.02}px;width:${w*.14}px;height:${h*.30}px;transform-origin:50% 0">
       <i style="${A}left:${w*.055}px;top:0;width:${w*.03}px;height:${h*.24}px;background:linear-gradient(90deg,#8a949a,#d8dde0,#8a949a)"></i>
       <i data-part="head" style="${A}left:0;bottom:0;width:${w*.14}px;height:${h*.07}px;border-radius:${w*.012}px;background:linear-gradient(180deg,#e6ff9a,#C9F04E 50%,#86B21C);box-shadow:0 ${h*.01}px ${h*.02}px rgba(0,0,0,.5)"></i>
       <i style="${A}left:${w*.035}px;top:-${h*.02}px;width:${w*.07}px;height:${h*.04}px;border-radius:50%;background:#3c474c"></i></div></div>`,
   parts:{lane1:[.17,L[0]],lane2:[.17,L[1]],lane3:[.17,L[2]],stampPt:[SX,SY],exit:[.98,SY],hinge:[SX,.02],funnel:[.42,SY]}}};
// paper envelope with a flap, a stamp square, a FROM block (house icon + mono return address) and an optional device-name tag (top-left).
// DEV.envelope(w, {from, color, icon, tag}) -> {html, h, setFrom(el, text, color)}. data-part: from, addr, house, tag, flap. h = .62 w
DEV.envelope=function(w,o={}){const A='position:absolute;',h=w*.62,col=o.color||LIME,fs=w*.092;
  const house=`<svg data-part="house" viewBox="0 0 100 100" style="width:${fs*1.3}px;height:${fs*1.3}px;flex:none"><path d="M14 52L50 20L86 52V86H14Z" fill="${o.houseFill||'none'}" stroke="${col}" stroke-width="10" stroke-linejoin="round"/></svg>`;
  const html=`<div style="position:relative;width:${w}px;height:${h}px">
    <div style="${A}inset:0;border-radius:${w*.035}px;background:linear-gradient(170deg,#FBF6EA,#EDE3CC);box-shadow:0 ${w*.04}px ${w*.06}px -${w*.02}px rgba(0,0,0,.55),inset 0 0 0 ${Math.max(1.5,w*.004)}px rgba(0,0,0,.08)"></div>
    <svg data-part="flap" width="${w}" height="${h}" style="${A}left:0;top:0"><path d="M${w*.02} ${h*.04} L${w*.5} ${h*.52} L${w*.98} ${h*.04}" fill="none" stroke="rgba(60,50,30,.28)" stroke-width="${Math.max(2,w*.008)}" stroke-linejoin="round"/></svg>
    <div style="${A}right:${w*.05}px;top:${h*.08}px;width:${w*.13}px;height:${w*.15}px;border-radius:${w*.01}px;border:${Math.max(2,w*.008)}px dashed ${col};box-sizing:border-box;background:rgba(0,0,0,.04)"></div>
    <div data-part="from" style="${A}left:${w*.05}px;bottom:${h*.09}px;display:flex;align-items:center;gap:${w*.025}px;padding:${w*.018}px ${w*.03}px;border-radius:${w*.02}px;background:rgba(14,35,38,.92);white-space:nowrap">
     ${house}<span data-part="addr" style="font:600 ${fs}px Mono;color:${col};letter-spacing:-.02em">${o.from||'&nbsp;'}</span></div>
    ${o.tag?`<div data-part="tag" style="${A}left:${w*.05}px;top:${h*.1}px;display:flex;align-items:center;gap:${w*.02}px;padding:${w*.012}px ${w*.03}px ${w*.012}px ${w*.012}px;border-radius:999px;background:#18181c;white-space:nowrap">
     ${o.icon?`<span style="display:block;width:${fs*1.5}px;height:${fs*1.5}px;border-radius:50%;background:${o.iconBg||G.steel};position:relative">${o.icon.replace('<svg ','<svg style="position:absolute;left:20%;top:20%;width:60%;height:60%" ')}</span>`:''}
     <span style="font:800 ${fs*.95}px DM;color:#fff;letter-spacing:.04em">${o.tag}</span></div>`:''}</div>`;
  return {html,h,setFrom(el,text,c=col){const a=el.querySelector('[data-part=addr]');if(a){a.textContent=text;a.style.color=c}const hs=el.querySelector('[data-part=house] path');if(hs)hs.setAttribute('stroke',c)}}};
// the host-styled lock card (paraphrase of a streaming "not part of this household" notice; never a real app's screen, no logo):
// dark teal panel, accent orange border, orange lock chip, cream DM 800 text. lockCard(w, {lines}) -> html (h = .56 w).
// paintLockCard(ctx, w, h) draws the same card on a canvas (3D TV screens, world3d.js picks it up through globalThis).
const LOCK_LINES=['NOT PART OF','THIS HOUSEHOLD'];
function lockCard(w,o={}){const h=w*.56,L=o.lines||LOCK_LINES;
  return `<div style="position:relative;width:${w}px;height:${h}px;box-sizing:border-box;border-radius:${w*.06}px;background:#0E2326;border:${Math.max(3,w*.012)}px solid ${ACCENT};box-shadow:0 0 ${w*.08}px rgba(255,107,44,.45),0 ${w*.05}px ${w*.08}px -${w*.03}px rgba(0,0,0,.7);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${w*.03}px">
    <div class="chip" style="width:${w*.2}px;height:${w*.2}px;border-radius:${w*.06}px;background:${G.accent}">${IC.lock}</div>
    <div style="font:800 ${w*.085}px/1.05 DM;color:${CREAM};text-align:center;letter-spacing:.02em;white-space:nowrap">${L.join('<br>')}</div></div>`}
function paintLockCard(c,w,h,o={}){const L=o.lines||LOCK_LINES,cw=Math.min(w*.86,h*1.5),ch=cw*.56,x=(w-cw)/2,y=(h-ch)/2,r=cw*.06;
  c.save();c.fillStyle='#0E2326';c.beginPath();c.roundRect(x,y,cw,ch,r);c.fill();c.lineWidth=Math.max(3,cw*.014);c.strokeStyle=ACCENT;c.stroke();
  const s=cw*.2,lx=w/2-s/2,ly=y+ch*.12;c.fillStyle=ACCENT;c.beginPath();c.roundRect(lx,ly,s,s,s*.3);c.fill();
  c.strokeStyle='#fff';c.lineWidth=s*.08;c.lineJoin='round';c.beginPath();c.roundRect(lx+s*.28,ly+s*.46,s*.44,s*.34,s*.06);c.stroke();
  c.beginPath();c.moveTo(lx+s*.37,ly+s*.46);c.lineTo(lx+s*.37,ly+s*.36);c.arc(lx+s*.5,ly+s*.36,s*.13,Math.PI,0);c.lineTo(lx+s*.63,ly+s*.46);c.stroke();
  c.fillStyle=CREAM;c.textAlign='center';c.textBaseline='alphabetic';c.font=`800 ${cw*.085}px DM`;
  L.forEach((t,i)=>c.fillText(t,w/2,ly+s+cw*.11+i*cw*.095));c.restore();}
globalThis.paintLockCard=paintLockCard;
// ref01's chip bar in the host style (fixed UI layer, top): a dark panel with a key glyph + label on each side and a mono operator in the middle.
// matchBar([[t, {l: 'HOUSEHOLD', lc: MINT, op: '≠' | '=' | null, oc, r: 'THIS TV' | null, rc, check}], [t, null]], {y: 200, x: 60, w: 960})
// empty slots (r or op null) show dimmed dashes. Pops in, blips + pulses on every change. o.pulse = [t, ...] extra operator pulses.
const keyGlyph=(c,s=46)=>`<svg viewBox="0 0 100 100" width="${s}" height="${s}" style="flex:none"><circle cx="30" cy="50" r="17" fill="none" stroke="${c}" stroke-width="10"/><path d="M47 50H88M74 50V66M86 50V62" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/></svg>`;
function matchBar(keys,o={}){
  const y=o.y??200,x=o.x??60,W=o.w??960,H=o.h??120,DIM='rgba(239,230,210,.28)';
  const el=mk(`<div style="width:${W}px;height:${H}px;box-sizing:border-box;border-radius:${H*.3}px;background:rgba(9,22,25,.86);box-shadow:0 0 0 2px rgba(92,242,194,.16),0 20px 40px -18px rgba(0,0,0,.8);display:flex;align-items:center;justify-content:space-between;padding:0 30px;white-space:nowrap">
    <div class="L" style="display:flex;align-items:center;gap:14px;font:800 40px DM;letter-spacing:.02em"></div>
    <div class="O" style="min-width:110px;height:76px;border-radius:38px;display:flex;align-items:center;justify-content:center;font:600 56px/1 Mono;padding:0 16px;box-sizing:border-box"></div>
    <div class="R" style="display:flex;align-items:center;gap:14px;font:800 40px DM;letter-spacing:.02em"></div></div>`,'abs',UI);
  const Ls=el.querySelector('.L'),Os=el.querySelector('.O'),Rs=el.querySelector('.R');let last=-2;
  keys.forEach(([t,s],i)=>{if(s)asfx('blip',t,.16,i%2?1400:1650)});
  items.push(t=>{const k=_keyAt(keys,t);if(k<0)return show(el,false);
    let [kt,s]=keys[k],d=t-kt,a=1,dy=0,sc=1;
    if(!s){const pv=k>0?keys[k-1][1]:null;if(!pv||d>.3)return show(el,false);a=1-eo(d/.3);s=pv;dy=-30*eo(d/.3)}
    else if(k===0||!keys[k-1][1]){a=clamp(d/.2);dy=-40*(1-eo(d/.35))}
    show(el,true);
    if(k!==last){last=k;const c=s.lc||'#5CF2C2',rc=s.rc||ACCENT,oc=s.oc||(s.op==='='?'#5CF2C2':ACCENT);
      Ls.innerHTML=s.l?`${keyGlyph(c)}<span style="color:${c}">${s.l}</span>`:`<span style="color:${DIM}">— —</span>`;
      Os.innerHTML=s.op?`<span style="color:${oc}">${s.op}</span>`:`<span style="color:${DIM};font-size:40px">···</span>`;Os.style.background=s.op?'rgba(0,0,0,.35)':'transparent';Os.style.boxShadow=s.op?`0 0 0 2px ${oc}`:'none';
      Rs.innerHTML=s.r?`<span style="color:${rc}">${s.r}</span>${s.check?`<svg viewBox="0 0 100 100" width="44" height="44"><circle cx="50" cy="50" r="44" fill="#5CF2C2"/><path d="M28 52L44 66L72 36" fill="none" stroke="#0E2326" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>`:keyGlyph(rc)}`:`<span style="color:${DIM}">THIS TV</span>${keyGlyph(DIM)}`;}
    const pl=[kt,...(o.pulse||[])].reduce((m,pt)=>{const q=t-pt;return q>=0&&q<.35?Math.max(m,Math.sin(Math.PI*q/.35)):m},0);
    Os.style.transform=`scale(${(1+.22*pl).toFixed(3)})`;sc=1+.03*(d<.3&&k>0&&keys[k-1][1]?Math.sin(Math.PI*d/.3):0);
    pos(el,x,y+dy);el.style.opacity=a.toFixed(3);el.style.transform=`scale(${sc.toFixed(3)})`;});
  (o.pulse||[]).forEach(pt=>asfx('blip',pt,.12,1800));
  return el;}

// ---------- host character ----------
// Needs window.HOST (from host/host_data.js) and EPISODE.talk / .poses / .expr. Optional: .moves .react .antenna .look, window.VO_ENV.
const BLINKS=()=>{const a=[];let t=1.3,s=7;while(t<(EPISODE.duration||60)){a.push(t);s=(s*9301+49297)%233280;t+=2.3+1.7*s/233280}return a};
let _BL=[],_TL=[];
function mouthAt(t){
  if(window.VO_ENV){const v=VO_ENV[Math.round(t*30)]||0;if(v<.06)return null;
    let round=false;for(const L of _TL)if(t>=L.s&&t<L.e){round=L.sy[Math.min(L.sy.length-1,Math.floor((t-L.s)/L.d))]}
    return {open:clamp(v),round}}
  for(const L of _TL){if(t>=L.s&&t<L.e){const x=(t-L.s)/L.d,k=Math.floor(x),ph=x-k;
    const amp=.5+.5*Math.abs((Math.sin(k*12.9898+L.s)*43758.5453)%1);return {open:Math.sin(Math.PI*ph)*amp,round:L.sy[k]}}}return null}
function faceSVG(){return `<svg viewBox="0 0 400 300" width="400" height="300" style="overflow:visible;position:absolute;left:0;top:0">
 <defs><filter id="fglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
 <rect x="-60" y="-60" width="520" height="420" fill="rgba(80,255,210,.05)"/>
 <g filter="url(#fglow)" fill="#A6FBE4" stroke="#A6FBE4">
  <rect class="eL" x="88" y="70" width="64" height="96" rx="32" stroke="none"/><rect class="eR" x="248" y="70" width="64" height="96" rx="32" stroke="none"/>
  <path class="hL" d="M86 132 Q120 76 154 132" fill="none" stroke-width="17" stroke-linecap="round"/><path class="hR" d="M246 132 Q280 76 314 132" fill="none" stroke-width="17" stroke-linecap="round"/>
  <path class="sL" d="M88 104 L152 122" fill="none" stroke-width="15" stroke-linecap="round"/><path class="sR" d="M248 122 L312 104" fill="none" stroke-width="15" stroke-linecap="round"/>
  <path class="xL" d="M94 92 L146 144 M146 92 L94 144" fill="none" stroke-width="17" stroke-linecap="round"/><path class="xR" d="M254 92 L306 144 M306 92 L254 144" fill="none" stroke-width="17" stroke-linecap="round"/>
  <path class="zL" d="M86 112 L154 112" fill="none" stroke-width="15" stroke-linecap="round"/><path class="zR" d="M246 112 L314 112" fill="none" stroke-width="15" stroke-linecap="round"/>
  <rect class="mo" x="161" y="218" width="78" height="12" rx="6" stroke="none"/>
 </g></svg>
 <div style="position:absolute;left:-60px;top:-60px;width:520px;height:420px;background:repeating-linear-gradient(0deg,rgba(0,0,0,.18) 0 2px,transparent 2px 6px)"></div>`}
// expressions: n normal, w wide (surprise), h happy ^^, s annoyed (slanted brows), x dizzy/broken (X eyes), z sleepy/unimpressed (flat lids)
function drawFace(svg,t,look,lookY=0){
  const q=s=>svg.querySelector(s);
  let ex='n';for(const [a,b,e] of (EPISODE.expr||[]))if(t>=a&&t<=b)ex=e;
  let bl=1;for(const b of _BL){const d=t-b;if(d>=0&&d<.16)bl=1-.92*Math.sin(Math.PI*d/.16)}
  const dx=look*18+Math.sin(t*.7)*3,dy=-look*8+lookY*16;
  const eyes=ex==='n'||ex==='w'||ex==='s';
  const ew=ex==='w'?80:64,eh=Math.max((ex==='w'?114:ex==='s'?70:96)*bl,7);
  [['.eL',120],['.eR',280]].forEach(([c,cx])=>{const e=q(c);e.setAttribute('x',cx-ew/2+dx);e.setAttribute('y',(ex==='s'?132:118)-eh/2+dy);
    e.setAttribute('width',ew);e.setAttribute('height',eh);e.setAttribute('rx',Math.min(ew,eh)/2);e.style.opacity=eyes?1:0});
  ['.hL','.hR'].forEach(c=>{const e=q(c);e.style.opacity=ex==='h'?1:0;e.setAttribute('transform',`translate(${dx},${dy})`)});
  ['.sL','.sR'].forEach(c=>{const e=q(c);e.style.opacity=ex==='s'?1:0;e.setAttribute('transform',`translate(${dx},${dy-20})`)});
  ['.xL','.xR'].forEach(c=>{const e=q(c);e.style.opacity=ex==='x'?1:0;e.setAttribute('transform',`translate(${dx},${dy}) rotate(${Math.sin(t*9)*8} ${c==='.xL'?120:280} 118)`)});
  ['.zL','.zR'].forEach(c=>{const e=q(c);e.style.opacity=ex==='z'?1:0;e.setAttribute('transform',`translate(${dx},${dy})`)});
  const m=mouthAt(t);let mw,mh;
  if(m){mw=m.round?48+12*m.open:68+34*m.open;mh=12+58*m.open}else if(ex==='w'){mw=42;mh=42}else if(ex==='h'){mw=104;mh=22}
  else if(ex==='s'||ex==='z'){mw=64;mh=10}else if(ex==='x'){mw=56;mh=30}else{mw=78;mh=12}
  const mo=q('.mo');mo.setAttribute('x',200-mw/2+dx*.8);mo.setAttribute('y',226-mh/2+dy);mo.setAttribute('width',mw);mo.setAttribute('height',mh);mo.setAttribute('rx',Math.min(mw,mh)/2);
}
// reaction bubbles above the host's head: '!', '?', '!?', 'lines' (surprise lines), 'sweat', 'idea' (antenna glow + sparks)
function reactHTML(k){
  if(k==='idea')return '';
  if(k==='lines')return `<svg viewBox="-100 -100 200 200" width="300" height="300" style="overflow:visible"><g stroke="#18181c" stroke-width="13" stroke-linecap="round">
    <path d="M-60 -10 L-92 -26"/><path d="M-40 -48 L-62 -80"/><path d="M0 -62 L0 -98"/><path d="M40 -48 L62 -80"/><path d="M60 -10 L92 -26"/></g></svg>`;
  if(k==='sweat')return `<svg viewBox="0 0 60 90" width="110" height="165"><path d="M30 4 C30 4 6 42 6 58 A24 24 0 0 0 54 58 C54 42 30 4 30 4Z" fill="#7FD3FF" stroke="#18181c" stroke-width="5"/><ellipse cx="22" cy="58" rx="6" ry="10" fill="#fff" opacity=".8"/></svg>`;
  return `<div style="font:800 200px/1 DM;color:${k==='?'?INDIGO:ACCENT};-webkit-text-stroke:14px #18181c;paint-order:stroke fill;transform:rotate(${k==='?'?-10:8}deg)">${k}</div>`;}
function setupHost(){
  if(EPISODE.host===false||!window.HOST)return;
  _BL=BLINKS();
  _TL=(EPISODE.talk||[]).map(([s,e,txt])=>{const sy=(txt.toLowerCase().match(/[aeiouy]+/g)||['a']).map(v=>/[ou]/.test(v));return {s,e,sy,d:(e-s)/sy.length}});
  const o=Object.assign({feetX:165,y:951,scale:.55,enter:.15},EPISODE.host||{});
  const [CW,CH]=HOST.canvas, FX=HOST.feet[0], FY=HOST.feet[1];
  if(o.x!==undefined)o.feetX=o.x+FX*o.scale;
  const base={x:o.feetX,y:o.y+FY*o.scale,s:o.scale};   // feet position + scale
  // moves: [t, feetX, feetY, scale, dur=.6, 'hop'|'slide'|'shrink']
  const MV=(EPISODE.moves||[]).map(m=>({t:m[0],x:m[1],y:m[2],s:m[3],d:m[4]||.6,k:m[5]||'hop'})).sort((a,b)=>a.t-b.t);
  (EPISODE.poses||[]).forEach(([a])=>asfx('click',a,.12));asfx('blip',o.enter+.4,.2,900);
  MV.forEach(m=>sfx(m.k==='hop'?'boing':m.k==='shrink'?'shrink':'swoosh',m.t,.32));
  const where=t=>{let c={...base},arc=0;
    for(const m of MV){if(t<m.t)break;const r=clamp((t-m.t)/m.d),p=m.k==='hop'?r:eio(r);
      const n={x:lerp(c.x,m.x,p),y:lerp(c.y,m.y,p),s:lerp(c.s,m.s,eio(r))};
      arc=m.k==='hop'&&r<1?-260*m.s*Math.sin(Math.PI*r):0;c=n}
    const r={...c,arc};return EPISODE.hostAt?(EPISODE.hostAt(t,r)||r):r};   // optional hook: e.g. glue the host to a world() camera
  const w=document.createElement('div');w.style.cssText=`position:absolute;left:0;top:0;width:${CW}px;height:${CH}px;transform-origin:0 0`;S.appendChild(w);
  const sh=document.createElement('div');sh.style.cssText=`position:absolute;left:${FX-210}px;top:${FY-34}px;width:420px;height:76px;border-radius:50%;background:radial-gradient(ellipse at center,rgba(20,20,40,.30),rgba(20,20,40,0) 70%)`;w.appendChild(sh);
  const body=document.createElement('div');body.style.cssText=`position:absolute;left:0;top:0;width:${CW}px;height:${CH}px;transform-origin:${FX}px ${FY}px`;w.appendChild(body);
  const Pz={};
  for(const p of Object.keys(HOST.poses)){const H=HOST.poses[p];
    const d=document.createElement('div');d.style.cssText=`position:absolute;left:0;top:0;width:${CW}px;height:${CH}px;opacity:0`;
    d.innerHTML=`<img src="${H.img}" style="position:absolute;left:0;top:0;width:${CW}px;height:${CH}px">
     <div style="position:absolute;left:0;top:0;width:${CW}px;height:${CH}px;-webkit-mask-image:url(${H.mask});-webkit-mask-size:${CW}px ${CH}px;-webkit-mask-repeat:no-repeat">
      <div class="face" style="position:absolute;left:0;top:0;width:400px;height:300px;transform-origin:0 0;transform:matrix3d(${H.m3d.join(',')})">${faceSVG()}</div></div>`;
    body.appendChild(d);Pz[p]={d,svg:d.querySelector('svg'),face:d.querySelector('.face'),H};}
  // antenna glow + sparks (follows the current pose's antenna ball)
  const glow=document.createElement('div');glow.style.cssText='position:absolute;left:0;top:0;width:0;height:0;display:none';
  glow.innerHTML=`<div style="position:absolute;left:-90px;top:-90px;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,rgba(230,255,150,.95) 0,rgba(201,240,78,.55) 35%,rgba(201,240,78,0) 70%)"></div>
    <svg viewBox="-150 -150 300 300" width="300" height="300" style="position:absolute;left:-150px;top:-150px;overflow:visible"><g stroke="${LIME}" stroke-width="12" stroke-linecap="round">
    ${[-150,-110,-70,-30,10].map(a=>`<path class="ray" d="M${Math.cos(a*Math.PI/180)*70} ${Math.sin(a*Math.PI/180)*70} L${Math.cos(a*Math.PI/180)*120} ${Math.sin(a*Math.PI/180)*120}"/>`).join('')}</g></svg>`;
  body.appendChild(glow);
  const RE=(EPISODE.react||[]).map(([t,k,d=1.1])=>{const el=document.createElement('div');el.style.cssText='position:absolute;left:0;top:0;display:none;transform-origin:center bottom';
    el.innerHTML=reactHTML(k);body.appendChild(el);sfx(k==='?'?'bloop':k==='sweat'?'tick':k==='idea'?'ding':'pop',t,.3,k==='!'?1100:k==='idea'?1568:undefined);return {t,k,d,el}});
  const ANT=[...(EPISODE.antenna||[]),...RE.filter(r=>r.k==='idea').map(r=>[r.t,r.t+r.d])];
  const pick=p=>Pz[p]?p:(Pz.point&&p!=='idle'?'point':'idle');
  const LOOK={point:1,present:1,explain:.5,think:.3,celebrate:.2,guide:1,peek:1};
  items.push(t=>{
    const ent=t<o.enter?0:bo((t-o.enter)/.6),W=where(t);
    w.style.transform=`translate(${(W.x-FX*W.s).toFixed(1)}px,${(W.y-FY*W.s+(1-ent)*760+W.arc).toFixed(1)}px) scale(${W.s.toFixed(4)})`;
    let cur=null,wp=0,sq=0,ca=-9;
    for(const [a,b,p] of (EPISODE.poses||[])){if(t>=a-.01&&t<=b+.12){cur=pick(p||'point');ca=a;wp=o.poseFade===0?(t>=a&&t<b?1:0):clamp((t-a)/(o.poseFade||.08))*(1-clamp((t-b)/(o.poseFade||.08)))}   // host.poseFade: 0 = hard switch (no half-transparent double frame; the wobble/squash hides the cut)
      for(const e of [a,b])if(t>=e&&t<e+.28)sq=Math.max(sq,Math.sin(Math.PI*(t-e)/.28));}
    for(const m of MV)if(t>=m.t+m.d&&t<m.t+m.d+.28)sq=Math.max(sq,1.4*Math.sin(Math.PI*(t-m.t-m.d)/.28));   // landing squash
    const hop=cur==='celebrate'?-46*Math.abs(Math.sin(Math.PI*(t-ca)/.62))*wp:0;
    const pp=t-ca,wob=pp>=0&&pp<.6?3.5*Math.sin(pp*22)*Math.exp(-pp*7):0;   // pose-change wobble
    sh.style.transform=`scale(${(1+(hop+W.arc/W.s*.4)/160).toFixed(3)})`;sh.style.opacity=clamp(1+(hop+W.arc/W.s*.5)/120).toFixed(3);
    body.style.transform=`translateY(${(Math.sin(t*2.4)*5+hop).toFixed(2)}px) rotate(${(Math.sin(t*1.2)*.8+wob).toFixed(2)}deg) scale(${(1+.035*sq).toFixed(3)},${(1-.05*sq).toFixed(3)})`;
    const on=t<o.enter+.35?0:(t<o.enter+.63?(Math.floor(t*40)%2?1:.25):1);
    let lk=null;for(const [a,b,dx,dy=0] of (EPISODE.look||[]))if(t>=a&&t<=b)lk=[dx,dy];
    let top=null;
    for(const p in Pz){const op=p===cur?wp:(p==='idle'?1-(cur&&cur!=='idle'?wp:0):0);Pz[p].d.style.opacity=op;
      if(op>0){Pz[p].face.style.opacity=on;drawFace(Pz[p].svg,t,lk?lk[0]:(LOOK[p]||0),lk?lk[1]:0);if(!top||op>top.op)top={op,H:Pz[p].H}}}
    // antenna glow
    const g=ANT.find(([a,b])=>t>=a&&t<=b+.3);
    if(top&&top.H.ant&&g){glow.style.display='block';glow.style.left=top.H.ant[0]+'px';glow.style.top=top.H.ant[1]+'px';
      const k=eo((t-g[0])/.25)*(1-eo((t-g[1])/.3));glow.style.opacity=k;glow.style.transform=`scale(${(.8+.25*Math.sin(t*14))*k})`}else glow.style.display='none';
    // reactions sit above the top-right corner of the screen
    for(const r of RE){const d=t-r.t;if(!top||d<0||d>r.d+.25){r.el.style.display='none';continue}
      const q=top.H.quad,ax=r.k==='sweat'?q[1][0]+10:r.k==='lines'?(q[0][0]+q[1][0])/2-150:q[1][0]-10,ay=r.k==='sweat'?q[1][1]-40:r.k==='lines'?Math.min(q[0][1],q[1][1])-260:q[1][1]-250;
      r.el.style.display='block';r.el.style.left=ax+'px';r.el.style.top=ay+'px';
      const p=bo(d/.35),out=ei((d-r.d)/.25);r.el.style.opacity=clamp(d/.1)*(1-out);
      r.el.style.transform=`scale(${Math.max(p,0)*(1-out*.4)}) translateY(${r.k==='sweat'?d*40:Math.sin(d*6)*6}px)`;}
  });
}

// ---------- captions ----------
// Word-synced captions built from EPISODE.talk, in the fixed UI layer. EPISODE.captions: false | {y, x, size, max}
function setupCaptions(){
  const C=EPISODE.captions;if(C===false)return;
  const o=Object.assign({y:1495,x:640,size:68,max:14},C===true||!C?{}:C);
  if(o.style==='pill')return setupCaptionsPill(o);
  for(const [s,e,txt,wts] of (EPISODE.talk||[])){
    const words=txt.replace(/\s+/g,' ').trim().split(' ');const wt=words.map(w=>w.replace(/[^\w']/g,'').length+1.6);const tot=wt.reduce((a,b)=>a+b,0);
    let acc=s;const times=Array.isArray(wts)&&wts.length===words.length?wts.slice():wt.map(v=>{const a=acc;acc+=(e-s)*v/tot;return a});   // optional real word starts (Whisper)
    const chunks=[];let cur=[];
    words.forEach((w,i)=>{const len=cur.map(j=>words[j]).join(' ').length;
      if(cur.length&&(cur.length>=3||len+w.length+1>o.max))chunks.push(cur),cur=[];cur.push(i);if(/[.,!?:;]$/.test(w)&&cur.length>0)chunks.push(cur),cur=[]});
    if(cur.length)chunks.push(cur);
    chunks.forEach((ch,ci)=>{const c0=times[ch[0]],c1=ci+1<chunks.length?times[chunks[ci+1][0]]:e+.15;
      asfx('tick',c0,.05,2600);
      const el=mk(ch.map(j=>`<span>${words[j].replace(/[,;:]$/,'')}</span>`).join(''),'cap',UI);el.style.fontSize=o.size+'px';
      const sp=el.querySelectorAll('span');
      items.push(t=>{if(!show(el,t>=c0&&t<c1))return;const p=bo((t-c0)/.18);
        pos(el,o.x-el.offsetWidth/2,o.y-el.offsetHeight/2);el.style.transform=`scale(${(.85+.15*Math.max(p,0)).toFixed(3)})`;
        sp.forEach((s,k)=>{const j=ch[k],act=t>=times[j]&&(j+1>=times.length||t<times[j+1]);
          s.style.color=act?LIME:'#fff';s.style.transform=`scale(${act?1.1:1})`});});});
  }
}

// reference-style captions (011, 3D episodes): small white DM text on a faint dark pill, words not yet spoken dimmed,
// one key word per line underlined in lime as it is spoken. EPISODE.capKeys = {lineNumber: 'word'} (1-based, as in the script table).
// captions: {style: 'pill', y, x, size, max (chars per chunk), words (max words per chunk), bg (pill opacity, .55), dim (unspoken-word opacity, .42), shadow (text-shadow opacity, 0)}
function setupCaptionsPill(o){
  const keys=EPISODE.capKeys||{},maxW=o.words||5,norm=w=>w.toLowerCase().replace(/[^\w']/g,'');
  (EPISODE.talk||[]).forEach(([s,e,txt,wts],li)=>{
    const words=txt.replace(/\s+/g,' ').trim().split(' ');const wt=words.map(w=>w.replace(/[^\w']/g,'').length+1.6);const tot=wt.reduce((a,b)=>a+b,0);
    let acc=s;const times=Array.isArray(wts)&&wts.length===words.length?wts.slice():wt.map(v=>{const a=acc;acc+=(e-s)*v/tot;return a});
    const kw=keys[li+1]?norm(keys[li+1]):null,ki=kw?words.findIndex(w=>norm(w)===kw):-1;
    const chunks=[];let cur=[];
    words.forEach((w,i)=>{const len=cur.map(j=>words[j]).join(' ').length;
      if(cur.length&&(cur.length>=maxW||len+w.length+1>o.max))chunks.push(cur),cur=[];cur.push(i);if(/[.!?]$/.test(w))chunks.push(cur),cur=[]});
    if(cur.length)chunks.push(cur);
    chunks.forEach((ch,ci)=>{const c0=times[ch[0]]-.05,c1=ci+1<chunks.length?times[chunks[ci+1][0]]-.05:e+.25;
      const el=mk(ch.map(j=>`<span style="display:inline-block;margin:0 .13em;padding-bottom:5px;background-repeat:no-repeat;background-position:0 100%">${words[j]}</span>`).join(''),'abs',UI);
      el.style.cssText+=`font:700 ${o.size||44}px/1.15 DM;color:#fff;white-space:nowrap;background:rgba(${o.bgRGB||'10,14,30'},${o.bg??.55});border-radius:${o.radius??12}px;padding:8px 16px 6px;letter-spacing:-.3px;text-shadow:0 2px 6px rgba(0,0,0,${o.shadow??0})${o.border?';border:'+o.border:''}`;
      const sp=el.querySelectorAll('span');
      items.push(t=>{if(!show(el,t>=c0&&t<c1))return;pos(el,o.x-el.offsetWidth/2,o.y-el.offsetHeight/2);el.style.opacity=clamp((t-c0)/.08).toFixed(3);
        sp.forEach((x,k)=>{const j=ch[k];x.style.color=t>=times[j]-.02?'#fff':`rgba(255,255,255,${o.dim??.42})`;
          if(j===ki){const p=eo((t-times[j])/.25);if(o.keyColor){if(t>=times[j]-.02)x.style.color=o.keyColor}   // keyColor: the key word turns that colour (ref01 look), no underline
            else{x.style.backgroundImage=`linear-gradient(${LIME},${LIME})`;x.style.backgroundSize=`${(p*100).toFixed(1)}% 4px`}}});});});
  });
}

// ---------- frame loop ----------
function render(t){
  const BE=EPISODE.beats||[0,EPISODE.duration];
  let b0=0,b1=EPISODE.duration;for(let i=0;i<BE.length-1;i++)if(t>=BE[i]&&t<BE[i+1]){b0=BE[i];b1=BE[i+1]}
  const c=camAt(t),Z=c.z*(1+.025*eio((t-b0)/Math.max(b1-b0,.1)));
  const R=CAM.rots.length?rotAt(t):null,RT=R&&Math.abs(R.a)>.001?`translate(${R.px}px,${R.py}px) rotate(${R.a.toFixed(3)}deg) translate(${-R.px}px,${-R.py}px) `:'';
  S.style.transform=RT+`translate(${(STW/2-c.fx*Z+c.ox).toFixed(2)}px,${(STH/2-c.fy*Z+c.oy).toFixed(2)}px) scale(${Z.toFixed(4)})`;
  S.style.filter=c.blur>.2?`blur(${c.blur.toFixed(1)}px)`:'';
  BG.style.transform=`translate(${(-(c.fx-STW/2)*.15+c.ox*.3).toFixed(1)}px,${(-(c.fy-STH/2)*.15+c.oy*.3).toFixed(1)}px) scale(${(1+(Z-1)*.25).toFixed(4)})`;
  for(const f of items)f(t);
}
// EPISODE.preload (optional, async): runs before setup(), e.g. to import world3d.js for a 3D layer
window.ready=Promise.all(['italic 80px Serif','80px Anton','700 40px DM','800 40px DM','40px Mono'].map(f=>document.fonts.load(f)).concat(EPISODE.preload?[EPISODE.preload()]:[]))
  .then(()=>{EPISODE.setup();setupHost();setupCaptions();
    const cues=(EPISODE.sfx||[]).slice().sort((a,b)=>a[1]-b[1]),last={};
    const keep=cues.filter(c=>{const ok=!(c[0] in last)||c[1]-last[c[0]]>.08;if(ok)last[c[0]]=c[1];return ok});
    return {duration:EPISODE.duration,sfx:keep}});
