import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, ArrowUp, Compass, Heart, Pause, Volume2, VolumeX, X} from 'lucide-react';
import {sound} from '../game/sound';
import {LevelDef} from '../types/game';
import {CompanionAvatarSvg} from './AnimatedCompanion';

interface GameCanvasProps {
  level: LevelDef;
  lives: number;
  score: number;
  isPaused: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onAddScore: (points: number) => void;
  onLoseLife: () => void;
  onOpenMathGate: () => void;
  mathGateSolved: boolean;
  onOpenPortal: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface EnemyRuntime {
  id: string;
  kind: 'skriatok' | 'chrobak' | 'havran';
  name: string;
  x: number;
  y: number;
  baseY: number;
  minX: number;
  maxX: number;
  speed: number;
  dir: number;
  amplitudeY: number;
  stunnedUntil: number;
}

const VIEW_W = 960;
const VIEW_H = 540;
const GRAVITY = 1480;
const MOVE_SPEED = 305;
const JUMP_VEL = -610;
const DOUBLE_JUMP_VEL = -540;

export const GameCanvas: React.FC<GameCanvasProps> = ({
  level,
  lives,
  score,
  isPaused,
  muted,
  onToggleMute,
  onPause,
  onAddScore,
  onLoseLife,
  onOpenMathGate,
  mathGateSolved,
  onOpenPortal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [collectedIds, setCollectedIds] = useState<string[]>([]);
  const [checkpointReached, setCheckpointReached] = useState(false);
  const [toast, setToast] = useState<{text: string; sticky: boolean} | null>({
    text: level.introMessage,
    sticky: true,
  });

  // Refs synced with latest props so animation loop stays clean
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;
  const gateSolvedRef = useRef(mathGateSolved);
  gateSolvedRef.current = mathGateSolved;
  const livesRef = useRef(lives);
  livesRef.current = lives;

  const callbacksRef = useRef({
    onAddScore,
    onLoseLife,
    onOpenMathGate,
    onOpenPortal,
  });
  callbacksRef.current = {
    onAddScore,
    onLoseLife,
    onOpenMathGate,
    onOpenPortal,
  };

  // Input state ref (keyboard + multi-touch pointers)
  const inputRef = useRef({
    left: false,
    right: false,
    jumpPressed: false,
    jumpQueued: false,
  });

  // Mutable simulation state
  const simRef = useRef({
    time: 0,
    playerX: 90,
    playerY: 400,
    vx: 0,
    vy: 0,
    w: 36,
    h: 48,
    facing: 1,
    onGround: false,
    jumpsRemaining: 2,
    coyoteTimer: 0,
    invincibleUntil: 0,
    safeX: 90,
    safeY: 400,
    checkpointLit: false,
    gateTriggered: false,
    portalTriggered: false,
    portalWarnCooldownUntil: 0,
    cameraX: 0,
    companionX: 45,
    companionY: 360,
    collectedSet: new Set<string>(),
    herbTriggered: new Set<number>(),
    mushroomBounceTimers: new Map<number, number>(),
    particles: [] as Particle[],
    enemies: [] as EnemyRuntime[],
  });

  // Reset simulation whenever level changes
  useEffect(() => {
    const s = simRef.current;
    s.time = 0;
    s.playerX = 90;
    s.playerY = 400;
    s.vx = 0;
    s.vy = 0;
    s.facing = 1;
    s.onGround = false;
    s.jumpsRemaining = 2;
    s.coyoteTimer = 0;
    s.invincibleUntil = 0;
    s.safeX = 90;
    s.safeY = 400;
    s.checkpointLit = false;
    s.gateTriggered = false;
    s.portalTriggered = false;
    s.portalWarnCooldownUntil = 0;
    s.cameraX = 0;
    s.companionX = 45;
    s.companionY = 360;
    s.collectedSet = new Set();
    s.herbTriggered = new Set();
    s.mushroomBounceTimers = new Map();
    s.particles = [];
    s.enemies = level.enemies.map((e) => ({
      id: e.id,
      kind: e.kind,
      name: e.name,
      x: e.x,
      y: e.y,
      baseY: e.y,
      minX: e.minX,
      maxX: e.maxX,
      speed: e.speed,
      dir: 1,
      amplitudeY: e.amplitudeY ?? 0,
      stunnedUntil: 0,
    }));
    setCollectedIds([]);
    setCheckpointReached(false);
    setToast({text: level.introMessage, sticky: true});
  }, [level]);

  // Gameplay toasts auto-hide after 3.8s; level intro banner stays visible until clicked
  useEffect(() => {
    if (!toast || toast.sticky) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  // Reset portal/gate re-trigger guard when modal closes
  useEffect(() => {
    if (!isPaused) {
      if (mathGateSolved) {
        simRef.current.gateTriggered = true;
      } else {
        // If player closed or lost life, allow re-entering after stepping away slightly
        const s = simRef.current;
        if (Math.abs(s.playerX - level.gateX) > 40) {
          s.gateTriggered = false;
        }
      }
      if (Math.abs(simRef.current.playerX - level.portalX) > 45) {
        simRef.current.portalTriggered = false;
      }
    }
  }, [isPaused, mathGateSolved, level.gateX, level.portalX]);

  const triggerJump = useCallback(() => {
    inputRef.current.jumpQueued = true;
  }, []);

  // Keyboard listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        inputRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        inputRef.current.right = true;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        if (!e.repeat) {
          triggerJump();
        }
        e.preventDefault();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        inputRef.current.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        inputRef.current.right = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [triggerJump]);

  // Main 60fps Game Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const spawnParticles = (x: number, y: number, color: string, count = 10) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const spd = 60 + Math.random() * 140;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 40,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          color,
          size: 3 + Math.random() * 3.5,
        });
      }
    };

    const hurtPlayer = (reasonText: string, respawnAtCheckpoint = false) => {
      const s = simRef.current;
      if (s.time < s.invincibleUntil) return;
      s.invincibleUntil = s.time + 1.5;
      sound.playHurt();
      spawnParticles(s.playerX + s.w / 2, s.playerY + s.h / 2, '#FB7185', 14);
      setToast({text: reasonText, sticky: false});
      callbacksRef.current.onLoseLife();

      if (respawnAtCheckpoint) {
        s.playerX = s.safeX;
        s.playerY = s.safeY - 12;
        s.vx = 0;
        s.vy = -120;
      } else {
        s.vy = -340;
        s.vx = -s.facing * 180;
      }
    };

    const getPlatformRect = (p: LevelDef['platforms'][number], t: number) => {
      let x = p.x;
      let y = p.y;
      let dx = 0;
      if (p.moving) {
        const offset = Math.sin(t * p.moving.speed) * p.moving.range;
        const prevOffset = Math.sin((t - 0.016) * p.moving.speed) * p.moving.range;
        if (p.moving.axis === 'x') {
          x += offset;
          dx = offset - prevOffset;
        } else {
          y += offset;
        }
      }
      return {x, y, w: p.w, h: p.h, dx, kind: p.kind};
    };

    const step = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.035);

      const s = simRef.current;

      if (!pausedRef.current && livesRef.current > 0) {
        s.time += dt;

        // Horizontal movement
        const moveDir = (inputRef.current.right ? 1 : 0) - (inputRef.current.left ? 1 : 0);
        if (moveDir !== 0) {
          s.vx = moveDir * MOVE_SPEED;
          s.facing = moveDir;
        } else {
          s.vx *= Math.pow(0.001, dt);
          if (Math.abs(s.vx) < 8) s.vx = 0;
        }

        // Coyote time
        if (s.onGround) {
          s.coyoteTimer = 0.11;
          s.jumpsRemaining = 2;
        } else {
          s.coyoteTimer = Math.max(0, s.coyoteTimer - dt);
        }

        // Jump handling (coyote + double jump)
        if (inputRef.current.jumpQueued) {
          inputRef.current.jumpQueued = false;
          if (s.coyoteTimer > 0) {
            s.vy = JUMP_VEL;
            s.onGround = false;
            s.coyoteTimer = 0;
            s.jumpsRemaining = 1;
            sound.playJump();
            spawnParticles(s.playerX + s.w / 2, s.playerY + s.h, '#BBF7D0', 6);
          } else if (s.jumpsRemaining > 0) {
            s.vy = DOUBLE_JUMP_VEL;
            s.jumpsRemaining = 0;
            sound.playJump();
            spawnParticles(s.playerX + s.w / 2, s.playerY + s.h, '#FDE68A', 8);
          }
        }

        const prevBottom = s.playerY + s.h;
        s.vy = Math.min(s.vy + GRAVITY * dt, 920);
        s.playerX += s.vx * dt;
        s.playerY += s.vy * dt;

        // World bounds & gate barrier
        if (s.playerX < 12) s.playerX = 12;
        if (s.playerX > level.worldWidth - s.w - 12) {
          s.playerX = level.worldWidth - s.w - 12;
        }

        // Check Math Gate trigger if not solved yet
        if (!gateSolvedRef.current && s.playerX + s.w >= level.gateX - 18) {
          s.playerX = level.gateX - s.w - 22;
          if (!s.gateTriggered) {
            s.gateTriggered = true;
            inputRef.current.left = false;
            inputRef.current.right = false;
            callbacksRef.current.onOpenMathGate();
          }
        }

        // Platform collisions
        s.onGround = false;
        for (const p of level.platforms) {
          const rect = getPlatformRect(p, s.time);
          const overlapX = s.playerX + s.w - 6 > rect.x && s.playerX + 6 < rect.x + rect.w;
          if (!overlapX) continue;

          if (rect.kind === 'grass') {
            // Solid top surface
            if (s.vy >= 0 && prevBottom <= rect.y + 18 && s.playerY + s.h >= rect.y) {
              s.playerY = rect.y - s.h;
              s.vy = 0;
              s.onGround = true;
            }
          } else {
            // Smooth one-way jump-through wooden/branch/stone platforms
            if (s.vy >= 0 && prevBottom <= rect.y + 16 && s.playerY + s.h >= rect.y) {
              s.playerY = rect.y - s.h;
              s.vy = 0;
              s.onGround = true;
              s.playerX += rect.dx;
            }
          }
        }

        // Bouncy mushrooms
        level.mushrooms.forEach((m, idx) => {
          const distX = Math.abs(s.playerX + s.w / 2 - m.x);
          const distY = Math.abs(s.playerY + s.h - (m.y - 16));
          if (s.vy >= 0 && distX < 30 && distY < 26) {
            s.vy = m.power;
            s.onGround = false;
            s.jumpsRemaining = 1;
            s.mushroomBounceTimers.set(idx, s.time + 0.35);
            sound.playBounce();
            spawnParticles(m.x, m.y - 16, '#FDE047', 12);
          }
        });

        // Interactive herbs (pollen sparkle!)
        level.herbs.forEach((h, idx) => {
          if (!s.herbTriggered.has(idx)) {
            if (Math.abs(s.playerX + s.w / 2 - h.x) < 28 && Math.abs(s.playerY + s.h - h.y) < 34) {
              s.herbTriggered.add(idx);
              sound.playHerbSparkle();
              spawnParticles(h.x, h.y - 16, '#86EFAC', 8);
              callbacksRef.current.onAddScore(5);
            }
          }
        });

        // Stream fall hazard
        for (const st of level.streams) {
          if (
            s.playerX + s.w / 2 > st.x + 8 &&
            s.playerX + s.w / 2 < st.x + st.w - 8 &&
            s.playerY + s.h > st.y + 8
          ) {
            hurtPlayer('Žblnk! Spadol si do horskej bystriny (−1 život).', true);
            break;
          }
        }

        // Pit safety net
        if (s.playerY > VIEW_H + 40) {
          hurtPlayer('Pozor na krok! (−1 život)', true);
        }

        // Checkpoint lantern
        if (!s.checkpointLit && Math.abs(s.playerX + s.w / 2 - level.checkpointX) < 38) {
          s.checkpointLit = true;
          s.safeX = level.checkpointX - 18;
          s.safeY = level.checkpointY - s.h;
          setCheckpointReached(true);
          sound.playCheckpoint();
          spawnParticles(level.checkpointX, level.checkpointY - 46, '#FBBF24', 18);
          setToast({text: 'Lesný lampášik zažatý! Checkpoint uložený.', sticky: false});
        }

        // Collectible Letters
        for (const l of level.letters) {
          if (s.collectedSet.has(l.id)) continue;
          const dx = s.playerX + s.w / 2 - l.x;
          const dy = s.playerY + s.h / 2 - l.y;
          if (Math.hypot(dx, dy) < 34) {
            s.collectedSet.add(l.id);
            const count = s.collectedSet.size;
            setCollectedIds(Array.from(s.collectedSet));
            sound.playLetterCollect(count);
            spawnParticles(l.x, l.y, l.char === 'Y' || l.char === 'Ý' ? '#F59E0B' : '#34D399', 14);
            callbacksRef.current.onAddScore(l.char === 'Y' || l.char === 'Ý' ? 40 : 25);
            if (count === level.letters.length) {
              s.portalTriggered = false;
              setToast({
                text: 'Skvelé! Máš všetky písmená. Vstúp do portálu PRÍBEH na konci lesa!',
                sticky: false,
              });
            }
          }
        }

        // Enemies update & collision
        for (const e of s.enemies) {
          if (e.kind === 'havran') {
            e.x += e.speed * e.dir * dt;
            if (e.x > e.maxX) {
              e.x = e.maxX;
              e.dir = -1;
            } else if (e.x < e.minX) {
              e.x = e.minX;
              e.dir = 1;
            }
            e.y = e.baseY + Math.sin(s.time * 3.2 + e.x * 0.02) * e.amplitudeY;
          } else {
            if (s.time >= e.stunnedUntil) {
              e.x += e.speed * e.dir * dt;
              if (e.x > e.maxX) {
                e.x = e.maxX;
                e.dir = -1;
              } else if (e.x < e.minX) {
                e.x = e.minX;
                e.dir = 1;
              }
            }
          }

          if (s.time < e.stunnedUntil) continue;

          const ex = e.x;
          const ey = e.kind === 'havran' ? e.y : e.y - 34;
          const ew = 36;
          const eh = 34;

          const hit =
            s.playerX + s.w - 6 > ex - ew / 2 &&
            s.playerX + 6 < ex + ew / 2 &&
            s.playerY + s.h - 4 > ey &&
            s.playerY + 6 < ey + eh;

          if (hit) {
            // Stomp if falling onto grounded enemy
            if (e.kind !== 'havran' && s.vy > 40 && s.playerY + s.h - 14 < ey + 14) {
              e.stunnedUntil = s.time + 3.5;
              s.vy = -450;
              s.jumpsRemaining = 1;
              sound.playStomp();
              spawnParticles(ex, ey + 10, '#A3E635', 12);
              callbacksRef.current.onAddScore(30);
            } else {
              hurtPlayer(`Au! Zrazil si sa s bytosťou (${e.name}) (−1 život).`, false);
            }
          }
        }

        // End Portal check
        const nearPortal =
          Math.abs(s.playerX + s.w / 2 - level.portalX) < 48 &&
          Math.abs(s.playerY + s.h - level.portalY) < 65;

        if (!nearPortal) {
          s.portalTriggered = false;
        }

        if (gateSolvedRef.current && nearPortal) {
          if (s.collectedSet.size < level.letters.length) {
            if (s.time >= s.portalWarnCooldownUntil) {
              const missing = level.letters.length - s.collectedSet.size;
              s.portalWarnCooldownUntil = s.time + 2.6;
              setToast({
                text: `Ešte ti chýba ${missing} písmen! Vráť sa po ne a potom vstúp do portálu.`,
                sticky: false,
              });
            }
          } else if (!s.portalTriggered) {
            s.portalTriggered = true;
            inputRef.current.left = false;
            inputRef.current.right = false;
            callbacksRef.current.onOpenPortal();
          }
        }

        // Camera smooth follow
        const targetCam = Math.max(0, Math.min(level.worldWidth - VIEW_W, s.playerX - VIEW_W * 0.36));
        s.cameraX += (targetCam - s.cameraX) * Math.min(1, dt * 8);

        // Companion follow
        const targetCompX = s.playerX - s.facing * 48;
        const targetCompY = s.playerY - 22 + Math.sin(s.time * 4) * 8;
        s.companionX += (targetCompX - s.companionX) * Math.min(1, dt * 5);
        s.companionY += (targetCompY - s.companionY) * Math.min(1, dt * 5);

        // Particles update
        s.particles = s.particles.filter((pt) => {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 420 * dt;
          pt.life -= dt;
          return pt.life > 0;
        });
      }

      // ================= RENDER =================
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          const targetW = Math.round(VIEW_W * dpr);
          const targetH = Math.round(VIEW_H * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          // 1. Sky Gradient & Volumetric Sunbeams
          const skyGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
          skyGrad.addColorStop(0, level.skyTop);
          skyGrad.addColorStop(0.68, level.skyBottom);
          skyGrad.addColorStop(1, '#ECFDF5');
          ctx.fillStyle = skyGrad;
          ctx.fillRect(0, 0, VIEW_W, VIEW_H);

          const sunX = 810 - s.cameraX * 0.04;
          const sunY = 78;
          ctx.save();
          // Soft diagonal sunbeams
          for (let b = 0; b < 3; b++) {
            const beamGrad = ctx.createLinearGradient(sunX, sunY, sunX - 240 - b * 140, VIEW_H);
            beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
            beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = beamGrad;
            ctx.beginPath();
            ctx.moveTo(sunX - 10, sunY);
            ctx.lineTo(sunX + 20, sunY);
            ctx.lineTo(sunX - 180 - b * 150, VIEW_H);
            ctx.lineTo(sunX - 310 - b * 150, VIEW_H);
            ctx.closePath();
            ctx.fill();
          }

          // Sun halo & core
          const sunHalo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 72);
          sunHalo.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
          sunHalo.addColorStop(0.45, 'rgba(253, 224, 71, 0.35)');
          sunHalo.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = sunHalo;
          ctx.beginPath();
          ctx.arc(sunX, sunY, 72, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
          ctx.fill();

          // Drifting stylized clouds
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          for (let c = 0; c < 4; c++) {
            const cx = ((c * 290 + s.time * 8 - s.cameraX * 0.08) % (VIEW_W + 220)) - 110;
            const cy = 58 + (c % 2) * 34;
            ctx.beginPath();
            ctx.arc(cx, cy, 20, 0, Math.PI * 2);
            ctx.arc(cx + 22, cy - 8, 24, 0, Math.PI * 2);
            ctx.arc(cx + 46, cy, 18, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // 2. Multi-Layer Parallax Mountain Peaks & Woodlands
          // Layer 2a: Distant misty peaks
          ctx.fillStyle = 'rgba(110, 231, 183, 0.55)';
          ctx.beginPath();
          ctx.moveTo(0, VIEW_H);
          for (let x = 0; x <= VIEW_W + 60; x += 60) {
            const wx = x + s.cameraX * 0.1;
            const y = 248 + Math.sin(wx * 0.0032) * 44 + Math.cos(wx * 0.0075) * 26;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(VIEW_W, VIEW_H);
          ctx.closePath();
          ctx.fill();

          // Layer 2b: Pine-studded distant ridge
          ctx.fillStyle = '#6EE7B7';
          ctx.beginPath();
          ctx.moveTo(0, VIEW_H);
          for (let x = 0; x <= VIEW_W + 30; x += 30) {
            const wx = x + s.cameraX * 0.22;
            const base = 308 + Math.sin(wx * 0.005 + 0.8) * 30;
            const spire = ((Math.floor(wx / 30) % 3) === 0 ? -16 : 0);
            ctx.lineTo(x, base + spire);
          }
          ctx.lineTo(VIEW_W, VIEW_H);
          ctx.closePath();
          ctx.fill();

          // Layer 2c: Mid-ground rolling forest meadow
          const midHillGrad = ctx.createLinearGradient(0, 330, 0, VIEW_H);
          midHillGrad.addColorStop(0, '#34D399');
          midHillGrad.addColorStop(1, '#10B981');
          ctx.fillStyle = midHillGrad;
          ctx.beginPath();
          ctx.moveTo(0, VIEW_H);
          for (let x = 0; x <= VIEW_W + 40; x += 40) {
            const wx = x + s.cameraX * 0.36;
            const y = 358 + Math.sin(wx * 0.006 + 1.4) * 24;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(VIEW_W, VIEW_H);
          ctx.closePath();
          ctx.fill();

          // Layer 2d: Detailed Birch, Oak & Pine Woodland Trees
          for (let tx = 70; tx < level.worldWidth; tx += 195) {
            const sx = tx - s.cameraX * 0.56;
            if (sx < -130 || sx > VIEW_W + 130) continue;
            const treeType = Math.floor(tx / 195) % 3;

            if (treeType === 0) {
              // Silver Birch
              ctx.fillStyle = '#F5F5F4';
              ctx.fillRect(sx - 9, 205, 18, 265);
              ctx.fillStyle = '#D6D3D1';
              ctx.fillRect(sx + 2, 205, 7, 265);
              ctx.fillStyle = '#44403C';
              ctx.fillRect(sx - 9, 245, 9, 4);
              ctx.fillRect(sx - 1, 295, 10, 4);
              ctx.fillRect(sx - 8, 345, 11, 4);
              ctx.fillStyle = 'rgba(34, 197, 94, 0.85)';
              ctx.beginPath();
              ctx.arc(sx, 190, 52, 0, Math.PI * 2);
              ctx.arc(sx - 34, 214, 34, 0, Math.PI * 2);
              ctx.arc(sx + 34, 214, 34, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = 'rgba(134, 239, 172, 0.5)';
              ctx.beginPath();
              ctx.arc(sx - 12, 174, 24, 0, Math.PI * 2);
              ctx.fill();
            } else if (treeType === 1) {
              // Deep Woodland Pine
              ctx.fillStyle = '#78350F';
              ctx.fillRect(sx - 8, 285, 16, 185);
              const tiers = [
                {y: 135, w: 32, h: 72, color: '#15803D'},
                {y: 185, w: 46, h: 76, color: '#166534'},
                {y: 240, w: 58, h: 80, color: '#14532D'},
              ];
              for (const tr of tiers) {
                ctx.fillStyle = tr.color;
                ctx.beginPath();
                ctx.moveTo(sx, tr.y);
                ctx.lineTo(sx - tr.w, tr.y + tr.h);
                ctx.lineTo(sx + tr.w, tr.y + tr.h);
                ctx.closePath();
                ctx.fill();
              }
            } else {
              // Ancient Oak with forked branch
              ctx.fillStyle = '#78350F';
              ctx.fillRect(sx - 12, 220, 24, 250);
              ctx.fillStyle = '#92400E';
              ctx.fillRect(sx - 6, 220, 8, 250);
              ctx.fillStyle = 'rgba(21, 128, 61, 0.88)';
              ctx.beginPath();
              ctx.arc(sx, 195, 58, 0, Math.PI * 2);
              ctx.arc(sx - 38, 218, 38, 0, Math.PI * 2);
              ctx.arc(sx + 38, 218, 38, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = 'rgba(74, 222, 128, 0.35)';
              ctx.beginPath();
              ctx.arc(sx - 14, 176, 28, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // World-space transform
          ctx.save();
          ctx.translate(-s.cameraX, 0);

          // 3. Scenic Cattle (Dobytok: býk, kobyla, byvol, teliatko)
          for (const c of level.cattle) {
            const bob = Math.sin(s.time * 2 + c.x * 0.01) * 1.6;
            const tailWag = Math.sin(s.time * 4.5 + c.x) * 4;
            ctx.save();
            ctx.translate(c.x, c.y + bob);

            // Ground shadow
            ctx.fillStyle = 'rgba(20, 83, 45, 0.18)';
            ctx.beginPath();
            ctx.ellipse(2, 28 - bob, 28, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            const bodyColor =
              c.animal === 'byvol'
                ? '#3F3F46'
                : c.animal === 'kobyla'
                  ? '#92400E'
                  : c.animal === 'byk'
                    ? '#78350F'
                    : '#FEF3C7';
            const shadeColor =
              c.animal === 'byvol'
                ? '#27272A'
                : c.animal === 'kobyla'
                  ? '#78350F'
                  : c.animal === 'byk'
                    ? '#451A03'
                    : '#FDE68A';

            // Tail
            ctx.strokeStyle = shadeColor;
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-24, -4);
            ctx.quadraticCurveTo(-33, 2 + tailWag, -30, 12 + tailWag);
            ctx.stroke();

            // Back legs
            ctx.fillStyle = shadeColor;
            ctx.fillRect(-16, 10, 6, 18);
            ctx.fillRect(9, 10, 6, 18);

            // Body with subtle belly shading
            ctx.fillStyle = bodyColor;
            ctx.beginPath();
            ctx.roundRect(-25, -14, 50, 27, 11);
            ctx.fill();

            // Spots for teliatko
            if (c.animal === 'teliatko') {
              ctx.fillStyle = '#B45309';
              ctx.beginPath();
              ctx.arc(-7, -4, 7.5, 0, Math.PI * 2);
              ctx.arc(10, 2, 5.5, 0, Math.PI * 2);
              ctx.fill();
            }

            // Front legs & hooves
            ctx.fillStyle = bodyColor;
            ctx.fillRect(-20, 10, 6, 18);
            ctx.fillRect(14, 10, 6, 18);
            ctx.fillStyle = '#1C1917';
            ctx.fillRect(-20, 24, 6, 4);
            ctx.fillRect(14, 24, 6, 4);

            // Head & muzzle
            ctx.fillStyle = bodyColor;
            ctx.beginPath();
            ctx.arc(26, -10, 12.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = c.animal === 'teliatko' ? '#FECACA' : '#FDE68A';
            ctx.beginPath();
            ctx.ellipse(33, -7, 6, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();

            // Horns or mane + bell
            if (c.animal === 'byk' || c.animal === 'byvol') {
              ctx.strokeStyle = '#FEF3C7';
              ctx.lineWidth = 3.2;
              ctx.beginPath();
              ctx.moveTo(21, -20);
              ctx.quadraticCurveTo(14, -29, 20, -31);
              ctx.moveTo(30, -20);
              ctx.quadraticCurveTo(37, -29, 32, -31);
              ctx.stroke();
            } else if (c.animal === 'kobyla') {
              ctx.fillStyle = '#451A03';
              ctx.fillRect(14, -22, 6, 16);
            } else {
              // Gold bell on teliatko
              ctx.fillStyle = '#F59E0B';
              ctx.beginPath();
              ctx.arc(18, 4, 3.5, 0, Math.PI * 2);
              ctx.fill();
            }

            // Expressive eye
            ctx.fillStyle = '#111827';
            ctx.beginPath();
            ctx.arc(29, -12, 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(28.4, -12.7, 0.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 4. Streams (Bystriny) with submerged riverbed stones & sparkling waves
          for (const st of level.streams) {
            const waterGrad = ctx.createLinearGradient(0, st.y, 0, st.y + st.h);
            waterGrad.addColorStop(0, '#38BDF8');
            waterGrad.addColorStop(0.55, '#0EA5E9');
            waterGrad.addColorStop(1, '#0369A1');
            ctx.fillStyle = waterGrad;
            ctx.fillRect(st.x, st.y, st.w, st.h);

            // Submerged river pebbles
            ctx.fillStyle = 'rgba(12, 74, 110, 0.35)';
            for (let px = st.x + 18; px < st.x + st.w - 16; px += 34) {
              ctx.beginPath();
              ctx.ellipse(px, st.y + 42 + ((px % 3) * 6), 11, 5, 0, 0, Math.PI * 2);
              ctx.fill();
            }

            // Two animated foaming wave crests
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            for (let wx = st.x; wx <= st.x + st.w; wx += 10) {
              const wy = st.y + 7 + Math.sin(wx * 0.11 + s.time * 5.8) * 3.2;
              if (wx === st.x) ctx.moveTo(wx, wy);
              else ctx.lineTo(wx, wy);
            }
            ctx.stroke();

            ctx.strokeStyle = 'rgba(186, 230, 253, 0.6)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let wx = st.x; wx <= st.x + st.w; wx += 12) {
              const wy = st.y + 20 + Math.cos(wx * 0.09 + s.time * 4.5) * 2.5;
              if (wx === st.x) ctx.moveTo(wx, wy);
              else ctx.lineTo(wx, wy);
            }
            ctx.stroke();
          }

          // 5. Textured Platforms (Grass Turf, Mossy Stone, Planked Wood, Leafy Branches)
          for (const p of level.platforms) {
            const r = getPlatformRect(p, s.time);
            if (r.kind === 'grass') {
              // Layered earth soil
              const dirtGrad = ctx.createLinearGradient(0, r.y + 14, 0, r.y + r.h);
              dirtGrad.addColorStop(0, '#92400E');
              dirtGrad.addColorStop(1, '#451A03');
              ctx.fillStyle = dirtGrad;
              ctx.fillRect(r.x, r.y + 12, r.w, r.h - 12);

              // Soil pebbles for texture
              ctx.fillStyle = 'rgba(120, 53, 15, 0.55)';
              for (let px = r.x + 24; px < r.x + r.w - 20; px += 52) {
                ctx.beginPath();
                ctx.ellipse(px, r.y + 38 + ((px % 5) * 4), 8, 4.5, 0.2, 0, Math.PI * 2);
                ctx.fill();
              }

              // Emerald grass cap
              ctx.fillStyle = '#15803D';
              ctx.beginPath();
              ctx.roundRect(r.x, r.y, r.w, 22, [10, 10, 5, 5]);
              ctx.fill();
              ctx.fillStyle = '#22C55E';
              ctx.beginPath();
              ctx.roundRect(r.x + 3, r.y, r.w - 6, 10, [8, 8, 2, 2]);
              ctx.fill();

              // Little grass blades & daisies
              ctx.fillStyle = '#4ADE80';
              for (let gx = r.x + 18; gx < r.x + r.w - 18; gx += 46) {
                ctx.beginPath();
                ctx.moveTo(gx, r.y);
                ctx.lineTo(gx + 3, r.y - 6);
                ctx.lineTo(gx + 6, r.y);
                ctx.fill();
              }
            } else if (r.kind === 'stone') {
              // Beveled mossy river boulder
              ctx.fillStyle = '#475569';
              ctx.beginPath();
              ctx.roundRect(r.x, r.y, r.w, r.h, 11);
              ctx.fill();
              ctx.fillStyle = '#64748B';
              ctx.beginPath();
              ctx.roundRect(r.x + 3, r.y + 2, r.w - 6, r.h - 7, 9);
              ctx.fill();
              ctx.fillStyle = '#94A3B8';
              ctx.beginPath();
              ctx.roundRect(r.x + 8, r.y + 3, r.w - 16, 5, 4);
              ctx.fill();
              // Moss patch
              ctx.fillStyle = '#22C55E';
              ctx.beginPath();
              ctx.roundRect(r.x + 10, r.y, Math.min(34, r.w * 0.35), 6, 3);
              ctx.fill();
            } else if (r.kind === 'wood') {
              // Planked timber bridge
              ctx.fillStyle = '#78350F';
              ctx.beginPath();
              ctx.roundRect(r.x, r.y, r.w, r.h, 7);
              ctx.fill();
              ctx.fillStyle = '#B45309';
              ctx.beginPath();
              ctx.roundRect(r.x + 3, r.y + 2, r.w - 6, r.h - 7, 5);
              ctx.fill();
              ctx.fillStyle = '#D97706';
              ctx.fillRect(r.x + 8, r.y + 4, r.w - 16, 4);
              // Iron rivets & plank seams
              ctx.fillStyle = '#451A03';
              for (let bx = r.x + 28; bx < r.x + r.w - 12; bx += 32) {
                ctx.fillRect(bx, r.y + 2, 2, r.h - 4);
                ctx.beginPath();
                ctx.arc(bx - 6, r.y + 8, 2, 0, Math.PI * 2);
                ctx.fill();
              }
            } else {
              // Leafy branch bough
              ctx.fillStyle = '#78350F';
              ctx.beginPath();
              ctx.roundRect(r.x, r.y + 6, r.w, r.h - 6, 8);
              ctx.fill();
              ctx.fillStyle = '#92400E';
              ctx.fillRect(r.x + 8, r.y + 10, r.w - 16, 4);
              ctx.fillStyle = '#16A34A';
              ctx.beginPath();
              ctx.roundRect(r.x, r.y, r.w, 12, 6);
              ctx.fill();
              ctx.fillStyle = '#4ADE80';
              ctx.beginPath();
              ctx.roundRect(r.x + 6, r.y + 2, r.w - 12, 4, 3);
              ctx.fill();
            }
          }

          // 6. Herbs (Byliny) with subtle botanical sparkle
          level.herbs.forEach((h, idx) => {
            const sway = Math.sin(s.time * 2.5 + h.x * 0.04) * 3;
            const touched = s.herbTriggered.has(idx);
            ctx.save();
            ctx.translate(h.x, h.y);

            if (!touched) {
              ctx.fillStyle = `rgba(134, 239, 172, ${0.22 + Math.sin(s.time * 4 + idx) * 0.1})`;
              ctx.beginPath();
              ctx.arc(0, -16, 18, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.strokeStyle = '#15803D';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(sway, -15, sway * 1.5, -26);
            ctx.moveTo(-7, 0);
            ctx.quadraticCurveTo(-8 + sway, -11, -11 + sway, -20);
            ctx.moveTo(7, 0);
            ctx.quadraticCurveTo(8 + sway, -11, 11 + sway, -20);
            ctx.stroke();

            const flowerColor =
              h.species === 'materina_duska'
                ? '#C084FC'
                : h.species === 'rumanček'
                  ? '#FFFFFF'
                  : h.species === 'zvonček'
                    ? '#60A5FA'
                    : '#4ADE80';
            ctx.fillStyle = flowerColor;
            ctx.beginPath();
            ctx.arc(sway * 1.5, -27, 6, 0, Math.PI * 2);
            ctx.arc(-11 + sway, -21, 4.5, 0, Math.PI * 2);
            ctx.arc(11 + sway, -21, 4.5, 0, Math.PI * 2);
            ctx.fill();
            if (h.species === 'rumanček') {
              ctx.fillStyle = '#FACC15';
              ctx.beginPath();
              ctx.arc(sway * 1.5, -27, 2.8, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          });

          // 7. Bouncy Woodland Mushrooms
          level.mushrooms.forEach((m, idx) => {
            const activeUntil = s.mushroomBounceTimers.get(idx) ?? 0;
            const squish = s.time < activeUntil ? 0.7 : 1;
            ctx.save();
            ctx.translate(m.x, m.y);
            ctx.scale(1 / squish, squish);
            // Stem with shading
            ctx.fillStyle = '#FEF3C7';
            ctx.beginPath();
            ctx.roundRect(-9, -20, 18, 20, 4);
            ctx.fill();
            ctx.fillStyle = '#FDE68A';
            ctx.fillRect(1, -20, 8, 20);
            // Gills rim
            ctx.fillStyle = '#991B1B';
            ctx.beginPath();
            ctx.ellipse(0, -18, 23, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            // Cap
            ctx.fillStyle = '#DC2626';
            ctx.beginPath();
            ctx.arc(0, -18, 23, Math.PI, 0);
            ctx.fill();
            // Spots
            ctx.fillStyle = '#FFFBEB';
            ctx.beginPath();
            ctx.arc(-10, -28, 3.8, 0, Math.PI * 2);
            ctx.arc(6, -32, 4.2, 0, Math.PI * 2);
            ctx.arc(13, -23, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });

          // 8. Checkpoint Ranger Lantern Post
          {
            const cx = level.checkpointX;
            const cy = level.checkpointY;
            ctx.save();
            // Wooden post
            ctx.fillStyle = '#78350F';
            ctx.fillRect(cx - 5, cy - 68, 10, 68);
            ctx.fillStyle = '#92400E';
            ctx.fillRect(cx - 14, cy - 68, 28, 7);
            // Fluttering checkpoint flag
            ctx.fillStyle = s.checkpointLit ? '#F59E0B' : '#94A3B8';
            ctx.beginPath();
            ctx.moveTo(cx + 5, cy - 64);
            ctx.lineTo(cx + 28, cy - 57 + Math.sin(s.time * 6) * 2);
            ctx.lineTo(cx + 5, cy - 50);
            ctx.closePath();
            ctx.fill();
            // Lantern frame
            ctx.fillStyle = '#292524';
            ctx.beginPath();
            ctx.roundRect(cx - 9, cy - 53, 18, 20, 4);
            ctx.fill();
            ctx.fillStyle = s.checkpointLit ? '#FDE047' : '#CBD5E1';
            ctx.beginPath();
            ctx.roundRect(cx - 6, cy - 50, 12, 14, 3);
            ctx.fill();
            if (s.checkpointLit) {
              const halo = ctx.createRadialGradient(cx, cy - 43, 4, cx, cy - 43, 34);
              halo.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
              halo.addColorStop(1, 'rgba(253, 224, 71, 0)');
              ctx.fillStyle = halo;
              ctx.beginPath();
              ctx.arc(cx, cy - 43, 34 + Math.sin(s.time * 6) * 3, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // 9. Carved Stone & Timber Magic Gate
          {
            const gx = level.gateX;
            const gy = level.gateY;
            const solved = gateSolvedRef.current;
            ctx.save();
            // Stone base plinths
            ctx.fillStyle = '#475569';
            ctx.fillRect(gx - 32, gy - 14, 22, 14);
            ctx.fillRect(gx + 10, gy - 14, 22, 14);
            // Pillars
            ctx.fillStyle = solved ? '#15803D' : '#78350F';
            ctx.fillRect(gx - 28, gy - 114, 16, 100);
            ctx.fillRect(gx + 12, gy - 114, 16, 100);
            // Carved arch lintel
            ctx.fillStyle = solved ? '#166534' : '#451A03';
            ctx.beginPath();
            ctx.roundRect(gx - 36, gy - 130, 72, 26, 10);
            ctx.fill();
            // Mossy accents
            ctx.fillStyle = '#22C55E';
            ctx.beginPath();
            ctx.roundRect(gx - 26, gy - 132, 24, 6, 3);
            ctx.fill();

            if (!solved) {
              // Shimmering rune force-field
              const gateGrad = ctx.createLinearGradient(gx - 12, gy - 104, gx + 12, gy);
              gateGrad.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
              gateGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.28)');
              gateGrad.addColorStop(1, 'rgba(251, 191, 36, 0.55)');
              ctx.fillStyle = gateGrad;
              ctx.fillRect(gx - 12, gy - 104, 24, 104);

              ctx.fillStyle = '#FEF08A';
              ctx.font = '800 20px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.fillText(level.mathChallenge.operation === 'div' ? ':' : '×', gx, gy - 111);
            } else {
              ctx.fillStyle = '#BBF7D0';
              ctx.font = '800 16px "Outfit", sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('✓', gx, gy - 111);
            }
            ctx.restore();
          }

          // 10. End Story Monolith Portal
          {
            const px = level.portalX;
            const py = level.portalY;
            const ready = s.collectedSet.size >= level.letters.length;
            ctx.save();
            // Outer stone arch
            ctx.fillStyle = ready ? '#14532D' : '#4C1D95';
            ctx.beginPath();
            ctx.arc(px, py - 50, 42, Math.PI, 0);
            ctx.lineTo(px + 42, py);
            ctx.lineTo(px - 42, py);
            ctx.closePath();
            ctx.fill();

            // Glowing inner portal vortex
            const vortexGrad = ctx.createRadialGradient(px, py - 42, 4, px, py - 42, 34);
            if (ready) {
              vortexGrad.addColorStop(0, '#FEF08A');
              vortexGrad.addColorStop(0.6, '#22C55E');
              vortexGrad.addColorStop(1, '#15803D');
            } else {
              vortexGrad.addColorStop(0, '#EDE9FE');
              vortexGrad.addColorStop(0.65, '#8B5CF6');
              vortexGrad.addColorStop(1, '#5B21B6');
            }
            ctx.fillStyle = vortexGrad;
            ctx.beginPath();
            ctx.arc(px, py - 48, 28 + Math.sin(s.time * 4) * 2.2, Math.PI, 0);
            ctx.lineTo(px + 28, py);
            ctx.lineTo(px - 28, py);
            ctx.closePath();
            ctx.fill();

            // Floating capstone gem
            ctx.fillStyle = ready ? '#FACC15' : '#C4B5FD';
            ctx.beginPath();
            ctx.moveTo(px, py - 102);
            ctx.lineTo(px + 7, py - 94);
            ctx.lineTo(px, py - 86);
            ctx.lineTo(px - 7, py - 94);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = ready ? '#14532D' : '#FEF3C7';
            ctx.font = '800 12px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('PRÍBEH', px, py - 52);

            // Status pill above portal
            ctx.fillStyle = ready ? 'rgba(20, 83, 45, 0.9)' : 'rgba(76, 29, 149, 0.88)';
            ctx.beginPath();
            ctx.roundRect(px - 38, py - 126, 76, 20, 8);
            ctx.fill();
            ctx.fillStyle = ready ? '#FEF08A' : '#EDE9FE';
            ctx.font = 'bold 11px "JetBrains Mono", monospace';
            ctx.fillText(
              ready ? 'OTVORENÉ!' : `${s.collectedSet.size}/${level.letters.length}`,
              px,
              py - 112,
            );
            ctx.restore();
          }

          // 11. Icon-Inspired Collectible Letter Medallions
          for (const l of level.letters) {
            if (s.collectedSet.has(l.id)) continue;
            const bobY = l.y + Math.sin(s.time * 3.5 + l.x * 0.02) * 5;
            const isY = l.char === 'Y' || l.char === 'Ý';

            ctx.save();
            // Outer glow
            ctx.fillStyle = isY ? 'rgba(245, 158, 11, 0.28)' : 'rgba(34, 197, 94, 0.26)';
            ctx.beginPath();
            ctx.arc(l.x, bobY, 23, 0, Math.PI * 2);
            ctx.fill();

            // Medallion body & bevel rim
            ctx.fillStyle = isY ? '#F59E0B' : '#FFFBEB';
            ctx.strokeStyle = isY ? '#FEF08A' : '#15803D';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(l.x, bobY, 16.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Subtle inner highlight ring
            ctx.strokeStyle = isY ? 'rgba(120, 53, 15, 0.35)' : 'rgba(21, 128, 61, 0.22)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(l.x, bobY, 12.5, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = isY ? '#FFFFFF' : '#14532D';
            ctx.font = '800 17px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(l.char, l.x, bobY + 1);
            ctx.restore();
          }

          // 12. Stylized Evil Forest Creatures (Zlé bytosti v lese — calm & readable!)
          for (const e of s.enemies) {
            const stunned = s.time < e.stunnedUntil;
            const stepBob = stunned ? 0 : Math.abs(Math.sin(s.time * 7 + e.x * 0.05)) * 2.5;
            ctx.save();
            ctx.translate(e.x, (e.kind === 'havran' ? e.y : e.y - 18) - stepBob);
            if (stunned) ctx.globalAlpha = 0.42;
            if (e.dir < 0) ctx.scale(-1, 1);

            if (e.kind === 'skriatok') {
              // Moss Goblin Warrior
              // Little feet
              ctx.fillStyle = '#1C1917';
              ctx.fillRect(-10, 12, 7, 6);
              ctx.fillRect(3, 12, 7, 6);
              // Body & mossy cloak
              ctx.fillStyle = '#3F6212';
              ctx.beginPath();
              ctx.roundRect(-15, -12, 30, 26, 9);
              ctx.fill();
              // Pointed goblin hood/ears
              ctx.fillStyle = '#4D7C0F';
              ctx.beginPath();
              ctx.moveTo(-14, -8);
              ctx.lineTo(-24, -18);
              ctx.lineTo(-6, -15);
              ctx.closePath();
              ctx.fill();
              ctx.beginPath();
              ctx.moveTo(-12, -10);
              ctx.lineTo(0, -24);
              ctx.lineTo(13, -10);
              ctx.closePath();
              ctx.fill();
              // Glowing eyes & scowl
              ctx.fillStyle = '#FDE047';
              ctx.beginPath();
              ctx.arc(-4, -3, 3.6, 0, Math.PI * 2);
              ctx.arc(7, -3, 3.6, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#1C1917';
              ctx.beginPath();
              ctx.arc(-3, -3, 1.5, 0, Math.PI * 2);
              ctx.arc(8, -3, 1.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillRect(-5, 5, 12, 3);
            } else if (e.kind === 'chrobak') {
              // Armored Thistle Beetle
              // Scuttling legs
              ctx.strokeStyle = '#3B0764';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.moveTo(-12, 10);
              ctx.lineTo(-16, 17);
              ctx.moveTo(0, 10);
              ctx.lineTo(0, 17);
              ctx.moveTo(12, 10);
              ctx.lineTo(16, 17);
              ctx.stroke();
              // Armored carapace
              ctx.fillStyle = '#581C87';
              ctx.beginPath();
              ctx.arc(0, 10, 19, Math.PI, 0);
              ctx.fill();
              ctx.fillStyle = '#7E22CE';
              ctx.beginPath();
              ctx.arc(-3, 8, 13, Math.PI, 0);
              ctx.fill();
              // Crystalline spikes
              ctx.fillStyle = '#C084FC';
              ctx.beginPath();
              ctx.moveTo(-11, -6);
              ctx.lineTo(-6, -19);
              ctx.lineTo(-1, -9);
              ctx.lineTo(5, -20);
              ctx.lineTo(10, -7);
              ctx.fill();
              // Glowing visor eyes
              ctx.fillStyle = '#FEF08A';
              ctx.beginPath();
              ctx.arc(10, 3, 3.2, 0, Math.PI * 2);
              ctx.fill();
            } else {
              // Swooping Shadow Raven
              const flap = Math.sin(s.time * 14) * 11;
              ctx.fillStyle = '#1E1B4B';
              ctx.beginPath();
              ctx.ellipse(0, 0, 19, 11, 0, 0, Math.PI * 2);
              ctx.fill();
              // Tail feathers
              ctx.beginPath();
              ctx.moveTo(-16, -2);
              ctx.lineTo(-27, -7);
              ctx.lineTo(-25, 4);
              ctx.closePath();
              ctx.fill();
              // Layered flapping wing
              ctx.fillStyle = '#312E81';
              ctx.beginPath();
              ctx.moveTo(-5, -4);
              ctx.lineTo(-15, -21 + flap);
              ctx.lineTo(8, -4);
              ctx.closePath();
              ctx.fill();
              // Sharp amber beak & glowing eye
              ctx.fillStyle = '#F59E0B';
              ctx.beginPath();
              ctx.moveTo(17, -2);
              ctx.lineTo(28, 2);
              ctx.lineTo(17, 5);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = '#FB7185';
              ctx.beginPath();
              ctx.arc(11, -3, 2.6, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // 13. Detailed Animated Companion Sprite
          {
            ctx.save();
            ctx.translate(s.companionX, s.companionY);
            const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 20);
            aura.addColorStop(0, 'rgba(254, 243, 199, 0.65)');
            aura.addColorStop(1, 'rgba(254, 243, 199, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(0, 0, 20, 0, Math.PI * 2);
            ctx.fill();

            if (level.companion === 'bylinka') {
              const wingFlap = Math.sin(s.time * 16) * 0.35;
              ctx.fillStyle = '#BBF7D0';
              ctx.beginPath();
              ctx.ellipse(-9, 1, 7, 10, -0.4 + wingFlap, 0, Math.PI * 2);
              ctx.ellipse(9, 1, 7, 10, 0.4 - wingFlap, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#16A34A';
              ctx.beginPath();
              ctx.arc(0, 3, 9, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#FDE68A';
              ctx.beginPath();
              ctx.arc(0, -4, 7.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#FACC15';
              ctx.beginPath();
              ctx.arc(0, -11, 3, 0, Math.PI * 2);
              ctx.fill();
            } else if (level.companion === 'sovicka') {
              ctx.fillStyle = '#92400E';
              ctx.beginPath();
              ctx.ellipse(0, 1, 11, 13, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#FEF3C7';
              ctx.beginPath();
              ctx.ellipse(0, 4, 7, 8, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath();
              ctx.arc(-4, -3, 3.5, 0, Math.PI * 2);
              ctx.arc(4, -3, 3.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#1E293B';
              ctx.beginPath();
              ctx.arc(-4, -3, 1.6, 0, Math.PI * 2);
              ctx.arc(4, -3, 1.6, 0, Math.PI * 2);
              ctx.fill();
            } else if (level.companion === 'bubi') {
              ctx.fillStyle = '#FFFBEB';
              ctx.beginPath();
              ctx.roundRect(-10, -9, 20, 18, 6);
              ctx.fill();
              ctx.fillStyle = '#B45309';
              ctx.beginPath();
              ctx.arc(-4, -3, 4, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#FDE68A';
              ctx.fillRect(-11, -13, 4, 5);
              ctx.fillRect(7, -13, 4, 5);
              ctx.fillStyle = '#1E293B';
              ctx.beginPath();
              ctx.arc(-3, -1, 1.8, 0, Math.PI * 2);
              ctx.arc(5, -1, 1.8, 0, Math.PI * 2);
              ctx.fill();
            } else {
              // Mini Bystrík sprite
              ctx.fillStyle = '#16A34A';
              ctx.beginPath();
              ctx.roundRect(-8, -2, 16, 14, 4);
              ctx.fill();
              ctx.fillStyle = '#FDE68A';
              ctx.beginPath();
              ctx.roundRect(-8, -13, 16, 12, 4);
              ctx.fill();
              ctx.fillStyle = '#14532D';
              ctx.fillRect(-11, -15, 22, 4);
            }
            ctx.restore();
          }

          // 14. Playable Roblox-Style Forest Ranger Hero (Bystrík Horár)
          {
            const blink = s.time < s.invincibleUntil && Math.floor(s.time * 14) % 2 === 0;
            if (!blink) {
              // Ground shadow when standing or near ground
              if (s.onGround) {
                ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
                ctx.beginPath();
                ctx.ellipse(s.playerX + s.w / 2, s.playerY + s.h + 1, 16, 4.5, 0, 0, Math.PI * 2);
                ctx.fill();
              }

              ctx.save();
              ctx.translate(s.playerX + s.w / 2, s.playerY + s.h / 2);
              if (s.facing < 0) ctx.scale(-1, 1);

              const running = Math.abs(s.vx) > 25 && s.onGround;
              const jumping = !s.onGround;
              const stride = running ? Math.sin(s.time * 16) * 7 : jumping ? 4 : 0;
              const lean = running ? 0.06 : jumping ? -0.05 : 0;
              ctx.rotate(lean);

              // Explorer wooden backpack behind torso
              ctx.fillStyle = '#78350F';
              ctx.strokeStyle = '#451A03';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.roundRect(-16, -6, 8, 19, 3);
              ctx.fill();
              ctx.stroke();

              // Back arm (Roblox blocky arm)
              ctx.save();
              ctx.translate(-3, -4);
              ctx.rotate((-stride * 0.08));
              ctx.fillStyle = '#15803D';
              ctx.beginPath();
              ctx.roundRect(-4, 0, 8, 16, 3);
              ctx.fill();
              ctx.fillStyle = '#FDE68A';
              ctx.beginPath();
              ctx.roundRect(-3.5, 13, 7, 5, 2);
              ctx.fill();
              ctx.restore();

              // Back blocky leg & boot
              ctx.save();
              ctx.translate(-3 - stride * 0.45, 10);
              ctx.fillStyle = '#166534';
              ctx.fillRect(-4, 0, 8, 9);
              ctx.fillStyle = '#78350F';
              ctx.beginPath();
              ctx.roundRect(-4.5, 8, 9, 6, 2);
              ctx.fill();
              ctx.restore();

              // Front blocky leg & boot
              ctx.save();
              ctx.translate(3 + stride * 0.45, 10);
              ctx.fillStyle = '#15803D';
              ctx.fillRect(-4, 0, 8, 9);
              ctx.fillStyle = '#92400E';
              ctx.beginPath();
              ctx.roundRect(-4.5, 8, 10, 6, 2);
              ctx.fill();
              ctx.restore();

              // Blocky Roblox Ranger Torso
              ctx.fillStyle = '#16A34A';
              ctx.strokeStyle = '#052E16';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.roundRect(-11, -7, 22, 20, 4);
              ctx.fill();
              ctx.stroke();

              // Ranger shirt collar & leather belt with gold buckle
              ctx.fillStyle = '#FEF3C7';
              ctx.beginPath();
              ctx.moveTo(-4, -7);
              ctx.lineTo(5, -7);
              ctx.lineTo(1, 0);
              ctx.closePath();
              ctx.fill();

              ctx.fillStyle = '#78350F';
              ctx.fillRect(-11, 8, 22, 4);
              ctx.fillStyle = '#FBBF24';
              ctx.fillRect(-2, 7.5, 6, 5);

              // Front blocky arm holding glowing brass ranger lantern
              ctx.save();
              ctx.translate(4, -3);
              ctx.rotate(stride * 0.08 - (jumping ? 0.35 : 0));
              ctx.fillStyle = '#22C55E';
              ctx.strokeStyle = '#052E16';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.roundRect(-3, 0, 8, 15, 3);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#FDE68A';
              ctx.beginPath();
              ctx.roundRect(-2.5, 12, 7, 5, 2);
              ctx.fill();

              // Glowing Brass Lantern
              const lanHalo = ctx.createRadialGradient(5, 18, 1, 5, 18, 15);
              lanHalo.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
              lanHalo.addColorStop(1, 'rgba(253, 224, 71, 0)');
              ctx.fillStyle = lanHalo;
              ctx.beginPath();
              ctx.arc(5, 18, 15, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#78350F';
              ctx.fillRect(1, 14, 8, 2.5);
              ctx.fillStyle = '#FEF08A';
              ctx.fillRect(2, 16.5, 6, 6);
              ctx.restore();

              // Blocky Rounded-Square Roblox Head
              ctx.fillStyle = '#FDE68A';
              ctx.strokeStyle = '#78350F';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.roundRect(-12, -26, 24, 20, 6);
              ctx.fill();
              ctx.stroke();

              // Confident Ranger Eyes, Brow & Smile
              ctx.fillStyle = '#1E293B';
              ctx.beginPath();
              ctx.arc(0, -16, 2, 0, Math.PI * 2);
              ctx.arc(8, -16, 2, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath();
              ctx.arc(-0.6, -16.6, 0.7, 0, Math.PI * 2);
              ctx.arc(7.4, -16.6, 0.7, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#78350F';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.arc(4, -11.5, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
              ctx.stroke();

              // Forest Ranger Hat (Horársky klobúk) with gold band & green oak-leaf emblem
              ctx.fillStyle = '#14532D';
              ctx.strokeStyle = '#052E16';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(-11, -24);
              ctx.lineTo(-8, -34);
              ctx.quadraticCurveTo(0, -36, 8, -34);
              ctx.lineTo(11, -24);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // Hat brim
              ctx.fillStyle = '#166534';
              ctx.beginPath();
              ctx.roundRect(-17, -26, 34, 4.5, 2.2);
              ctx.fill();
              ctx.stroke();
              // Gold band & oak leaf badge
              ctx.fillStyle = '#F59E0B';
              ctx.fillRect(-9.5, -28.5, 19, 2.8);
              ctx.fillStyle = '#4ADE80';
              ctx.beginPath();
              ctx.arc(6, -30.5, 2.8, 0, Math.PI * 2);
              ctx.fill();

              ctx.restore();
            }
          }

          // 15. Ambient Floating Forest Fireflies / Sunlit Pollen Motes + Burst Particles
          for (let m = 0; m < 18; m++) {
            const mx = ((m * 165 + s.time * (12 + (m % 4) * 4)) % level.worldWidth);
            const my = 120 + ((m * 73) % 300) + Math.sin(s.time * 2 + m) * 14;
            ctx.fillStyle = `rgba(254, 240, 138, ${0.32 + Math.sin(s.time * 3.5 + m) * 0.22})`;
            ctx.beginPath();
            ctx.arc(mx, my, 2.4, 0, Math.PI * 2);
            ctx.fill();
          }

          for (const pt of s.particles) {
            ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          ctx.restore();

          // 16. Subtle Foreground Silhouette Ferns (1.15x parallax at bottom edge)
          ctx.fillStyle = 'rgba(5, 46, 22, 0.35)';
          for (let fx = 40; fx < level.worldWidth * 1.2; fx += 340) {
            const sx = fx - s.cameraX * 1.15;
            if (sx < -60 || sx > VIEW_W + 60) continue;
            ctx.beginPath();
            ctx.moveTo(sx - 28, VIEW_H);
            ctx.quadraticCurveTo(sx - 12, VIEW_H - 34, sx, VIEW_H);
            ctx.quadraticCurveTo(sx + 14, VIEW_H - 28, sx + 28, VIEW_H);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [level]);

  // Build collected letter slots per target word
  const collectedSet = new Set(collectedIds);

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-emerald-950 select-none">
      {/* Compact Top HUD (<= 12% height) */}
      <header className="z-20 flex shrink-0 items-center justify-between gap-2 border-b border-emerald-900/20 bg-[#FAF7F0]/95 px-3 py-2 backdrop-blur-md sm:px-5">
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Lives (5 Hearts + numeric count) */}
          <div className="flex items-center gap-0.5 rounded-xl bg-rose-50 px-2 py-1.5 ring-1 ring-rose-200 sm:gap-1 sm:px-2.5">
            {[1, 2, 3, 4, 5].map((idx) => (
              <Heart
                key={idx}
                className={`h-4 w-4 transition-transform sm:h-5 sm:w-5 ${
                  idx <= lives ? 'scale-100 fill-rose-600 text-rose-600' : 'scale-90 fill-rose-200 text-rose-300'
                }`}
              />
            ))}
            <span className="ml-1 font-mono text-xs font-bold text-rose-900 tabular-nums">
              {lives}/5
            </span>
          </div>

          <div className="hidden items-center gap-1.5 text-xs font-bold text-emerald-900 md:flex">
            <span>{level.title}</span>
            {checkpointReached && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <Compass className="h-3.5 w-3.5" />
                  Checkpoint
                </span>
              </>
            )}
          </div>
        </div>

        {/* Target Vybrané slová po B Letter Progress */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {level.targetWords.map((word, wIdx) => (
            <div key={word} className="flex items-center gap-0.5 rounded-xl bg-emerald-900/10 px-2 py-1">
              {word.split('').map((ch, lIdx) => {
                const match = level.letters.find(
                  (ltr) => ltr.wordIndex === wIdx && ltr.letterIndex === lIdx,
                );
                const got = match ? collectedSet.has(match.id) : false;
                const isY = ch === 'Y' || ch === 'Ý';
                return (
                  <span
                    key={`${wIdx}-${lIdx}`}
                    className={`flex h-7 w-6 items-center justify-center rounded-md font-display text-sm font-extrabold transition ${
                      got
                        ? isY
                          ? 'bg-amber-500 text-white shadow-sm'
                          : 'bg-emerald-700 text-white shadow-sm'
                        : 'bg-white/70 text-emerald-900/40'
                    }`}
                  >
                    {got ? ch : '·'}
                  </span>
                );
              })}
            </div>
          ))}
        </div>

        {/* Score + Audio + Pause */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="rounded-xl bg-amber-100/80 px-2.5 py-1.5 font-mono text-xs font-bold text-amber-950 tabular-nums sm:text-sm">
            {score} b
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50"
            aria-label={muted ? 'Zapnúť zvuk' : 'Stlmiť zvuk'}
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50"
            aria-label="Pozastaviť hru"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Responsive Canvas Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#0F2A22]">
        <canvas
          ref={canvasRef}
          onPointerDown={() => {
            if (toast) setToast(null);
          }}
          className="h-full w-full max-w-[1440px] object-contain"
        />

        {/* Animated Companion Toast Banner (intro stays until clicked; gameplay toasts auto-hide) */}
        {toast && (
          <button
            type="button"
            onClick={() => setToast(null)}
            className="pointer-events-auto absolute top-3 left-1/2 z-20 flex w-[92%] max-w-xl -translate-x-1/2 items-center gap-3 rounded-2xl border-2 border-amber-500/40 bg-[#FAF7F0]/95 px-3.5 py-2.5 text-left shadow-lg backdrop-blur-sm transition hover:border-amber-500 active:scale-[0.99]"
            aria-label="Zavrieť nápovedu"
          >
            <CompanionAvatarSvg companion={level.companion} className="h-10 w-10 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold leading-snug text-emerald-950 sm:text-sm">{toast.text}</p>
              {toast.sticky && (
                <p className="mt-0.5 text-[11px] font-bold text-amber-800">
                  Klikni na obrazovku, keď si dočítal
                </p>
              )}
            </div>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-900">
              <X className="h-4 w-4" />
            </span>
          </button>
        )}

        {/* Ergonomic Tablet / Android Multi-Touch Controls */}
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-4 sm:bottom-5 sm:px-7">
          {/* Left Thumb Zone: Left / Right */}
          <div className="pointer-events-auto flex items-center gap-3">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                inputRef.current.left = true;
              }}
              onPointerUp={() => {
                inputRef.current.left = false;
              }}
              onPointerLeave={() => {
                inputRef.current.left = false;
              }}
              onPointerCancel={() => {
                inputRef.current.left = false;
              }}
              className="game-touch-control flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-white/70 bg-emerald-900/70 text-white shadow-lg backdrop-blur-sm active:scale-95 active:bg-amber-600/85 sm:h-18 sm:w-18"
              aria-label="Ísť doľava"
            >
              <ArrowLeft className="h-8 w-8" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                inputRef.current.right = true;
              }}
              onPointerUp={() => {
                inputRef.current.right = false;
              }}
              onPointerLeave={() => {
                inputRef.current.right = false;
              }}
              onPointerCancel={() => {
                inputRef.current.right = false;
              }}
              className="game-touch-control flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-white/70 bg-emerald-900/70 text-white shadow-lg backdrop-blur-sm active:scale-95 active:bg-amber-600/85 sm:h-18 sm:w-18"
              aria-label="Ísť doprava"
            >
              <ArrowRight className="h-8 w-8" />
            </button>
          </div>

          {/* Right Thumb Zone: Jump */}
          <div className="pointer-events-auto">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                triggerJump();
              }}
              className="game-touch-control flex h-18 w-20 flex-col items-center justify-center rounded-2xl border-2 border-amber-200/80 bg-amber-600/85 text-white shadow-lg backdrop-blur-sm active:scale-95 active:bg-amber-700 sm:h-20 sm:w-24"
              aria-label="Skočiť"
            >
              <ArrowUp className="h-8 w-8" />
              <span className="font-display text-xs font-extrabold tracking-wide">SKOK</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
