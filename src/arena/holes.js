import * as T from 'three';
import {fracture,WIDTH,CELL} from './fracture.js';

export function buildMap(arenaMap){
  const map=fracture(arenaMap.structures.geometry.boundsTree,arenaMap.ground.geometry.boundsTree,arenaMap.root.userData.features);
  const tex=new T.DataTexture(map.data,WIDTH,WIDTH*2,T.RGBAFormat);
  tex.needsUpdate=true;
  const mask=shader=>{
    shader.uniforms.cutAtlas={value:tex};
    shader.vertexShader='varying vec3 sitePosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 coord=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        coord=instanceMatrix*coord;
      #endif
      sitePosition=(modelMatrix*coord).xyz;`);
    shader.fragmentShader='varying vec3 sitePosition; uniform highp sampler2D cutAtlas;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(sitePosition.y>.23){
        ivec3 cell=ivec3(floor((sitePosition+vec3(340.,0.,230.))/${CELL}));
        if(cell.y<64 && all(greaterThanEqual(cell.xz,ivec2(0))) && all(lessThan(cell.xz,ivec2(${WIDTH})))){
          vec4 bytes=texelFetch(cutAtlas,cell.xz+ivec2(0,(cell.y>>5)*${WIDTH}),0);
          int value=int(bytes[(cell.y>>3)&3]*255.+.5);
          if((value & (1<<(cell.y&7)))!=0)discard;
        }
      }`);
  };
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  depth.onBeforeCompile=mask;
  const materials=new Map();
  arenaMap.root.traverse(obj=>{
    if(!obj.isMesh||/Plant_|Prop_|Crown|Branch|Lake_Silk|Meadow|Asphalt|Rubber|Courtyard/.test(obj.parent.name+'/'+obj.name))return;
    if(!materials.has(obj.material)){
      const m=obj.material.clone();
      m.onBeforeCompile=mask;
      materials.set(obj.material,m);
    }
    obj.material=materials.get(obj.material);
    obj.customDepthMaterial=depth;
  });
  return {...map,
    damage(e){const dropped=map.damage(e);tex.needsUpdate=true;return dropped;},
    reset(){map.reset();tex.needsUpdate=true;}
  };
}
