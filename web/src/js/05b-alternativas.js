/* ================= alternativas de distribución ================= */
// Prueba combinaciones de paredes con y sin isla o península, las puntúa con las mismas comprobaciones
// que el diseño y devuelve las tres mejores de tipos distintos. No toca el proyecto hasta que se elige una.
let ALTS=[];
function altSets(){
  const n=G.n, ok=G.walls.filter(w=>!w.open&&w.len>=120).sort((a,b)=>b.len-a.len).slice(0,8).map(w=>w.i), has=i=>ok.includes(i), out=[];
  for(const i of ok)out.push({walls:[i],shape:'Lineal'});
  for(const i of ok){const j=(i+1)%n;if(has(j)&&j!==i)out.push({walls:[i,j],shape:'En L'});}
  for(let a=0;a<ok.length;a++)for(let b=a+1;b<ok.length;b++){const w1=G.walls[ok[a]],w2=G.walls[ok[b]];if(w1.n.x*w2.n.x+w1.n.y*w2.n.y<-0.98)out.push({walls:[ok[a],ok[b]],shape:'Paralela'});}
  if(n>=4)for(const i of ok){const j=(i+1)%n,k=(i+2)%n;if(has(j)&&has(k))out.push({walls:[i,j,k],shape:'En U'});}
  return out;
}
function altTry(set,island){
  const keep=S, s=JSON.parse(JSON.stringify(keep));
  s.design.walls=[...set.walls].sort((a,b)=>a-b);s.design.island=island;s.islands=[];s.modules=[];
  S=s;
  try{
    geom();autoLayout();geom();
    if(island!=='none'&&!S.islands.length)return null;
    const ch=checks(), b=budget(), M=S.modules, cnt=k=>ch.filter(c=>c[0]===k).length;
    if(!M.some(m=>m.type==='fregadero')||!M.some(m=>m.type==='placa'||m.type==='placa_caj'))return null;
    const ml=M.filter(m=>m.level!=='high'&&!NO_MUEBLE.has(m.type)).reduce((t,m)=>t+m.w,0)/100;
    const name=set.shape+(island==='isla'?' con isla':island==='peninsula'?' con península':'');
    return {name,cat:name,shape:set.shape,isl:island!=='none',where:(set.walls.length>1?'paredes ':'pared ')+s.design.walls.map(L).join(', ').replace(/, ([^,]*)$/,' y $1'),
      bad:cnt('bad'),warn:cnt('warn'),good:cnt('good'),issues:ch.filter(c=>c[0]==='bad'||c[0]==='warn').slice(0,2).map(c=>c[1]),
      total:b.total,ml,counter:b.lowML,n:M.filter(m=>!NO_MUEBLE.has(m.type)).length,
      score:-1000*cnt('bad')-70*cnt('warn')+25*cnt('good')+40*ml+(island!=='none'?30:0),
      sig:M.map(m=>m.type+m.wall+':'+m.x+':'+m.w).join('|'),
      svg:planSVG({mods:true,chain:false,still:true}),
      state:{design:JSON.parse(JSON.stringify(S.design)),islands:JSON.parse(JSON.stringify(S.islands)),modules:JSON.parse(JSON.stringify(M))}};
  }catch(e){return null;}
  finally{S=keep;geom();}
}
function alternatives(){
  geom();const all=[];
  for(const set of altSets())for(const island of ['none','isla','peninsula']){const a=altTry(set,island);if(a)all.push(a);}
  all.sort((a,b)=>b.score-a.score);
  const cur=S.modules.map(m=>m.type+m.wall+':'+m.x+':'+m.w).join('|'), out=[], cats=new Set(), sigs=new Set([cur]);
  const ok=a=>!cats.has(a.cat)&&!sigs.has(a.sig), take=a=>{if(!a||!ok(a))return;out.push(a);cats.add(a.cat);sigs.add(a.sig);};
  // 1.ª la mejor; 2.ª la mejor con otra forma; 3.ª con isla o península si cabe sin problemas, o una tercera forma
  take(all.find(ok));
  take(all.find(a=>ok(a)&&!out.some(o=>o.shape===a.shape)));
  if(!out.some(a=>a.isl))take(all.find(a=>ok(a)&&a.isl&&!a.bad));
  take(all.find(a=>out.length<3&&ok(a)&&!out.some(o=>o.shape===a.shape)));
  for(const a of all){if(out.length>=3)break;take(a);}
  return out.sort((a,b)=>b.score-a.score);
}
function renderAlts(){
  const box=$('#alts');
  if(!ALTS.length){box.innerHTML='';box.hidden=true;return;}
  box.hidden=false;
  box.innerHTML=ALTS.map((a,i)=>`<article class="alt"><div class="alt-svg">${a.svg}</div><h3>${esc(a.name)}</h3><p class="muted small">${esc(a.where)}</p>
    <p class="num"><b>${eur(a.total)}</b> · ${fmt(a.counter,2)} ml de encimera · ${a.n} módulos</p>
    <p>${a.bad?`<span class="pill bad">${a.bad} problema${a.bad>1?'s':''}</span> `:''}${a.warn?`<span class="pill warn">${a.warn} aviso${a.warn>1?'s':''}</span> `:''}${!a.bad&&!a.warn?'<span class="pill good">Sin avisos</span>':''}</p>
    ${a.issues.length?`<ul class="alt-issues">${a.issues.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
    <button class="btn primary sm" data-alt="${i}">Usar esta</button></article>`).join('');
}
$('#d-alts').addEventListener('click',async e=>{
  const btn=e.currentTarget;busy(btn,true,'Calculando…');await new Promise(r=>setTimeout(r,30));
  try{ALTS=alternatives();renderAlts();
    if(!ALTS.length)toast('No he encontrado otra distribución válida para esta estancia.');
    else $('#alts').scrollIntoView({block:'nearest',behavior:'smooth'});
  }finally{busy(btn,false);}
});
$('#alts').addEventListener('click',e=>{
  const b=e.target.closest('[data-alt]');if(!b)return;const a=ALTS[+b.dataset.alt];if(!a)return;
  touch();
  S.design=JSON.parse(JSON.stringify(a.state.design));S.islands=JSON.parse(JSON.stringify(a.state.islands));S.modules=JSON.parse(JSON.stringify(a.state.modules));
  ALTS=[];renderAlts();geom();renderAll();toast(`Distribución «${a.name}» aplicada`,{label:'Deshacer',run:undo});
});
