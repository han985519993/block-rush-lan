import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {join,dirname,extname} from 'node:path';
import {networkInterfaces} from 'node:os';
import {createSocket} from 'node:dgram';
import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {WebSocketServer} from 'ws';
import {Vector3 as V,Ray,Sphere} from 'three';
import {demo,landmarks} from '../src/demo.js';
import {fracture} from '../src/arena/fracture.js';

const base=dirname(process.argv[1]), site=join(base,'../dist');
const port=Number(process.env.ARENA_PORT||28721), local=process.argv.includes('--local');
const token=()=>randomBytes(20).toString('hex'), admin=token();
const {structures,ground,root}=demo();
const map=fracture(structures.geometry.boundsTree,ground.geometry.boundsTree,root.userData.features);
const users=new Map(), waiting=new Map(), shots=[], history=[], pending=new Map();
let next=0, serial=0, duel=true, revision=0;
const hostURL='http://127.0.0.1:'+port+'/#'+admin;
const privateIP=ip=>/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip);
const getLanIps=()=>Object.values(networkInterfaces()).flat().filter(a=>a.family==='IPv4'&&!a.internal&&privateIP(a.address)).map(a=>a.address);
let ips=getLanIps();
function allowed(req) {
  const addr=String(req.socket.remoteAddress||'').replace(/^::ffff:/,'');
  ips=getLanIps();
  return privateIP(addr) && ['localhost','127.0.0.1',...ips].some(ip=>req.headers.host===ip+':'+port);
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',};
const server=createServer((req,res)=>{
  const path=req.url.split('?')[0];
  const file=path==='/' ? 'arena.html':path.slice(1);
  const end=(status,msg)=>{res.writeHead(status,msg?{'Content-Type':'text/plain; charset=utf-8'}:undefined);res.end(msg||'');};
  if(!allowed(req))return end(403,`403 Forbidden: host ${req.headers.host} not in current LAN list (${ips.join(', ')})`);
  if(path==='/download'){
    const archive=join(base,'../BlockRush-Windows.zip');
    const info=statSync(archive,{throwIfNoEntry:false});
    if(!info?.isFile())return end(404);
    res.writeHead(200,{'Content-Type':'application/zip','Content-Length':info.size,
      'Content-Disposition':'attachment; filename="BlockRush-Windows.zip"','Cache-Control':'no-store'});
    createReadStream(archive).on('error',()=>res.destroy()).pipe(res);return;
  }
  if(!/^([a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+(\.[a-zA-Z0-9_-]+)*\.(html|js|css)$/.test(file))return end(404);
  const full=join(site,file);
  const info=statSync(full,{throwIfNoEntry:false});
  if(!info?.isFile()) return end(404);
  res.writeHead(200,{'Content-Type':mime[extname(file)],'Content-Length':info.size,
    'Cache-Control':file.endsWith('html')?'no-store':'no-cache','X-Content-Type-Options':'nosniff'});
  createReadStream(full).on('error',()=>res.destroy()).pipe(res);
});
const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
server.on('upgrade',(req,socket,head)=>{
  if(!allowed(req)||req.url!=='/room'||req.headers.origin!=='http://'+req.headers.host||wss.clients.size>=24)return socket.destroy();
  wss.handleUpgrade(req,socket,head,s=>wss.emit('connection',s,req));
});
function write(s,m) {if(s.readyState===1 && s.bufferedAmount<2e6)s.send(JSON.stringify(m));else s.terminate();}
function emit(m){for(const u of users.values())write(u.s,m);}
function state(u){
  return {id:u.id,name:u.name,style:u.style,pos:u.p.toArray(),yaw:u.yaw,pitch:u.pitch,flags:u.flags,
    hp:u.hp,respawn:Math.max(0,u.dead-Date.now()),shield:Math.max(0,u.safe-Date.now()),score:u.score,host:u.host,tool:u.tool};
}
function sync() {emit({t:'state',duel,players:[...users.values()].map(state)});}
function spawnAt(u,idx=-1) {
  const lm=landmarks[idx];
  u.p=lm ? new V(...lm.spawn) : new V(((u.id-1)%4)*2.4,0,-3*(Math.floor((u.id-1)%8/4)));
  u.p.y=map.floor(u.p);
  u.yaw=lm?Math.atan2(u.p.x-lm.lookAt[0],u.p.z-lm.lookAt[2]):Math.PI;
  u.pitch=lm?Math.atan2(lm.lookAt[1]-u.p.y-1.75,Math.hypot(u.p.x-lm.lookAt[0],u.p.z-lm.lookAt[2])):.158;
  u.flags=0;
  u.epoch=(u.epoch||0)+1;
  u.moved=Date.now();
  write(u.s,{t:'place',player:state(u),epoch:u.epoch});
}
function reset() {
  map.reset();
  history.length=shots.length=0;
  pending.clear();
  for(const u of users.values())u.reload=0;
  emit({t:'reset',rev:++revision});
}
const BUILDING_DAMAGE_PER_HIT=10;
function change(code,pt,tool,depth=0,full=false) {
  const house=map.buildings.get(code);
  if(!house||house.damage>=100)return;
  const level=full?100:Math.min(100,house.damage+BUILDING_DAMAGE_PER_HIT);
  const event={t:'break',level,point:pt.toArray(),code,depth};
  map.damage(event);
  history.push(event);
  emit(event);
  if(level===100 && tool!==1 && depth<2){
    for(const h of map.buildings.values()){
      const d=h.mid.distanceTo(house.mid);
      if(h.damage<100 && d<(depth?56:78) && !pending.has(h.code))
        pending.set(h.code,{at:Date.now()+260+4*d,depth:depth+1});
    }
  }
}
const v3=a=>Array.isArray(a)&&a.length===3&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<3000);
function styled(m) {
  return ['model','color','suit'].map((key,i)=>Number.isInteger(m?.[i])&&m[i]>=0&&m[i]<[3,6,3][i]?m[i]:0);
}
function shoot(u,m,now){
  if(now<u.reload || !u.hp || !v3(m.dir) || !v3(m.from) || m.rev!==revision)return;
  const tool=u.tool, p=new V(...m.from), dir=new V(...m.dir).normalize();
  if(dir.lengthSq()<.99 || (m.orbit && !u.host) || (!m.orbit && p.distanceTo(u.p)>3.5))return;
  const shoulder=u.p.clone(); shoulder.y+=u.flags&4?1:1.55;
  if(!m.orbit) {
    const gap=p.distanceTo(shoulder);
    if(gap>.01 && map.trace(shoulder,p.clone().sub(shoulder).normalize(),gap))p.copy(shoulder);
  }
  u.reload=now+(tool===3?1100:390);
  if(tool!==3){
    const h=map.trace(p,dir,1550);
    if(h?.code)change(h.code,h.point,tool);
    return;
  }
  const speed=m.orbit?230:84;
  const id=++serial;
  shots.push({id,p,dir,speed,rest:m.orbit?1600:400,owner:u.id,orbit:m.orbit});
  emit({t:'shot',id,p:p.toArray(),dir:dir.toArray(),speed,owner:u.id});
}
function tickShot(shot,dt,now){
  const {p,dir,owner,id}=shot;
  const span=Math.min(shot.rest,shot.speed*dt);
  const h=map.trace(p,dir,span);
  let d=h?.distance??span, direct=0;
  const ray=new Ray(p,dir), sphere=new Sphere(), at=new V();
  if(duel&&!shot.orbit)for(const u of users.values()){
    if(u.id===owner||!u.hp||now<u.safe)continue;
    const low=u.flags&12;
    for(const y of low?[.45,.88]:[.46,1.04,1.59]){
      sphere.center.copy(u.p).y+=y;
      sphere.radius=.49;
      if(ray.intersectSphere(sphere,at)&&at.distanceTo(p)<=d){d=at.distanceTo(p);direct=u.id;}
    }
  }
  p.addScaledVector(dir,d);
  shot.rest-=d;
  if(!direct&&!h&&shot.rest>.001)return false;
  const hit=[];
  if(duel&&!shot.orbit)for(const u of users.values()){
    if(u.id===owner||!u.hp||now<u.safe)continue;
    const delta=u.p.clone().sub(p);delta.y+=.9;
    const r=delta.length();
    if(direct!==u.id && (r>3.4 || (r>.24 && map.trace(p.clone().addScaledVector(dir,-.1),delta.normalize(),r-.12,true))))continue;
    u.hp-=10;
    u.lastHit=now;
    hit.push(u.id);
    if(!u.hp){
      u.dead=now+5000;
      const scorer=users.get(owner);
      if(scorer)scorer.score++;
    }
  }
  emit({t:'impact',id,p:p.toArray(),owner,hit,ground:!direct && !h?.code && !!h});
  if(!direct && h?.code)change(h.code,p,3);
  return true;
}
wss.on('connection',(s,req)=>{
  let u, count=0, start=Date.now();
  const kick=setTimeout(()=>{if(!u)s.close();},20000);
  s.on('error',()=>s.terminate());
  s.on('close',()=>{
    clearTimeout(kick);
    if(u && users.get(u.id)?.s===s){
      users.delete(u.id);
      waiting.set(u.token,{u,until:Date.now()+60000});
      sync();
    }
  });
  s.on('message',raw=>{
    const now=Date.now();
    if(now-start>1000){start=now;count=0;}
    if(++count>100)return s.close();
    let m;
    try{m=JSON.parse(raw);}catch{return;}
    if(!m||typeof m.t!=='string')return;
    if(!u){
      if(m.t!=='join')return;
      const reject=message=>{write(s,{t:'error',message});s.close();};
      if(users.size>=8)return reject('房间已满，最多 8 人。');
      const name=String(typeof m.name==='string'?m.name:'').replace(/[\x00-\x1f\x7f\u202a-\u202e]/g,'').trim().slice(0,16);
      if(!name)return reject('请先输入昵称。');
      const prev=waiting.get(m.token);
      const resume=prev&&prev.until>now&&prev.u.name===name;
      if([...users.values()].some(x=>x.name===name))return reject('昵称已使用，请换一个名字。');
      const host=m.admin===admin && req.socket.remoteAddress==='127.0.0.1';
      u=resume ? prev.u : {id:++next,name,hp:100,dead:0,safe:now+3000,lastHit:0,score:0,tool:3,reload:0,token:token()};
      u.s=s;u.host=host;u.style=styled(m.style);u.pong=now;
      users.set(u.id,u);
      waiting.delete(u.token);
      write(s,{t:'welcome',id:u.id,host,token:u.token,duel,history,rev:revision,ips:host?ips:[],port});
      if(resume) write(s,{t:'place',epoch:u.epoch,player:state(u)});
      else spawnAt(u);
      sync();
      return;
    }
    if(m.t==='ping'){u.pong=now;write(s,{t:'pong',time:m.time});}
    if(m.t==='move' && u.hp && m.epoch===u.epoch&&v3(m.p)&&Number.isFinite(m.yaw)&&Number.isFinite(m.pitch)){
      const pos=new V(...m.p);
      if(pos.distanceTo(u.p)>Math.max(2,(now-u.moved)*.028+1)||pos.y>80||pos.y<-.5)return;
      u.moved=now;u.p.copy(pos);u.yaw=m.yaw%(2*Math.PI);u.pitch=Math.min(1.5,Math.max(-1.5,m.pitch));u.flags=m.flags&31;
    }
    if(m.t==='tool'&&[1,2,3].includes(m.n))u.tool=m.n;
    if(m.t==='shot')shoot(u,m,now);
    if(m.t==='style')u.style=styled(m.style);
    if(m.t==='jumpTo'&&u.hp&&Number.isInteger(m.index)&&landmarks[m.index])spawnAt(u,m.index);
    if(u.host && m.t==='reset')reset();
    if(u.host && m.t==='duel'){
      duel=!duel;
      if(!duel)for(const x of users.values()){x.dead=0;x.hp=100;}
      sync();
    }
  });
});
let last=Date.now();
setInterval(()=>{
  const now=Date.now(),dt=Math.min(.15,(now-last)/1000);
  last=now;
  for(let i=shots.length-1;i>=0;i--)if(tickShot(shots[i],dt,now))shots.splice(i,1);
  for(const [code,q] of pending)if(now>=q.at){
    pending.delete(code);change(code,map.buildings.get(code).mid,2,q.depth,true);
  }
},25);
setInterval(()=>{
  const now=Date.now();
  for(const [key,x] of waiting)if(x.until<now)waiting.delete(key);
  for(const u of users.values()){
    if(now-u.pong>24000)u.s.terminate();
    if(!u.hp&&now>=u.dead){u.hp=100;u.safe=now+3000;u.dead=0;spawnAt(u);}
    if(u.hp>0&&u.hp<100&&now-u.lastHit>10000&&now-(u.regen||0)>980){u.hp=Math.min(100,u.hp+5);u.regen=now;}
  }
  if(users.size)sync();
},50);
server.on('error',e=>{console.error(e.message);process.exit(1);});
server.listen(port,local?'127.0.0.1':'0.0.0.0',()=>{
  console.log('BLOCK RUSH 2.0   |   Keep this window open. Ctrl+C to close.');
  console.log('HOST '+hostURL);
  for(const ip of ips)console.log('JOIN http://'+ip+':'+port+'/');
  if(!local){
    const udp=createSocket('udp4');
    udp.on('error',e=>console.warn('Manual join only:',e.message));
    udp.on('message',(msg,r)=>{
      if(privateIP(r.address)&&msg.toString()==='BLOCK-RUSH-DEMO?')udp.send('BLOCK-RUSH-DEMO!',r.port,r.address);
    });
    udp.bind(port);
  }
  if(process.argv.includes('--open'))spawn('powershell.exe',['-NoProfile','-ExecutionPolicy','RemoteSigned','-File',join(base,'open.ps1'),hostURL],{stdio:'inherit',windowsHide:true});
});
