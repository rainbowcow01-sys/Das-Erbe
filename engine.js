// =========================================================
// ENGINE.JS - Steuerung, Audio, Missionen & Spiellogik
// =========================================================

let audioEnabled = true;
let audioCtx = null;
let ambientGain = null;

function initAudio() {
    if (audioCtx) return;
    try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        ambientGain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 44;
        filter.type = 'lowpass';
        filter.frequency.value = 105;
        ambientGain.gain.value = audioEnabled ? 0.045 : 0;
        osc.connect(filter);
        filter.connect(ambientGain);
        ambientGain.connect(audioCtx.destination);
        osc.start();
    } catch (e) {}
}

function toggleAudio() {
    audioEnabled = !audioEnabled;
    document.getElementById('settings-audio-btn').textContent = audioEnabled ? '🔊 An' : '🔇 Aus';
    if (ambientGain && audioCtx) {
        ambientGain.gain.setTargetAtTime(audioEnabled ? 0.045 : 0, audioCtx.currentTime, 0.2);
    }
}

function playCreepyFootsteps() {
    if (!audioEnabled || !audioCtx) return;
    for (let i = 0; i < 5; i++) {
        setTimeout(() => {
            if (!audioCtx) return;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(145 - i * 8, audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(42, audioCtx.currentTime + 0.08);
            gain.gain.setValueAtTime(0.085, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.09);
            osc.connect(gain); gain.connect(audioCtx.destination);
            osc.start(); osc.stop(audioCtx.currentTime + 0.09);
        }, i * 230);
    }
}

function playDistantWhisper() {
    if (!audioEnabled || !audioCtx) return;
    try {
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc1.type = 'sine'; osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(340, audioCtx.currentTime);
        osc1.frequency.linearRampToValueAtTime(255, audioCtx.currentTime + 0.95);
        osc2.frequency.setValueAtTime(510, audioCtx.currentTime);
        osc2.frequency.linearRampToValueAtTime(380, audioCtx.currentTime + 0.95);
        gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0.048, audioCtx.currentTime + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.0005, audioCtx.currentTime + 1.15);
        osc1.connect(gain); osc2.connect(gain); gain.connect(audioCtx.destination);
        osc1.start(); osc2.start();
        osc1.stop(audioCtx.currentTime + 1.15); osc2.stop(audioCtx.currentTime + 1.15);
    } catch (e) {}
}

function playBoxSound() {
    if (!audioEnabled || !audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(38, audioCtx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.17);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + 0.17);
}

// --- VOLLBILD & SPEICHERSTAND ---
function toggleFullscreen() {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else if (document.exitFullscreen && document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

function saveProgress(chapter, boxesDone = 0) {
    localStorage.setItem('daserbe_save', JSON.stringify({ chapter, boxesDone }));
    document.getElementById('btn-continue').classList.remove('hidden');
}
if (localStorage.getItem('daserbe_save')) document.getElementById('btn-continue').classList.remove('hidden');

let subtitleTimeout = null;
function showSubtitle(text, duration = 4200) {
    const el = document.getElementById('subtitle-bar');
    el.textContent = text;
    el.style.opacity = '1';
    clearTimeout(subtitleTimeout);
    subtitleTimeout = setTimeout(() => { el.style.opacity = '0'; }, duration);
}

function setMission(text) {
    document.getElementById('mission-text').textContent = text;
}

const MISSIONS = [
    { room: "Flur", targetPos: new THREE.Vector3(0, 0.18, -3.2) },
    { room: "Wohnzimmer", targetPos: new THREE.Vector3(-5.2, 0.18, -4.5) },
    { room: "Emmas Zimmer", targetPos: new THREE.Vector3(-5.2, 0.18, -13.5) },
    { room: "Küche", targetPos: new THREE.Vector3(5.2, 0.18, -4.5) },
    { room: "Schlafzimmer", targetPos: new THREE.Vector3(4.5, 0.18, -12.5) }
];

const placedBoxes = [];

const state = {
    chapter: 0,
    carPos: new THREE.Vector3(0, 1.35, 92),
    carSpeed: 0,
    carSteer: 0,
    playerPos: new THREE.Vector3(-2.0, 1.65, 10.6),
    yaw: 0,
    pitch: 0,
    boxesDelivered: 0,
    carryingBox: false,
    activeInteract: null,
    sensitivity: 1.15,
    bedTurnProgress: 0
};

function updateSettings() { state.sensitivity = parseFloat(document.getElementById('sens-slider').value); }
function openSubModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeSubModal(id) { document.getElementById(id).classList.add('hidden'); }

function returnToMenu() {
    state.chapter = 0;
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('hidden');
    document.getElementById('start-screen').style.opacity = '1';
}

function startNewGame() { initAudio(); toggleFullscreen(); loadChapter(1); }
function continueSavedGame() {
    initAudio(); toggleFullscreen();
    try {
        const saved = JSON.parse(localStorage.getItem('daserbe_save'));
        loadChapter(saved.chapter || 1, saved.boxesDone || 0);
    } catch (e) { loadChapter(1); }
}

function updateTrunkBoxesVisibility() {
    trunkBoxes.forEach((b, idx) => {
        b.visible = (idx >= state.boxesDelivered && !(idx === state.boxesDelivered && state.carryingBox));
    });
}

function loadChapter(chap, boxesDone = 0) {
    closeSubModal('checkpoints-modal');
    const startEl = document.getElementById('start-screen');
    startEl.style.opacity = '0';
    setTimeout(() => startEl.classList.add('hidden'), 500);
    document.getElementById('hud').classList.remove('hidden');

    placedBoxes.forEach(b => houseGroup.remove(b));
    placedBoxes.length = 0;

    state.chapter = chap;
    state.boxesDelivered = boxesDone;
    state.carryingBox = false;
    heldBox.visible = false;

    if (chap === 1) {
        carCockpit.visible = true;
        flashRig.visible = false;
        headLightL.visible = true;
        headLightR.visible = true;
        parkedCar.visible = false;
        dropMarker.visible = false;
        parkingZone.visible = true;

        state.carPos.set(0, 1.35, 90);
        state.carSpeed = 0;
        state.yaw = 0;
        state.pitch = -0.04;

        document.getElementById('drive-controls').classList.remove('hidden');
        document.getElementById('walk-controls').classList.add('hidden');
        setMission("Fahre durch den Wald & parke im gelben Kreis ein");
        showSubtitle("Emma (hinten): „Papa… ist es noch weit bis zu Omas Haus?“", 5000);
        saveProgress(1, 0);
    } else if (chap === 2) {
        carCockpit.visible = false;
        flashRig.visible = true;
        headLightL.visible = false;
        headLightR.visible = false;
        parkedCar.visible = true;
        parkingZone.visible = false;
        dropMarker.visible = false;

        state.playerPos.set(-2.0, 1.65, 10.6);
        state.yaw = 0;
        state.pitch = -0.05;
        placeDoll(boxesDone);
        updateTrunkBoxesVisibility();

        document.getElementById('drive-controls').classList.add('hidden');
        document.getElementById('walk-controls').classList.remove('hidden');
        setMission(`Kartons einräumen (${boxesDone} / 5)`);
        showSubtitle("Hol einen Karton aus dem offenen Kofferraum vor dir.", 4500);
        saveProgress(2, boxesDone);
    } else if (chap === 3) {
        carCockpit.visible = false;
        flashRig.visible = true;
        headLightL.visible = false;
        headLightR.visible = false;
        parkedCar.visible = true;
        parkingZone.visible = false;
        dropMarker.visible = false;

        state.boxesDelivered = 5;
        updateTrunkBoxesVisibility();
        placeDoll(4);
        state.playerPos.set(0, 1.65, -8.5);
        state.yaw = -0.5;
        state.pitch = 0;

        document.getElementById('drive-controls').classList.add('hidden');
        document.getElementById('walk-controls').classList.remove('hidden');
        setMission("Geh ins Schlafzimmer (hinten rechts) und leg dich schlafen");
        showSubtitle("Emma schläft schon tief. Du bist völlig erschöpft…", 4500);
        saveProgress(3, 5);
    }
}

// --- TOUCH-STEUERUNG ---
const driveInput = { left: false, right: false, gas: false, brake: false };
function bindDriveBtn(id, key) {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); driveInput[key] = true; el.classList.add('pressed'); });
    const up = () => { driveInput[key] = false; el.classList.remove('pressed'); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
}
bindDriveBtn('btn-left', 'left');
bindDriveBtn('btn-right', 'right');
bindDriveBtn('btn-gas', 'gas');
bindDriveBtn('btn-brake', 'brake');

const joyState = { active: false, id: null, dx: 0, dy: 0 };
const joyZone = document.getElementById('joystick-zone');
const joyKnob = document.getElementById('joystick-knob');

joyZone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joyState.active = true;
    joyState.id = e.pointerId;
    updateJoystick(e);
});

const lookState = { active: false, id: null, lastX: 0, lastY: 0, moved: false };
document.getElementById('look-zone').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    lookState.active = true;
    lookState.id = e.pointerId;
    lookState.lastX = e.clientX;
    lookState.lastY = e.clientY;
    lookState.moved = false;
});

window.addEventListener('pointermove', (e) => {
    if (joyState.active && e.pointerId === joyState.id) updateJoystick(e);
    if (lookState.active && e.pointerId === lookState.id) {
        const mx = e.clientX - lookState.lastX;
        const my = e.clientY - lookState.lastY;
        lookState.lastX = e.clientX;
        lookState.lastY = e.clientY;
        if (Math.hypot(mx, my) > 2) lookState.moved = true;
        state.yaw -= mx * 0.0046 * state.sensitivity;
        state.pitch = Math.max(-1.05, Math.min(1.05, state.pitch - my * 0.004 * state.sensitivity));
    }
});

window.addEventListener('pointerup', (e) => {
    if (joyState.active && e.pointerId === joyState.id) {
        joyState.active = false;
        joyState.dx = 0; joyState.dy = 0;
        joyKnob.style.transform = 'translate(0px, 0px)';
    }
    if (lookState.active && e.pointerId === lookState.id) {
        if (!lookState.moved && state.activeInteract) triggerInteract();
        lookState.active = false;
    }
});

function updateJoystick(e) {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    joyState.dx = dx / maxR;
    joyState.dy = dy / maxR;
}

// --- INTERAKTIONEN ---
function triggerInteract() {
    if (!state.activeInteract) return;

    if (state.activeInteract === 'pickup_box') {
        playBoxSound();
        state.carryingBox = true;
        heldBox.visible = true;
        updateTrunkBoxesVisibility();
        const target = MISSIONS[state.boxesDelivered];
        dropMarker.position.copy(target.targetPos);
        dropMarker.visible = true;
        setMission(`Bring den Karton ins ${target.room}`);
        showSubtitle(`Bring den Karton ins ${target.room}.`, 3000);
    } else if (state.activeInteract === 'drop_box') {
        playBoxSound();
        state.carryingBox = false;
        heldBox.visible = false;
        dropMarker.visible = false;

        const placed = new THREE.Mesh(boxGeo, boxMat);
        const tPos = MISSIONS[state.boxesDelivered].targetPos;
        placed.position.set(tPos.x + (Math.random() - 0.5) * 0.4, 0.38, tPos.z);
        placed.castShadow = true;
        houseGroup.add(placed);
        placedBoxes.push(placed);

        state.boxesDelivered++;
        updateTrunkBoxesVisibility();
        saveProgress(2, state.boxesDelivered);
        placeDoll(state.boxesDelivered);

        if (state.boxesDelivered === 1) {
            playCreepyFootsteps();
            showSubtitle("Ein leises Tappsen auf den alten Holzdielen…", 3800);
        } else if (state.boxesDelivered === 2) {
            playDistantWhisper();
            showSubtitle("Ein schwaches Flüstern: „Papa…?“ – Aber Emma ist oben.", 4500);
        } else if (state.boxesDelivered === 3) {
            playCreepyFootsteps();
            showSubtitle("Saß die alte Puppe vorhin nicht noch vorne an der Haustür…?", 4500);
        } else if (state.boxesDelivered === 4) {
            playDistantWhisper();
            showSubtitle("Die Luft im Flur fühlt sich eiskalt an. Nur noch ein Karton.", 4000);
        }

        if (state.boxesDelivered < 5) {
            setMission(`Hol den nächsten Karton (${state.boxesDelivered} / 5)`);
        } else {
            state.chapter = 3;
            saveProgress(3, 5);
            setMission("Geh ins Schlafzimmer (hinten rechts) und leg dich schlafen");
            showSubtitle("Alle Kartons sind drin. Zeit, endlich ins Bett zu gehen.", 4500);
        }
    } else if (state.activeInteract === 'sleep_bed') {
        state.chapter = 4;
        state.bedTurnProgress = 0;
        placeDoll(5);
        document.getElementById('walk-controls').classList.add('hidden');
        document.getElementById('interact-btn').classList.add('hidden');
        document.getElementById('compass-hint').textContent = '';
        setMission("");
        showSubtitle("Du legst dich unter die Decke und drehst dich zur Seite…", 3500);
    }
}

function updateCompassHint(targetVec) {
    const el = document.getElementById('compass-hint');
    if (!targetVec) { el.textContent = ''; return; }
    const dx = targetVec.x - state.playerPos.x;
    const dz = targetVec.z - state.playerPos.z;
    const targetAngle = Math.atan2(-dx, -dz);
    let diff = targetAngle - state.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const dist = Math.round(Math.hypot(dx, dz));
    let arrow = '↑ Vor dir';
    if (diff > 0.55) arrow = '↖ Links drehen';
    else if (diff < -0.55) arrow = '↗ Rechts drehen';
    el.textContent = `${arrow} (${dist}m)`;
}

// --- HAUPTSCHLEIFE ---
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();

    // Staubpartikel sanft schweben lassen
    dustPoints.rotation.y = elapsed * 0.02;

    if (dropMarker.visible) {
        const s = 1 + Math.sin(elapsed * 4) * 0.12;
        dropMarker.scale.set(s, s, 1);
    }

    // KAPITEL 1: AUTOFAHRT
    if (state.chapter === 1) {
        rainDrops3D.forEach(d => {
            d.position.y -= 0.18 * dt;
            if (d.position.y < -0.25) d.position.y = 0.55;
        });

        if (driveInput.gas) state.carSpeed = Math.min(14.5, state.carSpeed + 9.5 * dt);
        else if (driveInput.brake) state.carSpeed = Math.max(-4, state.carSpeed - 15 * dt);
        else state.carSpeed *= 0.95;

        let targetSteer = 0;
        if (driveInput.left) targetSteer = 1;
        if (driveInput.right) targetSteer = -1;
        state.carSteer += (targetSteer - state.carSteer) * 8 * dt;
        steeringWheel.rotation.z = state.carSteer * 0.65;

        if (Math.abs(state.carSpeed) > 0.1) {
            state.yaw += state.carSteer * 1.15 * dt * Math.sign(state.carSpeed);
        }

        state.carPos.x -= Math.sin(state.yaw) * state.carSpeed * dt;
        state.carPos.z -= Math.cos(state.yaw) * state.carSpeed * dt;
        state.carPos.x = Math.max(-4.5, Math.min(4.5, state.carPos.x));
        state.carPos.z = Math.max(6.2, Math.min(115, state.carPos.z));

        camera.position.set(
            state.carPos.x - 0.35,
            state.carPos.y + Math.sin(elapsed * 28) * 0.004,
            state.carPos.z
        );
        camera.rotation.order = 'YXZ';
        camera.rotation.y = state.yaw;
        camera.rotation.x = state.pitch;

        const fwdX = -Math.sin(state.yaw);
        const fwdZ = -Math.cos(state.yaw);
        headLightL.position.set(state.carPos.x - 0.7, 0.85, state.carPos.z - 1.2);
        headLightR.position.set(state.carPos.x + 0.7, 0.85, state.carPos.z - 1.2);
        headLightL.target.position.set(state.carPos.x + fwdX * 18, 0.2, state.carPos.z + fwdZ * 18);
        headLightR.target.position.set(state.carPos.x + fwdX * 18, 0.2, state.carPos.z + fwdZ * 18);

        updateCompassHint(new THREE.Vector3(-2.0, 0, 6.8));

        if (state.carPos.z < 52 && state.carPos.z > 49) {
            showSubtitle("Du: „Gleich da, Schatz. Hier haben Mama und ihre Eltern früher gewohnt.“", 4500);
        }

        if (state.carPos.z <= 10.2 && Math.abs(state.carSpeed) < 2.8) {
            const curtain = document.getElementById('fade-curtain');
            curtain.style.opacity = '1';
            state.chapter = 99;
            setTimeout(() => {
                loadChapter(2, 0);
                curtain.style.opacity = '0';
            }, 1100);
        }
    }

    // KAPITEL 2 & 3: LAUFEN
    if (state.chapter === 2 || state.chapter === 3) {
        const moveSpeed = 3.8;
        const sinY = Math.sin(state.yaw);
        const cosY = Math.cos(state.yaw);
        const forward = -joyState.dy;
        const strafe = joyState.dx;

        let nextX = state.playerPos.x + (-sinY * forward + cosY * strafe) * moveSpeed * dt;
        let nextZ = state.playerPos.z + (-cosY * forward - sinY * strafe) * moveSpeed * dt;

        nextX = Math.max(-7.3, Math.min(7.3, nextX));
        nextZ = Math.max(-17.2, Math.min(12.2, nextZ));

        if (Math.abs(nextZ) < 0.42 && Math.abs(nextX) > 1.5) nextZ = state.playerPos.z;
        if (Math.abs(nextX + 2.5) < 0.38 && (nextZ > -6.8 || nextZ < -11.2)) nextX = state.playerPos.x;
        if (Math.abs(nextX - 2.5) < 0.38 && (nextZ > -6.8 || nextZ < -11.2)) nextX = state.playerPos.x;

        state.playerPos.x = nextX;
        state.playerPos.z = nextZ;

        const walking = Math.hypot(joyState.dx, joyState.dy) > 0.15;
        const bobY = walking ? Math.sin(elapsed * 9) * 0.032 : 0;

        // Sanftes Nachziehen der Taschenlampe beim Laufen
        flashRig.position.y = walking ? Math.sin(elapsed * 9) * 0.014 : Math.sin(elapsed * 1.8) * 0.004;
        flashRig.rotation.z = walking ? Math.cos(elapsed * 4.5) * 0.025 : 0;

        camera.position.set(state.playerPos.x, state.playerPos.y + bobY, state.playerPos.z);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = state.yaw;
        camera.rotation.x = state.pitch;

        const btn = document.getElementById('interact-btn');
        const cross = document.getElementById('crosshair');
        state.activeInteract = null;

        if (state.chapter === 2) {
            const trunkTarget = new THREE.Vector3(-2.0, 0.8, 8.8);
            if (!state.carryingBox) {
                updateCompassHint(trunkTarget);
                if (Math.hypot(state.playerPos.x - trunkTarget.x, state.playerPos.z - trunkTarget.z) < 2.6) {
                    state.activeInteract = 'pickup_box';
                    btn.textContent = '📦 Karton nehmen';
                }
            } else {
                const target = MISSIONS[state.boxesDelivered].targetPos;
                updateCompassHint(target);
                if (Math.hypot(state.playerPos.x - target.x, state.playerPos.z - target.z) < 2.1) {
                    state.activeInteract = 'drop_box';
                    btn.textContent = `📥 Karton in ${MISSIONS[state.boxesDelivered].room} abstellen`;
                }
            }
        } else if (state.chapter === 3) {
            const bedTarget = new THREE.Vector3(5.2, 0.8, -15.0);
            updateCompassHint(bedTarget);
            if (Math.hypot(state.playerPos.x - bedTarget.x, state.playerPos.z - bedTarget.z) < 2.6) {
                state.activeInteract = 'sleep_bed';
                btn.textContent = '🛏️ Ins Bett legen';
            }
        }

        if (state.activeInteract) {
            btn.classList.remove('hidden');
            cross.classList.add('active');
        } else {
            btn.classList.add('hidden');
            cross.classList.remove('active');
        }
    }

    // KAPITEL 4: FINALE IM BETT
    if (state.chapter === 4) {
        state.bedTurnProgress = Math.min(1, state.bedTurnProgress + dt * 0.26);
        const ease = state.bedTurnProgress * state.bedTurnProgress * (3 - 2 * state.bedTurnProgress);

        camera.position.set(5.05, 0.99, -15.8);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = -0.2 - ease * 1.38;
        camera.rotation.x = -0.06 * ease;
        camera.rotation.z = 0.45 * ease;

        flashLight.intensity = 2.8;

        if (state.bedTurnProgress >= 1) {
            state.chapter = 5;
            playDistantWhisper();
            setTimeout(() => {
                localStorage.removeItem('daserbe_save');
                const curtain = document.getElementById('fade-curtain');
                curtain.style.opacity = '1';
                setTimeout(() => {
                    document.getElementById('ending-content').classList.remove('hidden');
                }, 1100);
            }, 2200);
        }
    }

    renderer.render(scene, camera);
}

animate();
