import * as THREE from 'three';

// Scène légère, sans textures ni modèles externes.
const container = document.querySelector('#scene');
const toggle = document.querySelector('#motion-toggle');
const toggleText = document.querySelector('#motion-text');
const failMessage = document.querySelector('#unsupported');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
} catch (error) {
  failMessage.hidden = false;
  console.warn('WebGL indisponible :', error);
}

if (renderer) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.55;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
  camera.position.set(0, 0, 13.8);
  const sculpture = new THREE.Group();
  scene.add(sculpture);

  // Matériaux monotones + un accent chaud pour souligner la composition.
  const black = new THREE.MeshStandardMaterial({ color:0x191919, metalness:.13, roughness:.49 });
  const charcoal = new THREE.MeshStandardMaterial({ color:0x30302e, metalness:.18, roughness:.4, flatShading:true });
  const orange = new THREE.MeshStandardMaterial({ color:0xe36b3b, metalness:.16, roughness:.36, flatShading:true });
  const offWhite = new THREE.MeshStandardMaterial({ color:0xc5c1b8, roughness:.8 });
  const components = [];
  function add(geometry, material, pos, rot=[0,0,0]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    sculpture.add(mesh);
    components.push(mesh);
    return mesh;
  }

  // Assemblage sculptural : anneaux inclinés, bloc, polyèdres et tiges.
  const ringA = add(new THREE.TorusGeometry(1.64,.115,12,80), black, [.2,.05,0], [.38,.58,.24]);
  const ringB = add(new THREE.TorusGeometry(2.16,.034,8,96), charcoal, [.10,.06,-.32], [.98,-.46,.12]);
  const solid = add(new THREE.IcosahedronGeometry(.95,0), orange, [.62,.27,.68], [.5,.14,.32]);
  const block = add(new THREE.BoxGeometry(.78,1.72,.78), black, [-1.36,-.52,.42], [.42,-.5,.48]);
  const orb = add(new THREE.SphereGeometry(.46,24,16), black, [1.51,-1.18,.77]);
  const pearl = add(new THREE.SphereGeometry(.19,16,12), offWhite, [-.33,1.64,.95]);
  const prism = add(new THREE.CylinderGeometry(.12,.12,2.8,12), black, [1.78,.62,-.5], [0,0,-.62]);
  const small = add(new THREE.TetrahedronGeometry(.47,0), charcoal, [-1.6,1.18,-.49], [.3,.45,-.2]);
  const rod = add(new THREE.CylinderGeometry(.045,.045,3.5,10), orange, [-.23,-.84,-1.13], [.1,0,.85]);

  // Éclairage doux, lisible, sans ombres coûteuses en calcul.
  scene.add(new THREE.HemisphereLight(0xffffff,0x8f887d,2.35));
  const key = new THREE.DirectionalLight(0xffffff,3.1);
  key.position.set(-4,6,8); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff,.9);
  fill.position.set(5,-2,3); scene.add(fill);

  // Interaction souris/tactile, interpolée pour éviter les à-coups.
  const pointer = { x:0, y:0 };
  const current = { x:0, y:0 };
  function move(event) {
    pointer.x = (event.clientX / window.innerWidth - .5) * 2;
    pointer.y = (event.clientY / window.innerHeight - .5) * 2;
  }
  window.addEventListener('pointermove', move, { passive:true });
  window.addEventListener('pointerleave', () => { pointer.x=0; pointer.y=0; });

  // Le champ 3D se décale à droite du titre sur les écrans larges.
  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width,height,false);
    camera.aspect = width / height;
    camera.position.x = width > 900 ? -1.25 : 0;
    camera.position.y = width <= 600 ? -.8 : 0;
    camera.position.z = width <= 600 ? 17.8 : width <= 900 ? 15.6 : 13.8;
    camera.lookAt(width > 900 ? .65 : 0, width <= 600 ? -.7 : 0, 0);
    camera.updateProjectionMatrix();
    sculpture.position.x = width > 900 ? 2.5 : width > 600 ? 1.0 : .2;
    sculpture.position.y = width > 900 ? -.05 : width > 600 ? -1.1 : -1.45;
    sculpture.scale.setScalar(width > 900 ? 1 : width > 600 ? .9 : .86);
  }
  window.addEventListener('resize', resize, { passive:true });
  resize();

  let paused = reducedMotion.matches;
  let elapsed = 0;
  const clock = new THREE.Clock();
  function syncButton() {
    toggle.setAttribute('aria-pressed',String(paused));
    toggleText.textContent = paused ? 'REPRENDRE LE MOUVEMENT' : 'PAUSE DU MOUVEMENT';
  }
  syncButton();
  toggle.addEventListener('click',() => { paused = !paused; syncButton(); });
  reducedMotion.addEventListener('change', (event) => { paused = event.matches; syncButton(); });

  // Boucle plafonnée à ~30 IPS pour préserver la batterie et la fluidité.
  let lastFrame = 0;
  function animate(timestamp) {
    requestAnimationFrame(animate);
    if (timestamp - lastFrame < 1000/30) return;
    const dt = Math.min(clock.getDelta(), .06);
    lastFrame = timestamp;
    current.x += (pointer.x-current.x)*.055;
    current.y += (pointer.y-current.y)*.055;
    if (!paused && !document.hidden) elapsed += dt;
    sculpture.rotation.y += ((current.x*.24 + Math.sin(elapsed*.21)*.12) - sculpture.rotation.y)*.035;
    sculpture.rotation.x += ((-current.y*.17 + Math.sin(elapsed*.17)*.07) - sculpture.rotation.x)*.035;
    if (!paused) {
      ringA.rotation.z += dt*.075;
      ringB.rotation.z -= dt*.065;
      solid.rotation.y += dt*.2;
      solid.rotation.x += dt*.06;
      block.rotation.y += dt*.045;
      small.rotation.y -= dt*.16;
      orb.position.y = -1.18 + Math.sin(elapsed*.55)*.13;
      pearl.position.y = 1.64 + Math.sin(elapsed*.66)*.12;
      rod.rotation.z = .85 + Math.sin(elapsed*.39)*.12;
    }
    renderer.render(scene,camera);
  }
  requestAnimationFrame(animate);
}
