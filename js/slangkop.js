export function build(T){
const root=new T.Group(),W=0xf7f5ed,S=0xbec9c9,D=0x24383e,B=0x47716e,G=0xc99853,L=0x83bac3,glass=0x62a5b4
const mats=new Map()
function put(g,c,x,y,z,a=0){
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:c===W?.64:.32,metalness:c===G?.6:.09,transparent:c===glass,opacity:c===glass?.23:1,depthWrite:c!==glass}))
 let m=new T.Mesh(g,mats.get(c));root.add(m);m.position.set(x,y,z);m.rotation.y=a;return m
}
const box=(w,h,d,c,x,y,z,a)=>put(new T.BoxGeometry(w,h,d),c,x,y,z,a)
const cyl=(r,y,h,c=W,t=r,x=0,z=0,n=96)=>put(new T.CylinderGeometry(t,r,h,n,1,c===glass),c,x,y+h/2,z)
const ring=(r,y,d,c)=>{let m=put(new T.TorusGeometry(r,d,6,96),c,0,y,0);m.rotation.x=Math.PI/2;return m}
const point=(a,r,y)=>new T.Vector3(Math.sin(a)*r,y,Math.cos(a)*r)
function rod(p,q,d,c){let m=put(new T.CylinderGeometry(d,d,p.distanceTo(q),8),c,0,0,0);m.position.lerpVectors(p,q,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.clone().sub(p).normalize());return m}
function radial(a,r,y,w,h,d,c){let p=point(a,r,y);return box(w,h,d,c,p.x,y,p.z,a)}
const each=(n,f)=>{for(let i=0;i<n;i++)f(i*2*Math.PI/n,i)}
cyl(3.51,0,.16,S);cyl(3.42,.16,.73);cyl(3.42,.89,.16,W,2.91)
each(40,a=>{if(Math.cos(a)<.96)rod(point(a,3.32,.9),point(a,2.85,1.43),.08,W)})
const R=y=>2.92-(y-1)*.052
cyl(R(1),1,24.65,W,R(25.65))
for(let i=0;i<17;i++){
 let y=1+i*1.45
 ring(R(y),y,.019,S)
 each(16,a=>{a+=i%2*Math.PI/16;rod(point(a,R(y),y),point(a,R(y+1.45),y+1.45),.014,W)})
}
for(let [y,a] of [[4.4,-.61],[6.98,.69],[9.97,.72],[12.8,2],[15.9,-2.4],[18.8,-.55],[20.38,.85],[22,-.49],[23.6,2.6],[5.8,3.2],[11.5,-1.9],[17.4,2.9]]){
 radial(a,R(y)+.02,y,.46,.69,.11,W);radial(a,R(y)+.083,y,.33,.53,.04,S);radial(a,R(y)+.11,y,.25,.46,.03,D);radial(a,R(y)+.1,y-.32,.51,.05,.15,W)
}
box(1.24,2.14,.28,W,0,2.23,2.85);box(.96,1.99,.09,D,0,2.18,3)
for(let y of [1.68,2.65])box(.76,.79,.04,0x304b50,0,y,3.06)
box(1.43,.1,.54,W,0,3.32,2.95)
for(let i=0;i<8;i++)box(1.51,1.2-i*.15,.32,B,0,.6-i*.075,3.17+i*.31)
for(let x of [-.85,.85]){
 for(let i=0;i<8;i++)box(.21,1.65-i*.15,.32,W,x,.825-i*.075,3.17+i*.31)
 box(.26,.11,2.76,W,x,1.13,4.25).rotation.x=.45
}
;['010010010010010','111101111001111','010110010010111','101101111001001'].forEach((s,i)=>[...s].forEach((v,j)=>{if(+v)box(.042,.042,.038,D,(i-1.5)*.165+(j%3-1)*.04,3.61-Math.floor(j/3)*.04,2.814)}))
cyl(1.64,25.58,1.45);cyl(1.64,27,.33,W,2.05)
for(let [y,r] of [[25.58,2.33],[27.32,2.15]]){
 cyl(r,y,.1);ring(r,y+.07,.029,S)
 each(24,a=>{rod(point(a,r,y),point(a,r,y+1.03),.021,S);rod(point(a,1.61,y-(y<26?.93:.4)),point(a,r-.04,y),.047,W)})
 for(let h of [.34,.66,1.02])ring(r,y+h,.018,D)
}
for(let a of [-1.5,.5,1.9,3.7]){
 radial(a,2.36,25.22,.22,1.54,.15,S);radial(a,2.46,25.22,.19,1.5,.09,W)
 rod(point(a,1.67,23.95),point(a,2.34,25.4),.031,S)
}
cyl(1.78,27.42,2.63,glass,1.78,0,0,16)
each(16,a=>radial(a,1.78,28.74,.043,2.68,.05,S))
for(let y of [27.47,28.78,30.04])ring(1.78,y,.037,W)
cyl(.67,27.42,.26,D);cyl(.39,27.68,.49,G);cyl(.82,28.1,.11,D)
cyl(.29,28.21,1.3,0xffe7ac)
for(let i=0;i<31;i++)ring(.81-.0011*(i-15)**2,28.23+i*.045,.026,i%5?L:G)
each(8,a=>radial(a,.82,28.92,.045,1.5,.05,G))
cyl(.79,29.62,.1,G);cyl(1.93,30.05,.1,S)
put(new T.SphereGeometry(1.88,64,30,0,Math.PI*2,0,Math.PI/2),W,0,30.15,0).scale.y=.8
cyl(.72,31.47,.46);ring(.72,31.91,.046,S);cyl(.79,31.94,.25,W,.13)
cyl(.035,32.16,.84,D);box(1.34,.044,.044,S,0,32.65,0);box(.43,.27,.043,S,.48,32.65,0)
for(let x of [-.17,.17])box(.042,2.84,.047,0x92684c,x,28.78,-1.86)
for(let i=0;i<11;i++)box(.38,.03,.04,S,0,27.55+i*.24,-1.86)
root.updateMatrixWorld(true);return root
}

// Batch components by finish for the map's continuous render loop.
export function mapTower(T) {
 const raw = build(T), batches = new Map(), group = new T.Group()
 for (const part of raw.children) {
   const g = part.geometry.applyMatrix4(part.matrixWorld)
   if (!batches.has(part.material)) batches.set(part.material, {p:[], n:[], f:[]})
   const {p,n,f} = batches.get(part.material), base = p.length/3
   p.push(...g.attributes.position.array)
   n.push(...g.attributes.normal.array)
   for (const j of g.index.array) f.push(base+j)
   g.dispose()
 }
 for (const [material,{p,n,f}] of batches) {
   const g = new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3))
   g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
   g.setIndex(f)
   group.add(new T.Mesh(g,material))
 }
 return group
}
