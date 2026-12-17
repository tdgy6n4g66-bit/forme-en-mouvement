import * as THREE from 'three';

// Scène légère, sans textures ni modèles externes.
const container = document.querySelector('#scene');
const experience = document.querySelector('#experience');
const scatterTrigger = document.querySelector('#scatter-trigger');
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

  const black = new THREE.MeshStandardMaterial({ color:0x191919, metalness:.13, roughness:.49 });
  const charcoal = new THREE.MeshStandardMaterial({ color:0x45443f, metalness:.12, roughness:.52 });
  const orange = new THREE.MeshStandardMaterial({ color:0xe36b3b, metalness:.12, roughness:.42 });
  const offWhite = new THREE.MeshStandardMaterial({ color:0xc5c1b8, roughness:.8 });
  const beadGeometry = new THREE.SphereGeometry(1,16,12);
  const beads = [];
  const palette = [black, black, black, charcoal, orange, offWhite];
  const scatterVectors = [];

  function addBead(position, radius, index) {
    const material = palette[(index * 7 + Math.floor(index / 5)) % palette.length];
    const bead = new THREE.Mesh(beadGeometry, material);
    bead.position.set(...position);
    bead.scale.setScalar(radius);
    sculpture.add(bead);
    beads.push({ bead, home: new THREE.Vector3(...position) });

    const angle = index * 2.399963;
    const direction = new THREE.Vector3(
      Math.cos(angle) * (1 + (index % 3) * .18),
      Math.sin(angle * .73) * .8,
      Math.sin(angle) * (1 + (index % 4) * .12)
    ).normalize();
    scatterVectors.push(direction.multiplyScalar(1.2 + (index % 5) * .28));
  }

  // Des perles de tailles variées dessinent une double spirale aérienne.
  const beadCount = 46;
  for (let i = 0; i < beadCount; i++) {
    const t = i / beadCount * Math.PI * 2;
    const phase = i % 2 ? Math.PI : 0;
    const x = Math.cos(t + phase) * (1.05 + .16 * Math.sin(t * 2));
    const y = Math.sin(t) * 1.9;
    const z = Math.sin(t + phase) * .62;
    const radius = .085 + .075 * (.5 + .5 * Math.sin(i * 2.17));
    addBead([x, y, z], radius, i);
  }
  for (let i = 0; i < 10; i++) {
    const t = i / 10 * Math.PI * 2;
    const radius = i % 3 === 0 ? .22 : .13;
    addBead([
      Math.cos(t) * .42,
      Math.sin(t) * .68,
      .35 + Math.sin(t * 2) * .2
    ], radius, beadCount + i);
  }

  // Éclairage doux, lisible, sans ombres coûteuses en calcul.
  scene.add(new THREE.HemisphereLight(0xffffff,0x8f887d,2.35));
  const key = new THREE.DirectionalLight(0xffffff,3.1);
  key.position.set(-4,6,8); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff,.9);
  fill.position.set(5,-2,3); scene.add(fill);

  // Interaction souris/tactile, interpolée pour éviter les à-coups.
  const pointer = { x:0, y:0 };
  const current = { x:0, y:0 };
  let elapsed = 0;
  let burstStartedAt = -Infinity;
  function disperse() {
    burstStartedAt = elapsed;
  }
  scatterTrigger.addEventListener('click', disperse);
  experience.addEventListener('click', (event) => {
    if (!event.target.closest('button, a')) disperse();
  });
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
    sculpture.position.y = width > 900 ? -.05 : width > 600 ? -1.7 : -2.2;
    sculpture.scale.setScalar(width > 900 ? 1 : width > 600 ? .9 : .86);
  }
  window.addEventListener('resize', resize, { passive:true });
  resize();

  let paused = reducedMotion.matches;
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
      const burstAge = elapsed - burstStartedAt;
      const burst = burstAge < .32
        ? Math.sin(Math.max(0, burstAge) / .32 * Math.PI / 2)
        : Math.max(0, 1 - (burstAge - .32) / 2.25) ** 2;
      beads.forEach(({ bead, home }, index) => {
        bead.position.copy(home).addScaledVector(scatterVectors[index], burst);
        bead.rotation.x += dt * (index % 2 ? 1 : -1) * burst * 1.7;
        bead.rotation.y += dt * (index % 3 ? 1 : -1) * burst * 1.3;
      });
    }
    renderer.render(scene,camera);
  }
  requestAnimationFrame(animate);
}
