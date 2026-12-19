import { Vector3 as V, Box3, Ray, DoubleSide } from 'three';

// One column per texel, two planes of 32 vertical cells. The server and
// fragment shader use exactly the same grid for visibility and contact.
export const WIDTH=1024, CELL=1.15;
const unit=WIDTH*WIDTH;
function index(x,y,z) {return x+z*WIDTH+y*unit;}
function grid(p) {return [Math.floor((p.x+340)/CELL), Math.floor(p.y/CELL), Math.floor((p.z+230)/CELL)];}
function center(k) {
  return new V((k%WIDTH+.5)*CELL-340,(Math.floor(k/unit)+.5)*CELL,(Math.floor(k/WIDTH)%WIDTH+.5)*CELL-230);
}
// Rasterise each building's outline, then flood from outside. Neighbouring
// buildings can share a bounding box even when their actual floor plans do not.
function footprint(h,coords) {
  const [left,,top]=grid(h.box.min),[right,,bottom]=grid(h.box.max);
  const w=right-left+3,d=bottom-top+3;
  const cells=new Uint8Array(w*d),queue=[0];
  const project=i=>[(coords.getX(i)+340)/CELL-left+1,(coords.getZ(i)+230)/CELL-top+1];
  function edge([x,z],[u,v]){
    const n=Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-z))*2)+1;
    for(let i=0;i<=n;i++)
      cells[Math.floor(x+(u-x)*i/n)+Math.floor(z+(v-z)*i/n)*w]=1;
  }
  for(let i=h.start*3;i<h.end*3;i+=3) {
    const a=project(i),b=project(i+1),c=project(i+2);
    edge(a,b);edge(b,c);edge(c,a);
  }
  cells[0]=2;
  for(let n=0;n<queue.length;n++){
    const k=queue[n];
    for(const j of [k-1,k+1,k-w,k+w])if(cells[j]===0){cells[j]=2;queue.push(j);}
  }
  const cols=[];
  for(let i=0;i<cells.length;i++)if(cells[i]!==2)cols.push(left-1+i%w+(top-1+Math.floor(i/w))*WIDTH);
  return cols;
}
function noise(x,y,z) {
  let a=Math.imul(x,1376312589)^Math.imul(y,668265263)^Math.imul(z,374761393);
  a=Math.imul(a^(a>>>13),1274126177);
  return ((a^(a>>>16))>>>0)/4294967296;
}
const around=[];
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
  if(x||y||z) around.push(index(x,y,z));
}

export function fracture(walls,ground,features) {
  const data=new Uint8Array(unit*8), buildings=new Map(), owners=[];
  const a=new V(),b=new V(),c=new V(),p=new V();
  const coords=walls.geometry.attributes.position;
  for(const f of features) {
    const start=owners.length;
    for(let i=0;i<f.faces;i++) owners.push(f.code);
    if(!f.code) continue;
    const box=new Box3();
    for(let i=start*3;i<owners.length*3;i++) box.expandByPoint(p.fromBufferAttribute(coords,i));
    box.max.y=Math.max(box.max.y,f.height_m||0);
    buildings.set(f.code,{code:f.code,start,end:owners.length,box,mid:box.getCenter(new V()),damage:0});
  }
  const occupied=new Uint8Array(unit);
  for(const h of buildings.values()){
    h.columns=footprint(h,coords);
    for(const col of h.columns)occupied[col]=1;
  }
  function cell(x,y,z,write=false) {
    if(x<0||x>=WIDTH||z<0||z>=WIDTH||y<0||y>=64)return false;
    const i=(x+z*WIDTH)*4+(y>>3)%4+(y>>5)*4*unit, bit=1<<(y%8);
    if(write)data[i]|=bit;
    return (data[i]&bit)!==0;
  }
  function cut(point){ return point.y>.23 && cell(...grid(point)); }
  // Sample the collision shell once per affected building, then find cells
  // connected to its foundation. Ignore separate decorative geometry at rest.
  function shell(house) {
    const cells=new Set();
    for(let i=house.start*3;i<house.end*3;i+=3) {
      a.fromBufferAttribute(coords,i);
      b.fromBufferAttribute(coords,i+1);
      c.fromBufferAttribute(coords,i+2);
      const n=Math.max(1,Math.ceil(b.distanceTo(a)/.76));
      for(let j=0;j<=n;j++) {
        const k=j/n, m=Math.max(1,Math.ceil((1-k)*c.distanceTo(a)/.76));
        for(let l=0;l<=m;l++) {
          const q=(1-k)*l/m;
          p.copy(a).multiplyScalar(1-k-q).addScaledVector(b,k).addScaledVector(c,q);
          cells.add(index(...grid(p)));
        }
      }
    }
    return cells;
  }
  function unsupported(house) {
    const loose=new Set(), stack=[];
    const base=Math.floor(house.box.min.y/CELL)+1;
    for(const k of house.cells) {
      if(cut(center(k))) continue;
      if(k<(base+1)*unit)stack.push(k);
      else loose.add(k);
    }
    while(stack.length) {
      const k=stack.pop();
      for(const d of around) if(loose.delete(k+d)) stack.push(k+d);
    }
    return loose;
  }
  function damage({code,point,level}) {
    const house=buildings.get(code);
    if(!house || house.damage>=100) return [];
    const before=house.damage;
    house.damage=level;
    const fallen=[];
    if(level>=100) {
      const columns=new Set(house.columns);
      for(const col of house.columns)for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++) {
        const t=col+dx+dz*WIDTH;
        if(!occupied[t])columns.add(t);
      }
      for(const col of columns)for(let y=0;y<=Math.min(63,Math.ceil(house.box.max.y/CELL)+3);y++)
        cell(col%WIDTH,y,Math.floor(col/WIDTH),true);
      house.cells=null;
      return fallen;
    }
    if(!before) {
      house.cells=shell(house);
      for(const k of unsupported(house))house.cells.delete(k);
    }
    const pt=new V(...point);
    const [x,y,z]=grid(pt);
    for(let i=x-8;i<=x+8;i++)for(let j=Math.max(0,y-8);j<=y+8;j++)for(let k=z-8;k<=z+8;k++){
      const r=4.75+noise(i,j,k)*2.3;
      if(center(index(i,j,k)).distanceToSquared(pt)<r*r)cell(i,j,k,true);
    }
    for(const k of unsupported(house)) {
      const at=center(k);
      cell(...grid(at),true);
      house.cells.delete(k);
      if(fallen.length<80)fallen.push(at.toArray());
    }
    return fallen;
  }
  const ray=new Ray(), origin=new V(), down=new V(0,-1,0);
  function terrain(range){
    let nearest=ground.raycastFirst(ray,DoubleSide,0,range);
    if(nearest && cut(nearest.point)){
      nearest=null;
      for(const f of ground.raycast(ray,DoubleSide,0,range))
        if((!nearest||f.distance<nearest.distance)&&!cut(f.point))nearest=f;
    }
    return nearest;
  }
  function trace(from,dir,range,onlyWalls=false) {
    ray.set(from,dir);
    const floor=onlyWalls ? null : terrain(range);
    const limit=floor?.distance ?? range;
    const visible=h=>!cut(h.point) && buildings.get(owners[h.faceIndex])?.damage!==100;
    let first=walls.raycastFirst(ray,DoubleSide,0,limit);
    if(first && !visible(first)) {
      first=null;
      for(const h of walls.raycast(ray,DoubleSide,0,limit))
        if((!first||h.distance<first.distance) && visible(h)) first=h;
    }
    if(first) first.code=owners[first.faceIndex];
    return first||floor;
  }
  function floor(pos) {
    origin.copy(pos).y+=.66;
    ray.set(origin,down);
    return Math.max(.052,terrain(32)?.point.y??0);
  }
  function reset(){
    data.fill(0);
    for(const h of buildings.values()){h.damage=0;h.cells=null;}
  }
  return {data,buildings,trace,damage,reset,floor,cut};
}
