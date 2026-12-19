import {World, Body, Plane, Box, Vec3, SAPBroadphase} from 'cannon-es';
const world=new World({gravity:new Vec3(0,-18,0),allowSleep:true});
world.broadphase=new SAPBroadphase(world);
world.solver.iterations=7;
world.defaultContactMaterial.friction=.59;
world.defaultContactMaterial.restitution=.16;
const base=new Body({mass:0,shape:new Plane()});
base.quaternion.setFromEuler(-Math.PI/2,0,0);
base.position.y=.12;
world.addBody(base);
const active=[];
let gen=0,last=performance.now(),dirty=false;
function drop() {world.removeBody(active.shift().body);}
function burst({point,full,mid,size,fallen,cap}){
  const count=(full ? 158 : 34)+fallen.length;
  for(let i=0;i<count;i++){
    while(active.length>=cap)drop();
    const pos=i<fallen.length?fallen[i]:(full?mid:point);
    const k=full?1.38:.84;
    const scale=()=>k*(.49+Math.random()*.74);
    const w=scale(),h=scale(),d=scale();
    const body=new Body({mass:w*h*d,shape:new Box(new Vec3(w/2,h/2,d/2)),sleepTimeLimit:.75,sleepSpeedLimit:.52});
    const spread=i<fallen.length?[.3,.3,.3]:full?size.map(s=>Math.min(s*.9,35)):[6,5,6];
    const [x,y,z]=pos.map((v,j)=>v+(Math.random()-.5)*spread[j]);
    body.position.set(x,Math.max(1,y),z);
    const speed=full?1.35:1;
    if(i>=fallen.length)body.velocity.set((Math.random()-.5)*14*speed,Math.random()*9+2,(Math.random()-.5)*14*speed);
    body.angularVelocity.set(Math.random()*5,Math.random()*7,Math.random()*6);
    body.angularDamping=.24;
    world.addBody(body);
    active.push({body,w,h,d,color:i%5,home:body.position.clone()});
  }
  dirty=true;
}
self.onmessage=({data:m})=>{
  if(m.reset){gen=m.gen;while(active.length)drop();dirty=true;}
  else burst(m);
};
setInterval(()=>{
  const now=performance.now(),elapsed=(now-last)/1000;
  last=now;
  if(!dirty&&active.every(x=>x.body.sleepState===Body.SLEEPING))return;
  world.step(1/60,Math.min(.075,elapsed),4);
  dirty=false;
  const a=new Float32Array(active.length*14);
  active.forEach(({body,w,h,d,color,home},i)=>{
    const p=body.position,q=body.quaternion;
    a.set([p.x,p.y,p.z,q.x,q.y,q.z,q.w,w,h,d,color,home.x,home.y,home.z],i*14);
  });
  postMessage({a,gen},[a.buffer]);
},1000/33);
