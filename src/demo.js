import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';

export const landmarks=[
  {name:'起点',spawn:[0,0,0],lookAt:[0,11,54]},
  {name:'蓝塔',spawn:[-42,0,0],lookAt:[-52,9,25]},
  {name:'橙塔',spawn:[42,0,0],lookAt:[52,9,25]}
];

// Each row sets the centre, dimensions, and accent of a fictional block.
const blocks=[
  [0,66,64,24,24,0xe05128],
  [-52,33,22,32,24,0x227494],
  [52,33,22,28,24,0xf29023],
  [-50,-42,32,18,32,0x227494],
  [50,-42,32,18,32,0xf29023]
];

function contact(points){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.boundsTree=new MeshBVH(geometry,{indirect:true});
  return {geometry};
}

// The room and all clients share the same procedural collision surfaces.
export function demo(scene){
  const root=new T.Group(),features=[],walls=[];
  const floor=new T.BoxGeometry(260,.2,260).toNonIndexed();
  const ground=contact(floor.attributes.position.array);
  function mesh(g,color){
    const obj=new T.Mesh(g,new T.MeshStandardMaterial({color,side:T.DoubleSide}));
    obj.castShadow=obj.receiveShadow=true;
    root.add(obj);
  }
  if(scene)mesh(floor,0x94b897);
  for(const [x,z,w,h,d,color] of blocks){
    const box=new T.BoxGeometry(w,h,d).toNonIndexed().translate(x,h/2,z);
    walls.push(...box.attributes.position.array);
    features.push({code:'T'+(features.length+1),height_m:h,faces:box.attributes.position.count/3});
    if(!scene)continue;
    mesh(box,0xf2e7c9);
    mesh(new T.BoxGeometry(w+.5,1.1,d+.5).translate(x,h-.55,z),color);
    const windows=[];
    for(let y=3;y<h-2;y+=4){
      for(const sign of [-1,1]){
        for(let u=-w/2+2;u<w/2;u+=4)
          windows.push(new T.Matrix4().makeScale(2.8,2.2,.14).setPosition(x+u,y,z+sign*d/2));
        for(let v=-d/2+2;v<d/2;v+=4)
          windows.push(new T.Matrix4().makeScale(.14,2.2,2.8).setPosition(x+sign*w/2,y,z+v));
      }
    }
    const panes=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:0x245069}),windows.length);
    windows.forEach((matrix,i)=>panes.setMatrixAt(i,matrix));
    root.add(panes);
  }
  root.userData.features=features;
  if(scene){
    scene.add(root);
    const grid=new T.GridHelper(260,65,0x50786d,0x749989);
    grid.position.y=.105;
    scene.add(grid);
  }
  return {root,ground,structures:contact(walls),water:[],cull(){}};
}
