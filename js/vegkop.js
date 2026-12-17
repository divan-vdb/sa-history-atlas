// Vegkop, in metres. Photographic reconstruction, local +Z faces the entrance.
export function vegkop(T, detail=false) {
  const root=new T.Group(), building=new T.Group(),site=new T.Group(),inside=new T.Group(),beam=new T.Group();
  root.add(building,site,inside,beam);
  let seed=19841010;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,cos,PI}=Math,V=(...p)=>new T.Vector3(...p),up=V(0,1,0);
  const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,detail?20:10,detail?14:7);
  let P=[],C=[],F=[],N=[],base=0,bronze=false;
  // Bake transforms into batches, keeping the map at three draw calls.
  function add(g,col,pos=[0,0,0],scale=[1,1,1],rot=[0,0,0],shade=0){
    const q=rot.isQuaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...rot));
    const mat=new T.Matrix4().compose(V(...pos),q,V(...scale)),nm=new T.Matrix3().getNormalMatrix(mat);
    const v=V(),n=V(),c=new T.Color(col),a=g.attributes,b=P.length/3;
    for(let i=0;i<a.position.count;i++){
      v.fromBufferAttribute(a.position,i).applyMatrix4(mat);
      n.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);
      P.push(v.x,v.y+base,v.z);N.push(n.x,n.y,n.z);
      let k=1+shade*(.5*sin(9*v.x+7*v.y+12*v.z)+.5*n.y);
      if(bronze){
        const pat=Math.max(0,.52*sin(v.x*31+v.y*17)+.32*cos(v.z*52-v.y*33)+.32*n.y+.35*sin(v.x*120+v.z*63));
        C.push(c.r*k+.043*pat,c.g*k+.16*pat,c.b*k+.129*pat);
      }else C.push(c.r*k,c.g*k,c.b*k);
    }
    if(g.index)for(const j of g.index.array)F.push(b+j);
    else for(let j=0;j<a.position.count;j++)F.push(b+j);
  }
  function flush(parent,name){
    const g=new T.BufferGeometry();
    for(const [k,a] of [['position',P],['normal',N],['color',C]])g.setAttribute(k,new T.Float32BufferAttribute(a,3));
    g.setIndex(F);
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:bronze?.53:.93,metalness:bronze?.43:0,side:T.DoubleSide}));
    mesh.name=name;parent.add(mesh);P=[];C=[];N=[];F=[];
  }
  const box=(p,s,c,a=0)=>add(cube,c,p,s,[0,a,0]);
  const ball=(p,s,c,r)=>add(sphere,c,p,s,r,.19);
  function rod(a,b,r,t,c,n=detail?14:7){
    const d=V(...b).sub(V(...a));
    add(new T.CylinderGeometry(t,r,d.length(),n),c,a.map((v,i)=>(v+b[i])/2),[1,1,1],new T.Quaternion().setFromUnitVectors(up,d.normalize()),.15);
  }
  function slab(points,y,h,c){
    const s=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
    add(new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false}),c,[0,y,0],[1,1,1],[-PI/2,0,0]);
  }
  const brick=0x905943,cap=0xba8466,floor=0xb38b71;
  const arc=(r,a,b,n)=>Array.from({length:n+1},(_,i)=>[r*sin(a+(b-a)*i/n),-r*cos(a+(b-a)*i/n)]);
  const side=[[11.6,-5.4],[14.15,-5.4],...arc(15.15,1.21,1.85,14),[11.5,4.18],[10.25,6.8],[10.25,11.6]];
  slab([...arc(12.8,-1.134,1.134,48),...side,...side.slice().reverse().map(([x,z])=>[-x,z])],-.4,.8,floor);
  const brickColors=[0x9e6957,0x915840,0xad7050,0x945e4b,0x845540];
  function wall(a,b,h,w=.32){
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx);
    function run(t,y,len,H,W,c){box([a[0]+dx*t,y,a[1]+dz*t],[len,H,W],c,yaw)}
    run(.5,.4+h/2,l+.035,h,w,0x78503f);
    if(detail&&h>.32)for(let j=0;j<Math.floor(h/.095);j++){
      const m=Math.ceil(l/.285);
      for(let i=0;i<m;i++)run((i+.5)/m,.445+j*.095,l/m-.009,.085,w+.018,brickColors[Math.floor(rand()*5)]);
    }
    run(.5,.43+h,l+.045,.065,w+.065,cap);
  }
  for(const s of [-1,1]){
    const pt=([x,z])=>[x*s,z];
    const rear=arc(12.8,.06,1.14,30).map(pt);
    rear.slice(1).forEach((p,i)=>wall(rear[i],p,.23,.21));
    const wing=side.map(pt);
    wing.slice(1).forEach((p,i)=>wall(wing[i],p,1.43));
    slab([[11.3,-5.75],[13.9,-6.1],[14.65,-3.7],[12,-4.4]].map(pt),.4,1.5,brick);
    for(let j=-1;j<=1;j++){
      const a=1.54+j*.148;
      for(const [r,w,h,c] of [[14.92,1.56,1.04,0x49382e],[14.87,1.39,.90,0x30413c]]){
        box([s*r*sin(a),1.13,-r*cos(a)],[.084,h,w],c,s*(PI/2-a));
      }
      // Low relief silhouettes; no conjectural lettering.
      if(detail)for(let k=-3;k<=3;k++){
        const z=k*.17,H=.14+rand()*.24;
        ball([s*(14.79*sin(a)+z*cos(a)),1.05,-14.79*cos(a)+z*sin(a)],[.045,H,.069],0x55675a,[0,s*(PI/2-a),0]);
      }
    }
    for(let i=0;i<15;i++)box([10.24*s,.76-i*.064,11.72+i*.16],[.47,2.3-i*.128,.18],brick);
    for(let i=0;i<4;i++)box([.79*s,.02-i*.09,-13-i*.36],[.14,1.06-i*.18,.38],brick);
    box([8.85*s,.68,10.4],[.98,.56,.89],brick);
    box([8.85*s,.99,10.4],[1.04,.085,.94],cap);
    rod([9.98*s,.4,10.96],[9.98*s,5.45,10.96],.042,.024,0x998c75);
  }
  for(let i=0;i<4;i++){
    box([0,-.09-i*.09,11.8+i*.43],[20.18,.8-i*.18,.44],brick);
    box([0,.32-i*.18,11.8+i*.43],[20.18,.065,.46],cap);
    box([0,-.045-i*.09,-13-i*.36],[1.52,.8-i*.18,.38],floor);
  }
  if(detail){
    for(let j=-49;j<45;j++)for(let i=-27;i<=27;i++){
      let x=(i+.5*(j&1))*.52,z=j*.26,d=Math.hypot(x,z);
      if((z>11.45||Math.abs(x)>10&&z>4.05)||d<8.5|| (d>12.39&&!(z>4&&z<11.45&&Math.abs(x)<10)&&!(Math.abs(z)<3.81&&Math.abs(x)<14.1)))continue;
      box([x,.405,z],[.511,.016,.251],[0xc29577,0xbe9274,0xc49c80,0xb98b70][Math.floor(rand()*4)]);
    }
  }
  flush(site,'Brick court · paired relief bays and entrance');
  seed=1836;
  const colors=[0x956345,0xb28462,0xa78365,0x735545,0x876650,0x70574b,0xb78c6c,0x837062,0x927d69,0x9d7856];
  rod([0,.415,0],[0,6.62,0],9.07,1.06,0x574336,48);
  function stone(x,y,z,w,h,d){
    const g=new T.IcosahedronGeometry(1,detail&&w>.27?2:0),a=g.attributes.position;
    const phase=rand()*7;
    for(let i=0;i<a.count;i++){
      const X=a.getX(i),Y=a.getY(i),Z=a.getZ(i),r=1+.14*sin(4*X+3*Y+phase)*cos(Z*4+phase)+.07*sin(Y*8+Z*6);
      const f=v=>Math.sign(v)*Math.pow(Math.abs(v),.76)*r;
      a.setXYZ(i,f(X),f(Y),f(Z));
    }
    g.computeVertexNormals();
    add(g,colors[Math.floor(rand()*colors.length)],[x,y,z],[w,h,d],[(rand()-.5)*.86,rand()*6,(rand()-.5)*.95],.61);
  }
  for(let j=0;j<15;j++){
    const t=j/14,r=8.97-7.91*t,y=.68+5.84*t,size=.83-.47*t;
    const n=Math.ceil(PI*r/(size*.83)),off=rand()*6;
    for(let i=0;i<n;i++){
      const a=off+(i+rand()*.28)*2*PI/n,R=r+size*(rand()-.4);
      stone(R*sin(a),y+(rand()-.5)*size*.44,R*cos(a),size*(.87+rand()*.56),size*(.57+rand()*.37),size*(.76+rand()*.49));
    }
  }
  for(let i=0;i<(detail?440:85);i++){
    let t=rand()**1.4,a=rand()*6.283,r=9.64-8.3*t,d=.08+.25*rand();
    stone(r*sin(a),.67+6.13*t,r*cos(a),d,d*.72,d);
  }
  rod([0,6.42,0],[0,6.87,0],1.12,1.1,0xcab99d,48);
  for(let i=0;i<38;i++){let a=rand()*6.283,r=rand()*.9;stone(r*sin(a),6.87,r*cos(a),.17,.116,.145)}
  flush(building,'Stone cairn and circular plinth');
  // Sculpted sections from the front and side photographs.
  base=6.87;bronze=true;
  const B=0x30403e,D=0x192421,L=0x495e54;
  function form(rows,c=B,fold=.035){
    const g=new T.BufferGeometry(),p=[],idx=[],n=detail?32:14;
    rows.forEach(([y,x,z,w,d],j)=>{
      for(let i=0;i<n;i++){
        const a=2*PI*i/n,f=1+fold*(sin(a*6+j*.76)+.48*cos(a*9-j*.45));
        p.push(x+w*f*sin(a),y,z+d*f*cos(a));
        if(j){let k=j*n+i,l=j*n+(i+1)%n;idx.push(k-n,l-n,k,l-n,l,k)}
      }
    });
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
    add(g,c,undefined,undefined,undefined,.24);
  }
  // Braced rear leg, bent leading knee and boots
  for(const [x,z] of [[-.38,-.37],[.36,.49]]){
    ball([x,.117,z+.12],[.18,.132,.338],D);
    ball([x,.235,z],[.154,.195,.175],B);
  }
  form([[.22,-.38,-.37,.17,.18],[.33,-.39,-.36,.204,.21],[.65,-.39,-.32,.18,.203],[.89,-.37,-.26,.2,.19],[1.01,-.36,-.24,.182,.178],[1.09,-.35,-.22,.215,.21],[1.19,-.34,-.2,.202,.2],[1.65,-.27,-.08,.26,.264],[1.91,-.21,-.05,.24,.24]],B,.055);
  form([[.21,.36,.49,.17,.18],[.34,.36,.48,.21,.21],[.64,.36,.55,.18,.2],[1.07,.345,.686,.204,.208],[1.23,.33,.72,.195,.23],[1.28,.328,.73,.23,.24],[1.4,.313,.69,.22,.26],[1.54,.28,.455,.235,.47],[1.66,.236,.32,.25,.51],[1.79,.166,.14,.26,.39],[1.93,.1,0,.23,.245]],B,.064);
  form([[1.56,-.089,0,.33,.218],[1.82,-.092,0,.459,.31],[2.09,-.08,0,.387,.261],[2.18,-.064,0,.38,.25],[2.33,-.03,0,.418,.27],[2.66,.052,-.05,.491,.31],[2.885,.09,-.08,.527,.297],[3.04,.083,-.09,.415,.224],[3.14,.08,-.1,.195,.163]],B,.035);
  form([[2.023,-.088,0,.41,.279],[2.12,-.068,0,.399,.27]],D,.01);
  rod([.085,2.97,-.09],[.157,3.36,-.19],.2,.184,B);
  // Rolled sleeves, raised right arm, left arm holding the book
  for(const [a,b,c,d] of [
    [[-.32,2.926,-.07],[-.43,3.27,-.036],[-.472,3.684,.036],[.113,3.912,.178]],
    [[.477,2.843,-.067],[.65,2.48,.056],[.71,2.258,.178],[.101,2.30,.408]]]){
    ball(a,[.205,.211,.207],B);
    rod(a,b,.21,.163,B);
    for(let j=0;j<3;j++)ball([b[0],b[1]+(j-1)*.059,b[2]],[.193,.066,.19],j===1?B:L,[.18,0,.26-j*.18]);
    rod(b,c,.151,.128,B);ball(c,[.131,.128,.137],B);
    rod(c,d,.129,.082,B);ball(d,[.115,.106,.106],B);
    if(detail)for(let i=0;i<4;i++)ball([d[0]+(i-1.5)*.046,d[1]+.045-i*.012,d[2]+.053],[.031,.067,.065],L,[0,0,-.52]);
  }
  add(cube,D,[.004,2.546,.32],[.433,.674,.122],[.07,.36,-.28]);
  add(cube,B,[.015,2.549,.385],[.396,.632,.026],[.07,.36,-.28]);
  // Tilted head, hair locks, beard, brow, nose and moustache
  const face=(x,y,z)=>[.139+x,3.374+.835*y+.55*z,-.161-.55*y+.835*z];
  function sculpt(x,y,z,w,h,d,c=B,t=0){ball(face(x,y,z),[w,h,d],c,[-.582,0,t])}
  sculpt(0,0,0,.221,.274,.232);
  sculpt(0,.084,-.065,.243,.217,.226,D);
  for(let i=0;i<15;i++){let a=i*2*PI/15;sculpt(.186*sin(a),.105-.058*cos(a),-.045-.156*cos(a),.067,.131,.063,B,sin(a)*.35)}
  for(let s of [-1,1]){
    sculpt(.215*s,-.025,0,.046,.073,.044,L);
    sculpt(.088*s,.009,.205,.066,.034,.028,D);
    sculpt(.093*s,.057,.204,.105,.036,.051,B,s*.18);
    sculpt(.106*s,-.058,.17,.078,.068,.057,B);
    sculpt(.055*s,-.114,.231,.08,.026,.039,B,-s*.31);
  }
  sculpt(0,-.023,.23,.043,.081,.054,L);
  sculpt(0,-.075,.252,.053,.034,.045,B);
  sculpt(0,-.178,.143,.168,.147,.124,D);
  for(let j=-5;j<=5;j++)sculpt(j*.031,-.224+.021*Math.abs(j),.224-.004*j*j,.036,.094,.045,B,j*.08);
  sculpt(0,-.146,.252,.074,.014,.023,D);
  if(detail){
    // Cloth creases gathering around the leading knee and elbows.
    for(let i=0;i<4;i++){
      ball([.32,1.27+i*.072,.918-i*.022],[.17,.021,.029],B,[.12,.14,.18-i*.17]);
      ball([-.356,1.03+i*.051,-.041],[.167,.019,.03],B,[0,0,-.22+i*.14]);
    }
    for(let j=0;j<6;j++)ball([-.183+j*.017,2.31+j*.109,.235],[.023,.023,.023],L);
  }
  // Raised gunstock and barrel
  rod([-.514,4.201,.168],[.134,3.912,.18],.084,.053,D);
  rod([-.79,4.30,.169],[-.392,4.155,.169],.14,.074,B,10);
  rod([-.821,4.157,.17],[-.737,4.419,.17],.036,.037,L);
  rod([.096,3.932,.18],[1.87,2.673,.185],.055,.036,B);
  rod([.17,3.947,.187],[1.89,2.721,.19],.026,.026,L);
  add(new T.TorusGeometry(.078,.013,6,16),D,[-.051,3.917,.177],[1,.67,1],[0,0,-.4]);
  // Three assegais, including the bent shaft on the viewer's right
  function spear(a,b,c){
    rod(a,b,.019,.02,B);
    const axis=V(...c).sub(V(...b)),q=new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize());
    add(new T.OctahedronGeometry(1),L,b.map((v,i)=>(v+c[i])/2),[.099,axis.length()*.54,.036],q);
    rod(b,c,.022,.005,B);
  }
  spear([-.693,1.61,.55],[.927,4.094,.537],[1.241,4.593,.533]);
  spear([1.84,2.13,.474],[-.944,2.55,.476],[-1.522,2.632,.476]);
  rod([-1.314,2.08,.514],[1.035,3.136,.5],.019,.019,B);
  spear([1.035,3.136,.5],[.981,2.83,.488],[.903,2.219,.486]);
  flush(building,'Patinated bronze · raised rifle and three assegais');
  return detail?{group:root,parts:{building,site,inside,beam}}:root;
}
