// John Owliver on his stool, up close, from any side: a test camera for judging his model
// (`npm run dev`, then /tools/owl/preview.html). Not part of the game's build.
//
//   ?yaw=40      degrees round him from the front (90: his left side)
//   ?pitch=8     degrees above level
//   ?dist=1.6    m from him
//   ?t=1.25      frozen at this many seconds (otherwise he moves live)
//   ?speak       he's speaking (his beak goes); ?tilt and ?flap likewise
import * as THREE from 'three';
import { parseGameData, rawGameData } from '../../src/data';
import { Materials } from '../../src/view/materials';
import { Owl } from '../../src/view/owl';

const data = parseGameData(rawGameData);
const { scene: look, school } = data;
const query = new URLSearchParams(location.search);
const number = (name: string, fallback: number): number => {
  const value = Number(query.get(name) ?? Number.NaN);
  return Number.isFinite(value) ? value : fallback;
};

const materials = new Materials(data.palette, look);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, look.maxPixelRatio));
renderer.setClearColor(materials.colour(school.room.colours['wall'] ?? 'trim'));
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight(
  look.hemi.sky,
  materials.colour(school.room.bounce),
  look.hemi.strength,
);
const sun = new THREE.DirectionalLight(0xffffff, look.sun.strength);
sun.position.set(...look.sun.from);
scene.add(hemi, sun);

// His stool, as the classroom's.
const { perch } = school.room;
const wood = materials.get(school.room.colours['perch'] ?? 'trim');
const seat = new THREE.Mesh(new THREE.CylinderGeometry(perch.radius, perch.radius, 0.08, 24), wood);
seat.position.y = perch.height - 0.04;
scene.add(seat);

const owl = new Owl(school.owl, materials);
owl.root.position.y = perch.height;
scene.add(owl.root);

const camera = new THREE.PerspectiveCamera(school.room.fit.verticalDeg * 0.5, 1, 0.05, 20);
const yaw = (number('yaw', 0) * Math.PI) / 180;
const pitch = (number('pitch', 6) * Math.PI) / 180;
const dist = number('dist', 2.1);
const middle = new THREE.Vector3(0, perch.height + school.owl.radius * 1.7, 0);
camera.position.set(
  middle.x + Math.sin(yaw) * Math.cos(pitch) * dist,
  middle.y + Math.sin(pitch) * dist,
  middle.z + Math.cos(yaw) * Math.cos(pitch) * dist,
);
camera.lookAt(middle);

const fit = (): void => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
};
window.addEventListener('resize', fit);
fit();

const speaking = query.has('speak');
const act = (): void => {
  owl.speaking = speaking;
  if (speaking) owl.talk();
  if (query.has('tilt')) owl.tilt();
  if (query.has('flap')) owl.flap();
};
const frozen = query.has('t');
if (frozen) {
  // To a moment in time, in small steps as the game takes them.
  act();
  const step = data.timing.maxStepS;
  for (let t = 0; t < number('t', 0); t += step) owl.update(step);
  renderer.render(scene, camera);
  document.body.dataset['view'] = 'ready';
} else {
  act();
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(data.timing.maxStepS, (now - last) / 1000);
    last = now;
    if (speaking) owl.talk();
    owl.update(dt);
    renderer.render(scene, camera);
    document.body.dataset['view'] = 'ready';
  });
}
