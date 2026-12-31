const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const stagePicker = document.getElementById('stage-picker');

let zIdx = 0, gameState = 'TITLE', introTimer = 0, score = 0, lives = 3, frames = 0;
let camX = 0, cpX = 140, cpY = 300, banner = "", bannerT = 0;
const keys = {};

window.addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if ((gameState === 'TITLE' || gameState === 'GAMEOVER' || gameState === 'VICTORY') && (e.code === 'Space' || e.code === 'Enter')) {
        if (gameState !== 'TITLE') { lives = 3; score = 0; }
        startZone(gameState === 'GAMEOVER' ? zIdx : 0);
    } else if (e.code === 'KeyR' && gameState === 'PLAYING') {
        loadLevel(zIdx, true);
    } else if (e.code === 'KeyS' && gameState === 'PLAYING' && !sonic.super && sonic.rings >= 50) {
        sonic.super = true; playSFX('ring'); banner = "SUPER SONIC!"; bannerT = 80;
    }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
stagePicker.addEventListener('change', e => { stagePicker.blur(); startZone(parseInt(e.target.value)); });

const sonic = {
    x: 140, y: 300, vx: 0, vy: 0, r: 18, dir: 1,
    ground: false, roll: false, jump: false, dash: 0, crouch: false,
    rings: 0, shield: false, super: false, invuln: 0, hist: []
};
const tails = { x: 95, y: 300, dir: 1, fly: false, wag: 0 };

let lvl = null;
let dropRings = [];
let shots = [];
let parts = [];

function startZone(i) {
    zIdx = i;
    stagePicker.value = i;
    cpX = 140;
    cpY = 300;
    loadLevel(i, false);
    gameState = 'INTRO';
    introTimer = 75;
}

function loadLevel(i, useCp) {
    lvl = buildZoneData(i);
    dropRings = [];
    shots = [];
    parts = [];
    frames = 0;

    Object.assign(sonic, {
        x: useCp ? cpX : 140,
        y: useCp ? cpY : 300,
        vx: 0, vy: 0, rings: 0, roll: false, jump: false,
        dash: 0, super: false, invuln: 0, hist: []
    });
    Object.assign(tails, { x: sonic.x - 45, y: sonic.y, fly: false });
    camX = Math.max(0, sonic.x - 250);
}

function burst(x, y, col, n) {
    for (let i = 0; i < n; i++) {
        parts.push({ x, y, vx: (Math.random() - 0.5) * 9, vy: (Math.random() - 0.7) * 9, life: 25, col });
    }
}

function hurtSonic() {
    if (sonic.invuln > 0 || sonic.super) return;
    if (sonic.shield) {
        sonic.shield = false; sonic.invuln = 90; sonic.vy = -7; playSFX('hurt'); return;
    }
    if (sonic.rings > 0) {
        playSFX('hurt');
        const cnt = Math.min(sonic.rings, 18);
        for (let i = 0; i < cnt; i++) {
            const ang = -Math.PI * (0.15 + (i / cnt) * 0.7);
            dropRings.push({ x: sonic.x, y: sonic.y - 10, vx: Math.cos(ang) * 6 * (i % 2 ? 1 : -1), vy: Math.sin(ang) * 7 - 2, life: 220 });
        }
        sonic.rings = 0; sonic.invuln = 110; sonic.vy = -8.5; sonic.vx = -sonic.dir * 4.5; sonic.roll = false;
    } else {
        playSFX('hurt');
        lives--;
        if (lives <= 0) gameState = 'GAMEOVER';
        else loadLevel(zIdx, true);
    }
}

function update() {
    if (bannerT > 0) bannerT--;
    if (gameState === 'INTRO') {
        if (--introTimer <= 0) gameState = 'PLAYING';
        return;
    }
    if (gameState !== 'PLAYING' && gameState !== 'CLEAR') return;

    const z = ZONES[zIdx];
    if (gameState === 'PLAYING') frames++;
    if (sonic.super && frames % 60 === 0 && --sonic.rings <= 0) {
        sonic.rings = 0; sonic.super = false;
    }
    if (sonic.invuln > 0) sonic.invuln--;

    const topSpd = sonic.super ? 14.5 : 11.2;
    const acc = sonic.super ? 0.55 : 0.38;
    const fric = 0.26;

    // Spin Dash
    if (sonic.ground && Math.abs(sonic.vx) < 0.8 && keys['ArrowDown']) {
        sonic.crouch = true;
        if (keys['Space'] || keys['KeyZ']) {
            if (!sonic.jPress) {
                sonic.dash = Math.min(sonic.dash + 3.8, 17);
                playSFX('boost');
                burst(sonic.x - sonic.dir * 12, sonic.y + 12, '#ffd700', 4);
            }
            sonic.jPress = true;
        } else {
            sonic.jPress = false;
        }
    } else {
        if (sonic.crouch && sonic.dash > 0) {
            sonic.vx = sonic.dir * (8.5 + sonic.dash * 0.7);
            sonic.roll = true; sonic.dash = 0; playSFX('boost');
        }
        sonic.crouch = false;
    }

    // Horizontal Movement
    if (!sonic.crouch && gameState === 'PLAYING') {
        if (keys['ArrowRight']) {
            sonic.dir = 1;
            sonic.vx += sonic.vx < 0 ? fric * 2.2 : (sonic.vx < topSpd ? acc : 0);
        } else if (keys['ArrowLeft']) {
            sonic.dir = -1;
            sonic.vx -= sonic.vx > 0 ? fric * 2.2 : (sonic.vx > -topSpd ? acc : 0);
        } else {
            sonic.vx = Math.abs(sonic.vx) <= fric ? 0 : sonic.vx - Math.sign(sonic.vx) * fric;
        }
        if (sonic.ground && keys['ArrowDown'] && Math.abs(sonic.vx) > 2.2) sonic.roll = true;
    }
    if (Math.abs(sonic.vx) < 1.2 && sonic.ground) sonic.roll = false;

    // Jump
    if ((keys['Space'] || keys['KeyZ']) && !sonic.crouch && gameState === 'PLAYING') {
        if (sonic.ground && !sonic.jPress) {
            sonic.vy = sonic.super ? -14.2 : -12.8;
            sonic.ground = false; sonic.jump = true; sonic.roll = true; sonic.jPress = true;
            playSFX('jump');
        }
    } else {
        sonic.jPress = false;
        if (sonic.jump && sonic.vy < -4.5) sonic.vy = -4.5;
    }

    sonic.vy = Math.min(15, sonic.vy + 0.56);
    sonic.x = Math.max(20, sonic.x + sonic.vx);
    sonic.y += sonic.vy;

    // Zone Gimmicks
    for (const g of lvl.gimmicks) {
        if (g.type === 'loop' && Math.abs(sonic.x - g.cx) < 35 && sonic.ground && Math.abs(sonic.vx) > 6.5) {
            sonic.vx = sonic.dir * 12.8;
        } else if (g.type === 'palm' && ++g.t % 110 === 0 && Math.abs(sonic.x - g.x) < 420) {
            shots.push({ x: g.x, y: g.y - 110, vx: sonic.x < g.x ? -3.5 : 3.5, vy: -2, life: 120 });
        } else if (g.type === 'boost' && sonic.ground && sonic.x > g.x && sonic.x < g.x + g.w && Math.abs(sonic.y + sonic.r - g.y) < 16) {
            sonic.vx = 15.5; sonic.dir = 1; sonic.roll = true; playSFX('boost');
        } else if (g.type === 'bumper') {
            if (g.p > 0) g.p--;
            if (Math.hypot(sonic.x - g.x, sonic.y - g.y) < sonic.r + g.r) {
                const a = Math.atan2(sonic.y - g.y, sonic.x - g.x);
                sonic.vx = Math.cos(a) * 11.5; sonic.vy = Math.sin(a) * 11.5;
                g.p = 10; score += 100; playSFX('spring');
            }
        } else if (g.type === 'slot' && !g.used && Math.abs(sonic.x - g.x - 40) < 48 && Math.abs(sonic.y - g.y - 35) < 48) {
            g.used = true; sonic.rings += 20; score += 777; playSFX('ring'); banner = "JACKPOT +20 RINGS!"; bannerT = 80;
        } else if (g.type === 'seesaw' && sonic.vy >= 0 && sonic.x > g.x && sonic.x < g.x + g.w && Math.abs(sonic.y + sonic.r - g.y) < 18) {
            sonic.vy = -16.5; sonic.ground = false; sonic.roll = true; playSFX('spring');
        } else if (g.type === 'vine' && !g.pulled && Math.abs(sonic.x - g.x) < 28 && Math.abs(sonic.y - g.y) < 45) {
            g.pulled = true; lvl.plats.push({ x: g.bx, y: 430, w: g.bw, h: 18, vine: true }); playSFX('ring'); banner = "VINE BRIDGE!"; bannerT = 70;
        } else if (g.type === 'fan' && sonic.x > g.x && sonic.x < g.x + g.w && sonic.y <= g.y && sonic.y >= g.topY) {
            sonic.vy = Math.max(-9.5, sonic.vy - 1.15); sonic.ground = false;
        } else if (g.type === 'conveyor' && sonic.ground && sonic.x > g.x && sonic.x < g.x + g.w && Math.abs(sonic.y + sonic.r - g.y) < 16) {
            sonic.x += g.dir * 2.8;
        }
    }

    // Hazards
    for (const h of lvl.hazards) {
        if (sonic.x > h.x && sonic.x < h.x + h.w && sonic.y + sonic.r > h.y) {
            if (h.type === 'mack') {
                sonic.vx *= 0.72; sonic.vy = Math.min(sonic.vy, 1.5); sonic.ground = true;
            } else if (h.type === 'oil') {
                sonic.y = h.y - sonic.r; sonic.vy = -10.5; sonic.ground = false; playSFX('spring');
            } else {
                hurtSonic();
            }
        }
    }

    // Coconuts Projectiles
    for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.vy += 0.25; s.x += s.vx; s.y += s.vy; s.life--;
        if (Math.hypot(sonic.x - s.x, sonic.y - s.y) < sonic.r + 8) { hurtSonic(); shots.splice(i, 1); continue; }
        if (s.life <= 0 || s.y > 540) shots.splice(i, 1);
    }

    // Platforms
    sonic.ground = false;
    for (const p of lvl.plats) {
        if (p.cp) {
            if (!p.hit && Math.abs(sonic.x - p.x) < 25 && Math.abs(sonic.y - p.y) < 55) {
                p.hit = true; cpX = p.x; cpY = p.y - 20; playSFX('ring'); burst(p.x, p.y - 40, '#ff2a85', 12);
            }
            continue;
        }
        if (sonic.x + sonic.r * 0.7 > p.x && sonic.x - sonic.r * 0.7 < p.x + p.w) {
            if (sonic.vy >= 0 && sonic.y + sonic.r >= p.y && sonic.y + sonic.r - sonic.vy <= p.y + 18) {
                sonic.y = p.y - sonic.r; sonic.vy = 0; sonic.ground = true; sonic.jump = false;
            }
        }
    }

    if (sonic.y > 580) {
        lives--; playSFX('hurt');
        if (lives <= 0) gameState = 'GAMEOVER'; else loadLevel(zIdx, true);
        return;
    }

    // Tails AI Follow
    sonic.hist.push({ x: sonic.x, y: sonic.y, dir: sonic.dir });
    if (sonic.hist.length > 16) {
        const t = sonic.hist.shift();
        tails.x += (t.x - t.dir * 36 - tails.x) * 0.16;
        tails.y += (t.y - tails.y) * 0.16;
        tails.dir = t.dir;
        tails.fly = (sonic.y - tails.y > 45 || Math.abs(sonic.x - tails.x) > 160);
    }
