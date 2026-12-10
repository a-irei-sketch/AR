/* realism.js — makes the AR models look like a real street.
   Realism.enhance(root, THREE, opts): turns the plain boxes in a loaded GLB into buildings with windows,
     ground-floor shop fronts, parapets, rooftop units and red-tile gable roofs. Colours are kept.
   Realism.city(THREE, data, aerialTexture, opts): the real surroundings for the virtual walk —
     ground draped with the GSI aerial photo on the GSI elevation model, and the GSI building footprints
     extruded with facades, roofs textured from the same photo.
   Works with both three.js r128 (global THREE) and r160 (module): THREE is passed in. */
(function(){
  const cache={};
  function canvasTex(THREE,key,w,h,draw,srgb){
    const k=key+(THREE.REVISION||'');if(cache[k])return cache[k];
    const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;
    if(srgb!==false){if('colorSpace' in t)t.colorSpace='srgb'}
    if(THREE.LinearMipmapLinearFilter)t.minFilter=THREE.LinearMipmapLinearFilter;
    t.anisotropy=Realism.anisotropy||4;cache[k]=t;return t}
  /* One tile = one bay (about 3 m) x one storey (about 3.1 m). v 0..0.18 is plain wall (used for parapets). */
  function glass(g,x,y,w,h){const gr=g.createLinearGradient(x,y,x+w*.6,y+h);gr.addColorStop(0,'#5d7487');gr.addColorStop(.45,'#3a4b5a');gr.addColorStop(1,'#7d93a3');
    g.fillStyle=gr;g.fillRect(x,y,w,h)}
  function noise(g,w,h,a,n){for(let i=0;i<n;i++){g.fillStyle=`rgba(${Math.random()<.5?0:255},${Math.random()<.5?0:255},${Math.random()<.5?0:255},${a*Math.random()})`;g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2)}}
  const TEX={
    house(g,w,h){g.fillStyle='#fff';g.fillRect(0,0,w,h);noise(g,w,h,.05,500);
      g.fillStyle='rgba(0,0,0,.10)';g.fillRect(0,h-6,w,6);              /* slab line at the floor */
      g.fillStyle='#d9dadb';g.fillRect(30,26,68,56);glass(g,34,30,60,48);
      g.fillStyle='#e3e3e3';g.fillRect(63,30,2,48);
      g.fillStyle='rgba(0,0,0,.18)';g.fillRect(28,82,72,4)},              /* sill shadow */
    rc(g,w,h){g.fillStyle='#fff';g.fillRect(0,0,w,h);noise(g,w,h,.05,500);
      glass(g,10,18,108,62);g.fillStyle='#cfd3d6';for(let x=10;x<=118;x+=36)g.fillRect(x,18,3,62);
      g.fillStyle='rgba(255,255,255,.92)';g.fillRect(4,74,120,34);         /* balcony parapet */
      g.fillStyle='rgba(0,0,0,.16)';g.fillRect(4,106,120,5);g.fillStyle='rgba(0,0,0,.08)';g.fillRect(0,0,w,4)},
    store(g,w,h){g.fillStyle='#fff';g.fillRect(0,0,w,h);
      g.fillStyle='#e9e6df';g.fillRect(0,0,w,26);                          /* sign band */
      glass(g,4,30,120,92);g.fillStyle='#9aa3a8';g.fillRect(0,26,w,4);g.fillRect(62,30,4,92);g.fillRect(0,122,w,6);
      g.fillStyle='rgba(255,240,200,.25)';g.fillRect(8,70,50,50)},          /* warm light inside */
    roof(g,w,h){g.fillStyle='#bdbdb8';g.fillRect(0,0,w,h);noise(g,w,h,.12,2500);
      g.strokeStyle='rgba(0,0,0,.08)';g.lineWidth=2;for(let i=0;i<=w;i+=64){g.beginPath();g.moveTo(i,0);g.lineTo(i,h);g.stroke();g.beginPath();g.moveTo(0,i);g.lineTo(w,i);g.stroke()}},
    tile(g,w,h){g.fillStyle='#fff';g.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=16){g.fillStyle='rgba(0,0,0,.20)';g.fillRect(0,y+12,w,4);
        for(let x=(y/16%2)*16;x<w;x+=32){g.fillStyle='rgba(255,255,255,.35)';g.fillRect(x+3,y+2,10,8);g.fillStyle='rgba(0,0,0,.10)';g.fillRect(x+15,y,2,12)}}
      g.fillStyle='#fff';g.globalCompositeOperation='multiply';noise(g,w,h,.15,600);g.globalCompositeOperation='source-over'}
  };
  function tex(THREE,name){return canvasTex(THREE,name,128,128,TEX[name])}

  /* ---- geometry helper ---- */
  function Geo(){this.p=[];this.n=[];this.uv=[];this.c=[]}
  Geo.prototype.tri=function(a,b,c,ua,ub,uc,n,col){this.p.push(...a,...b,...c);this.n.push(...n,...n,...n);this.uv.push(...ua,...ub,...uc);if(col)for(let i=0;i<3;i++)this.c.push(col[0],col[1],col[2])};
  Geo.prototype.quad=function(a,b,c,d,ua,ub,uc,ud,want,col){ /* a,b,c,d counter-clockwise seen from outside, want = outward normal */
    const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];
    let n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
    const l=Math.hypot(n[0],n[1],n[2])||1;n=n.map(v=>v/l);
    if(want&&(n[0]*want[0]+n[1]*want[1]+n[2]*want[2])<0){n=n.map(v=>-v);this.tri(a,c,b,ua,uc,ub,n,col);this.tri(a,d,c,ua,ud,uc,n,col);return}
    this.tri(a,b,c,ua,ub,uc,n,col);this.tri(a,c,d,ua,uc,ud,n,col)};
  Geo.prototype.mesh=function(THREE,mat){if(!this.p.length)return null;const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));if(this.c.length)g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
    g.computeBoundingSphere();return new THREE.Mesh(g,mat)};

  /* walls of a polygon prism. poly = [[x,z],...]; v measured in storeys from `base` */
  function walls(G,poly,y0,y1,base,fh,bay,col,vClamp){
    let cx=0,cz=0;poly.forEach(p=>{cx+=p[0];cz+=p[1]});cx/=poly.length;cz/=poly.length;
    for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<.05)continue;
      let nx=(q[1]-p[1])/L,nz=-(q[0]-p[0])/L;const mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2;if((mx-cx)*nx+(mz-cz)*nz<0){nx=-nx;nz=-nz}
      const u1=Math.max(1,Math.round(L/bay));let v0=(y0-base)/fh,v1=(y1-base)/fh;if(vClamp){v0=vClamp[0];v1=vClamp[1]}
      G.quad([p[0],y0,p[1]],[q[0],y0,q[1]],[q[0],y1,q[1]],[p[0],y1,p[1]],[0,v0],[u1,v0],[u1,v1],[0,v1],[nx,0,nz],col)}}
  function cap(THREE,G,poly,y,uvFn,col){
    const pts=poly.map(p=>new THREE.Vector2(p[0],p[1]));const tris=THREE.ShapeUtils.triangulateShape(pts,[]);
    tris.forEach(t=>{const a=poly[t[0]],b=poly[t[1]],c=poly[t[2]];
      const cr=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); /* >0 means normal points -y in (x,z) */
      const A=[a[0],y,a[1]],B=[b[0],y,b[1]],C=[c[0],y,c[1]];
      if(cr>0)G.tri(A,C,B,uvFn(a),uvFn(c),uvFn(b),[0,1,0],col);else G.tri(A,B,C,uvFn(a),uvFn(b),uvFn(c),[0,1,0],col)})}
  function inset(poly,d){let cx=0,cz=0;poly.forEach(p=>{cx+=p[0];cz+=p[1]});cx/=poly.length;cz/=poly.length;
    return poly.map(p=>{const dx=p[0]-cx,dz=p[1]-cz,l=Math.hypot(dx,dz)||1;return[p[0]-dx/l*d,p[1]-dz/l*d]})}

  function mats(THREE,opts){
    const k='m'+(THREE.REVISION||'');if(cache[k])return cache[k];
    const M=(o)=>new THREE.MeshLambertMaterial(o);
    return cache[k]={
      house:M({map:tex(THREE,'house'),vertexColors:true,side:THREE.DoubleSide}),
      rc:M({map:tex(THREE,'rc'),vertexColors:true,side:THREE.DoubleSide}),
      store:M({map:tex(THREE,'store'),vertexColors:true,side:THREE.DoubleSide}),
      roof:M({map:tex(THREE,'roof'),vertexColors:true}),
      tile:M({map:tex(THREE,'tile'),vertexColors:true,side:THREE.DoubleSide}),
      unit:M({color:0xb9bcbd})}}
  function lin(THREE,c){return[c.r,c.g,c.b]}

  /* ---- 1. GLB boxes -> buildings ---- */
  function boxesOf(pos){const n=pos.count;if(n%36)return null;const out=[];
    for(let s=0;s<n;s+=36){let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;const xs=new Set(),ys=new Set(),zs=new Set();
      for(let i=s;i<s+36;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);z0=Math.min(z0,z);z1=Math.max(z1,z);
        xs.add(x.toFixed(3));ys.add(y.toFixed(3));zs.add(z.toFixed(3))}
      out.push({x0,y0,z0,x1,y1,z1,box:xs.size===2&&ys.size===2&&zs.size===2,s})}
    return out}
  function storeys(h){return h<4.5?1:Math.max(1,Math.round(h/3.2))}
  function enhance(root,THREE,opts){opts=opts||{};const m=mats(THREE),todo=[];
    root.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.attributes.position&&!o.userData.realism)todo.push(o)});
    todo.forEach(o=>{
      const pos=o.geometry.attributes.position,bx=boxesOf(pos);if(!bx)return;
      const c=o.material&&o.material.color;if(!c)return;
      /* the GLB node names carry the sRGB colour (c_b5533c); fall back to the material colour */
      const hx=(/^c_([0-9a-f]{6})/i.exec(o.name||'')||[])[1]||c.getHexString(),R=parseInt(hx.slice(0,2),16),Gc=parseInt(hx.slice(2,4),16),Bc=parseInt(hx.slice(4,6),16);
      const isRed=R>150&&R-Gc>60&&Gc<130&&Bc<110;
      const keep=[],G={house:new Geo(),store:new Geo(),rc:new Geo(),roof:new Geo(),tile:new Geo()},units=[];
      const col=lin(THREE,c),roofCol=[col[0]*.78,col[1]*.78,col[2]*.78];
      let changed=false;
      bx.forEach(b=>{const w=b.x1-b.x0,d=b.z1-b.z0,h=b.y1-b.y0;
        if(!b.box||h<2.8||Math.min(w,d)<2.5){keep.push(b);return}
        changed=true;const poly=[[b.x0,b.z0],[b.x1,b.z0],[b.x1,b.z1],[b.x0,b.z1]];
        if(isRed&&b.y0>.5){ /* red block on top of a building = tiled gable roof */
          const y0=b.y0+Math.min(1,h*.25),y1=b.y1,alongX=w>=d;
          const r=alongX?[[b.x0,(b.z0+b.z1)/2],[b.x1,(b.z0+b.z1)/2]]:[[(b.x0+b.x1)/2,b.z0],[(b.x0+b.x1)/2,b.z1]];
          const tc=[col[0],col[1],col[2]],L=alongX?w:d,S=Math.hypot((alongX?d:w)/2,y1-y0);
          if(alongX){G.tile.quad([b.x0,y0,b.z0],[b.x1,y0,b.z0],[b.x1,y1,r[0][1]],[b.x0,y1,r[0][1]],[0,0],[L,0],[L,S],[0,S],[0,1,-1],tc);
                     G.tile.quad([b.x1,y0,b.z1],[b.x0,y0,b.z1],[b.x0,y1,r[0][1]],[b.x1,y1,r[0][1]],[0,0],[L,0],[L,S],[0,S],[0,1,1],tc);
                     G.roof.tri([b.x0,y0,b.z0],[b.x0,y0,b.z1],[b.x0,y1,r[0][1]],[0,0],[1,0],[.5,1],[-1,0,0],[.93,.92,.88]);
                     G.roof.tri([b.x1,y0,b.z1],[b.x1,y0,b.z0],[b.x1,y1,r[0][1]],[0,0],[1,0],[.5,1],[1,0,0],[.93,.92,.88])}
          else{G.tile.quad([b.x0,y0,b.z1],[b.x0,y0,b.z0],[r[0][0],y1,b.z0],[r[0][0],y1,b.z1],[0,0],[L,0],[L,S],[0,S],[-1,1,0],tc);
               G.tile.quad([b.x1,y0,b.z0],[b.x1,y0,b.z1],[r[0][0],y1,b.z1],[r[0][0],y1,b.z0],[0,0],[L,0],[L,S],[0,S],[1,1,0],tc);
               G.roof.tri([b.x0,y0,b.z0],[b.x1,y0,b.z0],[r[0][0],y1,b.z0],[0,0],[1,0],[.5,1],[0,0,-1],[.93,.92,.88]);
               G.roof.tri([b.x1,y0,b.z1],[b.x0,y0,b.z1],[r[0][0],y1,b.z1],[0,0],[1,0],[.5,1],[0,0,1],[.93,.92,.88])}
          return}
        const n=storeys(h),fh=h/n,tall=h>=10||n>=4;
        const ground=b.y0<.5&&n>=2&&!opts.noShops;           /* ground floor shop front */
        const kind=tall?'rc':'house';
        if(ground){walls(G.store,poly,b.y0,b.y0+fh,b.y0,fh,4,col);walls(G[kind],poly,b.y0+fh,b.y1,b.y0,fh,3,col)}
        else walls(G[kind],poly,b.y0,b.y1,b.y0,fh,3,col);
        walls(G[kind],poly,b.y1,b.y1+.6,b.y0,fh,3,col,[.02,.16]);           /* parapet */
        cap(THREE,G.roof,inset(poly,.05),b.y1+.02,p=>[p[0]/4,p[1]/4],roofCol);
        if(h>=7&&w>6&&d>6){units.push([b.x0+w*.25,b.y1,b.z0+d*.3,Math.min(3,w*.2),1.4,Math.min(2,d*.15)]);
          if(w*d>300)units.push([b.x0+w*.65,b.y1,b.z0+d*.6,Math.min(4,w*.2),1.8,Math.min(3,d*.2)])}
      });
      if(!changed)return;
      const grp=new THREE.Group();grp.position.copy(o.position);grp.quaternion.copy(o.quaternion);grp.scale.copy(o.scale);grp.userData.realism=true;
      Object.keys(G).forEach(k=>{const me=G[k].mesh(THREE,m[k]);if(me){me.userData.realism=true;grp.add(me)}});
      units.forEach(u=>{const me=new THREE.Mesh(new THREE.BoxGeometry(u[3],u[4],u[5]),m.unit);me.position.set(u[0],u[1]+u[4]/2,u[2]);me.userData.realism=true;grp.add(me)});
      o.parent.add(grp);
      if(keep.length){ /* keep the parts that are not buildings */
        const src=pos.array,nrm=o.geometry.attributes.normal&&o.geometry.attributes.normal.array,P=[],N=[];
        keep.forEach(b=>{for(let i=b.s*3;i<(b.s+36)*3;i++){P.push(src[i]);if(nrm)N.push(nrm[i])}});
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
        if(nrm)g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));else g.computeVertexNormals();o.geometry=g}
      else o.visible=false,o.userData.realismHidden=true;
    });
    if(opts.shadow)shadows(root,true);
    return root}
  function shadows(root,on){root.traverse(o=>{if(!o.isMesh)return;const b=o.geometry.boundingBox||(o.geometry.computeBoundingBox(),o.geometry.boundingBox);
    const flat=b&&(b.max.y-b.min.y)<.35;o.castShadow=on&&!flat;o.receiveShadow=on})}

  /* ---- 2. real surroundings ---- */
  function city(THREE,data,aerial,opts){opts=opts||{};const grp=new THREE.Group(),m=mats(THREE);
    /* ground: aerial photo on the elevation grid */
    const N=data.n,g=new THREE.BufferGeometry(),P=[],U=[],I=[];
    data.terrain.forEach(v=>P.push(v[0],v[1],v[2]));data.uv.forEach(u=>U.push(u[0],u[1]));
    for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){const a=j*N+i,b=a+1,c=a+N,d=c+1;I.push(a,c,b,b,c,d)}
    g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
    /* make sure the ground faces up */
    const nz=g.attributes.normal;let s=0;for(let i=0;i<nz.count;i++)s+=nz.getY(i);if(s<0){I.reverse();g.setIndex(I);g.computeVertexNormals()}
    if('colorSpace' in aerial)aerial.colorSpace='srgb';aerial.anisotropy=Realism.anisotropy||4;
    const ground=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:aerial}));ground.receiveShadow=true;ground.name='aerial';grp.add(ground);
    /* far ground so the edge of the photo is not a cliff: land to the west, sea to the east */
    const far=canvasTex(THREE,'far',256,4,(c,w,h)=>{const gr=c.createLinearGradient(0,0,w,0);gr.addColorStop(0,'#6f7d5c');gr.addColorStop(.46,'#7d8466');gr.addColorStop(.54,'#5e9aa3');gr.addColorStop(1,'#4b8d9c');c.fillStyle=gr;c.fillRect(0,0,w,h)});
    far.wrapS=far.wrapT=THREE.ClampToEdgeWrapping;
    const fp=new THREE.Mesh(new THREE.PlaneGeometry(6000,6000),new THREE.MeshBasicMaterial({map:far}));fp.rotation.x=-Math.PI/2;fp.position.set(opts.farX||120,-1.8,0);grp.add(fp);
    /* buildings */
    const G={house:new Geo(),rc:new Geo(),roof:new Geo()},col=new THREE.Color();
    const PAL=[[1,1,1],[.97,.95,.9],[.93,.93,.93],[1,.96,.88],[.95,.9,.86],[.9,.93,.95],[.86,.86,.84]];
    data.buildings.forEach(b=>{col.set(`rgb(${b.w[0]},${b.w[1]},${b.w[2]})`);const t=PAL[b.s%PAL.length],c=[col.r*t[0],col.g*t[1],col.b*t[2]];
      const y0=b.y-.3,y1=b.y+b.h,kind=b.k==='rc'?'rc':'house',fh=b.k==='rc'?3.0:(b.k==='shed'?b.h:3.1);
      if(b.k==='shed')walls(G.house,b.p,y0,y1,y0,fh,3,[c[0]*.85,c[1]*.85,c[2]*.85],[.02,.16]);
      else{walls(G[kind],b.p,y0,y1,b.y,fh,3,c);walls(G[kind],b.p,y1,y1+(b.k==='rc'?.9:.45),b.y,fh,3,c,[.02,.16])}
      const uv=b.uv;const idx=new Map(b.p.map((p,i)=>[p[0]+','+p[1],i]));
      cap(THREE,G.roof,b.p,y1+.02,p=>uv[idx.get(p[0]+','+p[1])],[1,1,1])});
    const roofMat=new THREE.MeshLambertMaterial({map:aerial,vertexColors:true});
    [['house',m.house],['rc',m.rc],['roof',roofMat]].forEach(([k,mt])=>{const me=G[k].mesh(THREE,mt);if(me){me.castShadow=true;me.receiveShadow=k!=='roof';grp.add(me)}});
    grp.userData.credit=data.note;return grp}

  /* ---- 3. fetch the GSI data in the browser and turn it into model coordinates ----
     Aerial photo z18 tiles x 224138-224142, y 111212-111216 (1280 px, about 0.534 m/px), building footprints
     (vector tiles z16), elevation (DEM5A/5B png z15). The photo was fitted to the model by the plot corners:
     pixel = (a*x - b*z + tx, b*x + a*z + ty). */
  const T={a:1.838715,b:-0.358415,tx:443.3047,ty:701.4575,X0:224138,Y0:111212,W:1280};
  const PARCEL=[[8,-50.5],[8,0],[135.3,27.6],[176.3,-41.5]];
  const GSI='https://cyberjapandata.gsi.go.jp/xyz/';
  function p2m(px,py){const k=T.a*T.a+T.b*T.b,dx=px-T.tx,dy=py-T.ty;return[(T.a*dx+T.b*dy)/k,(-T.b*dx+T.a*dy)/k]}
  function inPoly(x,z,P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[xi,zi]=P[i],[xj,zj]=P[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c}return c}
  function distParcel(x,z){if(inPoly(x,z,PARCEL))return 0;let d=1e9;
    for(let k=0;k<4;k++){const[ax,az]=PARCEL[k],[bx,bz]=PARCEL[(k+1)%4],L=(bx-ax)**2+(bz-az)**2,t=Math.max(0,Math.min(1,((x-ax)*(bx-ax)+(z-az)*(bz-az))/L));
      d=Math.min(d,Math.hypot(x-ax-t*(bx-ax),z-az-t*(bz-az)))}return d}
  function img(url){return new Promise((res,rej)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>res(i);i.onerror=()=>rej(new Error(url));i.src=url})}
  function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
  function mvt(buf,tx,ty,out){ /* minimal Mapbox vector tile reader: polygons of the "building" layer, in mosaic pixels */
    const b=new Uint8Array(buf),dec=new TextDecoder();let pos=0;
    const vi=()=>{let r=0,s=1,x;do{x=b[pos++];r+=(x&127)*s;s*=128}while(x>=128);return r};
    const skip=t=>{if(t===0)vi();else if(t===2)pos+=vi();else if(t===5)pos+=4;else if(t===1)pos+=8};
    const str=()=>{const l=vi(),v=dec.decode(b.subarray(pos,pos+l));pos+=l;return v};
    while(pos<b.length){const k=vi();if((k>>3)!==3){skip(k&7);continue}
      const end=vi()+pos;let name='',keys=[],vals=[],feats=[],ext=4096;
      while(pos<end){const k2=vi(),f=k2>>3,t=k2&7;
        if(f===1)name=str();else if(f===3)keys.push(str());else if(f===5)ext=vi();
        else if(f===4){const e=vi()+pos;let v=null;while(pos<e){const k3=vi();if((k3>>3)===1)v=str();else if((k3>>3)===5||(k3>>3)===4)v=vi();else skip(k3&7)}vals.push(v)}
        else if(f===2){const e=vi()+pos;let tags=[],type=0,g=[];while(pos<e){const k3=vi(),f3=k3>>3;
            if(f3===2||f3===4){const e2=vi()+pos,a=[];while(pos<e2)a.push(vi());if(f3===2)tags=a;else g=a}else if(f3===3)type=vi();else skip(k3&7)}
          feats.push({tags,type,g})}
        else skip(t)}
      if(name!=='building')continue;
      for(const ft of feats){if(ft.type!==3)continue;let code=0;for(let i=0;i<ft.tags.length;i+=2)if(keys[ft.tags[i]]==='ftCode')code=vals[ft.tags[i+1]];
        let x=0,y=0,i=0;const rings=[];const g=ft.g;
        while(i<g.length){const c=g[i++],id=c&7,n=c>>3;if(id===1||id===2)for(let j=0;j<n;j++){const dx=g[i++],dy=g[i++];x+=(dx>>>1)^(-(dx&1));y+=(dy>>>1)^(-(dy&1));
          if(id===1)rings.push([]);rings[rings.length-1].push([Math.round(((tx*4+x/ext*4)-T.X0)*256),Math.round(((ty*4+y/ext*4)-T.Y0)*256)])}}
        const P=rings[0];if(!P||P.length<3||!P.every(q=>q[0]>=0&&q[0]<=T.W&&q[1]>=0&&q[1]<=T.W))continue;out.push({code,P})}}}
  async function loadCity(THREE){
    /* aerial photo */
    const cv=document.createElement('canvas');cv.width=cv.height=T.W;const g=cv.getContext('2d');
    const jobs=[];for(let i=0;i<5;i++)for(let j=0;j<5;j++)jobs.push(img(`${GSI}seamlessphoto/18/${T.X0+i}/${T.Y0+j}.jpg`).then(m=>g.drawImage(m,i*256,j*256)).catch(()=>{}));
    /* elevation */
    const dem={};const demJobs=[];for(const ty of [13901,13902])demJobs.push((async()=>{for(const s of['dem5a_png','dem5b_png']){try{const m=await img(`${GSI}${s}/15/28017/${ty}.png`);
      const c=document.createElement('canvas');c.width=c.height=256;const cg=c.getContext('2d');cg.drawImage(m,0,0);dem[ty]=(dem[ty]||[]);dem[ty].push(cg.getImageData(0,0,256,256).data)}catch(e){}}})());
    /* buildings */
    const raw=[];const bvJobs=[];for(const tx of[56034,56035])for(const ty of[27803,27804])bvJobs.push(fetch(`${GSI}experimental_bvmap/16/${tx}/${ty}.pbf`).then(r=>r.ok?r.arrayBuffer():null).then(a=>{if(a)mvt(a,tx,ty,raw)}).catch(()=>{}));
    await Promise.all([...jobs,...demJobs,...bvJobs]);
    if(!raw.length)throw new Error('no buildings');
    /* terrain grid, every 32 px (about 17 m); flattened to 0 on and around the plot */
    const N=41,step=32,V=[],UV=[],H=[];
    const elev=(px,py)=>{const gx=(T.X0*256+px)/8,gy=(T.Y0*256+py)/8,ty=Math.floor(gy/256),ix=Math.min(255,Math.floor(gx-28017*256)),iy=Math.min(255,Math.floor(gy-ty*256));
      for(const d of dem[ty]||[]){const k=(iy*256+ix)*4;let v=d[k]*65536+d[k+1]*256+d[k+2];if(d[k+3]===0||v===8388608)continue;if(v>8388608)v-=16777216;return v*.01}return null};
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const px=i*step,py=j*step,[x,z]=p2m(px,py),e=elev(px,py);let h=e==null?-1.5:e-3.0;
      const w=Math.min(1,Math.max(0,(distParcel(x,z)-6)/25));h*=w;H.push(h);V.push([x,h,z]);UV.push([px/T.W,1-py/T.W])}
    const hAt=(px,py)=>{const gx=px/step,gy=py/step,i=Math.min(N-2,Math.max(0,Math.floor(gx))),j=Math.min(N-2,Math.max(0,Math.floor(gy))),fx=gx-i,fy=gy-j;
      return H[j*N+i]*(1-fx)*(1-fy)+H[j*N+i+1]*fx*(1-fy)+H[(j+1)*N+i]*(1-fx)*fy+H[(j+1)*N+i+1]*fx*fy};
    const pix=g.getImageData(0,0,T.W,T.W).data,seen=new Set(),B=[];
    for(const r of raw){let P=r.P;if(P.length>1&&P[0][0]===P[P.length-1][0]&&P[0][1]===P[P.length-1][1])P=P.slice(0,-1);if(P.length<3)continue;
      const key=P.join(' ');if(seen.has(key))continue;seen.add(key);
      const M=P.map(p=>p2m(p[0],p[1]));let cx=0,cz=0;M.forEach(m=>{cx+=m[0];cz+=m[1]});cx/=M.length;cz/=M.length;if(inPoly(cx,cz,PARCEL))continue;
      let A=0;for(let k=0;k<M.length;k++){const p=M[k],q=M[(k+1)%M.length];A+=p[0]*q[1]-q[0]*p[1]}A=Math.abs(A/2);if(A<6)continue;
      const hs=hash(key);let h,k;
      if(r.code===3102){h=A<1500?13.5:9.5;k='rc'}else if(r.code===3111){h=3.2;k='shed'}
      else{let fl=A<35?1:(A<160?2:3);if(A>=35&&hs%5===0)fl=Math.min(3,fl+1);if(A>=60&&hs%7===0)fl=Math.max(1,fl-1);h=fl*3.1+.5;k='house'}
      let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;P.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])});
      let sr=0,sg=0,sb=0,n=0;for(let y=Math.max(0,y0);y<=Math.min(T.W-1,y1);y++)for(let x=Math.max(0,x0);x<=Math.min(T.W-1,x1);x++){const o=(y*T.W+x)*4;sr+=pix[o];sg+=pix[o+1];sb+=pix[o+2];n++}
      const col=n?[sr/n,sg/n,sb/n]:[220,220,215],wall=[236,232,222].map((v,i)=>Math.round(.75*v+.25*col[i]));
      B.push({p:M,uv:P.map(p=>[p[0]/T.W,1-p[1]/T.W]),h,y:Math.min(...P.map(p=>hAt(p[0],p[1]))),k,w:wall,s:hs%1000})}
    const tex=new THREE.CanvasTexture(cv);
    return{data:{note:'出典：国土地理院（シームレス空中写真・ベクトルタイル「建築物」・数値標高モデル）を加工して作成',n:N,terrain:V,uv:UV,buildings:B},tex}}

  window.Realism={enhance,city,shadows,loadCity,anisotropy:4};
})();
