const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSFX(type) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'jump') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(540, now + 0.14);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now); osc.stop(now + 0.15);
    } else if (type === 'ring') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(988, now);
        osc.frequency.setValueAtTime(1318, now + 0.06);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now); osc.stop(now + 0.22);
    } else if (type === 'spring' || type === 'boost') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(250, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.start(now); osc.stop(now + 0.19);
    } else if (type === 'pop') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.13);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now); osc.stop(now + 0.14);
    } else if (type === 'hurt') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.linearRampToValueAtTime(95, now + 0.3);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
        osc.start(now); osc.stop(now + 0.31);
    }
}

const ZONES = [
    { id: 'emerald',    name: "EMERALD HILL",   act: "ZONE 1", sky1: "#0d47a1", sky2: "#42a5f5", top: "#00e676", d1: "#8d4918", d2: "#5d2e0d", len: 5800 },
    { id: 'chemical',   name: "CHEMICAL PLANT", act: "ZONE 2", sky1: "#140429", sky2: "#3b0d6e", top: "#00e5ff", d1: "#263238", d2: "#11171a", len: 6200 },
    { id: 'casino',     name: "CASINO NIGHT",   act: "ZONE 3", sky1: "#080112", sky2: "#24063d", top: "#ff2a85", d1: "#1b1464", d2: "#0c0836", len: 6200 },
    { id: 'hilltop',    name: "HILL TOP",       act: "ZONE 4", sky1: "#0277bd", sky2: "#81d4fa", top: "#76ff03", d1: "#6d4c41", d2: "#4e342e", len: 6400 },
    { id: 'mystic',     name: "MYSTIC CAVE",    act: "ZONE 5", sky1: "#05140e", sky2: "#143628", top: "#52b788", d1: "#3d2c2e", d2: "#211718", len: 6400 },
    { id: 'oilocean',   name: "OIL OCEAN",      act: "ZONE 6", sky1: "#bf360c", sky2: "#ff8f00", top: "#ffd600", d1: "#212121", d2: "#000000", len: 6600 },
    { id: 'metropolis', name: "METROPOLIS",     act: "ZONE 7", sky1: "#1c262b", sky2: "#455a64", top: "#ff6d00", d1: "#37474f", d2: "#1c262b", len: 6800 },
    { id: 'deathegg',   name: "DEATH EGG",      act: "FINAL BOSS", sky1: "#040108", sky2: "#19062e", top: "#b026ff", d1: "#212529", d2: "#0b0d0f", len: 1500, isBoss: true }
];

function buildZoneData(idx) {
    const z = ZONES[idx];
    const data = {
        plats: [], rings: [], badniks: [], springs: [],
        gimmicks: [], hazards: [], monitors: [], goal: null, boss: null
    };

    if (z.isBoss) {
        data.plats.push(
            { x: 0, y: 440, w: 1500, h: 120 },
            { x: 200, y: 310, w: 160, h: 22 },
            { x: 640, y: 310, w: 160, h: 22 }
        );
        for (let k = 0; k < 8; k++) data.rings.push({ x: 210 + k * 24, y: 275, got: false });
        data.boss = { x: 780, y: 350, vx: -2.6, hp: 10, max: 10, flash: 0, t: 0, dead: false };
        return data;
    }

    data.plats.push({ x: 0, y: 430, w: 740, h: 200 });
    for (let k = 0; k < 6; k++) data.rings.push({ x: 300 + k * 34, y: 390, got: false });
    data.monitors.push({ x: 560, y: 398, type: 'rings', broken: false });

    let cx = 740;
    let step = 0;

    while (cx < z.len - 700) {
        step++;
        if (z.id === 'emerald') {
            if (step % 2 === 1) {
                data.plats.push({ x: cx, y: 430, w: 620, h: 200 });
                data.gimmicks.push({ type: 'loop', cx: cx + 310, cy: 335, r: 95 });
                for (let a = 0; a < 8; a++) {
                    const ang = (a / 8) * Math.PI * 2;
                    data.rings.push({ x: cx + 310 + Math.cos(ang) * 70, y: 335 + Math.sin(ang) * 70, got: false });
                }
                cx += 620;
            } else {
                data.plats.push({ x: cx, y: 430, w: 540, h: 200 }, { x: cx + 90, y: 382, w: 10, h: 48, cp: true, hit: false });
                data.gimmicks.push({ type: 'palm', x: cx + 260, y: 430, t: 0 });
                data.badniks.push({ x: cx + 420, y: 412, min: cx + 300, max: cx + 500, vx: -2.4, alive: true });
                cx += 540;
            }
        } else if (z.id === 'chemical') {
            if (step % 2 === 1) {
                data.plats.push({ x: cx, y: 430, w: 600, h: 200 });
                data.gimmicks.push({ type: 'boost', x: cx + 110, y: 422, w: 64 });
                for (let k = 0; k < 7; k++) data.rings.push({ x: cx + 200 + k * 44, y: 390, got: false });
                cx += 600;
            } else {
                data.plats.push(
                    { x: cx, y: 430, w: 140, h: 200 },
                    { x: cx + 190, y: 350, w: 95, h: 22 },
                    { x: cx + 330, y: 310, w: 95, h: 22 },
                    { x: cx + 470, y: 430, w: 170, h: 200 }
                );
                data.hazards.push({ type: 'mack', x: cx + 140, y: 445, w: 330, h: 110 });
                cx += 640;
            }
        } else if (z.id === 'casino') {
            if (step % 2 === 1) {
                data.plats.push({ x: cx, y: 430, w: 600, h: 200 });
                data.gimmicks.push(
                    { type: 'bumper', x: cx + 200, y: 355, r: 24, p: 0 },
                    { type: 'bumper', x: cx + 310, y: 295, r: 24, p: 0 },
                    { type: 'bumper', x: cx + 420, y: 355, r: 24, p: 0 }
                );
                cx += 600;
            } else {
                data.plats.push({ x: cx, y: 430, w: 560, h: 200 });
                data.springs.push({ x: cx + 110, y: 414, pow: -15.5, a: 0 });
                data.gimmicks.push({ type: 'slot', x: cx + 250, y: 210, w: 80, h: 70, used: false });
                cx += 560;
            }
        } else if (z.id === 'hilltop') {
            if (step % 2 === 1) {
                data.plats.push({ x: cx, y: 430, w: 620, h: 200 }, { x: cx + 310, y: 230, w: 230, h: 22 });
                data.gimmicks.push({ type: 'seesaw', x: cx + 170, y: 415, w: 120 });
                for (let k = 0; k < 5; k++) data.rings.push({ x: cx + 330 + k * 38, y: 195, got: false });
                cx += 620;
            } else {
                data.plats.push(
                    { x: cx, y: 430, w: 130, h: 200 },
                    { x: cx + 185, y: 345, w: 100, h: 22 },
                    { x: cx + 335, y: 315, w: 100, h: 22 },
                    { x: cx + 470, y: 430, w: 160, h: 200 }
                );
                data.hazards.push({ type: 'lava', x: cx + 130, y: 455, w: 340, h: 100 });
                cx += 630;
            }
        } else if (z.id === 'mystic') {
            if (step % 2 === 1) {
                data.plats.push({ x: cx, y: 430, w: 220, h: 200 }, { x: cx + 440, y: 430, w: 220, h: 200 });
                data.gimmicks.push({ type: 'vine', x: cx + 140, y: 290, bx: cx + 220, bw: 220, pulled: false });
                data.hazards.push({ type: 'spikes', x: cx + 220, y: 470, w: 220, h: 80 });
                cx += 660;
            } else {
                data.plats.push({ x: cx, y: 430, w: 540, h: 200 }, { x: cx + 90, y: 382, w: 10, h: 48, cp: true, hit: false });
                data.badniks.push({ x: cx + 300, y: 310, min: cx + 120, max: cx + 480, vx: 3.0, alive: true });
                cx += 540;
            }
        } else if (z.id === 'oilocean') {
            if (step % 2 === 1) {
                data.plats.push({ x: cx, y: 430, w: 150, h: 200 }, { x: cx + 510, y: 430, w: 160, h: 200 });
                data.hazards.push({ type: 'oil', x: cx + 150, y: 442, w: 360, h: 110 });
                for (let k = 0; k < 6; k++) data.rings.push({ x: cx + 180 + k * 52, y: 375, got: false });
                cx += 670;
            } else {
                data.plats.push({ x: cx, y: 430, w: 580, h: 200 }, { x: cx + 230, y: 210, w: 270, h: 22 });
                data.gimmicks.push({ type: 'fan', x: cx + 130, y: 422, w: 80, topY: 180 });
                cx += 580;
            }
        } else {
            if (step % 2 === 1) {
                data.plats.push({ x: cx, y: 430, w: 600, h: 200 });
                data.gimmicks.push({ type: 'conveyor', x: cx + 140, y: 426, w: 320, dir: step % 4 === 1 ? 1 : -1 });
                data.badniks.push({ x: cx + 340, y: 412, min: cx + 160, max: cx + 520, vx: -3.2, alive: true });
                cx += 600;
            } else {
                data.plats.push({ x: cx, y: 430, w: 540, h: 200 }, { x: cx + 90, y: 382, w: 10, h: 48, cp: true, hit: false });
                data.monitors.push({ x: cx + 380, y: 398, type: 'rings', broken: false });
                cx += 540;
            }
        }
    }

    data.plats.push({ x: cx, y: 430, w: 800, h: 200 });
    data.goal = { x: cx + 360, y: 430, spun: false, t: 0 };
    return data;
}
