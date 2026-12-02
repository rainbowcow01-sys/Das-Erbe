// =========================================================
// WORLD.JS - 3D-Szene, Shader-Licht, Staub, Haus & Puppe
// =========================================================

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030508);
scene.fog = new THREE.FogExp2(0x05070c, 0.034);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 140);
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- PROZEDURALE PBR-TEXTUREN ---
function makeWoodTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#321c10'; ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 3) {
        ctx.fillStyle = (y % 6 === 0) ? 'rgba(0,0,0,0.3)' : 'rgba(255,190,120,0.06)';
        ctx.fillRect(0, y, 512, 1.5);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    for (let x = 0; x < 512; x += 64) ctx.fillRect(x, 0, 2, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 5);
    return tex;
}

function makeWallpaperTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#191f28'; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 14, 256);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.03)';
    for (let y = 16; y < 256; y += 48) {
        for (let x = 16; x < 256; x += 48) {
            ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
        }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 2);
    return tex;
}

function makeAsphaltTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#101318'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.28)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 40);
    return tex;
}

function makeBoxTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8c5d34'; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#b58456'; ctx.fillRect(0, 114, 256, 28);
    ctx.strokeStyle = '#4a3019'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, 250, 250);
    return new THREE.CanvasTexture(c);
}

const woodTex = makeWoodTex();
const wallTex = makeWallpaperTex();
const asphaltTex = makeAsphaltTex();
const boxTex = makeBoxTex();

const worldGroup = new THREE.Group();
scene.add(worldGroup);

// --- BELEUCHTUNG & TASCHENLAMPEN-HAND MIT VOLUMETRISCHEM KEGEL ---
const hemiLight = new THREE.HemisphereLight(0x334155, 0x090b10, 0.45);
scene.add(hemiLight);

const flashRig = new THREE.Group();
const flashLight = new THREE.SpotLight(0xfffbeb, 2.2, 24, Math.PI / 4.4, 0.65, 1.1);
flashLight.castShadow = true;
flashLight.position.set(0.26, -0.22, -0.35);
flashLight.target.position.set(0.05, -0.1, -5);

// Sichtbare 3D-Taschenlampe & Hand rechts unten
const handMat = new THREE.MeshStandardMaterial({ color: 0x9a7b66, roughness: 0.8 });
const torchMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 });
const torchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.22, 16), torchMat);
torchBody.rotation.x = Math.PI / 2;
torchBody.position.set(0.28, -0.25, -0.42);
const torchHead = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.026, 0.06, 16), torchMat);
torchHead.rotation.x = Math.PI / 2;
torchHead.position.set(0.28, -0.25, -0.54);
const playerHand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), handMat);
playerHand.scale.set(0.9, 0.85, 1.5);
playerHand.position.set(0.29, -0.27, -0.38);

// Volumetrischer Lichtkegel-Nebel
const beamGeo = new THREE.ConeGeometry(1.15, 4.5, 24, 1, true);
beamGeo.translate(0, -2.25, 0);
beamGeo.rotateX(Math.PI / 2);
const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.045,
    side: THREE.DoubleSide,
    depthWrite: false
});
const volumetricBeam = new THREE.Mesh(beamGeo, beamMat);
volumetricBeam.position.set(0.28, -0.25, -0.55);

flashRig.add(flashLight, flashLight.target, torchBody, torchHead, playerHand, volumetricBeam);
camera.add(flashRig);
scene.add(camera);

// Schwebende Staubpartikel im Raum
const dustCount = 160;
const dustGeo = new THREE.BufferGeometry();
const dustPositions = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount * 3; i += 3) {
    dustPositions[i] = (Math.random() - 0.5) * 16;
    dustPositions[i + 1] = 0.3 + Math.random() * 3.0;
    dustPositions[i + 2] = -Math.random() * 18;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: 0xfef3c7, size: 0.035, transparent: true, opacity: 0.45 })
);
worldGroup.add(dustPoints);

// Auto-Scheinwerfer & Cockpit (Kapitel 1)
const headLightL = new THREE.SpotLight(0xfef9c3, 3.8, 60, Math.PI / 4, 0.5, 1);
const headLightR = new THREE.SpotLight(0xfef9c3, 3.8, 60, Math.PI / 4, 0.5, 1);
scene.add(headLightL, headLightL.target, headLightR, headLightR.target);

const carCockpit = new THREE.Group();
const dashMat = new THREE.MeshStandardMaterial({ color: 0x0c0f14, roughness: 0.6, metalness: 0.2 });
const dash = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.44, 0.72), dashMat);
dash.position.set(0, -0.52, -0.75);
const tacho = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
tacho.position.set(-0.36, -0.29, -0.62); tacho.rotation.x = -0.35;
const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 12, 28), dashMat);
steeringWheel.position.set(-0.36, -0.28, -0.50); steeringWheel.rotation.x = -0.35;
const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.15, 0.07), dashMat);
pillarL.position.set(-0.92, 0.15, -0.68); pillarL.rotation.z = -0.22;
const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.15, 0.07), dashMat);
pillarR.position.set(0.92, 0.15, -0.68); pillarR.rotation.z = 0.22;
carCockpit.add(dash, tacho, steeringWheel, pillarL, pillarR);

const rainDrops3D = [];
const dropMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45 });
for (let i = 0; i < 45; i++) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), dropMat);
    drop.scale.set(0.7, 2.2, 0.5);
    drop.position.set((Math.random() - 0.5) * 1.5, (Math.random() - 0.2) * 0.8, -0.68);
    carCockpit.add(drop);
    rainDrops3D.push(drop);
}
camera.add(carCockpit);

// --- WALDSTRASSE & PARKPLATZ ---
const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 260),
    new THREE.MeshStandardMaterial({ color: 0x08100b, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 50);
worldGroup.add(ground);

const road = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 150),
    new THREE.MeshStandardMaterial({ map: asphaltTex, bumpMap: asphaltTex, bumpScale: 0.03, roughness: 0.3, metalness: 0.25 })
);
road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, 62);
worldGroup.add(road);

for (let z = 12; z < 130; z += 6) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 2.5), new THREE.MeshBasicMaterial({ color: 0x94a3b8 }));
    stripe.rotation.x = -Math.PI / 2; stripe.position.set(0, 0.03, z);
    worldGroup.add(stripe);
}

const trunkMat = new THREE.MeshStandardMaterial({ color: 0x24170f, bumpMap: woodTex, bumpScale: 0.05, roughness: 0.9 });
const leavesMat = new THREE.MeshStandardMaterial({ color: 0x091a10, roughness: 0.85 });
for (let z = 8; z < 135; z += 4.2) {
    [-1, 1].forEach(side => {
        const x = side * (4.8 + Math.random() * 14);
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 3.8, 10), trunkMat);
        trunk.position.y = 1.9;
        tree.add(trunk);
        for (let tier = 0; tier < 3; tier++) {
            const crown = new THREE.Mesh(new THREE.ConeGeometry(1.9 - tier * 0.35, 3.4, 12), leavesMat);
            crown.position.y = 3.6 + tier * 1.6;
            tree.add(crown);
        }
        tree.position.set(x, 0, z + (Math.random() - 0.5) * 2);
        worldGroup.add(tree);
    });
}

const parkingZone = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.8, 36),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
);
parkingZone.rotation.x = -Math.PI / 2; parkingZone.position.set(-2.0, 0.04, 6.8);
worldGroup.add(parkingZone);

// Geparkter Kombi mit Kofferraum-Kartons
const parkedCar = new THREE.Group();
const carPaint = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.25 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x05080d, metalness: 0.9, roughness: 0.1 });
const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.95, 4.5), carPaint);
lowerBody.position.y = 0.72;
const upperCabin = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.72, 2.7), glassMat);
upperCabin.position.set(0, 1.52, -0.35);
const trunkLid = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 1.15), carPaint);
trunkLid.position.set(0, 1.98, 2.05); trunkLid.rotation.x = 0.35;
const trunkLight = new THREE.PointLight(0xfef3c7, 1.2, 4.5);
trunkLight.position.set(0, 1.65, 1.9);
parkedCar.add(lowerBody, upperCabin, trunkLid, trunkLight);
parkedCar.position.set(-2.0, 0, 6.8);
parkedCar.visible = false;
worldGroup.add(parkedCar);

const trunkBoxes = [];
const boxGeo = new THREE.BoxGeometry(0.56, 0.44, 0.56);
const boxMat = new THREE.MeshStandardMaterial({ map: boxTex, bumpMap: boxTex, bumpScale: 0.015, roughness: 0.85 });
[[-0.42, 0.88, 1.75], [0.42, 0.88, 1.75], [-0.42, 0.88, 1.15], [0.42, 0.88, 1.15], [0.0, 1.32, 1.65]].forEach(([bx, by, bz]) => {
    const b = new THREE.Mesh(boxGeo, boxMat);
    b.position.set(bx, by, bz);
    parkedCar.add(b);
    trunkBoxes.push(b);
});

// --- DAS ELTERNHAUS ---
const houseGroup = new THREE.Group();
worldGroup.add(houseGroup);

const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, bumpMap: wallTex, bumpScale: 0.012, roughness: 0.8 });
const floorMat = new THREE.MeshStandardMaterial({ map: woodTex, bumpMap: woodTex, bumpScale: 0.03, roughness: 0.5 });

const houseFloor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 18), floorMat);
houseFloor.position.set(0, 0.05, -9); houseFloor.receiveShadow = true;
const houseCeiling = new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 18), wallMat);
houseCeiling.position.set(0, 3.6, -9);
houseGroup.add(houseFloor, houseCeiling);

function addWall(x, y, z, w, h, d) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    houseGroup.add(m);
    return m;
}

addWall(-4.8, 1.8, 0, 6.4, 3.6, 0.3);
addWall(4.8, 1.8, 0, 6.4, 3.6, 0.3);
addWall(0, 3.05, 0, 3.2, 1.1, 0.3);
addWall(0, 1.8, -18, 16, 3.6, 0.3);
addWall(-8, 1.8, -9, 0.3, 3.6, 18);
addWall(8, 1.8, -9, 0.3, 3.6, 18);
addWall(-2.5, 1.8, -4.2, 0.25, 3.6, 5.2);
addWall(2.5, 1.8, -4.2, 0.25, 3.6, 5.2);
addWall(-2.5, 1.8, -13.8, 0.25, 3.6, 5.2);
addWall(2.5, 1.8, -13.8, 0.25, 3.6, 5.2);

// Gedimmte Deckenlampen & kaltes Mondlicht aus dem Schlafzimmerfenster
[[0, 3.2, -2.5], [-5.2, 3.2, -4.5], [5.2, 3.2, -4.5], [-5.2, 3.2, -13.5], [5.2, 3.2, -13.5]].forEach(([lx, ly, lz]) => {
    const pt = new THREE.PointLight(0xffedd5, 0.62, 9.5);
    pt.position.set(lx, ly, lz);
    houseGroup.add(pt);
});

const moonWindowLight = new THREE.SpotLight(0x93c5fd, 1.6, 11, Math.PI / 3.5, 0.7, 1);
moonWindowLight.position.set(7.7, 2.5, -15.5);
moonWindowLight.target.position.set(4.5, 0.5, -15.5);
houseGroup.add(moonWindowLight, moonWindowLight.target);

// Leuchtendes Sprossenfenster im Schlafzimmer
const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.7, 1.4), new THREE.MeshStandardMaterial({ color: 0x1c110a }));
winFrame.position.set(7.82, 1.85, -15.5);
const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.55), new THREE.MeshBasicMaterial({ color: 0x64748b }));
winGlass.rotation.y = -Math.PI / 2;
winGlass.position.set(7.75, 1.85, -15.5);
houseGroup.add(winFrame, winGlass);

// Teppich & Bilderrahmen
const hallRug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 12), new THREE.MeshStandardMaterial({ color: 0x4c141c, roughness: 0.95 }));
hallRug.rotation.x = -Math.PI / 2; hallRug.position.set(0, 0.16, -8.5);
houseGroup.add(hallRug);

const frameMat = new THREE.MeshStandardMaterial({ color: 0x78350f, metalness: 0.4, roughness: 0.4 });
const picMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
[[-2.35, 1.9, -3.5, Math.PI / 2], [2.35, 1.9, -12.5, -Math.PI / 2], [5.5, 1.95, -17.8, 0]].forEach(([fx, fy, fz, ry]) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.06), frameMat);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.68), picMat);
    pic.position.z = 0.035;
    frame.add(pic);
    frame.position.set(fx, fy, fz);
    frame.rotation.y = ry;
    houseGroup.add(frame);
});

// Doppelbett im Schlafzimmer
const bedGroup = new THREE.Group();
const bedWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.6 });
const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.55, 2.6), bedWood); bedFrame.position.y = 0.3;
const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.35, 0.15), bedWood); headboard.position.set(0, 0.75, -1.25);
const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.25, 2.4), new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.9 })); mattress.position.y = 0.66;
const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.27, 1.65), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 })); blanket.position.set(0, 0.67, 0.35);
const pillowL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.45), new THREE.MeshStandardMaterial({ color: 0xf8fafc })); pillowL.position.set(-0.48, 0.83, -0.85);
const pillowR = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.45), new THREE.MeshStandardMaterial({ color: 0xf8fafc })); pillowR.position.set(0.48, 0.83, -0.85);
bedGroup.add(bedFrame, headboard, mattress, blanket, pillowL, pillowR);
bedGroup.position.set(5.5, 0, -15.5);
houseGroup.add(bedGroup);

// --- DETAILLIERTE PORZELLANPUPPE ---
const doll = new THREE.Group();
const dressMat = new THREE.MeshStandardMaterial({ color: 0x4c1d24, roughness: 0.85 });
const laceMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.18, metalness: 0.08 });
const hairMat = new THREE.MeshStandardMaterial({ color: 0x120e0c, roughness: 0.85 });
const eyeMat = new THREE.MeshStandardMaterial({ color: 0x020305, roughness: 0.04, metalness: 0.4 });

const dress = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.56, 24), dressMat); dress.position.y = 0.28;
const collar = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 10, 20), laceMat); collar.rotation.x = Math.PI / 2; collar.position.y = 0.53;
const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 28, 28), skinMat); head.position.y = 0.65;
const hair = new THREE.Mesh(new THREE.SphereGeometry(0.144, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat); hair.position.y = 0.66;
const braidL = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.24, 10), hairMat); braidL.position.set(-0.14, 0.56, 0.02); braidL.rotation.z = 0.18;
const braidR = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.24, 10), hairMat); braidR.position.set(0.14, 0.56, 0.02); braidR.rotation.z = -0.18;
const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), eyeMat); eyeL.position.set(-0.048, 0.66, 0.12);
const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), eyeMat); eyeR.position.set(0.048, 0.66, 0.12);
const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.28, 10), skinMat); armL.position.set(-0.17, 0.44, 0.08); armL.rotation.set(0.7, 0, 0.3);
const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.28, 10), skinMat); armR.position.set(0.17, 0.44, 0.08); armR.rotation.set(0.7, 0, -0.3);

doll.add(dress, collar, head, hair, braidL, braidR, eyeL, eyeR, armL, armR);
houseGroup.add(doll);

const DOLL_SPOTS = [
    { pos: [1.15, 0.1, -0.65], rotY: -0.45 },
    { pos: [-2.25, 0.1, -4.5], rotY: 1.5 },
    { pos: [0.0, 0.1, -9.0], rotY: 0.0 },
    { pos: [-2.25, 0.1, -13.2], rotY: 1.2 },
    { pos: [2.25, 0.1, -13.2], rotY: -1.3 },
    { pos: [5.95, 0.80, -16.2], rotY: -1.57 }
];

function placeDoll(stage) {
    const s = DOLL_SPOTS[Math.min(stage, DOLL_SPOTS.length - 1)];
    doll.position.set(s.pos[0], s.pos[1], s.pos[2]);
    doll.rotation.set(0, s.rotY, 0);
    if (stage === 5) doll.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
}
placeDoll(0);

// Zielmarker & getragener Karton
const dropMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.88, 36),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
);
dropMarker.rotation.x = -Math.PI / 2;
dropMarker.visible = false;
houseGroup.add(dropMarker);

const heldBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), boxMat);
heldBox.position.set(-0.14, -0.36, -0.58);
heldBox.visible = false;
camera.add(heldBox);
