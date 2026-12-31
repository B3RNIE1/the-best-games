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

    // Coconut Projectiles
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
    tails.wag += tails.fly ? 0.65 : 0.25;

    // Rings & Scattered Rings
    for (const r of lvl.rings) {
        if (!r.got && Math.hypot(sonic.x - r.x, sonic.y - r.y) < sonic.r + 14) {
            r.got = true; sonic.rings++; score += 10; playSFX('ring'); burst(r.x, r.y, '#ffd700', 4);
        }
    }
    for (let i = dropRings.length - 1; i >= 0; i--) {
        const dr = dropRings[i]; dr.vy += 0.35; dr.x += dr.vx; dr.y += dr.vy; dr.life--;
        for (const p of lvl.plats) {
            if (!p.cp && dr.x > p.x && dr.x < p.x + p.w && dr.y + 8 >= p.y && dr.y - dr.vy <= p.y + 15) {
                dr.y = p.y - 8; dr.vy = -dr.vy * 0.75;
            }
        }
        if (dr.life < 180 && Math.hypot(sonic.x - dr.x, sonic.y - dr.y) < sonic.r + 12) {
            sonic.rings++; playSFX('ring'); dropRings.splice(i, 1); continue;
        }
        if (dr.life <= 0) dropRings.splice(i, 1);
    }

    // Springs, Monitors, Badniks
    for (const sp of lvl.springs) {
        if (sp.a > 0) sp.a--;
        if (Math.abs(sonic.x - sp.x) < 26 && Math.abs(sonic.y + sonic.r - sp.y) < 18 && sonic.vy >= 0) {
            sonic.vy = sp.pow; sonic.ground = false; sonic.roll = false; sp.a = 12; playSFX('spring');
        }
    }
    for (const m of lvl.monitors) {
        if (m.broken) continue;
        if (Math.abs(sonic.x - m.x) < 28 && Math.abs(sonic.y - m.y) < 30 && (sonic.roll || sonic.jump || sonic.vy > 0)) {
            m.broken = true; sonic.vy = -6.5; playSFX('pop');
            if (m.type === 'rings') { sonic.rings += 10; score += 100; playSFX('ring'); }
            else sonic.shield = true;
        }
    }
    for (const b of lvl.badniks) {
        if (!b.alive) continue;
        b.x += b.vx;
        if (b.x < b.min || b.x > b.max) b.vx *= -1;
        if (Math.hypot(sonic.x - b.x, sonic.y - b.y) < sonic.r + 18) {
            if (sonic.roll || sonic.jump || sonic.super) {
                b.alive = false; sonic.vy = -8.5; score += 100; playSFX('pop'); burst(b.x, b.y, '#ff5555', 14);
            } else hurtSonic();
        }
    }

    // Death Egg Robot Boss
    if (lvl.boss && !lvl.boss.dead) {
        const bs = lvl.boss;
        if (bs.flash > 0) bs.flash--;
        bs.t++; bs.x += bs.vx;
        if (bs.x < 140 || bs.x > 820) bs.vx *= -1;
        bs.y = 350 - Math.abs(Math.sin(bs.t * 0.04)) * 110;
        if (Math.hypot(sonic.x - bs.x, sonic.y - bs.y) < sonic.r + 42) {
            if ((sonic.roll || sonic.jump || sonic.super) && bs.flash === 0) {
                bs.hp--; bs.flash = 35; sonic.vy = -9.5; sonic.vx = -sonic.vx;
                score += 500; playSFX('pop'); burst(bs.x, bs.y, '#ffd700', 18);
                if (bs.hp <= 0) {
                    bs.dead = true; score += 10000; playSFX('ring');
                    setTimeout(() => { gameState = 'VICTORY'; }, 1200);
                }
            } else if (bs.flash === 0) hurtSonic();
        }
    }

    // Goal Post
    if (lvl.goal && !lvl.goal.spun && sonic.x >= lvl.goal.x) {
        lvl.goal.spun = true; lvl.goal.t = 80; gameState = 'CLEAR';
        score += 1000 + sonic.rings * 10; playSFX('ring');
    }
    if (gameState === 'CLEAR' && --lvl.goal.t <= 0) {
        if (zIdx + 1 < ZONES.length) startZone(zIdx + 1);
        else gameState = 'VICTORY';
    }

    for (let i = parts.length - 1; i >= 0; i--) {
        const pt = parts[i]; pt.x += pt.vx; pt.y += pt.vy;
        if (--pt.life <= 0) parts.splice(i, 1);
    }

    if (!z.isBoss) {
        camX += (sonic.x - 320 - camX) * 0.14;
        camX = Math.max(0, Math.min(z.len - canvas.width, camX));
    } else camX = 0;
}

function draw() {
    const z = ZONES[zIdx];
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, z.sky1); sky.addColorStop(1, z.sky2);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!lvl) return;

    ctx.save();
    ctx.translate(-Math.floor(camX), 0);

    // Gimmicks
    for (const g of lvl.gimmicks) {
        if (g.type === 'loop') {
            ctx.strokeStyle = z.top; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(g.cx, g.cy, g.r, 0, Math.PI * 2); ctx.stroke();
        } else if (g.type === 'palm') {
            ctx.fillStyle = '#6d4c41'; ctx.fillRect(g.x - 8, g.y - 130, 16, 130);
            ctx.fillStyle = '#00e676'; ctx.beginPath(); ctx.ellipse(g.x, g.y - 135, 55, 18, 0, 0, Math.PI * 2); ctx.fill();
        } else if (g.type === 'boost') {
            ctx.fillStyle = '#00e5ff'; ctx.fillRect(g.x, g.y, g.w, 8);
        } else if (g.type === 'bumper') {
            ctx.fillStyle = '#ff2a85'; ctx.beginPath(); ctx.arc(g.x, g.y, g.r + (g.p > 0 ? 5 : 0), 0, Math.PI * 2); ctx.fill();
        } else if (g.type === 'slot') {
            ctx.fillStyle = g.used ? '#444' : '#ffd700'; ctx.fillRect(g.x, g.y, g.w, g.h);
            ctx.fillStyle = '#000'; ctx.font = "900 18px 'Orbitron'"; ctx.textAlign = 'center';
            ctx.fillText(g.used ? 'PAID' : '777', g.x + 40, g.y + 42); ctx.textAlign = 'left';
        } else if (g.type === 'seesaw') {
            ctx.fillStyle = '#ff2a55'; ctx.fillRect(g.x, g.y - 4, g.w, 8);
        } else if (g.type === 'vine') {
            ctx.strokeStyle = '#52b788'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(g.x, 120); ctx.lineTo(g.x, g.y); ctx.stroke();
            ctx.fillStyle = g.pulled ? '#00ff66' : '#ffd700'; ctx.beginPath(); ctx.arc(g.x, g.y, 12, 0, Math.PI * 2); ctx.fill();
        } else if (g.type === 'fan') {
            ctx.fillStyle = '#ffd600'; ctx.fillRect(g.x, g.y, g.w, 10);
            ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(g.x, g.topY, g.w, g.y - g.topY);
        } else if (g.type === 'conveyor') {
            ctx.fillStyle = '#ff6d00'; ctx.fillRect(g.x, g.y, g.w, 8);
        }
    }

    // Hazards
    for (const h of lvl.hazards) {
        ctx.fillStyle = h.type === 'mack' ? 'rgba(255,42,165,0.85)' : (h.type === 'lava' ? '#ff3d00' : (h.type === 'oil' ? '#111' : '#bdc3c7'));
        ctx.fillRect(h.x, h.y, h.w, h.h);
    }

    // Platforms
    for (const p of lvl.plats) {
        if (p.cp) {
            ctx.fillStyle = "#bdc3c7"; ctx.fillRect(p.x - 3, p.y, 6, p.h);
            ctx.fillStyle = p.hit ? "#00ff66" : "#ff2a55"; ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill();
            continue;
        }
        if (p.vine) { ctx.fillStyle = '#52b788'; ctx.fillRect(p.x, p.y, p.w, p.h); continue; }
        ctx.fillStyle = z.d1; ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = z.top; ctx.fillRect(p.x, p.y, p.w, 12);
    }

    // Springs, Monitors, Rings, Shots, Badniks
    for (const sp of lvl.springs) { ctx.fillStyle = "#ff2a55"; ctx.fillRect(sp.x - 18, sp.y - (sp.a > 0 ? 8 : 0), 36, 8); }
    for (const m of lvl.monitors) {
        ctx.fillStyle = m.broken ? "#444" : "#1c2833"; ctx.fillRect(m.x - 16, m.y - 16, 32, 32);
        if (!m.broken) { ctx.fillStyle = m.type === 'rings' ? '#ffd700' : '#00e5ff'; ctx.beginPath(); ctx.arc(m.x, m.y, 7, 0, Math.PI * 2); ctx.fill(); }
    }
    for (const r of lvl.rings) {
        if (!r.got) { ctx.strokeStyle = "#ffd700"; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(r.x, r.y, 10, 0, Math.PI * 2); ctx.stroke(); }
    }
    for (const dr of dropRings) { ctx.strokeStyle = "#ffd700"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(dr.x, dr.y, 8, 0, Math.PI * 2); ctx.stroke(); }
    for (const s of shots) { ctx.fillStyle = '#8d6e63'; ctx.beginPath(); ctx.arc(s.x, s.y, 8, 0, Math.PI * 2); ctx.fill(); }
    for (const b of lvl.badniks) {
        if (!b.alive) continue;
        ctx.fillStyle = "#ff2a55"; ctx.beginPath(); ctx.arc(b.x, b.y, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(b.x + (b.vx > 0 ? 7 : -7), b.y - 4, 4, 0, Math.PI * 2); ctx.fill();
    }

    if (lvl.goal) {
        ctx.fillStyle = "#bdc3c7"; ctx.fillRect(lvl.goal.x - 4, lvl.goal.y - 75, 8, 75);
        ctx.fillStyle = lvl.goal.spun ? "#0066ff" : "#ff2a55"; ctx.fillRect(lvl.goal.x - 26, lvl.goal.y - 105, 52, 34);
    }

    if (lvl.boss && !lvl.boss.dead && lvl.boss.flash % 4 < 2) {
        const bs = lvl.boss;
        ctx.fillStyle = "#495057"; ctx.fillRect(bs.x - 36, bs.y - 42, 72, 82);
        ctx.fillStyle = "#ff2a55"; ctx.fillRect(bs.x - 24, bs.y - 24, 48, 22);
        ctx.fillStyle = "#ffd700"; ctx.fillRect(bs.x - 36, bs.y - 54, (bs.hp / bs.max) * 72, 8);
    }

    // Tails
    ctx.save(); ctx.translate(tails.x, tails.y); ctx.scale(tails.dir, 1);
    ctx.fillStyle = "#ff9900";
    ctx.beginPath(); ctx.ellipse(-16, 4 + Math.sin(tails.wag) * 7, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -2, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(4, 1, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Sonic
    if (sonic.invuln % 4 < 2) {
        ctx.save(); ctx.translate(sonic.x, sonic.y);
        if (sonic.shield) { ctx.strokeStyle = "rgba(0,229,255,0.85)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, sonic.r + 8, 0, Math.PI * 2); ctx.stroke(); }
        ctx.fillStyle = sonic.super ? "#ffd700" : "#0055ff";
        if (sonic.roll || sonic.dash > 0) {
            ctx.beginPath(); ctx.arc(0, 0, sonic.r, 0, Math.PI * 2); ctx.fill();
        } else {
            ctx.scale(sonic.dir, 1);
            ctx.beginPath(); ctx.arc(0, -2, sonic.r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#ffcc99"; ctx.beginPath(); ctx.arc(5, 2, 7, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#fff"; ctx.fillRect(3, -10, 5, 7);
            ctx.fillStyle = "#e74c3c"; ctx.fillRect(-8, 12, 16, 6);
        }
        ctx.restore();
    }

    for (const pt of parts) { ctx.fillStyle = pt.col; ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6); }
    ctx.restore();

    // HUD
    ctx.fillStyle = "#fff"; ctx.font = "900 18px 'Orbitron', sans-serif"; ctx.textAlign = "left";
    ctx.fillText("SCORE  " + score, 24, 34);
    ctx.fillStyle = sonic.rings === 0 ? "#ff2a55" : "#ffd700";
    ctx.fillText("RINGS  " + sonic.rings, 24, 60);
    ctx.fillStyle = "#fff";
    ctx.fillText("LIVES  " + lives, 24, 86);
    ctx.textAlign = "right";
    ctx.fillText(`${z.name} - ${z.act}`, canvas.width - 24, 34);
    ctx.textAlign = "left";

    if (sonic.rings >= 50 && !sonic.super) {
        ctx.fillStyle = "#00ff66"; ctx.font = "900 14px 'Orbitron'";
        ctx.fillText("★ PRESS [S] FOR SUPER SONIC! ★", 24, 114);
    }

    if (bannerT > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(canvas.width / 2 - 200, 75, 400, 48);
        ctx.strokeStyle = '#b026ff'; ctx.strokeRect(canvas.width / 2 - 200, 75, 400, 48);
        ctx.fillStyle = '#ffd700'; ctx.font = '900 20px "Orbitron"'; ctx.textAlign = 'center';
        ctx.fillText(banner, canvas.width / 2, 106); ctx.textAlign = 'left';
    }

    if (gameState === 'TITLE') {
        ctx.fillStyle = 'rgba(3,1,5,0.85)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.textAlign = 'center'; ctx.fillStyle = '#0066ff'; ctx.font = '900 46px "Orbitron"';
        ctx.fillText("SONIC THE HEDGEHOG 2", canvas.width / 2, 210);
        ctx.fillStyle = '#ffd700'; ctx.font = '700 18px "Orbitron"';
        ctx.fillText("8 UNIQUE ZONES • TAILS • SUPER SONIC", canvas.width / 2, 258);
        ctx.fillStyle = '#fff'; ctx.font = '600 19px "Plus Jakarta Sans"';
        ctx.fillText("Press SPACE or ENTER to Start", canvas.width / 2, 320);
        ctx.textAlign = 'left';
    } else if (gameState === 'INTRO') {
        ctx.fillStyle = 'rgba(3,1,5,0.8)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '900 38px "Orbitron"';
        ctx.fillText(z.name, canvas.width / 2, 240);
        ctx.fillStyle = '#ffd700'; ctx.font = '800 24px "Orbitron"';
        ctx.fillText(z.act, canvas.width / 2, 288); ctx.textAlign = 'left';
    } else if (gameState === 'GAMEOVER') {
        ctx.fillStyle = 'rgba(3,1,5,0.88)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.textAlign = 'center'; ctx.fillStyle = '#ff2a55'; ctx.font = '900 48px "Orbitron"';
        ctx.fillText("GAME OVER", canvas.width / 2, 240);
        ctx.fillStyle = '#fff'; ctx.font = '700 18px "Orbitron"';
        ctx.fillText("PRESS SPACE OR ENTER TO TRY AGAIN", canvas.width / 2, 295); ctx.textAlign = 'left';
    } else if (gameState === 'VICTORY') {
        ctx.fillStyle = 'rgba(3,1,5,0.88)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.textAlign = 'center'; ctx.fillStyle = '#ffd700'; ctx.font = '900 42px "Orbitron"';
        ctx.fillText("DEATH EGG DESTROYED!", canvas.width / 2, 210);
        ctx.fillStyle = '#fff'; ctx.font = '700 22px "Orbitron"';
        ctx.fillText("FINAL SCORE: " + score, canvas.width / 2, 265);
        ctx.fillText("PRESS SPACE TO PLAY AGAIN", canvas.width / 2, 315); ctx.textAlign = 'left';
    }
}

function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
}

loadLevel(0, false);
loop();
