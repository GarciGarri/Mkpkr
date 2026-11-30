/* ================= distribución automática ================= */
const WIDTHS=[90,80,60,50,45,40,30];
function fillWidths(L){
  L=Math.floor(L);
  if(L<30) return L>=3?[{w:L,reg:true}]:[];
  const cost=new Array(L+1).fill(Infinity), pick=new Array(L+1).fill(0); cost[0]=0;
  const c=w=>10+(w===60?0:(w>=80?1:2));
  for(let l=1;l<=L;l++) for(const w of WIDTHS) if(w<=l&&cost[l-w]+c(w)<cost[l]){cost[l]=cost[l-w]+c(w);pick[l]=w;}
  let best=null;
  for(let f=0;f<=Math.min(14,L);f++){const k=L-f;if(cost[k]===Infinity)continue;const t=cost[k]+(f>0?6+f:0);if(!best||t<best.t)best={t,f,k};}
  if(!best) return [{w:L,reg:true}];
  const out=[];let l=best.k;while(l>0){out.push({w:pick[l]});l-=pick[l];}
  out.sort((a,b)=>(a.w===60?0:1)-(b.w===60?0:1)||b.w-a.w);
  if(best.f>=3) out.push({w:best.f,reg:true});
  return out;
}
// Longitudes que se pueden llenar con módulos estándar sin regleta.
const EXACT=(()=>{const a=new Uint8Array(3001);a[0]=1;for(let l=1;l<a.length;l++)for(const w of WIDTHS)if(w<=l&&a[l-w]){a[l]=1;break;}return a;})();
const exactFill=l=>{l=Math.round(l);return l<=0||(l<EXACT.length&&EXACT[l]===1);};
function subtract(seg,blocks){
  let out=[seg];
  for(const [b0,b1] of blocks){const nx=[];for(const [s,e] of out){if(b1<=s||b0>=e){nx.push([s,e]);continue;}if(b0>s)nx.push([s,b0]);if(b1<e)nx.push([b1,e]);}out=nx;}
  return out.filter(([s,e])=>e-s>=3);
}
const DEPTH={low:60,col:60,high:35};
// Franja vertical que ocupa cada nivel (cm desde el suelo). El bajo llega a 92 por encimera y copete.
const LEVEL_Y={low:[0,92],col:[0,215],high:[145,215]};
const depthOf=m=>m.level==='high'?(m.type==='campana'?50:35):60;
const modPoly=m=>rectOf(G.runs[m.wall],m.x,m.x+m.w,0,depthOf(m));
const vOverlap=(a,b)=>a[0]<b[1]&&b[0]<a[1];
// Zonas que deben quedar libres: barrido y paso de puertas, paso de huecos y la franja delante de cada ventana.
function openingZones(){
  const z=[];
  for(const o of S.openings){const w=G.runs[o.wall];if(!w||w.open)continue;
    if(o.type==='ventana') z.push({o,poly:rectOf(w,o.x,o.x+o.w,0,30),y:[o.sill,o.sill+o.h]});
    else z.push({o,poly:rectOf(w,o.x-5,o.x+o.w+5,0,o.type==='puerta'?Math.max(80,o.w+10):80),y:[0,Math.max(o.h,1)]});
  }
  return z;
}
// Intervalo a lo largo de la pared w que ocupa un polígono dentro de la franja de profundidad d.
function bandInterval(w,poly,d){
  let P=poly.map(p=>toWall(w,p));
  const clip=(Q,keep,cut)=>{const out=[];for(let i=0;i<Q.length;i++){const a=Q[i],b=Q[(i+1)%Q.length],ia=keep(a),ib=keep(b);if(ia)out.push(a);if(ia!==ib){const t=cut(a,b);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}}return out;};
  P=clip(P,p=>p.y>=0.5,(a,b)=>(0.5-a.y)/(b.y-a.y));
  if(P.length) P=clip(P,p=>p.y<=d,(a,b)=>(d-a.y)/(b.y-a.y));
  if(P.length<3) return null;
  const xs=P.map(p=>p.x),x0=Math.min(...xs),x1=Math.max(...xs),ys=P.map(p=>p.y);
  return x1-x0>0.5&&Math.max(...ys)-Math.min(...ys)>0.5?[x0,x1]:null;
}
// Coloca sola una isla o una península con pasos libres alrededor. Devuelve el objeto de S.islands o null si no cabe.
function islandAuto(kind,sel,isSel,locked){
  const g=G, zones=openingZones();
  const mk=(a,u,n,len)=>({a,u,n,len});
  const clash=(poly,skip)=>zones.some(z=>overlapPen(z.poly,poly)>1)||locked.some(m=>overlapPen(modPoly(m),poly)>1)||sel.some(j=>j!==skip&&overlapPen(rectOf(g.walls[j],0,g.walls[j].len,0,60),poly)>1);
  const out=(T,kind)=>{const left={x:-T.u.y,y:T.u.x};return {id:uid(),kind,x:r1(T.a.x),y:r1(T.a.y),ang:r1(Math.atan2(T.u.y,T.u.x)*180/Math.PI),len:T.len,side:(left.x*T.n.x+left.y*T.n.y)>0?1:-1,auto:true};};
  const byLen=[...sel].sort((a,b)=>g.walls[b].len-g.walls[a].len);
  if(kind==='isla'){
    // paralela a una pared con muebles: 110 cm de paso (o 90 si la estancia es justa) y 90 por detrás
    for(const [off,back] of [[230,90],[210,80]])for(const len of [240,210,180,150,120])for(const i of byLen){const w=g.walls[i];if(w.len<len)continue;
      const xs=[];for(let x=0;x<=w.len-len;x+=10)xs.push(x);const c=(w.len-len)/2;xs.sort((a,b)=>Math.abs(a-c)-Math.abs(b-c));
      for(const x of xs){const T=mk(at(w,x,off),w.u,{x:-w.n.x,y:-w.n.y},len);const clr=rectOf(T,-90,len+90,-ISL_BACK-back,62+(off-130));
        if(inRoom(clr)&&!clash(clr,-1))return out(T,'isla');}}
    return null;
  }
  // península: sale perpendicular del extremo libre de una pared con muebles
  let best=null;
  for(const i of sel){const w=g.walls[i];
    for(const dir of [-1,1]){
      if(dir<0?(isSel(i+1)&&w.convexEnd):(isSel(i-1)&&w.convexStart))continue;
      for(let k=0;k<=30;k++){const x0=dir<0?w.len-(ISL_BACK+90)-k*10:(ISL_BACK+90)+k*10;if(dir<0?x0<200:x0>w.len-200)break;
        for(const len of [210,180,150,120]){const T=mk(at(w,x0,0),w.n,{x:w.u.x*dir,y:w.u.y*dir},len);
          const clr=rectOf(T,2,len+90,-ISL_BACK-90,62);
          if(!inRoom(clr)||clash(clr,i))continue;const sc=(dir<0?x0:w.len-x0)+len*0.6;if(!best||sc>best.sc)best={sc,T};break;}}}}
  return best?out(best.T,'peninsula'):null;
}
function autoLayout(){
  let g=geom();const D=S.design, mods=[];
  // Los módulos bloqueados se respetan mientras sigan cabiendo en su pared.
  for(const m of S.modules){const w=g.walls[m.wall];if(m.wall>=100||!m.lock||!w||w.open||m.x<-0.5||m.x+m.w>w.len+0.5)continue;mods.push({...m});}
  const sel=[...new Set(D.walls)].filter(i=>i<g.n&&!g.walls[i].open).sort((a,b)=>a-b);
  const isSel=i=>sel.includes(((i%g.n)+g.n)%g.n);
  // Isla o península: la colocada a mano se respeta; la automática se recalcula.
  const fixed=(S.islands||[]).filter(o=>!o.auto&&D.island!=='none');
  if(fixed.length)S.islands=fixed;
  else{const a=D.island!=='none'&&sel.length?islandAuto(D.island,sel,isSel,mods):null;S.islands=a?[a]:[];}
  g=geom();
  for(const m of S.modules){const w=g.isl[m.wall-100];if(m.wall<100||!m.lock||!w||m.x<-0.5||m.x+m.w>w.len+0.5)continue;mods.push({...m});}
  if(!sel.length){S.modules=mods;return;}
  const zones=openingZones();
  const att=new Map(g.isl.map(R=>[R.i,islAttach(R)]));
  // Pasos alrededor de la isla (90–100 cm) y lado de la barra de la península: ahí no van muebles de pared.
  for(const R of g.isl)zones.push({isl:R.i,y:[0,215],poly:att.get(R.i)?rectOf(R,0,R.len+90,-ISL_BACK-90,0):rectOf(R,-90,R.len+90,-ISL_BACK-90,148)});
  // En una esquina compartida, la pared anterior llega hasta el rincón y la siguiente empieza tras su fondo.
  const startOf=(i,lv)=>i>=100?(att.get(i)?DEPTH[lv]:0):((isSel(i-1)&&g.walls[i].convexStart)?DEPTH[lv]:0);
  const blocked=(w,lv)=>{const out=[],Y=LEVEL_Y[lv],d=DEPTH[lv];
    for(const z of zones){if(z.isl===w.i||!vOverlap(z.y,Y))continue;const iv=bandInterval(w,z.poly,d),mg=z.isl?0:1;if(iv)out.push([iv[0]-mg,iv[1]+mg]);}
    for(const m of mods){if(!vOverlap(LEVEL_Y[m.level],Y))continue;if(m.wall===w.i){out.push([m.x,m.x+m.w]);continue;}const iv=bandInterval(w,modPoly(m),d);if(iv)out.push(iv);}
    return out;};
  const free=lv=>{const out=[];for(const i of sel){const w=g.runs[i];for(const [s,e] of subtract([startOf(i,lv),w.len],blocked(w,lv)))out.push({wall:i,s,e});}return out;};
  const freeIsl=()=>{const out=[];for(const R of g.isl)for(const [s,e] of subtract([startOf(R.i,'low'),R.len],blocked(R,'low')))out.push({wall:R.i,s,e});return out;};
  const fits=(lv,wall,x0,x1)=>free(lv).some(f=>f.wall===wall&&f.s<=x0+0.01&&f.e>=x1-0.01);
  const place=(type,level,wall,x,w)=>{const m={id:uid(),type,level,wall,x:r1(x),w:r1(w),lock:false};mods.push(m);return m;};
  const unplace=m=>{const k=mods.indexOf(m);if(k>=0)mods.splice(k,1);};
  const P=(wall,x)=>at(g.runs[wall],x,30), dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  const has=t=>mods.find(m=>m.type===t);
  const sW=+D.sinkW, hW=+D.hobW, hobT=D.oven==='col'?'placa_caj':'placa';

  // 1. rinconeros en las esquinas compartidas
  for(const i of sel){const w=g.runs[i];if(isSel(i+1)&&w.convexEnd&&!mods.some(m=>m.wall===i&&m.x+m.w>w.len-100&&m.level!=='high')&&fits('low',i,w.len-100,w.len))place('rincon','low',i,w.len-100,100);}

  // rincón también donde nace una península
  for(const R of g.isl){const a=att.get(R.i);if(!a||!isSel(a.w.i))continue;const s=a.dir<0?a.x0-100:a.x0;
    if(!mods.some(m=>m.wall===a.w.i&&m.level!=='high'&&m.x<s+100&&m.x+m.w>s)&&fits('low',a.w.i,s,s+100))place('rincon','low',a.w.i,s,100);}

  // 2. huecos posibles para columnas: en los extremos de cada tramo, nunca en mitad de una esquina en L
  const needCol=(D.fridge&&!has('nevera')?60:0)+(D.oven==='col'&&!has('horno_col')?60:0);
  const colCands=()=>{if(!needCol)return [];const out=[];
    for(const f of free('col')){if(f.e-f.s<needCol)continue;const w=g.runs[f.wall];
      const ownerEnd=f.e>=w.len-0.5&&isSel(f.wall+1)&&w.convexEnd, cornerStart=startOf(f.wall,'col')>0&&f.s<=startOf(f.wall,'col')+0.5;
      if(!cornerStart) out.push({wall:f.wall,x0:f.s,x1:f.s+needCol,dir:1});
      if(!ownerEnd) out.push({wall:f.wall,x0:f.e-needCol,x1:f.e,dir:-1});}
    return out;};

  // 3. objetivo del fregadero: toma de agua, ventana o tramo más largo
  let sinkT=null;
  const water=S.services.find(s=>(s.type==='agua'||s.type==='desague')&&isSel(s.wall));
  if(water) sinkT={wall:water.wall,c:water.x};
  if(!sinkT){const win=S.openings.find(o=>o.type==='ventana'&&isSel(o.wall)&&o.sill>=92);if(win)sinkT={wall:win.wall,c:win.x+win.w/2};}
  if(!sinkT){const f=[...free('low')].sort((a,b)=>(b.e-b.s)-(a.e-a.s))[0];if(f)sinkT={wall:f.wall,c:(f.s+f.e)/2};}

  // 4. placa: la mejor posición dado el fregadero
  const bestHob=sink=>{
    const smoke=S.services.find(s=>s.type==='humos'&&isSel(s.wall)), highs=free('high');let best=null;
    for(const f of free('low')){if(f.e-f.s<hW)continue;
      for(let x=f.s;x<=f.e-hW+0.01;x+=5){
        const c=P(f.wall,x+hW/2);let sc=0;
        if(sink){if(sink.wall===f.wall){const gap=x>sink.x?x-(sink.x+sink.w):sink.x-(x+hW);if(gap<40)continue;}sc-=Math.abs(dist(c,P(sink.wall,sink.x+sink.w/2))-170)*0.6;}
        const l=x-f.s,r=f.e-(x+hW);sc+=(l>=30?40:l*0.5)+(r>=30?40:r*0.5);
        if(exactFill(l)&&exactFill(r))sc+=15;
        if(!highs.some(h=>h.wall===f.wall&&h.s<=x+0.01&&h.e>=x+hW-0.01))sc-=250;  // sin sitio para campana
        if(smoke)sc-=smoke.wall===f.wall?Math.abs(smoke.x-(x+hW/2))*0.35:120;
        if(mods.some(m=>m.level==='col'&&m.wall===f.wall&&(Math.abs(m.x-(x+hW))<1||Math.abs(m.x+m.w-x)<1)))sc-=80;
        if(!best||sc>best.sc)best={wall:f.wall,x,sc};
      }}
    return best;};

  // 5. fregadero y placa juntos: se prueba cada posición del fregadero cerca del objetivo y se elige
  //    la que deja sitio a la placa, a las columnas y al lavavajillas, en ese orden de importancia.
  let sink=has('fregadero'), hob=has('placa')||has('placa_caj');
  if(!sink){
    const cands=[];
    for(const f of free('low')){if(f.e-f.s<sW)continue;
      const xs=new Set();for(let x=f.s;x<=f.e-sW+0.01;x+=5)xs.add(r1(x));
      if(sinkT&&sinkT.wall===f.wall)xs.add(r1(clamp(sinkT.c-sW/2,f.s,f.e-sW)));
      for(const x of xs){const c=x+sW/2;const pen=!sinkT?0:f.wall===sinkT.wall?Math.abs(c-sinkT.c):300+dist(P(f.wall,c),P(sinkT.wall,sinkT.c));cands.push({wall:f.wall,x,pen});}}
    cands.sort((a,b)=>a.pen-b.pen);
    let best=null;
    for(const c of cands.slice(0,40)){
      const sm=place('fregadero','low',c.wall,c.x,sW);
      const hb=hob?{sc:0}:bestHob(sm);let hm=null;
      if(hb&&!hob)hm=place(hobT,'low',hb.wall,hb.x,hW);
      const colOk=!needCol||colCands().length>0;
      const dwOk=!D.dw||has('lavavajillas')||fits('low',sm.wall,sm.x+sm.w,sm.x+sm.w+60)||fits('low',sm.wall,sm.x-60,sm.x);
      const score=(hb?0:1000)+(colOk?0:200)+(dwOk?0:60)+c.pen-(hb?hb.sc*0.05:0);
      if(hm)unplace(hm);unplace(sm);
      if(!best||score<best.score)best={c,hb,score};
      if(score<=c.pen+0.5&&c.pen<1)break;
    }
    if(best){sink=place('fregadero','low',best.c.wall,best.c.x,sW);if(!hob&&best.hb)hob=place(hobT,'low',best.hb.wall,best.hb.x,hW);}
  }
  if(!hob){const hb=bestHob(sink);if(hb)hob=place(hobT,'low',hb.wall,hb.x,hW);}

  // 6. columnas en el extremo más conveniente
  if(needCol){
    let best=null;
    for(const c of colCands()){
      const mid=P(c.wall,(c.x0+c.x1)/2);let sc=0;
      if(sink){const d=dist(mid,P(sink.wall,sink.x+sink.w/2));sc-=Math.abs(d-210);if(d<120)sc-=200;}
      if(hob){const d=dist(mid,P(hob.wall,hob.x+hob.w/2));if(d<120)sc-=150;if(hob.wall===c.wall&&(Math.abs(hob.x-c.x1)<1||Math.abs(hob.x+hob.w-c.x0)<1))sc-=100;}
      if(!best||sc>best.sc)best={...c,sc};
    }
    if(best){let x=best.dir>0?best.x0:best.x1-needCol;
      for(const t of best.dir>0?['nevera','horno_col']:['horno_col','nevera']){if(t==='nevera'&&(!D.fridge||has('nevera')))continue;if(t==='horno_col'&&(D.oven!=='col'||has('horno_col')))continue;place(t,'col',best.wall,x,60);x+=60;}}
  }

  // 7. lavavajillas junto al fregadero
  if(D.dw&&sink&&!has('lavavajillas')){
    const room=x0=>{const f=free('low').find(f=>f.wall===sink.wall&&f.s<=x0+0.01&&f.e>=x0+59.99);return f?f.e-f.s:0;};
    const opts=[sink.x+sink.w,sink.x-60].filter(x=>fits('low',sink.wall,x,x+60)).sort((a,b)=>room(b)-room(a));
    if(opts.length)place('lavavajillas','low',sink.wall,opts[0],60);
  }

  // 8. campana sobre la placa (también sin muebles altos)
  if(hob&&!has('campana')&&fits('high',hob.wall,hob.x,hob.x+hob.w))place('campana','high',hob.wall,hob.x,hob.w);

  // 9. relleno con módulos estándar; la regleta va contra la pared o la columna
  const fillRun=(lv,f,type)=>{const pieces=fillWidths(f.e-f.s);const w=g.runs[f.wall];
    const reg=pieces.find(p=>p.reg), rest=pieces.filter(p=>!p.reg);
    const touches=x=>x<=startOf(f.wall,lv)+0.5||x>=w.len-0.5||mods.some(m=>m.wall===f.wall&&m.level==='col'&&(Math.abs(m.x-x)<1||Math.abs(m.x+m.w-x)<1));
    const order=reg&&!touches(f.e)&&touches(f.s)?[reg,...rest]:[...rest,...(reg?[reg]:[])];
    let x=f.s;for(const p of order){place(p.reg?'regleta':(typeof type==='function'?type(p.w):type),lv,f.wall,x,p.w);x+=p.w;}};
  for(const f of free('low'))fillRun('low',f,'base');
  for(const f of freeIsl())fillRun('low',f,w=>w>=60?'cajonero':'base');
  if(hob)for(const m of mods)if(m.level==='low'&&m.wall===hob.wall&&m.type==='base'&&m.w>=40&&!m.lock&&(Math.abs(m.x+m.w-hob.x)<1||Math.abs(m.x-(hob.x+hob.w))<1))m.type='cajonero';
  if(D.uppers)for(const f of free('high'))fillRun('high',f,'alto');

  mods.sort((a,b)=>a.wall-b.wall||lvlOrder(a.level)-lvlOrder(b.level)||a.x-b.x);
  S.modules=mods;
}
const lvlOrder=l=>({low:0,col:1,high:2}[l]);
