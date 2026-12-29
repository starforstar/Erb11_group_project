import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* =========================================================
   DOM & RENDERER
   ========================================================= */
const container = document.getElementById('canvas-container');
const animLabel = document.getElementById('anim-label');

const clock = new THREE.Clock();

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xf6e3d6, 0.03);

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 3.2;
controls.maxDistance = 13.0;
controls.maxPolarAngle = Math.PI * 0.55;

/* =========================================================
   RESIZE / CAMERA FIT
   ========================================================= */
function fitRenderer() {
  const w = container.clientWidth || 1;
  const h = container.clientHeight || 1;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
}

function defaultCamDistance() {
  const w = container.clientWidth || 1;
  const h = container.clientHeight || 1;
  return (w / h) < 0.85 ? 8.8 : 6.9;
}

function snapCameraFront() {
  camera.position.set(0, 1.48, defaultCamDistance());
  controls.target.set(0, 1.32, 0);
  controls.update();
}

fitRenderer();
snapCameraFront();

if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(fitRenderer).observe(container);
}
window.addEventListener('resize', fitRenderer);

/* =========================================================
   LIGHTING
   ========================================================= */
const hemiLight = new THREE.HemisphereLight(0xfffaf4, 0xd8b5a2, 1.18);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff5ea, 1.55);
keyLight.position.set(3.5, 6.0, 4.8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 20;
const d = 3.8;
keyLight.shadow.camera.left = -d;
keyLight.shadow.camera.right = d;
keyLight.shadow.camera.top = d;
keyLight.shadow.camera.bottom = -d;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xffe4c8, 0.95);
rimLight.position.set(-3.8, 4.2, -4.2);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight(0xfce9e2, 0.58);
fillLight.position.set(-3.5, 1.6, 3.8);
scene.add(fillLight);

/* =========================================================
   MATERIALS
   ========================================================= */
const skinMat = new THREE.MeshPhysicalMaterial({
  color: 0xfad7c3,
  roughness: 0.40,
  metalness: 0.0,
  clearcoat: 0.15,
  clearcoatRoughness: 0.42,
  sheen: 0.25,
  sheenColor: new THREE.Color(0xffb5a7)
});

const blushMat = new THREE.MeshPhysicalMaterial({
  color: 0xf39b8e,
  roughness: 0.55,
  transparent: true,
  opacity: 0.44
});

const lipMat = new THREE.MeshPhysicalMaterial({
  color: 0xe67c73,
  roughness: 0.30,
  clearcoat: 0.35,
  clearcoatRoughness: 0.25
});

const hairMat = new THREE.MeshPhysicalMaterial({
  color: 0xf4cf6b,
  roughness: 0.34,
  metalness: 0.03,
  clearcoat: 0.26,
  clearcoatRoughness: 0.30,
  sheen: 0.35,
  sheenColor: new THREE.Color(0xfff1b8)
});

const velvetRedMat = new THREE.MeshPhysicalMaterial({
  color: 0xc61d2b,
  roughness: 0.68,
  metalness: 0.02,
  sheen: 0.85,
  sheenRoughness: 0.55,
  sheenColor: new THREE.Color(0xff6b7a)
});

const furWhiteMat = new THREE.MeshStandardMaterial({
  color: 0xfcfaf7,
  roughness: 0.88,
  metalness: 0.0
});

const yellowCollarMat = new THREE.MeshPhysicalMaterial({
  color: 0xf2b830,
  roughness: 0.36,
  clearcoat: 0.25
});

const blackBeltMat = new THREE.MeshPhysicalMaterial({
  color: 0x1e1d20,
  roughness: 0.35,
  clearcoat: 0.3
});

const goldMat = new THREE.MeshStandardMaterial({
  color: 0xf3c349,
  roughness: 0.25,
  metalness: 0.85
});

const shoeRedMat = new THREE.MeshPhysicalMaterial({
  color: 0xc81c28,
  roughness: 0.18,
  clearcoat: 0.85,
  clearcoatRoughness: 0.12
});

function createStripeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const stripes = 8;
  const h = canvas.height / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#c81d2b' : '#faf7f2';
    ctx.fillRect(0, i * h, canvas.width, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1.5);
  return tex;
}

const stockingMat = new THREE.MeshStandardMaterial({
  map: createStripeTexture(),
  roughness: 0.65
});

/* =========================================================
   CHARACTER ROOT
   ========================================================= */
const dollGroup = new THREE.Group();
scene.add(dollGroup);

// Snow base
const baseGeo = new THREE.CylinderGeometry(1.16, 1.22, 0.14, 64);
const baseMat = new THREE.MeshStandardMaterial({ color: 0xfaf8f5, roughness: 0.82 });
const baseMesh = new THREE.Mesh(baseGeo, baseMat);
baseMesh.position.y = 0.07;
baseMesh.receiveShadow = true;
baseMesh.castShadow = true;
dollGroup.add(baseMesh);

const snowTopGeo = new THREE.SphereGeometry(1.16, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.5);
snowTopGeo.scale(1, 0.06, 1);
const snowTop = new THREE.Mesh(snowTopGeo, baseMat);
snowTop.position.y = 0.14;
snowTop.receiveShadow = true;
dollGroup.add(snowTop);

const characterRoot = new THREE.Group();
dollGroup.add(characterRoot);

/* ---------- Legs & Shoes ---------- */
function createLeg(isLeft) {
  const side = isLeft ? 1 : -1;
  const legGroup = new THREE.Group();
  legGroup.position.set(side * 0.25, 0.14, isLeft ? 0.05 : -0.04);

  const shoeGroup = new THREE.Group();

  const shoeBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.16, 16, 24), shoeRedMat);
  shoeBody.rotation.x = Math.PI / 2;
  shoeBody.scale.set(1.05, 1.05, 0.72);
  shoeBody.position.set(0, 0.105, 0.06);
  shoeBody.castShadow = true;
  shoeGroup.add(shoeBody);

  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.02, 12, 24, Math.PI), shoeRedMat);
  strap.position.set(0, 0.14, 0.03);
  shoeGroup.add(strap);

  const buckle = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), goldMat);
  buckle.position.set(side * 0.13, 0.14, 0.03);
  shoeGroup.add(buckle);

  legGroup.add(shoeGroup);

  const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.096, 0.62, 28), stockingMat);
  calf.position.set(0, 0.46, 0);
  calf.castShadow = true;
  legGroup.add(calf);

  return legGroup;
}

const leftLeg = createLeg(true);
const rightLeg = createLeg(false);
characterRoot.add(leftLeg);
characterRoot.add(rightLeg);

/* ---------- Body & Dress ---------- */
const baseBodyY = 0.74;
const bodyGroup = new THREE.Group();
bodyGroup.position.y = baseBodyY;
characterRoot.add(bodyGroup);

const skirtPoints = [
  new THREE.Vector2(0.0, 0.0),
  new THREE.Vector2(0.70, 0.0),
  new THREE.Vector2(0.66, 0.16),
  new THREE.Vector2(0.50, 0.44),
  new THREE.Vector2(0.35, 0.68),
  new THREE.Vector2(0.31, 0.96),
  new THREE.Vector2(0.17, 1.06),
  new THREE.Vector2(0.0, 1.06)
];
const skirtGeo = new THREE.LatheGeometry(skirtPoints, 48);
const dressMesh = new THREE.Mesh(skirtGeo, velvetRedMat);
dressMesh.castShadow = true;
dressMesh.receiveShadow = true;
bodyGroup.add(dressMesh);

const hemTrimGroup = new THREE.Group();
const hemCount = 36;
for (let i = 0; i < hemCount; i++) {
  const angle = (i / hemCount) * Math.PI * 2;
  const puff = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 16), furWhiteMat);
  puff.position.set(Math.cos(angle) * 0.69, 0.03, Math.sin(angle) * 0.69);
  puff.scale.set(1.1, 0.9, 1.1);
  puff.castShadow = true;
  hemTrimGroup.add(puff);
}
bodyGroup.add(hemTrimGroup);

const beltMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.378, 0.11, 40), blackBeltMat);
beltMesh.position.y = 0.60;
beltMesh.castShadow = true;
bodyGroup.add(beltMesh);

const buckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.05), goldMat);
buckleFrame.position.set(0, 0.60, 0.358);
bodyGroup.add(buckleFrame);

const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.08, 0.055), blackBeltMat);
buckleInner.position.set(0, 0.60, 0.362);
bodyGroup.add(buckleInner);

[0.74, 0.86, 0.97].forEach((by, idx) => {
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 16), furWhiteMat);
  btn.position.set(0, by, 0.335 - idx * 0.015);
  bodyGroup.add(btn);
});

const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.168, 0.24, 32), skinMat);
neckMesh.position.y = 1.12;
neckMesh.castShadow = true;
bodyGroup.add(neckMesh);

const yellowCollarGeo = new THREE.TorusGeometry(0.20, 0.044, 20, 40);
yellowCollarGeo.rotateX(Math.PI / 2);
yellowCollarGeo.scale(1.05, 0.85, 1.0);
const yellowCollarMesh = new THREE.Mesh(yellowCollarGeo, yellowCollarMat);
yellowCollarMesh.position.set(0, 1.06, 0.0);
yellowCollarMesh.castShadow = true;
bodyGroup.add(yellowCollarMesh);

/* ---------- Hands ---------- */
function createDetailedHand(isLeftSide) {
  const dir = isLeftSide ? 1 : -1;
  const handGroup = new THREE.Group();

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.07, 16), skinMat);
  wrist.position.set(0, -0.02, 0);
  wrist.castShadow = true;
  handGroup.add(wrist);

  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.086, 20, 20), skinMat);
  palm.scale.set(0.95, 1.12, 0.68);
  palm.position.set(0, -0.095, 0.01);
  palm.castShadow = true;
  handGroup.add(palm);

  const thumbGroup = new THREE.Group();
  thumbGroup.position.set(-dir * 0.068, -0.075, 0.032);
  thumbGroup.rotation.set(0.25, 0, -dir * 0.62);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.048, 8, 12), skinMat);
  thumb.position.y = -0.025;
  thumb.castShadow = true;
  thumbGroup.add(thumb);
  handGroup.add(thumbGroup);

  const fingerSpecs = [
    { x: -dir * 0.046, y: -0.155, len: 0.046, spread: -dir * 0.14 },
    { x: -dir * 0.016, y: -0.165, len: 0.054, spread: -dir * 0.04 },
    { x:  dir * 0.016, y: -0.162, len: 0.050, spread:  dir * 0.05 },
    { x:  dir * 0.044, y: -0.150, len: 0.040, spread:  dir * 0.15 }
  ];

  fingerSpecs.forEach((f) => {
    const fHolder = new THREE.Group();
    fHolder.position.set(f.x, f.y, 0.016);
    fHolder.rotation.set(-0.18, 0, f.spread);
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, f.len, 8, 12), skinMat);
    finger.position.y = -f.len * 0.45;
    finger.castShadow = true;
    fHolder.add(finger);
    handGroup.add(fHolder);
  });

  return handGroup;
}

/* ---------- Right Arm ---------- */
const rightArmGroup = new THREE.Group();
rightArmGroup.position.set(-0.35, 0.96, 0.03);
rightArmGroup.rotation.set(0.06, 0.18, -0.32);
bodyGroup.add(rightArmGroup);

const rightSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.44, 24), velvetRedMat);
rightSleeve.position.y = -0.22;
rightSleeve.castShadow = true;
rightArmGroup.add(rightSleeve);

const rightCuff = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.04, 16, 28), furWhiteMat);
rightCuff.rotation.x = Math.PI / 2;
rightCuff.position.y = -0.44;
rightCuff.castShadow = true;
rightArmGroup.add(rightCuff);

const rightHand = createDetailedHand(false);
rightHand.position.set(0, -0.46, 0.01);
rightHand.rotation.set(0.0, 0.35, 0.08);
rightArmGroup.add(rightHand);

/* ---------- Left Arm + Gift ---------- */
const leftArmGroup = new THREE.Group();
leftArmGroup.position.set(0.35, 0.96, 0.04);
leftArmGroup.rotation.set(-0.35, 0.12, 0.36);
bodyGroup.add(leftArmGroup);

const leftUpperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.28, 24), velvetRedMat);
leftUpperSleeve.position.y = -0.14;
leftUpperSleeve.castShadow = true;
leftArmGroup.add(leftUpperSleeve);

const leftForearmGroup = new THREE.Group();
leftForearmGroup.position.set(0, -0.27, 0);
leftForearmGroup.rotation.set(-0.82, -0.15, -0.15);
leftArmGroup.add(leftForearmGroup);

const leftForeSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.118, 0.24, 24), velvetRedMat);
leftForeSleeve.position.y = -0.12;
leftForeSleeve.castShadow = true;
leftForearmGroup.add(leftForeSleeve);

const leftCuff = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.038, 16, 28), furWhiteMat);
leftCuff.rotation.x = Math.PI / 2;
leftCuff.position.y = -0.24;
leftForearmGroup.add(leftCuff);

const leftHand = createDetailedHand(true);
leftHand.position.set(0, -0.26, 0.015);
leftHand.rotation.set(0.45, -0.25, 0.0);
leftForearmGroup.add(leftHand);

const giftGroup = new THREE.Group();
giftGroup.position.set(0.01, -0.44, 0.07);
giftGroup.rotation.set(0.65, 0.22, -0.10);
leftForearmGroup.add(giftGroup);

const boxMat = new THREE.MeshPhysicalMaterial({
  color: 0xc91a28,
  roughness: 0.28,
  clearcoat: 0.45
});
const giftBox = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.21, 0.23), boxMat);
giftBox.castShadow = true;
giftGroup.add(giftBox);

const giftLid = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.042, 0.245), boxMat);
giftLid.position.y = 0.09;
giftLid.castShadow = true;
giftGroup.add(giftLid);

const ribbon1 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 0.035), goldMat);
giftGroup.add(ribbon1);
const ribbon2 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.25), goldMat);
giftGroup.add(ribbon2);

const bowLoop1 = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.013, 10, 20), goldMat);
bowLoop1.position.set(-0.038, 0.138, 0);
bowLoop1.rotation.y = 0.3;
giftGroup.add(bowLoop1);

const bowLoop2 = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.013, 10, 20), goldMat);
bowLoop2.position.set(0.038, 0.138, 0);
bowLoop2.rotation.y = -0.3;
giftGroup.add(bowLoop2);

/* ---------- Head ---------- */
const baseHeadY = 1.94;
const headPivot = new THREE.Group();
headPivot.position.set(0, baseHeadY, 0.02);
characterRoot.add(headPivot);

const headGeo = new THREE.SphereGeometry(0.68, 64, 64);
const posAttr = headGeo.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
  let x = posAttr.getX(i);
  let y = posAttr.getY(i);
  let z = posAttr.getZ(i);

  if (y < 0.05 && y > -0.48) {
    const cheekFactor = Math.sin(((0.05 - y) / 0.53) * Math.PI);
    x *= 1.0 + 0.085 * cheekFactor;
    if (z > 0) z *= 1.0 + 0.05 * cheekFactor;
  }
  if (z > 0.35 && y > -0.25 && y < 0.28) {
    z = 0.35 + (z - 0.35) * 0.86;
  }
  posAttr.setXYZ(i, x, y, z);
}
headGeo.computeVertexNormals();

const headMesh = new THREE.Mesh(headGeo, skinMat);
headMesh.castShadow = true;
headMesh.receiveShadow = true;
headPivot.add(headMesh);

const earGeo = new THREE.SphereGeometry(0.11, 24, 24);
earGeo.scale(0.55, 1.0, 0.75);
const leftEar = new THREE.Mesh(earGeo, skinMat);
leftEar.position.set(0.66, -0.05, -0.02);
headPivot.add(leftEar);

const rightEar = new THREE.Mesh(earGeo, skinMat);
rightEar.position.set(-0.66, -0.05, -0.02);
headPivot.add(rightEar);

const noseMesh = new THREE.Mesh(new THREE.SphereGeometry(0.048, 24, 24), skinMat);
noseMesh.scale.set(1.15, 0.85, 0.95);
noseMesh.position.set(0, -0.09, 0.655);
headPivot.add(noseMesh);

const leftBlush = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 24), blushMat);
leftBlush.scale.set(1.2, 0.8, 0.35);
leftBlush.position.set(0.35, -0.14, 0.55);
leftBlush.rotation.y = 0.45;
headPivot.add(leftBlush);

const rightBlush = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 24), blushMat);
rightBlush.scale.set(1.2, 0.8, 0.35);
rightBlush.position.set(-0.35, -0.14, 0.55);
rightBlush.rotation.y = -0.45;
headPivot.add(rightBlush);

/* ---------- Mouth ---------- */
const MOUTH_BASE_Y = -0.235;
const mouthGroup = new THREE.Group();
mouthGroup.position.set(0, MOUTH_BASE_Y, 0.625);
headPivot.add(mouthGroup);

const upperLipCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.125, -0.018, -0.028),
  new THREE.Vector3(-0.072,  0.008, -0.005),
  new THREE.Vector3(-0.036,  0.026,  0.012),
  new THREE.Vector3( 0.000,  0.013,  0.014),
  new THREE.Vector3( 0.036,  0.026,  0.012),
  new THREE.Vector3( 0.072,  0.008, -0.005),
  new THREE.Vector3( 0.125, -0.018, -0.028)
]);

const upperLipGeo = new THREE.TubeGeometry(upperLipCurve, 40, 0.022, 16, false);
const uPos = upperLipGeo.attributes.position;
for (let i = 0; i < uPos.count; i++) {
  const vx = uPos.getX(i);
  const taper = Math.max(0.28, 1.0 - Math.pow(Math.abs(vx) / 0.135, 2.2));
  const center = upperLipCurve.getPointAt(Math.min(1, Math.max(0, (vx + 0.125) / 0.25)));
  uPos.setXYZ(
    i,
    center.x + (vx - center.x) * taper,
    center.y + (uPos.getY(i) - center.y) * (0.65 + 0.45 * taper),
    center.z + (uPos.getZ(i) - center.z) * (0.7 + 0.4 * taper)
  );
}
upperLipGeo.computeVertexNormals();
const upperLipMesh = new THREE.Mesh(upperLipGeo, lipMat);
mouthGroup.add(upperLipMesh);

const lipLineCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.115, -0.020, -0.024),
  new THREE.Vector3(-0.045, -0.004,  0.006),
  new THREE.Vector3( 0.000, -0.009,  0.009),
  new THREE.Vector3( 0.045, -0.004,  0.006),
  new THREE.Vector3( 0.115, -0.020, -0.024)
]);
const lipLineMat = new THREE.MeshStandardMaterial({ color: 0x9e3d38, roughness: 0.5 });
const lipLineMesh = new THREE.Mesh(new THREE.TubeGeometry(lipLineCurve, 32, 0.005, 8, false), lipLineMat);
mouthGroup.add(lipLineMesh);

const lowerLipMesh = new THREE.Mesh(new THREE.SphereGeometry(0.068, 28, 24), lipMat);
lowerLipMesh.scale.set(1.38, 0.48, 0.65);
lowerLipMesh.position.set(0, -0.028, -0.004);
mouthGroup.add(lowerLipMesh);

/* ---------- Eyes ---------- */
const browRefs = [];
const eyeTrackingPivots = [];
const eyeSockets = [];

function createMollyEye(isLeft) {
  const side = isLeft ? 1 : -1;
  const eyeSocket = new THREE.Group();
  eyeSocket.position.set(side * 0.275, 0.035, 0.545);
  eyeSocket.rotation.y = side * 0.30;
  eyeSocket.rotation.x = -0.03;

  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08
  });
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.155, 32, 32), scleraMat);
  sclera.scale.set(1.06, 0.96, 0.52);
  eyeSocket.add(sclera);

  const irisPivot = new THREE.Group();
  irisPivot.position.set(0, 0, 0.068);
  eyeSocket.add(irisPivot);
  eyeTrackingPivots.push(irisPivot);

  const irisOuterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b5d69,
    roughness: 0.15,
    clearcoat: 0.8
  });
  const irisOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.022, 32), irisOuterMat);
  irisOuter.rotation.x = Math.PI / 2;
  irisPivot.add(irisOuter);

  const irisInnerMat = new THREE.MeshPhysicalMaterial({
    color: 0x16a8b2,
    roughness: 0.18,
    emissive: 0x07434a,
    emissiveIntensity: 0.35,
    clearcoat: 0.85
  });
  const irisInner = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.025, 32), irisInnerMat);
  irisInner.rotation.x = Math.PI / 2;
  irisPivot.add(irisInner);

  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0d1518 });
  const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.028, 28), pupilMat);
  pupil.rotation.x = Math.PI / 2;
  irisPivot.add(pupil);

  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bigCatch = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 16), catchlightMat);
  bigCatch.scale.set(1, 1, 0.4);
  bigCatch.position.set(-0.036, 0.036, 0.015);
  irisPivot.add(bigCatch);

  const smallCatch = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 12), catchlightMat);
  smallCatch.scale.set(1, 1, 0.4);
  smallCatch.position.set(0.038, -0.028, 0.015);
  irisPivot.add(smallCatch);

  const lashMat = new THREE.MeshStandardMaterial({ color: 0x231815, roughness: 0.4 });
  const upperRimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.155, -0.01, 0.025),
    new THREE.Vector3(-side * 0.09,   0.115, 0.068),
    new THREE.Vector3( 0,             0.145, 0.078),
    new THREE.Vector3( side * 0.09,   0.115, 0.068),
    new THREE.Vector3( side * 0.155, -0.01, 0.025)
  ]);
  const upperRim = new THREE.Mesh(new THREE.TubeGeometry(upperRimCurve, 28, 0.013, 10, false), lashMat);
  eyeSocket.add(upperRim);

  [0.42, 0.18, -0.06].forEach((ang, idx) => {
    const lash = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.052, 6, 10), lashMat);
    const lx = side * (0.115 + idx * 0.024);
    const ly = 0.11 - idx * 0.035;
    lash.position.set(lx, ly, 0.052);
    lash.rotation.z = -side * (0.45 + idx * 0.25);
    eyeSocket.add(lash);
  });

  [0, 1].forEach((idx) => {
    const lowLash = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.032, 6, 8), lashMat);
    lowLash.position.set(side * (0.12 - idx * 0.03), -0.095 - idx * 0.022, 0.048);
    lowLash.rotation.z = side * (0.55 + idx * 0.22);
    eyeSocket.add(lowLash);
  });

  const browCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.11, 0.19, 0.05),
    new THREE.Vector3(0, 0.225, 0.065),
    new THREE.Vector3(side * 0.11, 0.185, 0.045)
  ]);
  const browMat = new THREE.MeshStandardMaterial({ color: 0xb88928, roughness: 0.5 });
  const brow = new THREE.Mesh(new THREE.TubeGeometry(browCurve, 18, 0.009, 8, false), browMat);
  eyeSocket.add(brow);
  browRefs.push(brow);

  eyeSockets.push(eyeSocket);
  return eyeSocket;
}

const leftEyeSocket = createMollyEye(true);
const rightEyeSocket = createMollyEye(false);
headPivot.add(leftEyeSocket);
headPivot.add(rightEyeSocket);

/* ---------- Hair ---------- */
const hairGroup = new THREE.Group();
headPivot.add(hairGroup);

function buildMollyBobHair() {
  const radialSegs = 72;
  const heightSegs = 36;
  const positions = [];
  const indices = [];

  function getHairPoint(theta, v, isInner) {
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const backFactor = (1 - cosT) * 0.5;
    const sideFactor = Math.abs(sinT);

    let yBottom;
    if (cosT > 0.52) {
      const bangProgress = (cosT - 0.52) / 0.48;
      const notch = Math.exp(-Math.pow(sinT * 5.5, 2)) * 0.045;
      yBottom = THREE.MathUtils.lerp(-0.18, 0.235 + notch, Math.pow(bangProgress, 0.72));
    } else {
      const sideToBack = (0.52 - cosT) / 1.52;
      yBottom = THREE.MathUtils.lerp(-0.18, -0.87, Math.pow(sideToBack, 0.85));
    }

    const yTop = 0.74;
    const y = THREE.MathUtils.lerp(yTop, yBottom, v);

    const normalizedY = Math.max(-1, Math.min(1, y / 0.72));
    const headProfileR = Math.sqrt(Math.max(0.02, 1 - normalizedY * normalizedY)) * 0.68;

    const baseThickness = isInner ? 0.008 : (0.068 + 0.032 * backFactor);
    const flareZone = Math.max(0, (v - 0.68) / 0.32);
    const flareAmount = Math.pow(flareZone, 1.8) * (0.14 * sideFactor + 0.09 * backFactor);

    const minCurtainR = isInner ? 0.42 : 0.51;
    const rawR = Math.max(headProfileR + baseThickness, v > 0.55 ? minCurtainR : 0) + flareAmount;

    const rx = rawR * (1.03 + 0.04 * sideFactor);
    const rz = rawR * (1.01 + 0.03 * backFactor);

    return new THREE.Vector3(sinT * rx, y, cosT * rz);
  }

  const cols = radialSegs + 1;
  const rows = heightSegs + 1;
  const gridCount = cols * rows;

  for (let shell = 0; shell < 2; shell++) {
    const isInner = shell === 1;
    for (let r = 0; r < rows; r++) {
      const v = r / heightSegs;
      for (let c = 0; c < cols; c++) {
        const theta = (c / radialSegs) * Math.PI * 2;
        const p = getHairPoint(theta, v, isInner);
        positions.push(p.x, p.y, p.z);
      }
    }
  }

  for (let r = 0; r < heightSegs; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  for (let r = 0; r < heightSegs; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = gridCount + r * cols + c;
      const b = a + 1;
      const d = gridCount + (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const lastRow = heightSegs;
  for (let c = 0; c < radialSegs; c++) {
    const outA = lastRow * cols + c;
    const outB = outA + 1;
    const inA = gridCount + lastRow * cols + c;
    const inB = inA + 1;
    indices.push(outA, inA, outB);
    indices.push(outB, inA, inB);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const bobHairMesh = new THREE.Mesh(buildMollyBobHair(), hairMat);
bobHairMesh.castShadow = true;
bobHairMesh.receiveShadow = true;
hairGroup.add(bobHairMesh);

/* ---------- Santa Hat ---------- */
const hatGroup = new THREE.Group();
hatGroup.position.set(-0.14, 0.56, -0.04);
hatGroup.rotation.set(-0.12, 0.08, 0.34);
headPivot.add(hatGroup);

const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.095, 20, 44), furWhiteMat);
hatBrim.rotation.x = Math.PI / 2;
hatBrim.scale.set(1.04, 1.08, 0.95);
hatBrim.castShadow = true;
hatGroup.add(hatBrim);

const hatSpine = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.0, 0.02, 0.0),
  new THREE.Vector3(-0.04, 0.28, -0.02),
  new THREE.Vector3(-0.18, 0.52, -0.06),
  new THREE.Vector3(-0.42, 0.58, -0.08),
  new THREE.Vector3(-0.58, 0.42, -0.06)
]);

const hatConeGeo = new THREE.TubeGeometry(hatSpine, 36, 0.39, 32, false);
const hPos = hatConeGeo.attributes.position;
for (let i = 0; i < hPos.count; i++) {
  const vx = hPos.getX(i);
  const vy = hPos.getY(i);
  const vz = hPos.getZ(i);
  let bestT = 0;
  let bestDist = Infinity;
  for (let s = 0; s <= 40; s++) {
    const t = s / 40;
    const pt = hatSpine.getPointAt(t);
    const dist = (vx - pt.x) ** 2 + (vy - pt.y) ** 2 + (vz - pt.z) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      bestT = t;
    }
  }
  const center = hatSpine.getPointAt(bestT);
  const taper = Math.max(0.08, 1.0 - Math.pow(bestT, 0.92));
  hPos.setXYZ(
    i,
    center.x + (vx - center.x) * taper,
    center.y + (vy - center.y) * taper,
    center.z + (vz - center.z) * taper
  );
}
hatConeGeo.computeVertexNormals();
const hatConeMesh = new THREE.Mesh(hatConeGeo, velvetRedMat);
hatConeMesh.castShadow = true;
hatGroup.add(hatConeMesh);

const pomPom = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 24), furWhiteMat);
pomPom.position.set(-0.60, 0.39, -0.06);
pomPom.castShadow = true;
hatGroup.add(pomPom);

/* =========================================================
   SNOW
   ========================================================= */
const snowCount = 75;
const snowGeo = new THREE.BufferGeometry();
const snowPositions = new Float32Array(snowCount * 3);
const snowSpeeds = [];
for (let i = 0; i < snowCount; i++) {
  snowPositions[i * 3] = (Math.random() - 0.5) * 9.5;
  snowPositions[i * 3 + 1] = Math.random() * 6.0;
  snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 7.5 - 1.0;
  snowSpeeds.push(0.004 + Math.random() * 0.007);
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
const snowMat = new THREE.PointsMaterial({
  color: 0xffffff,
  size: 0.065,
  transparent: true,
  opacity: 0.8
});
const snowParticles = new THREE.Points(snowGeo, snowMat);
scene.add(snowParticles);

/* =========================================================
   PARTICLE SYSTEM (sparkles, hearts, tears, confetti, zzz)
   ========================================================= */
const particles = [];
const OCTA_GEO = new THREE.OctahedronGeometry(0.055, 0);
const SMALL_SPHERE_GEO = new THREE.SphereGeometry(0.032, 10, 10);
const SMALL_BOX_GEO = new THREE.BoxGeometry(0.045, 0.045, 0.045);

let heartGeoCache = null;
function getHeartGeo() {
  if (heartGeoCache) return heartGeoCache;
  const s = new THREE.Shape();
  s.moveTo(0, 0.35);
  s.bezierCurveTo(0, 0.55, -0.45, 0.75, -0.55, 0.45);
  s.bezierCurveTo(-0.65, 0.15, -0.30, -0.10, 0, -0.45);
  s.bezierCurveTo(0.30, -0.10, 0.65, 0.15, 0.55, 0.45);
  s.bezierCurveTo(0.45, 0.75, 0, 0.55, 0, 0.35);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false });
  geo.center();
  geo.scale(0.13, 0.13, 0.13);
  heartGeoCache = geo;
  return geo;
}

function addParticle({ geo, color, pos, vel, gravity = 0, spin = 0, life = 1, decay = 0.02, scale = 1 }) {
  if (particles.length > 240) return;
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(pos);
  mesh.scale.setScalar(scale);
  scene.add(mesh);
  particles.push({ mesh, mat, vel, gravity, spin, life, decay });
}

const rand = (a, b) => a + Math.random() * (b - a);

function spawnParticle(kind) {
  switch (kind) {
    case 'heart':
      addParticle({
        geo: getHeartGeo(),
        color: 0xff6b8a,
        pos: new THREE.Vector3(rand(-0.55, 0.55), rand(1.85, 2.65), rand(0.25, 0.7)),
        vel: new THREE.Vector3(rand(-0.004, 0.004), rand(0.008, 0.018), 0),
        spin: rand(0.02, 0.06),
        life: 1,
        decay: 0.014
      });
      break;

    case 'tear': {
      const side = Math.random() < 0.5 ? 1 : -1;
      addParticle({
        geo: SMALL_SPHERE_GEO,
        color: 0x8ad6f2,
        pos: new THREE.Vector3(side * 0.28 + rand(-0.04, 0.04), rand(1.92, 2.02), 0.58),
        vel: new THREE.Vector3(0, -0.018, 0),
        gravity: 0.0016,
        life: 1,
        decay: 0.012,
        scale: 1.0
      });
      break;
    }

    case 'sparkle':
      addParticle({
        geo: OCTA_GEO,
        color: [0xffd54f, 0xffffff, 0xff8a80][Math.floor(Math.random() * 3)],
        pos: new THREE.Vector3(rand(-0.85, 0.85), rand(1.35, 2.7), rand(-0.2, 0.6)),
        vel: new THREE.Vector3(rand(-0.006, 0.006), rand(0.004, 0.012), 0),
        spin: rand(0.05, 0.12),
        life: 1,
        decay: 0.02
      });
      break;

    case 'confetti':
      addParticle({
        geo: SMALL_BOX_GEO,
        color: [0xffd54f, 0xff8a80, 0x4dd0e1, 0xffffff][Math.floor(Math.random() * 4)],
        pos: new THREE.Vector3(rand(-1.0, 1.0), rand(2.75, 3.05), rand(-0.4, 0.6)),
        vel: new THREE.Vector3(rand(-0.01, 0.01), rand(-0.012, 0.004), 0),
        gravity: 0.0012,
        spin: rand(0.06, 0.14),
        life: 1,
        decay: 0.012
      });
      break;

    case 'zzz':
      addParticle({
        geo: SMALL_SPHERE_GEO,
        color: 0xffffff,
        pos: new THREE.Vector3(0.42, 2.48, 0.2),
        vel: new THREE.Vector3(rand(0.002, 0.006), rand(0.01, 0.018), 0),
        life: 1,
        decay: 0.01,
        scale: 1.15
      });
      break;
  }
}

function spawnSparkleBurst() {
  const colors = [0xffd54f, 0xff8a80, 0xffffff, 0x4dd0e1];
  for (let i = 0; i < 22; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.02 + Math.random() * 0.035;
    addParticle({
      geo: OCTA_GEO,
      color: colors[i % colors.length],
      pos: new THREE.Vector3(
        (Math.random() - 0.5) * 0.9,
        1.3 + (Math.random() - 0.5) * 1.1,
        0.3 + Math.random() * 0.6
      ),
      vel: new THREE.Vector3(
        Math.cos(angle) * speed,
        0.025 + Math.random() * 0.04,
        Math.sin(angle) * speed
      ),
      spin: 0.1,
      life: 1,
      decay: 0.022
    });
  }
}

/* =========================================================
   MOOD SYSTEM
   ========================================================= */
const MOOD_LABELS = {
  neutral:   'Ready · Click Molly or pick a mood below',
  happy:     'Feeling happy 😊 — what a lovely day!',
  sad:       'Feeling a little sad 😢 — I could use a hug.',
  tired:     'So sleepy 😴 — just resting my eyes…',
  excited:   'So excited 🤩 — this is going to be fun!',
  calm:      'Feeling calm 😌 — breathing slowly with you.',
  loved:     'Feeling loved 🥰 — sending hearts your way.',
  playful:   'Feeling playful 😜 — bet you can’t catch me!',
  surprised: 'Oh! 😲 — that surprised me!'
};

const MOODS = {
  neutral: {
    headPitch: 0.00, headRoll: 0.00, eyeOpen: 1.00, eyeWide: 1.00, brow: 0.000,
    mouthW: 1.00, mouthH: 1.00, mouthY: 0.000, blush: 0.44,
    armRZ: -0.32, armRX: 0.06, armLZ: 0.00, bounce: 1.0,
    particle: null, particleRate: 0
  },
  happy: {
    headPitch: 0.03, headRoll: 0.05, eyeOpen: 0.90, eyeWide: 1.05, brow: 0.022,
    mouthW: 1.14, mouthH: 0.95, mouthY: 0.006, blush: 0.56,
    armRZ: -0.52, armRX: 0.02, armLZ: -0.04, bounce: 1.7,
    particle: 'sparkle', particleRate: 0.05
  },
  sad: {
    headPitch: 0.17, headRoll: -0.04, eyeOpen: 0.62, eyeWide: 0.98, brow: -0.026,
    mouthW: 0.86, mouthH: 1.18, mouthY: -0.012, blush: 0.30,
    armRZ: -0.18, armRX: 0.12, armLZ: 0.04, bounce: 0.5,
    particle: 'tear', particleRate: 0.05
  },
  tired: {
    headPitch: 0.20, headRoll: 0.10, eyeOpen: 0.14, eyeWide: 1.00, brow: -0.012,
    mouthW: 0.95, mouthH: 1.05, mouthY: -0.004, blush: 0.35,
    armRZ: -0.22, armRX: 0.10, armLZ: 0.02, bounce: 0.35,
    particle: 'zzz', particleRate: 0.035
  },
  excited: {
    headPitch: -0.06, headRoll: 0.00, eyeOpen: 1.15, eyeWide: 1.12, brow: 0.038,
    mouthW: 1.20, mouthH: 1.00, mouthY: 0.006, blush: 0.60,
    armRZ: -0.78, armRX: -0.10, armLZ: -0.08, bounce: 2.4,
    particle: 'confetti', particleRate: 0.10
  },
  calm: {
    headPitch: 0.02, headRoll: 0.02, eyeOpen: 0.75, eyeWide: 1.00, brow: 0.000,
    mouthW: 1.00, mouthH: 1.00, mouthY: 0.000, blush: 0.45,
    armRZ: -0.35, armRX: 0.06, armLZ: 0.00, bounce: 0.7,
    particle: null, particleRate: 0
  },
  loved: {
    headPitch: -0.02, headRoll: 0.08, eyeOpen: 0.85, eyeWide: 1.05, brow: 0.020,
    mouthW: 1.12, mouthH: 1.00, mouthY: 0.004, blush: 0.66,
    armRZ: -0.48, armRX: -0.04, armLZ: -0.05, bounce: 1.2,
    particle: 'heart', particleRate: 0.055
  },
  playful: {
    headPitch: 0.00, headRoll: -0.12, eyeOpen: 1.00, eyeWide: 1.05, brow: 0.026,
    mouthW: 1.10, mouthH: 1.05, mouthY: 0.004, blush: 0.50,
    armRZ: -0.70, armRX: -0.05, armLZ: -0.06, bounce: 1.4,
    particle: 'sparkle', particleRate: 0.04
  },
  surprised: {
    headPitch: -0.08, headRoll: 0.00, eyeOpen: 1.20, eyeWide: 1.18, brow: 0.050,
    mouthW: 0.72, mouthH: 1.35, mouthY: -0.004, blush: 0.50,
    armRZ: -0.62, armRX: -0.08, armLZ: -0.06, bounce: 1.0,
    particle: 'sparkle', particleRate: 0.06
  }
};

const MOOD_KEYS = [
  'headPitch', 'headRoll', 'eyeOpen', 'eyeWide', 'brow',
  'mouthW', 'mouthH', 'mouthY', 'blush',
  'armRZ', 'armRX', 'armLZ', 'bounce'
];

let curMood = 'neutral';
const moodState = {};
MOOD_KEYS.forEach(k => { moodState[k] = MOODS.neutral[k]; });

function setLabel(text) {
  animLabel.textContent = text;
}

function setMood(m) {
  if (!MOODS[m]) return;
  curMood = m;

  document.querySelectorAll('.mood-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mood === m);
  });

  if (!activeAction && !dancing) setLabel(MOOD_LABELS[m]);
  spawnParticle('sparkle');
  markActivity();
}

/* =========================================================
   ACTION + IDLE DANCE
   ========================================================= */
let activeAction = null;
let actionStartTime = 0;
let actionDuration = 1.6;
let actionCycleIndex = 0;
const actionOrder = ['wave', 'wink', 'jump', 'spin'];

const ACTION_NAMES = {
  wave: '👋 Friendly Wave!',
  wink: '😉 Cute Cheeky Wink!',
  jump: '🎉 Happy Holiday Jump!',
  spin: '💫 360° Festive Twirl!'
};

function triggerAnimation(type) {
  dancing = false;
  activeAction = type;
  actionStartTime = clock.getElapsedTime();
  actionDuration = type === 'spin' ? 1.5 : (type === 'wave' ? 1.8 : 1.3);
  setLabel(ACTION_NAMES[type] || '✨');
  spawnSparkleBurst();
  markActivity();
}

/* ---------- Idle dance ---------- */
const IDLE_MS = 30000;
let lastActivity = performance.now();
let dancing = false;
let danceStart = 0;

function startDance() {
  dancing = true;
  danceStart = clock.getElapsedTime();
  setLabel('I got bored waiting… dance time! 💃🎄');
}

function stopDance() {
  if (!dancing) return;
  dancing = false;
  if (!activeAction) setLabel(MOOD_LABELS[curMood]);
}

function markActivity() {
  lastActivity = performance.now();
  stopDance();
}

['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(ev => {
  window.addEventListener(ev, markActivity, { passive: true });
});

/* =========================================================
   POINTER / CURSOR TRACKING
   ========================================================= */
const pointer = new THREE.Vector2(0, 0);
const smoothPointer = new THREE.Vector2(0, 0);

window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

window.addEventListener('touchmove', (e) => {
  if (e.touches.length > 0) {
    pointer.x = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.touches[0].clientY / window.innerHeight) * 2 + 1;
  }
}, { passive: true });

/* =========================================================
   CLICK DETECTION ON MOLLY
   ========================================================= */
const raycaster = new THREE.Raycaster();
const clickDownPos = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', (e) => {
  clickDownPos.set(e.clientX, e.clientY);
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const moveDist = Math.hypot(e.clientX - clickDownPos.x, e.clientY - clickDownPos.y);
  if (moveDist > 6) return;

  const rect = renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(characterRoot.children, true);
  if (hits.length > 0) {
    const nextType = actionOrder[actionCycleIndex % actionOrder.length];
    actionCycleIndex++;
    triggerAnimation(nextType);
  }
});

/* =========================================================
   UI BINDINGS
   ========================================================= */
document.querySelectorAll('.mood-btn').forEach(btn => {
  btn.addEventListener('click', () => setMood(btn.dataset.mood));
});

document.querySelectorAll('[data-action]').forEach(btn => {
  btn.addEventListener('click', () => triggerAnimation(btn.dataset.action));
});

let targetCamPos = null;

document.getElementById('btn-front').addEventListener('click', () => {
  targetCamPos = new THREE.Vector3(0, 1.48, defaultCamDistance());
  markActivity();
});

document.getElementById('btn-back').addEventListener('click', () => {
  targetCamPos = new THREE.Vector3(0, 1.48, -defaultCamDistance());
  markActivity();
});

controls.addEventListener('start', () => {
  targetCamPos = null;
  markActivity();
});

/* =========================================================
   MAIN LOOP
   ========================================================= */
let prevT = 0;

function animate() {
  requestAnimationFrame(animate);

  const t = clock.getElapsedTime();
  const dt = Math.min(0.05, Math.max(0.001, t - prevT || 0.016));
  prevT = t;
  const step = dt * 60;

  /* Camera preset */
  if (targetCamPos) {
    camera.position.lerp(targetCamPos, 0.08);
    controls.target.lerp(new THREE.Vector3(0, 1.32, 0), 0.08);
    if (camera.position.distanceTo(targetCamPos) < 0.03) {
      targetCamPos = null;
    }
  }

  /* Smooth pointer */
  smoothPointer.lerp(pointer, 0.09);

  /* Mood smoothing */
  const md = MOODS[curMood] || MOODS.neutral;
  for (const key of MOOD_KEYS) {
    moodState[key] += (md[key] - moodState[key]) * Math.min(1, 0.09 * step);
  }

  /* Idle check */
  if (!dancing && !activeAction && (performance.now() - lastActivity) > IDLE_MS) {
    startDance();
  }

  /* Base transforms */
  let headYaw = smoothPointer.x * 0.42;
  let headPitch = -smoothPointer.y * 0.25 + moodState.headPitch;
  let headRoll = -smoothPointer.x * 0.06 + Math.sin(t * 1.6) * 0.015 + moodState.headRoll;

  let charY = 0;
  let charRotY = 0;
  let armRZ = moodState.armRZ;
  let armRX = moodState.armRX;
  let armLZ = moodState.armLZ;
  let legSwing = 0;
  let winkFactor = 1;

  /* Active action */
  if (activeAction) {
    const elapsed = t - actionStartTime;
    const progress = elapsed / actionDuration;

    if (progress >= 1.0) {
      activeAction = null;
      if (!dancing) setLabel(MOOD_LABELS[curMood]);
    } else {
      const env = Math.sin(progress * Math.PI);

      if (activeAction === 'wave') {
        armRZ = THREE.MathUtils.lerp(moodState.armRZ, -2.35, Math.min(1, env * 1.35));
        armRX = -0.25 * env;
        armRZ += Math.sin(elapsed * 14) * 0.24 * env;
        headRoll += 0.14 * env;
      } else if (activeAction === 'wink') {
        winkFactor = THREE.MathUtils.lerp(1.0, 0.08, Math.min(1, env * 1.6));
        headRoll -= 0.18 * env;
        headPitch -= 0.06 * env;
      } else if (activeAction === 'jump') {
        const bounce = Math.abs(Math.sin(progress * Math.PI * 2));
        charY = bounce * 0.34;
        armRZ = moodState.armRZ - bounce * 0.45;
        headPitch -= bounce * 0.12;
      } else if (activeAction === 'spin') {
        const ease = 0.5 - 0.5 * Math.cos(progress * Math.PI);
        charRotY = ease * Math.PI * 2;
        charY = Math.sin(progress * Math.PI) * 0.16;
        armRZ = moodState.armRZ - Math.sin(progress * Math.PI) * 0.35;
      }
    }
  }

  /* Idle dance */
  if (!activeAction && dancing) {
    const beat = (t - danceStart) * 4.2;

    charY = Math.abs(Math.sin(beat)) * 0.20;
    charRotY = Math.sin(beat * 0.5) * 0.50;
    armRZ = -1.10 + Math.sin(beat) * 0.50;
    armRX = -0.15 + Math.cos(beat) * 0.12;
    armLZ = Math.sin(beat + Math.PI) * 0.12;
    headRoll += Math.sin(beat * 0.5 + 0.6) * 0.14;
    headPitch += -0.03 + Math.sin(beat) * 0.04;
    legSwing = Math.sin(beat) * 0.16;

    if (Math.random() < 0.04 * step) {
      spawnParticle('sparkle');
    }
  }

  /* Apply transforms */
  characterRoot.position.y = charY;
  characterRoot.rotation.y = charRotY;

  bodyGroup.position.y = baseBodyY + Math.sin(t * 2.0) * 0.008 * moodState.bounce;

  rightArmGroup.rotation.z = armRZ;
  rightArmGroup.rotation.x = armRX;

  leftArmGroup.rotation.z = 0.36 + armLZ;

  leftLeg.rotation.x = legSwing;
  rightLeg.rotation.x = -legSwing;

  headPivot.position.y = baseHeadY + Math.sin(t * 2.0) * 0.008 * moodState.bounce;
  headPivot.rotation.set(headPitch, headYaw, headRoll);

  /* Eyes */
  const eyeY = moodState.eyeOpen * moodState.eyeWide;
  leftEyeSocket.scale.set(moodState.eyeWide, eyeY * winkFactor, 1);
  rightEyeSocket.scale.set(moodState.eyeWide, eyeY, 1);

  /* Brows */
  browRefs.forEach(b => { b.position.y = moodState.brow; });

  /* Mouth */
  mouthGroup.scale.set(moodState.mouthW, moodState.mouthH, 1);
  mouthGroup.position.y = MOUTH_BASE_Y + moodState.mouthY;

  /* Blush */
  blushMat.opacity = moodState.blush;

  /* Eyes track cursor */
  eyeTrackingPivots.forEach((iris) => {
    iris.position.x = THREE.MathUtils.clamp(smoothPointer.x * 0.038, -0.042, 0.042);
    iris.position.y = THREE.MathUtils.clamp(smoothPointer.y * 0.032, -0.035, 0.035);
  });

  /* Mood particle emission */
  if (md.particle) {
    if (Math.random() < md.particleRate * step) {
      spawnParticle(md.particle);
    }
  }

  /* Update particles */
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.vel.y -= p.gravity * step;
    p.mesh.position.x += p.vel.x * step;
    p.mesh.position.y += p.vel.y * step;
    p.mesh.position.z += p.vel.z * step;
    p.mesh.rotation.y += p.spin * step;
    p.mesh.rotation.x += p.spin * 0.6 * step;
    p.life -= p.decay * step;
    p.mat.opacity = Math.max(0, p.life);
    p.mesh.scale.setScalar(Math.max(0.01, p.life));

    if (p.life <= 0) {
      scene.remove(p.mesh);
      p.mat.dispose();
      particles.splice(i, 1);
    }
  }

  /* Snow */
  const sArr = snowGeo.attributes.position.array;
  for (let i = 0; i < snowCount; i++) {
    sArr[i * 3 + 1] -= snowSpeeds[i] * step;
    sArr[i * 3] += Math.sin(t + i) * 0.0012 * step;
    if (sArr[i * 3 + 1] < 0.1) {
      sArr[i * 3 + 1] = 6.0;
    }
  }
  snowGeo.attributes.position.needsUpdate = true;

  controls.update();
  renderer.render(scene, camera);
}

animate();