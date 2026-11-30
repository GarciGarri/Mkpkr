/* ================= 3D ================= */
const three={ready:false,
  init(){
    if(this.ready){this.resize();return true;}
    if(!window.THREE){$('#three-msg').textContent='No se ha podido cargar el visor 3D. Recarga la página.';return false;}
    const wrap=$('#three-wrap');$('#three-msg').hidden=true;
    const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(Math.min(2,devicePixelRatio));r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;
    wrap.appendChild(r.domElement);this.r=r;
    this.scene=new THREE.Scene();this.cam=new THREE.PerspectiveCamera(50,1.6,0.05,100);
    this.ctl=THREE.OrbitControls?new THREE.OrbitControls(this.cam,r.domElement):null;if(this.ctl){this.ctl.enableDamping=true;this.ctl.maxPolarAngle=Math.PI*0.49;}
    r.outputEncoding=THREE.sRGBEncoding;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=0.88;
    // entorno sencillo para los reflejos de lacas, acero y cristal
    const es=new THREE.Scene(),eb=(c,w,h,d,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:c,side:THREE.BackSide}));m.position.set(x,y,z);es.add(m);};
    eb(0x8f8a82,20,10,20,0,2,0);const ep=(c,w,h,x,y,z,ry,rx=0)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide}));m.position.set(x,y,z);m.rotation.set(rx,ry,0);es.add(m);};
    ep(0xffffff,9,5,-9.5,3,0,Math.PI/2);ep(0xfff0d8,8,8,0,6.9,0,0,Math.PI/2);ep(0xd9e6f2,5,3,0,3,-9.5,0);ep(0x3a352e,20,20,0,-2.9,0,0,Math.PI/2);
    const pm=new THREE.PMREMGenerator(r);this.env=pm.fromScene(es,0.04).texture;pm.dispose();
    this.scene.add(new THREE.HemisphereLight(0xffffff,0x9a8f7e,0.36));
    this.lights=new THREE.Group();this.scene.add(this.lights);
    const sun=new THREE.DirectionalLight(0xfff1dc,0.95);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-6;sun.shadow.camera.right=6;sun.shadow.camera.top=6;sun.shadow.camera.bottom=-6;sun.shadow.bias=-0.0008;this.sun=sun;this.scene.add(sun);this.scene.add(sun.target);
    this.group=new THREE.Group();this.scene.add(this.group);
    this.ready=true;this.r.setSize(1200,750,false);this.cam.aspect=1.6;this.cam.updateProjectionMatrix();
    wrap.addEventListener('pointerdown',e=>{if(this.pick(e))e.stopPropagation();},true);
    r.domElement.addEventListener('pointermove',e=>{if(DRAG.on)return;r.domElement.style.cursor=this.mode==='front'&&this.hit(e)?'grab':'';});
    new ResizeObserver(()=>this.resize()).observe(wrap);this.resize();this.rebuild();this.view('iso');
    const loop=()=>{requestAnimationFrame(loop);if($('#v-render').hidden)return;this.ctl&&this.ctl.update();this.hideWalls();r.render(this.scene,this.cam);};loop();
    return true;
  },
  hit(e){const objs=this.group.children.filter(o=>o.userData.drag&&o.visible);if(!objs.length)return null;
    const rc=this.r.domElement.getBoundingClientRect();const v=new THREE.Vector2((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);
    this.rc=this.rc||new THREE.Raycaster();this.rc.setFromCamera(v,this.cam);return this.rc.intersectObjects(objs,false)[0]||null;},
  pick(e){if(e.button>0||this.mode!=='front')return false;const h=this.hit(e);if(!h)return false;const it=dragItem(h.object.userData.drag);if(!it)return false;
    geom();const p={x:h.point.x*100,y:h.point.z*100};
    DRAG.on={src:'3d',it,grab:dragGrab(it,p),plane:new THREE.Plane(new THREE.Vector3(0,1,0),-h.point.y),moved:false,x0:e.clientX,y0:e.clientY};
    if(this.ctl)this.ctl.enabled=false;this.r.domElement.style.cursor='grabbing';return true;},
  floorPt(e,plane){const rc=this.r.domElement.getBoundingClientRect();const v=new THREE.Vector2((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);
    this.rc.setFromCamera(v,this.cam);const out=new THREE.Vector3();return this.rc.ray.intersectPlane(plane,out)?{x:out.x*100,y:out.z*100}:null;},
  resize(){if(!this.ready)return;const w=$('#three-wrap').clientWidth,h=$('#three-wrap').clientHeight;if(!w||!h)return;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();},
  bg(){const css=getComputedStyle(document.documentElement);return new THREE.Color(css.getPropertyValue('--surface-2').trim()||'#f4f6f7');},
  view(kind){if(!this.ready)return;this.mode=kind;this.cam.fov=kind==='front'?60:50;this.cam.updateProjectionMatrix();const g=G,cx=(g.minx+g.maxx)/200,cz=(g.miny+g.maxy)/200,sz=Math.max(g.maxx-g.minx,g.maxy-g.miny)/100;
    const target=new THREE.Vector3(cx,0.9,cz);
    if(kind==='front'){const w=g.runs[S.design.walls[0]??0];const deep=Math.max(...g.pts.map(p=>toWall(w,p).y));const c=at(w,w.len/2,clamp(Math.max(deep-25,w.len*0.62+60),250,560));const tc=at(w,w.len/2,0);this.cam.position.set(c.x/100,1.55,c.y/100);target.set(tc.x/100,1.15,tc.y/100);}
    else{let v={x:0,y:0};for(const i of S.design.walls){v.x-=g.runs[i].n.x;v.y-=g.runs[i].n.y;}if(Math.hypot(v.x,v.y)<0.1)v={x:-0.7,y:-0.7};const l=Math.hypot(v.x,v.y);this.cam.position.set(cx-v.x/l*sz*0.95,sz*0.8+1.4,cz-v.y/l*sz*0.95);}
    this.ctl?(this.ctl.target.copy(target),this.ctl.update()):this.cam.lookAt(target);},
  hideWalls(){const c=this.cam.position;for(const o of this.ceil||[])o.visible=c.y*100<S.height-4;for(const w of this.walls||[]){const vis=((c.x*100-w.mx)*w.nx+(c.z*100-w.my)*w.ny)>0;w.objs.forEach(o=>o.visible=vis);}},
  rebuild(){
    if(!this.ready)return;const g=geom();this.scene.background=this.bg();
    const grp=this.group;while(grp.children.length){const c=grp.children.pop();c.geometry&&c.geometry.dispose();}
    for(const m of this.mats||[]){m.map&&m.map.dispose();m.dispose();}this.mats=[];
    while(this.lights.children.length)this.lights.remove(this.lights.children[0]);
    const track=m=>{this.mats.push(m);return m;};
    const H=S.height,T=12,fin=S.finish,env=this.env;
    const col=c=>new THREE.Color(c).convertSRGBToLinear();
    const mat=(c,o={})=>track(new (o.cc?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial)({color:col(c),roughness:o.r??0.6,metalness:o.m??0,transparent:!!o.op,opacity:o.op??1,map:o.map||null,envMap:env,envMapIntensity:o.env??0.55,...(o.cc?{clearcoat:1,clearcoatRoughness:0.06}:{}),...(o.e?{emissive:col(o.e),emissiveIntensity:o.ei??1}:{})}));
    const glow=c=>track(new THREE.MeshBasicMaterial({color:col(c)}));
    const F=FRONTS[fin.front], wood=fin.front==='roble';
    const cTex={laminado:()=>woodTex(COUNTERS.laminado.c,false),madera:()=>woodTex(COUNTERS.madera.c,false),porcelanico:()=>marbleTex(COUNTERS.porcelanico.c),cuarzo:()=>speckTex(COUNTERS.cuarzo.c,.05),compacto:()=>speckTex(COUNTERS.compacto.c,.03)}[fin.counter]();
    const M={front:wood?mat('#ffffff',{r:.5,map:woodTex(F.c,false,true),env:.35}):mat(F.c,F.g?{r:.34,cc:1,env:.55}:{r:.55,env:.3}),
      carc:mat('#cfccc4',{r:.7}),gapm:mat('#1d1e20',{r:.9,env:0}),plinth:mat('#2f3134',{r:.7}),counter:mat('#ffffff',{r:fin.counter==='laminado'||fin.counter==='madera'?.5:.22,map:cTex,env:.7}),
      wall:mat(WALLS[fin.wall].c,{r:.95,env:.15}),ceil:mat('#f6f5f1',{r:.95,env:.1}),white:mat('#f4f3ef',{r:.6}),
      black:mat('#0c0d0f',{r:.08,cc:1,env:1}),steel:mat('#c4c7cb',{r:.22,m:.9,env:1}),dark:mat('#3a3d41',{r:.4,m:.6}),
      glass:track(new THREE.MeshBasicMaterial({color:col('#dcebf7'),transparent:true,opacity:.75})),door:mat('#ffffff',{r:.55,map:woodTex('#a77b52',false,true)}),
      led:glow('#fff1d6'),lamp:glow('#ffe9c4'),seat:mat('#2b2d30',{r:.6}),woodDeco:mat('#ffffff',{r:.6,map:woodTex('#b98d5c',false)}),
      green:mat('#4f7d4a',{r:.8}),orange:mat('#d9822b',{r:.6}),pot:mat('#e9e6df',{r:.5})};
    const add=(mesh,shadow=true)=>{mesh.castShadow=shadow;mesh.receiveShadow=true;if(this._tag)mesh.userData.drag=this._tag;grp.add(mesh);return mesh;};
    const uvS=(geo,su,sv)=>{const a=geo.attributes.uv;for(let i=0;i<a.count;i++)a.setXY(i,a.getX(i)*su,a.getY(i)*sv);};
    const rotY=w=>Math.atan2(-w.u.y,w.u.x);
    // caja orientada a una pared: x0..x1 a lo largo, d0..d1 hacia dentro, y0..y1 altura (cm)
    const box=(w,x0,x1,d0,d1,y0,y1,m,shadow=true,uv=null)=>{const geo=new THREE.BoxGeometry((x1-x0)/100,(y1-y0)/100,Math.abs(d1-d0)/100);if(uv)uvS(geo,uv[0],uv[1]);const mesh=new THREE.Mesh(geo,m);const c=at(w,(x0+x1)/2,(d0+d1)/2);mesh.position.set(c.x/100,(y0+y1)/200,c.y/100);mesh.rotation.y=rotY(w);return add(mesh,shadow);};
    const cyl=(w,x,d,y0,y1,r,m,r2=r,shadow=true)=>{const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r2/100,r/100,(y1-y0)/100,24),m);const c=at(w,x,d);mesh.position.set(c.x/100,(y0+y1)/200,c.y/100);return add(mesh,shadow);};
    const ball=(w,x,d,y,r,m)=>{const mesh=new THREE.Mesh(new THREE.SphereGeometry(r/100,16,12),m);const c=at(w,x,d);mesh.position.set(c.x/100,y/100,c.y/100);return add(mesh);};
    const fr=(w,x0,x1,d0,d1,y0,y1,m=M.front)=>box(w,x0,x1,d0,d1,y0,y1,m,true,wood&&m===M.front?[(x1-x0)/70,(y1-y0)/70]:null);
    // suelo y techo
    const shape=new THREE.Shape(g.pts.map(p=>new THREE.Vector2(p.x/100,p.y/100)));
    const fg=new THREE.ShapeGeometry(shape);fg.rotateX(Math.PI/2);
    const fm=track(new THREE.MeshStandardMaterial({map:floorTex(fin.floor),roughness:fin.floor==='gris'||fin.floor==='damero'?.35:.6,envMap:env,envMapIntensity:.45,side:THREE.DoubleSide}));const floor=new THREE.Mesh(fg,fm);floor.receiveShadow=true;grp.add(floor);
    const cg=new THREE.ShapeGeometry(shape);cg.rotateX(Math.PI/2);const ceil=new THREE.Mesh(cg,M.ceil);ceil.material.side=THREE.DoubleSide;ceil.position.y=H/100;grp.add(ceil);this.ceil=[ceil];
    const cx=(g.minx+g.maxx)/200,cz=(g.miny+g.maxy)/200;
    // paredes, rodapié, ventanas y puertas
    this.walls=[];let sunFrom=null;
    for(const w of g.walls){const objs=[];if(w.open){this.walls.push({objs,mx:0,my:0,nx:0,ny:0});continue;}const ops=S.openings.filter(o=>o.wall===w.i).sort((a,b)=>a.x-b.x);
      const e0=w.convexStart?-T:0,e1=w.len+(w.convexEnd?T:0);let x=e0;
      const seg=(a,b)=>{objs.push(box(w,a,b,-T,0,0,H,M.wall));if(b-a>4)objs.push(box(w,Math.max(a,0),Math.min(b,w.len),0,1.2,0,8,M.white,false));};
      for(const o of ops){const a=clamp(o.x,0,w.len),b=clamp(o.x+o.w,0,w.len);if(a>x)seg(x,a);if(o.sill>0)objs.push(box(w,a,b,-T,0,0,o.sill,M.wall));if(o.sill+o.h<H)objs.push(box(w,a,b,-T,0,o.sill+o.h,H,M.wall));
        if(o.type==='ventana'){const y0=o.sill,y1=o.sill+o.h,f=5;
          objs.push(box(w,a,b,-T/2-.5,-T/2+.5,y0,y1,M.glass,false));
          for(const [p,q,r,s] of [[a,b,y0,y0+f],[a,b,y1-f,y1],[a,a+f,y0,y1],[b-f,b,y0,y1],[(a+b)/2-f/2,(a+b)/2+f/2,y0,y1]])objs.push(box(w,p,q,-T/2-2.5,-T/2+2.5,r,s,M.white,false));
          objs.push(box(w,a-2,b+2,-3,3,y0-3,y0,M.white));
          if(!sunFrom||o.w*o.h>sunFrom.a)sunFrom={a:o.w*o.h,w,x:(a+b)/2,y:(y0+y1)/2};}
        else if(o.type==='puerta'){objs.push(fr(w,a+3,b-3,-T+3,-T+7,0,o.h-3,M.door));for(const [p,q,r,s] of [[a,a+4,0,o.h],[b-4,b,0,o.h],[a,b,o.h-4,o.h]])objs.push(box(w,p,q,-T-.5,1,r,s,M.white,false));objs.push(box(w,b-13,b-9,-T+7,-T+10,98,101,M.steel,false));}
        x=Math.max(x,b);}
      if(x<e1)seg(x,e1);
      const mid=at(w,w.len/2);this.walls.push({objs,mx:mid.x,my:mid.y,nx:w.n.x,ny:w.n.y});}
    // muebles
    const gap=0.22;
    const handle=(w,xa,xb,dep,ya,yb)=>box(w,xa,xb,dep+1.9,dep+3.4,ya,yb,M.steel,false);
    const fronts=(w,x0,x1,y0,y1,dep,parts,m=M.front)=>{ // parts: alturas de cajones, o null para puertas
      const out=[];
      if(parts){let y=y1;for(const h of parts){out.push(fr(w,x0+gap,x1-gap,dep,dep+1.9,y-h+gap,y-gap,m));out.push(handle(w,(x0+x1)/2-Math.min(16,(x1-x0)/3),(x0+x1)/2+Math.min(16,(x1-x0)/3),dep,y-5.6,y-4.4));y-=h;}}
      else{const n=(x1-x0)>60?2:1;for(let k=0;k<n;k++){const a=x0+(x1-x0)*k/n,b=x0+(x1-x0)*(k+1)/n;out.push(fr(w,a+gap,b-gap,dep,dep+1.9,y0+gap,y1-gap,m));const hx=n===2?(k===0?b-4:a+4):b-4;const hy=y1>140?[y0+4,y0+24]:[y1-24,y1-4];out.push(handle(w,hx-.6,hx+.6,dep,hy[0],hy[1]));}}
      return out;};
    const oven=(w,x0,x1,y0,y1,dep)=>{box(w,x0+gap,x1-gap,dep,dep+1.9,y0,y1,M.black);box(w,x0+5,x1-5,dep+1.9,dep+2.2,y0+6,y1-16,M.dark,false);handle(w,x0+7,x1-7,dep+.4,y1-12,y1-10.6);box(w,(x0+x1)/2-7,(x0+x1)/2+7,dep+1.9,dep+2.1,y1-6.5,y1-3.5,M.led,false);};
    let decoAt=null;
    for(const mo of S.modules){const w=g.runs[mo.wall];if(!w||w.open||mo.type==='hueco')continue;const x0=mo.x,x1=mo.x+mo.w,xm=(x0+x1)/2;this._tag='m:'+mo.id;
      if(mo.type==='electro'){box(w,x0+1,x1-1,1,58,1,85,M.white);box(w,xm-12,xm+12,58,58.4,76,80,M.dark,false);continue;}
      const highObjs=[];
      if(mo.level==='low'){box(w,x0+.5,x1-.5,2,53,0,10,M.plinth);box(w,x0,x1,0,58,10,86,M.carc);box(w,x0,x1,58,58.3,10,86,M.gapm,false);
        if(mo.type==='regleta'){fr(w,x0+gap,x1-gap,58,59.9,10,86);continue;}
        if(mo.type==='cajonero'||mo.type==='placa_caj')fronts(w,x0,x1,10,86,58,[16,30,30]);
        else if(mo.type==='placa'){fronts(w,x0,x1,72,86,58,[14]);oven(w,x0,x1,10.4,71.6,58);}
        else if(mo.type==='lavavajillas'){fr(w,x0+gap,x1-gap,58,59.9,10+gap,86-gap);handle(w,xm-18,xm+18,58,79.4,80.6);}
        else fronts(w,x0,x1,10,86,58,null);
        if(mo.type==='placa'||mo.type==='placa_caj'){box(w,x0+2,x1-2,6,56,90,90.5,M.black,false);
          const zs=mo.w>=90?[[.2,.3,9],[.2,.72,7],[.5,.5,11],[.8,.3,7],[.8,.72,9]]:[[.3,.3,9],[.3,.72,7],[.7,.3,7],[.7,.72,9]];
          for(const [fx,fd,r] of zs){const ring=new THREE.Mesh(new THREE.RingGeometry((r-.5)/100,r/100,32),M.dark);ring.rotation.x=-Math.PI/2;const c=at(w,x0+mo.w*fx,6+50*fd);ring.position.set(c.x/100,.907,c.y/100);add(ring,false);}
          cyl(w,x0+mo.w*.3,21,90.6,97,9.5,M.dark);box(w,x0+mo.w*.3-1,x0+mo.w*.3+1,30,46,94.5,96,M.dark);}
        if(mo.type==='fregadero'){const k=mo.w>=90?2:1;for(let j=0;j<k;j++){const a=x0+7+j*(mo.w-14)/k,b=x0+7+(j+1)*(mo.w-14)/k-(k>1?2:0);
            box(w,a,b,13,51,90,90.35,M.dark,false);for(const [p,q,r,s] of [[a-1.2,b+1.2,11.8,13],[a-1.2,b+1.2,51,52.2],[a-1.2,a,13,51],[b,b+1.2,13,51]])box(w,p,q,r,s,90,90.7,M.steel,false);
            cyl(w,(a+b)/2,32,90.36,90.5,2.4,M.steel,2.4,false);}
          cyl(w,xm,6.5,90,112,1.3,M.steel);cyl(w,xm,6.5,90,92,2.6,M.steel);
          const arc=new THREE.Mesh(new THREE.TorusGeometry(.085,.013,10,24,Math.PI),M.steel);arc.rotation.y=Math.atan2(-w.n.y,w.n.x);const c=at(w,xm,15);arc.position.set(c.x/100,1.12,c.y/100);add(arc);
          cyl(w,xm,23.5,107,112,1.3,M.steel);box(w,xm+3,xm+9,5.5,7.5,92,93.2,M.steel,false);}
        if(!decoAt&&mo.wall<100&&(mo.type==='base'||mo.type==='cajonero')&&mo.w>=60)decoAt={w,x:xm};
      } else if(mo.level==='col'){box(w,x0+.5,x1-.5,2,53,0,10,M.plinth);box(w,x0,x1,0,58,10,215,M.carc);box(w,x0,x1,58,58.3,10,215,M.gapm,false);
        if(mo.type==='nevera'){fr(w,x0+gap,x1-gap,58,59.9,10+gap,140-gap);fr(w,x0+gap,x1-gap,58,59.9,140+gap,215-gap);handle(w,x1-5,x1-3.8,58,112,138);handle(w,x1-5,x1-3.8,58,142,168);}
        else{fronts(w,x0,x1,10,50,58,[40]);oven(w,x0,x1,50.4,109.6,58);fr(w,x0+gap,x1-gap,58,59.9,110+gap,215-gap);handle(w,x1-5,x1-3.8,58,114,138);}
      } else {
        if(mo.type==='campana'){highObjs.push(box(w,x0,x1,0,50,158,166,M.steel));highObjs.push(box(w,x0+1,x1-1,1,49,156.5,158,M.dark,false));highObjs.push(box(w,xm-13,xm+13,0,26,166,H,M.steel));highObjs.push(box(w,xm-10,xm+10,20,30,156.2,156.6,M.led,false));}
        else if(mo.type==='regleta'){highObjs.push(fr(w,x0,x1,0,35,145,215));}
        else{highObjs.push(box(w,x0,x1,0,33,145,215,M.carc));highObjs.push(box(w,x0,x1,33,33.3,145,215,M.gapm,false));highObjs.push(...fronts(w,x0,x1,145,215,33,null));highObjs.push(box(w,x0+3,x1-3,22,25,144.2,145,M.led,false));}
        const wr=this.walls[w.i];wr&&wr.objs.push(...highObjs);
      }
    }
    this._tag=null;
    // instalaciones: marcas siempre visibles para poder moverlas (no salen en la imagen exportada)
    this.markers=[];const PX=pal(true);
    for(const s of S.services){const w=g.runs[s.wall];if(!w||w.open)continue;const h=s.h??SERV_H[s.type];
      const m=track(new THREE.MeshBasicMaterial({color:new THREE.Color(PX[SERV_T[s.type].c.replace('--','')]),depthTest:false,transparent:true,opacity:.9}));
      this._tag='s:'+s.id;const mk=box(w,s.x-6,s.x+6,0,2,h-6,h+6,m,false);this._tag=null;mk.renderOrder=10;this.markers.push(mk);
      const wr=this.walls[w.i];wr&&wr.objs.push(mk);}
    // encimeras continuas, frontal y luz bajo los altos
    const leds=[];
    for(const w of g.walls){const ms=S.modules.filter(m=>m.wall===w.i&&m.level==='low'&&m.type!=='hueco').sort((a,b)=>a.x-b.x);let r=null;const runs=[];for(const m of ms){if(r&&Math.abs(r.e-m.x)<1)r.e=m.x+m.w;else{r={s:m.x,e:m.x+m.w};runs.push(r);}}
      for(const q of runs){box(w,q.s,q.e,0,62,86,90,M.counter,true,[(q.e-q.s)/160,.4]);const bs=box(w,q.s,q.e,0,1,90,145,M.counter,false,[(q.e-q.s)/160,.35]);this.walls[w.i]&&this.walls[w.i].objs.push(bs);
        if(S.design.uppers&&S.modules.some(m=>m.wall===w.i&&m.level==='high'))leds.push({w,x:(q.s+q.e)/2,l:q.e-q.s});}}
    // islas y penínsulas: trasera y costados, encimera con barra, taburetes y lámparas colgantes
    for(const R of g.isl){const ms=S.modules.filter(m=>m.wall===R.i&&m.type!=='hueco');const a=islAttach(R),s0=ms.length?Math.min(...ms.map(m=>m.x)):0,L0=a?0:s0;
      fr(R,L0,R.len,-1.9,0,10,86);if(L0<s0-1){box(R,L0+.5,s0,2,53,0,10,M.plinth);box(R,L0,s0,0,58,10,86,M.carc);fr(R,L0+gap,s0-gap,58,59.9,10,86);}
      box(R,L0,R.len,-1,53,0,10,M.plinth);if(!a)fr(R,L0-1.9,L0,-1.9,59.9,10,86);fr(R,R.len,R.len+1.9,-1.9,59.9,10,86);
      box(R,L0-(a?0:3),R.len+3,-ISL_BACK,62,86,90,M.counter,true,[R.len/160,.6]);
      const n=Math.max(1,Math.floor((R.len-L0)/65));for(let k=0;k<n;k++){const x=L0+(R.len-L0)*(k+.5)/n,d=-ISL_BACK-12;cyl(R,x,d,62,66,17,M.seat);cyl(R,x,d,2,62,2,M.steel);cyl(R,x,d,0,2,15,M.steel);cyl(R,x,d,22,23.5,12,M.steel,12,false);}
      const np=R.len>=180?3:2;for(let k=0;k<np;k++){const x=L0+(R.len-L0)*(k+.5)/np;cyl(R,x,18,172,H,.4,M.dark,.4,false);cyl(R,x,18,158,172,9,M.dark,2.5);cyl(R,x,18,157.6,158,7.5,M.lamp,7.5,false);
        const c=at(R,x,18);const pl=new THREE.PointLight(0xffdcae,.3,3.2,2);pl.position.set(c.x/100,1.5,c.y/100);this.lights.add(pl);}}
    // detalles: tabla, frutero y planta sobre la encimera
    if(decoAt){const {w,x}=decoAt;box(w,x-20,x+2,4,6,90,124,M.woodDeco);cyl(w,x+14,22,90,96,11,M.pot,8);ball(w,x+11,21,98,3.2,M.orange);ball(w,x+17,20,98,3.2,M.orange);ball(w,x+14,25,98.5,3.2,M.green);}
    // luz: sol por la ventana mayor, relleno de techo y tiras LED
    const sp=sunFrom?at(sunFrom.w,sunFrom.x,-350):{x:(cx+2.5)*100,y:(cz+1.5)*100};this.sun.position.set(sp.x/100,sunFrom?sunFrom.y/100+3.2:5,sp.y/100);this.sun.target.position.set(cx,0,cz);
    for(const [dx,dz] of [[-.25,-.25],[.25,.25]]){const pl=new THREE.PointLight(0xfff3e2,.2,0,2);pl.position.set(cx+dx*(g.maxx-g.minx)/100,(H-12)/100,cz+dz*(g.maxy-g.miny)/100);this.lights.add(pl);
      const d=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.01,20),M.lamp);d.position.set(pl.position.x,H/100-.006,pl.position.z);grp.add(d);this.ceil.push(d);}
    for(const l of leds.sort((a,b)=>b.l-a.l).slice(0,3)){const c=at(l.w,l.x,24);const pl=new THREE.PointLight(0xffe2b8,.28,1.6,2);pl.position.set(c.x/100,1.38,c.y/100);this.lights.add(pl);}
  },
  // Imagen de 2400 px de ancho, independiente del tamaño de la ventana.
  async png(width=2400){
    if(!this.ready&&!this.init())return null;
    if($('#v-render').hidden){this.rebuild();}
    const r=this.r,size=new THREE.Vector2();r.getSize(size);const pr=r.getPixelRatio(),asp=this.cam.aspect;
    const w=width,h=Math.round(width/1.6);
    r.setPixelRatio(1);r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();this.hideWalls();for(const mk of this.markers||[])mk.visible=false;r.render(this.scene,this.cam);this.hideWalls();
    const blob=await new Promise(res=>r.domElement.toBlob(res,'image/png'));
    r.setPixelRatio(pr);r.setSize(size.x||1200,size.y||750,false);this.cam.aspect=asp;this.cam.updateProjectionMatrix();
    return blob;
  }
};
// Texturas dibujadas en un lienzo: madera, mármol, moteado y suelos.
function texOf(c,rep=[1,1]){const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1]);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return t;}
function rnd(seed){let s=seed;return()=>((s=(s*16807)%2147483647)-1)/2147483646;}
function shade(hex,k){const n=parseInt(hex.slice(1),16),f=v=>Math.max(0,Math.min(255,Math.round(v*k)));return `rgb(${f(n>>16)},${f((n>>8)&255)},${f(n&255)})`;}
function grain(x,W,H,r,alpha){for(let i=0;i<W*0.5;i++){const y=r()*H,l=40+r()*W*.6,x0=r()*W;x.strokeStyle=`rgba(${r()<.5?'0,0,0':'255,255,255'},${alpha*(.4+r()*.6)})`;x.lineWidth=.6+r()*1.2;x.beginPath();x.moveTo(x0,y);x.bezierCurveTo(x0+l*.3,y+r()*3-1.5,x0+l*.6,y+r()*3-1.5,x0+l,y+r()*2-1);x.stroke();}}
function woodTex(col,planks,vertical){
  const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d'),r=rnd(planks?7:(vertical?13:29));
  x.fillStyle=col;x.fillRect(0,0,1024,1024);
  if(planks){const rows=16,h=1024/rows;for(let i=0;i<rows;i++){let px=-r()*400;while(px<1024){const len=380+r()*260;x.fillStyle=shade(col,.86+r()*.26);x.fillRect(px,i*h,len,h);x.fillStyle='rgba(0,0,0,.28)';x.fillRect(px+len-1.2,i*h,1.2,h);px+=len;}x.fillStyle='rgba(0,0,0,.3)';x.fillRect(0,i*h,1024,1.2);}}
  grain(x,1024,1024,r,planks?.07:.09);
  const t=texOf(c,planks?[1/2.4,1/2.4]:[1,1]);if(vertical){t.center.set(.5,.5);t.rotation=Math.PI/2;}return t;
}
function marbleTex(col){
  const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d'),r=rnd(5);
  x.fillStyle=col;x.fillRect(0,0,1024,1024);
  for(let i=0;i<6;i++){x.strokeStyle=`rgba(110,112,118,${.08+r()*.14})`;x.lineWidth=1+r()*4;x.shadowColor='rgba(120,122,128,.5)';x.shadowBlur=8+r()*18;x.beginPath();let px=r()*1024,py=-40,dx=r()*60-30;x.moveTo(px,py);while(py<1064){const nx=px+dx+r()*50-25,ny=py+70+r()*90;x.quadraticCurveTo(px+r()*30-15,(py+ny)/2,nx,ny);px=nx;py=ny;if(r()<.15)dx=r()*60-30;}x.stroke();}
  x.shadowBlur=0;for(let i=0;i<5000;i++){x.fillStyle=`rgba(0,0,0,${r()*.03})`;x.fillRect(r()*1024,r()*1024,2,2);}
  return texOf(c);
}
function speckTex(col,k){
  const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d'),r=rnd(11);
  x.fillStyle=col;x.fillRect(0,0,512,512);
  for(let i=0;i<9000;i++){x.fillStyle=`rgba(${r()<.5?'0,0,0':'255,255,255'},${r()*k*2})`;x.fillRect(r()*512,r()*512,1+r()*2,1+r()*2);}
  return texOf(c,[2,2]);
}
function floorTex(kind){
  const col=FLOORS[kind].c;
  if(kind==='roble')return woodTex(col,true);
  const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d'),r=rnd(3);
  x.fillStyle=col;x.fillRect(0,0,1024,1024);
  if(kind==='damero'){const n=4;for(let i=0;i<n;i++)for(let j=0;j<n;j++){x.fillStyle=(i+j)%2?'#2b2c2e':'#ecebe6';x.fillRect(i*1024/n,j*1024/n,1024/n,1024/n);}return texOf(c,[1/1.2,1/1.2]);}
  for(let i=0;i<14000;i++){x.fillStyle=`rgba(${r()<.5?'0,0,0':'255,255,255'},${r()*.035})`;x.fillRect(r()*1024,r()*1024,2+r()*4,2+r()*4);}
  if(kind==='gris'){for(let i=0;i<2;i++)for(let j=0;j<2;j++){x.fillStyle=`rgba(0,0,0,${r()*.05})`;x.fillRect(i*512,j*512,512,512);}x.strokeStyle='rgba(60,60,60,.55)';x.lineWidth=3;for(let i=0;i<=1024;i+=512){x.beginPath();x.moveTo(i,0);x.lineTo(i,1024);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(1024,i);x.stroke();}return texOf(c,[1/1.2,1/1.2]);}
  return texOf(c,[1/2,1/2]);
}
$('#r-reset').addEventListener('click',()=>three.view('iso'));
$('#r-front').addEventListener('click',()=>three.view('front'));
$('#r-png').addEventListener('click',async()=>{const b=await three.png();if(b)saveFile(slug()+'-render.png',b);});

