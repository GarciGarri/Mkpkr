/* ================= copia de seguridad de todos los proyectos ================= */
const K_BACKUP='mkpkr-cocinas-copia-fecha';
const fotoRows=async id=>{const db=await media.open();if(!db)return [];return new Promise(res=>{try{const q=db.transaction('fotos').objectStore('fotos').get(id);q.onsuccess=()=>res(Array.isArray(q.result)?q.result:[]);q.onerror=()=>res([]);}catch(e){res([]);}});};
async function buildBackup(){
  flushSave();
  const z=new JSZip(), idx=listProjects(), proyectos=[], fotos={}, numeracion={};
  for(const p of idx){const s=store.get(K_PROJ(p.id));if(!s)continue;proyectos.push(s);
    const rows=(await fotoRows(p.id)).filter(r=>r&&r.blob instanceof Blob);
    if(rows.length)fotos[p.id]=rows.map((r,i)=>{const file=`fotos/${p.id}/${i}.${/png/.test(r.blob.type)?'png':'jpg'}`;z.file(file,r.blob);return {id:r.id,label:r.label,sel:r.sel,meas:r.meas,ref:r.ref,file,type:r.blob.type||'image/jpeg'};});}
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i),m=/^mkpkr-cocinas-num-(\d{4})$/.exec(k);if(m)numeracion[m[1]]=+localStorage.getItem(k)||0;}}catch(e){}
  z.file('copia.json',JSON.stringify({formato:'mkpkr-cocinas-copia',version:1,fecha:new Date().toISOString(),empresa:store.get(K_EMP)||{},numeracion,indice:idx,proyectos,fotos}));
  return {blob:await z.generateAsync({type:'blob',compression:'DEFLATE'}),n:proyectos.length};
}
async function restoreBackup(file){
  let z,data;
  try{z=await JSZip.loadAsync(file);data=JSON.parse(await z.file('copia.json').async('string'));}catch(e){throw new Error('No es una copia de seguridad de Mkpkr Cocinas (se espera el archivo .zip que crea «Hacer copia de seguridad»).');}
  if(!data||data.formato!=='mkpkr-cocinas-copia'||!Array.isArray(data.proyectos))throw new Error('El archivo no contiene una copia de seguridad válida.');
  if(num(data.version,1)>1)throw new Error('La copia se hizo con una versión más nueva de Mkpkr Cocinas. Actualiza la página y vuelve a intentarlo.');
  const list=[];for(const raw of data.proyectos.slice(0,500)){try{list.push(sanitizeProject(raw));}catch(e){}}
  if(!list.length)throw new Error('La copia no contiene ningún proyecto que se pueda leer.');
  const have=new Set(listProjects().map(p=>p.id)), clash=list.filter(s=>have.has(s.id)).length;
  let mode='replace';
  if(clash){mode=await ask('Restaurar copia de seguridad',`La copia trae ${list.length} proyecto${list.length>1?'s':''}; ${clash} ya ${clash>1?'están':'está'} en este navegador. ¿Qué hago con ${clash>1?'esos':'ese'}?`,[{label:'Conservar los míos y añadir el resto',value:'keep',primary:true},{label:'Sustituirlos por los de la copia',value:'replace',danger:true},{label:'Cancelar',value:null}]);if(!mode)return null;}
  flushSave();
  const totals=new Map((Array.isArray(data.indice)?data.indice:[]).filter(p=>p&&typeof p.id==='string').map(p=>[p.id,Number.isFinite(p.total)?p.total:null]));
  let idx=listProjects(),n=0;const db=await media.open();
  for(const s of list){
    if(have.has(s.id)&&mode==='keep')continue;
    if(!store.set(K_PROJ(s.id),s))throw new Error('El almacenamiento del navegador está lleno: no se han podido restaurar todos los proyectos.');
    idx=idx.filter(p=>p.id!==s.id);idx.push(indexEntry(s,totals.get(s.id)));n++;
    const fl=data.fotos&&Array.isArray(data.fotos[s.id])?data.fotos[s.id]:[];
    if(db&&fl.length){const rows=[];for(const f of fl.slice(0,60)){const zf=f&&typeof f.file==='string'&&z.file(f.file);if(!zf)continue;const blob=new Blob([await zf.async('arraybuffer')],{type:/^image\/(png|jpeg)$/.test(f.type)?f.type:'image/jpeg'});rows.push({id:okId(f.id),label:str(f.label,40),blob,sel:f.sel!==false,meas:Array.isArray(f.meas)?f.meas:[],ref:f.ref||null});}
      await new Promise(res=>{try{const tx=db.transaction('fotos','readwrite');tx.objectStore('fotos').put(rows,s.id);tx.oncomplete=res;tx.onerror=res;}catch(e){res();}});}
  }
  idx.sort((a,b)=>(b.updated||0)-(a.updated||0));store.set(K_INDEX,idx);
  if(mode==='replace'||!have.size){const c=data.empresa;if(c&&typeof c==='object'&&!store.get(K_EMP))store.set(K_EMP,c);}
  if(data.numeracion&&typeof data.numeracion==='object')for(const [y,v] of Object.entries(data.numeracion)){if(!/^\d{4}$/.test(y))continue;const k='mkpkr-cocinas-num-'+y;try{localStorage.setItem(k,String(Math.max(+localStorage.getItem(k)||0,num(v,0,0,99999))));}catch(e){}}
  return {n,skipped:list.length-n,cur:list.some(s=>s.id===S.id)&&mode==='replace'};
}
function backupNote(){
  const el=$('#backup-note');if(!el)return;
  let t=0;try{t=+localStorage.getItem(K_BACKUP)||0;}catch(e){}
  const real=listProjects().filter(p=>!p.example).length, days=t?Math.floor((Date.now()-t)/864e5):Infinity, old=real>0&&days>=7;
  el.textContent=t?`Última copia de seguridad: ${new Date(t).toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'})}${days>=1?` (hace ${days} día${days>1?'s':''})`:' (hoy)'}.${old?' Conviene hacer otra.':''}`:(real?'Aún no has hecho ninguna copia de seguridad. Si se borran los datos del navegador, los proyectos se pierden.':'Sin copias de seguridad todavía.');
  el.classList.toggle('warn-text',old||(!t&&real>0));
}
$('#bk-save').addEventListener('click',async e=>{
  if(!window.JSZip){toast('No se ha cargado el compresor. Recarga la página.');return;}
  const btn=e.currentTarget;busy(btn,true,'Preparando…');
  try{const b=await buildBackup();if(!b.n){toast('No hay proyectos que copiar.');return;}
    const d=new Date(),p=n=>String(n).padStart(2,'0');
    if(!await saveFile(`mkpkr-cocinas-copia-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}.zip`,b.blob))return;
    try{localStorage.setItem(K_BACKUP,String(Date.now()));}catch(err){}
    backupNote();toast(`Copia de seguridad con ${b.n} proyecto${b.n>1?'s':''} y sus fotos`);
  }catch(err){errBox('No se ha podido hacer la copia',err.message||String(err));}finally{busy(btn,false);}
});
$('#f-backup').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(!window.JSZip){toast('No se ha cargado el compresor. Recarga la página.');return;}
  try{const r=await restoreBackup(f);if(!r)return;
    if(r.cur){const id=S.id;S=null;activate(loadProject(id)||blankState());await media.load();}
    renderAll();toast(r.n?`${r.n} proyecto${r.n>1?'s':''} restaurado${r.n>1?'s':''}${r.skipped?` · ${r.skipped} conservado${r.skipped>1?'s':''} como estaba${r.skipped>1?'n':''}`:''}`:'No se ha cambiado nada: ya tenías todos los proyectos de la copia.');
  }catch(err){errBox('No se ha restaurado la copia',err.message||String(err));}
});
