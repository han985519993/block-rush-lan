import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const V = T.Vector3;
export const PI = Math.PI;
export function joint(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// Each rigid part is a single draw call, including its coloured trim.
const finish = new T.MeshStandardMaterial({ vertexColors: true, roughness: .64, metalness: .16 });
export function part(parent, draw, material = finish) {
  const list = [];
  function add(geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const c = new T.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    list.push(g);
  }
  function box(c, x, y, z, w, h, d, bevel = 0, ...rot) {
    add(bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new T.BoxGeometry(w, h, d), c, x, y, z, ...rot);
  }
  function cyl(c, x, y, z, top, bottom, h, n = 12, ...rot) {
    add(new T.CylinderGeometry(top, bottom, h, n), c, x, y, z, ...rot);
  }
  function tube(c, z, front, back, len, x = 0, y = 0, n = 16) {
    cyl(c, x, y, z, front, back, len, n, -PI / 2);
  }
  draw({ box, cyl, tube, add });
  const mesh = new T.Mesh(mergeGeometries(list), material);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function texture(draw, size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function halo(stops) {
  return texture((ctx, n) => {
    const r = n / 2;
    const fill = ctx.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([p, c]) => fill.addColorStop(p, c));
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, n, n);
  });
}

const soft = halo([[0,'#ffffffff'], [.45,'#ffffff99'], [1,'#ffffff00']]);
const plane = new T.PlaneGeometry();
export function shadow(parent, width, depth, opacity) {
  const mesh = new T.Mesh(plane, new T.MeshBasicMaterial({
    map: soft, color: 0x11122c, transparent: true, depthWrite: false, opacity,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  }));
  mesh.rotation.x = -PI / 2;
  mesh.scale.set(width, depth, 1);
  parent.add(mesh);
  return mesh;
}

export function glow(parent, color, scale) {
  const light = new T.Sprite(new T.SpriteMaterial({
    map: soft, color, blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false
  }));
  light.scale.setScalar(scale);
  parent.add(light);
  return light;
}
