import * as T from 'three';
import {launcher} from '../rpg/operator.js';
import {joint,part} from '../rpg/parts.js';

export function handView() {
  const scene = new T.Scene();
  const lens = new T.PerspectiveCamera(59,1,.14,4);
  const key = new T.DirectionalLight(0xffeaca,3.2);
  key.position.set(-3,5,2);
  scene.add(key, new T.HemisphereLight(0xddeeff,0xdbb493,1.6));
  const gun = joint(scene);
  const shell = launcher(gun);
  part(gun, ({box,cyl}) => {
    box(0x263245,-.04,-.153,-.55,.142,.166,.169,.047);
    for(let i=0;i<4;i++) box(0x141e2a,-.082,-.092,-.615+i*.041,.082,.101,.036,.016,0,0,-.38);
    cyl(0xff7614,-.09,-.23,-.53,.086,.088,.065,12,.08,0,-.43);
    box(0x394d64,-.147,-.341,-.505,.183,.253,.185,.035,-.22,0,-.45);
  });
  return (renderer, aspect, zoom, reload, kick, bob, enter=1) => {
    if (aspect !== lens.aspect) { lens.aspect=aspect; lens.updateProjectionMatrix(); }
    const dip = Math.sin(reload*Math.PI);
    const x = (.43-.112*zoom) * Math.min(1,aspect);
    gun.position.set(x, -.304+.054*zoom-.066*dip+bob-(1-enter)*.75, -.271+.053*kick);
    gun.rotation.set(.05-.135*dip+.098*kick, x*.41, -.23*dip, 'YXZ');
    shell.visible = reload < .27;
    shell.position.z = -Math.min(1,reload/.27)*.29;
    const auto=renderer.autoClear;
    renderer.autoClear=false;
    renderer.clearDepth();
    renderer.render(scene,lens);
    renderer.autoClear=auto;
  };
}

