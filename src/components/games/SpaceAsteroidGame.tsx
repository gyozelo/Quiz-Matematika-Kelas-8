import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  Flame,
  Heart,
  LogOut,
  Rocket,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { GameMathChallenge, generateSpaceChallenge } from '../../utils/gameChallenges';
import { soundFx } from '../../utils/soundFx';

export interface GameFinishedPayload {
  score: number;
  correctCount: number;
  totalAnswered: number;
  levelReached: number;
}

interface SpaceAsteroidGameProps {
  onGameOver: (payload: GameFinishedPayload) => void;
}

interface Asteroid {
  id: number;
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  vertices: number[];
  hp: number;
}

interface QuestionStar {
  id: number;
  x: number;
  y: number;
  vy: number;
  pulse: number;
}

interface AmmoPickup {
  id: number;
  x: number;
  y: number;
  vy: number;
  amount: number;
  pulse: number;
}

interface LaserBolt {
  id: number;
  x: number;
  y: number;
  vy: number;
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

interface BgStar {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
}

const CANVAS_W = 720;
const CANVAS_H = 480;

export function SpaceAsteroidGame({ onGameOver }: SpaceAsteroidGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onGameOverRef = useRef(onGameOver);
  onGameOverRef.current = onGameOver;

  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [ammo, setAmmo] = useState(0);
  const [starsSolved, setStarsSolved] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [combo, setCombo] = useState(0);
  const [autoFire, setAutoFire] = useState(true);
  const [bannerNote, setBannerNote] = useState<string | null>(
    'Gerakkan pesawat dengan Mouse, Panah Keyboard, atau Sentuh di HP. Ambil Bintang Emas (?) untuk isi amunisi!'
  );

  const [activeQuestion, setActiveQuestion] = useState<GameMathChallenge | null>(null);
  const [questionFeedback, setQuestionFeedback] = useState<{
    selectedIndex: number;
    isCorrect: boolean;
  } | null>(null);

  // Mutable simulation state inside ref for 60fps loop
  const simRef = useRef({
    shipX: CANVAS_W / 2,
    shipY: CANVAS_H - 72,
    targetX: null as number | null,
    targetY: null as number | null,
    invulnTimer: 0,
    fireCooldown: 0,
    asteroidTimer: 0.9,
    starTimer: 1.4,
    nextId: 1,
    score: 0,
    lives: 3,
    ammo: 0,
    starsSolved: 0,
    correctCount: 0,
    totalAnswered: 0,
    combo: 0,
    paused: false,
    ended: false,
    autoFire: true,
    asteroids: [] as Asteroid[],
    stars: [] as QuestionStar[],
    ammoPickups: [] as AmmoPickup[],
    lasers: [] as LaserBolt[],
    particles: [] as Particle[],
    bgStars: Array.from({ length: 65 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      size: 1 + Math.random() * 2.2,
      speed: 22 + Math.random() * 68,
      alpha: 0.35 + Math.random() * 0.65,
    })) as BgStar[],
    keys: new Set<string>(),
  });

  useEffect(() => {
    simRef.current.autoFire = autoFire;
  }, [autoFire]);

  const spawnExplosion = (x: number, y: number, color: string, count = 14) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 45 + Math.random() * 140;
      s.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        color,
        size: 2.5 + Math.random() * 3.5,
      });
    }
  };

  const fireLaser = () => {
    const s = simRef.current;
    if (s.paused || s.ended || s.ammo <= 0 || s.fireCooldown > 0) return;
    s.ammo -= 1;
    s.fireCooldown = 0.22;
    setAmmo(s.ammo);
    s.lasers.push({
      id: s.nextId++,
      x: s.shipX,
      y: s.shipY - 26,
      vy: -470,
    });
    soundFx.playLaser();
  };

  const endSession = () => {
    const s = simRef.current;
    if (s.ended) return;
    s.ended = true;
    s.paused = true;
    onGameOverRef.current({
      score: s.score,
      correctCount: s.correctCount,
      totalAnswered: s.totalAnswered,
      levelReached: 1 + Math.floor(s.starsSolved / 2),
    });
  };

  // Keyboard listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'Space'
      ) {
        if (!simRef.current.paused && !simRef.current.ended) {
          e.preventDefault();
        }
      }
      simRef.current.keys.add(code);
      // Clear pointer target when using keyboard so keys have immediate authority
      if (
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'KeyA' ||
        code === 'KeyD' ||
        code === 'KeyW' ||
        code === 'KeyS'
      ) {
        simRef.current.targetX = null;
        simRef.current.targetY = null;
      }
      if (code === 'Space' && !simRef.current.paused) {
        fireLaser();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current.keys.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Main 60fps canvas animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const makeAsteroid = (level: number): Asteroid => {
      const s = simRef.current;
      const radius = 19 + Math.random() * 16;
      const speedBoost = Math.min(180, level * 14);
      const vertices = Array.from({ length: 9 }, () => 0.72 + Math.random() * 0.38);
      return {
        id: s.nextId++,
        x: 34 + Math.random() * (CANVAS_W - 68),
        y: -radius - 10,
        radius,
        vx: (Math.random() - 0.5) * 44,
        vy: 115 + Math.random() * 75 + speedBoost,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 2.4,
        vertices,
        hp: radius > 30 ? 2 : 1,
      };
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const s = simRef.current;

      // Always scroll bg stars subtly
      for (const st of s.bgStars) {
        st.y += st.speed * (s.paused ? 0.25 : 1) * dt;
        if (st.y > CANVAS_H) {
          st.y = -4;
          st.x = Math.random() * CANVAS_W;
        }
      }

      if (!s.paused && !s.ended) {
        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - dt);

        // Keyboard movement
        const speed = 340;
        let dx = 0;
        let dy = 0;
        if (s.keys.has('ArrowLeft') || s.keys.has('KeyA')) dx -= 1;
        if (s.keys.has('ArrowRight') || s.keys.has('KeyD')) dx += 1;
        if (s.keys.has('ArrowUp') || s.keys.has('KeyW')) dy -= 1;
        if (s.keys.has('ArrowDown') || s.keys.has('KeyS')) dy += 1;

        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          s.shipX += (dx / len) * speed * dt;
          s.shipY += (dy / len) * speed * dt;
        } else if (s.targetX !== null && s.targetY !== null) {
          // Smooth follow for mouse / touch pointer
          const lerp = Math.min(1, dt * 15);
          s.shipX += (s.targetX - s.shipX) * lerp;
          s.shipY += (s.targetY - s.shipY) * lerp;
        }

        s.shipX = Math.max(28, Math.min(CANVAS_W - 28, s.shipX));
        s.shipY = Math.max(46, Math.min(CANVAS_H - 34, s.shipY));

        // Spawn asteroids
        const level = 1 + Math.floor(s.starsSolved / 2);
        s.asteroidTimer -= dt;
        if (s.asteroidTimer <= 0) {
          s.asteroids.push(makeAsteroid(level));
          const minInterval = Math.max(0.38, 1.05 - level * 0.06);
          s.asteroidTimer = minInterval + Math.random() * 0.45;
        }

        // Spawn Bintang Soal endlessly
        s.starTimer -= dt;
        if (s.starTimer <= 0 && s.stars.length === 0) {
          s.stars.push({
            id: s.nextId++,
            x: 56 + Math.random() * (CANVAS_W - 112),
            y: -26,
            vy: 82 + Math.min(40, level * 4),
            pulse: 0,
          });
          s.starTimer = 3.2;
        }

        // Auto-fire if enabled and asteroid is in front of the ship
        if (s.autoFire && s.ammo > 0 && s.fireCooldown <= 0) {
          const targetAhead = s.asteroids.some(
            (a) => a.y < s.shipY - 12 && a.y > -20 && Math.abs(a.x - s.shipX) < a.radius + 16
          );
          if (targetAhead) {
            fireLaser();
          }
        }

        // Update lasers
        for (let i = s.lasers.length - 1; i >= 0; i--) {
          const l = s.lasers[i];
          l.y += l.vy * dt;
          if (l.y < -20) {
            s.lasers.splice(i, 1);
          }
        }

        // Update ammo pickups
        for (let i = s.ammoPickups.length - 1; i >= 0; i--) {
          const p = s.ammoPickups[i];
          p.y += p.vy * dt;
          p.pulse += dt * 5;
          if (Math.hypot(p.x - s.shipX, p.y - s.shipY) < 34) {
            s.ammo += p.amount;
            s.score += 40;
            setAmmo(s.ammo);
            setScore(s.score);
            setBannerNote(`Amunisi +${p.amount} terkumpul! Arahkan ke asteroid untuk menembak.`);
            spawnExplosion(p.x, p.y, '#34D399', 10);
            soundFx.playPowerUp();
            s.ammoPickups.splice(i, 1);
          } else if (p.y > CANVAS_H + 35) {
            s.ammoPickups.splice(i, 1);
          }
        }

        // Update question stars
        for (let i = s.stars.length - 1; i >= 0; i--) {
          const st = s.stars[i];
          st.y += st.vy * dt;
          st.pulse += dt * 4.5;
          if (Math.hypot(st.x - s.shipX, st.y - s.shipY) < 38) {
            s.stars.splice(i, 1);
            s.paused = true;
            setQuestionFeedback(null);
            setActiveQuestion(generateSpaceChallenge(level));
            soundFx.playPowerUp();
            break;
          } else if (st.y > CANVAS_H + 35) {
            s.stars.splice(i, 1);
            s.starTimer = 1.6;
          }
        }

        // Update asteroids & collisions
        for (let i = s.asteroids.length - 1; i >= 0; i--) {
          const a = s.asteroids[i];
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          a.rot += a.rotSpeed * dt;
          if (a.x < a.radius || a.x > CANVAS_W - a.radius) a.vx *= -1;

          // Laser hits asteroid
          let destroyed = false;
          for (let j = s.lasers.length - 1; j >= 0; j--) {
            const l = s.lasers[j];
            if (Math.hypot(l.x - a.x, l.y - a.y) < a.radius + 8) {
              s.lasers.splice(j, 1);
              a.hp -= 1;
              if (a.hp <= 0) {
                destroyed = true;
                s.score += 50;
                setScore(s.score);
                spawnExplosion(a.x, a.y, '#FB923C', 16);
                soundFx.playExplosion();
                s.asteroids.splice(i, 1);
              } else {
                spawnExplosion(l.x, l.y, '#FDE047', 6);
              }
              break;
            }
          }
          if (destroyed) continue;

          // Ship hits asteroid
          if (s.invulnTimer <= 0 && Math.hypot(a.x - s.shipX, a.y - s.shipY) < a.radius + 17) {
            s.asteroids.splice(i, 1);
            s.lives -= 1;
            s.combo = 0;
            s.invulnTimer = 1.6;
            setLives(s.lives);
            setCombo(0);
            spawnExplosion(s.shipX, s.shipY, '#F43F5E', 18);
            soundFx.playExplosion();
            setBannerNote(
              s.lives > 0
                ? `Pesawat terkena asteroid! Sisa nyawa: ${s.lives}/3.`
                : 'Nyawa habis! Misi angkasa selesai.'
            );
            if (s.lives <= 0) {
              endSession();
              break;
            }
            continue;
          }

          if (a.y > CANVAS_H + a.radius + 20) {
            s.asteroids.splice(i, 1);
          }
        }
      }

      // Particles update
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      // DRAW FRAME
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        // Space gradient backdrop
        const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        bgGrad.addColorStop(0, '#090D24');
        bgGrad.addColorStop(0.55, '#11183A');
        bgGrad.addColorStop(1, '#1E1B4B');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Background stars
        for (const st of s.bgStars) {
          ctx.fillStyle = `rgba(224, 242, 254, ${st.alpha})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // Ammo Pickups
        for (const p of s.ammoPickups) {
          const glow = 18 + Math.sin(p.pulse) * 3;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
          ctx.beginPath();
          ctx.arc(0, 0, glow, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#10B981';
          ctx.strokeStyle = '#A7F3D0';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-14, -12, 28, 24, 7);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`+${p.amount}`, 0, 1);
          ctx.restore();
        }

        // Bintang Soal
        for (const st of s.stars) {
          const rOuter = 20 + Math.sin(st.pulse) * 2.5;
          const rInner = 9;
          ctx.save();
          ctx.translate(st.x, st.y);

          // Halo
          ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
          ctx.beginPath();
          ctx.arc(0, 0, rOuter + 8, 0, Math.PI * 2);
          ctx.fill();

          // 5-point star
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? rOuter : rInner;
            const ang = (Math.PI / 5) * i - Math.PI / 2;
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#1E1B4B';
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', 0, 1);
          ctx.restore();
        }

        // Lasers
        for (const l of s.lasers) {
          ctx.fillStyle = '#38BDF8';
          ctx.shadowColor = '#38BDF8';
          ctx.shadowBlur = 10;
          ctx.fillRect(l.x - 3, l.y - 12, 6, 20);
          ctx.shadowBlur = 0;
        }

        // Asteroids
        for (const a of s.asteroids) {
          ctx.save();
          ctx.translate(a.x, a.y);
          ctx.rotate(a.rot);
          ctx.fillStyle = a.hp > 1 ? '#78716C' : '#94A3B8';
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 2;
          ctx.beginPath();
          a.vertices.forEach((v, idx) => {
            const ang = (Math.PI * 2 * idx) / a.vertices.length;
            const px = Math.cos(ang) * a.radius * v;
            const py = Math.sin(ang) * a.radius * v;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Crater
          ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
          ctx.beginPath();
          ctx.arc(-a.radius * 0.25, -a.radius * 0.15, a.radius * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Spaceship
        const blinkSkip = s.invulnTimer > 0 && Math.floor(s.invulnTimer * 12) % 2 === 0;
        if (!blinkSkip) {
          ctx.save();
          ctx.translate(s.shipX, s.shipY);

          // Invuln shield ring
          if (s.invulnTimer > 0) {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, 29, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Thruster flame
          const flameLen = 12 + Math.random() * 8;
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.moveTo(-7, 16);
          ctx.lineTo(0, 16 + flameLen);
          ctx.lineTo(7, 16);
          ctx.closePath();
          ctx.fill();

          // Wings
          ctx.fillStyle = '#4F46E5';
          ctx.beginPath();
          ctx.moveTo(0, -18);
          ctx.lineTo(24, 15);
          ctx.lineTo(8, 12);
          ctx.lineTo(0, 18);
          ctx.lineTo(-8, 12);
          ctx.lineTo(-24, 15);
          ctx.closePath();
          ctx.fill();

          // Fuselage
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(0, -25);
          ctx.lineTo(10, 12);
          ctx.lineTo(0, 18);
          ctx.lineTo(-10, 12);
          ctx.closePath();
          ctx.fill();

          // Cockpit
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.ellipse(0, -4, 4.5, 8, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }

        // Particles
        for (const pt of s.particles) {
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const updatePointerTarget = (clientX: number, clientY: number, isTouch: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    simRef.current.targetX = (clientX - rect.left) * scaleX;
    // Slight upward offset on touch so finger doesn't cover the spaceship
    simRef.current.targetY = (clientY - rect.top) * scaleY - (isTouch ? 24 : 0);
  };

  const handleAnswerOption = (optIdx: number) => {
    if (!activeQuestion || questionFeedback) return;
    const s = simRef.current;
    const isCorrect = optIdx === activeQuestion.correctIndex;
    s.totalAnswered += 1;
    setTotalAnswered(s.totalAnswered);
    setQuestionFeedback({ selectedIndex: optIdx, isCorrect });

    if (isCorrect) {
      soundFx.playCorrect();
      const nextCombo = s.combo + 1;
      const mult = Math.min(4, 1 + Math.floor(nextCombo / 2));
      const gained = 150 * mult;
      s.combo = nextCombo;
      s.correctCount += 1;
      s.starsSolved += 1;
      s.score += gained;
      // Grant +2 direct ammo & spawn 2 big +5 ammo pickups on screen to collect!
      s.ammo += 2;
      for (let k = 0; k < 2; k++) {
        s.ammoPickups.push({
          id: s.nextId++,
          x: Math.max(60, Math.min(CANVAS_W - 60, s.shipX + (k === 0 ? -75 : 75))),
          y: 48 + k * 28,
          vy: 75,
          amount: 5,
          pulse: k,
        });
      }

      setCombo(s.combo);
      setCorrectCount(s.correctCount);
      setStarsSolved(s.starsSolved);
      setScore(s.score);
      setAmmo(s.ammo);
      setBannerNote(`Benar! (+${gained} poin) Ambil kapsul Amunisi hijau di layar untuk menembak asteroid!`);

      window.setTimeout(() => {
        setActiveQuestion(null);
        setQuestionFeedback(null);
        s.paused = false;
      }, 750);
    } else {
      soundFx.playWrong();
      s.combo = 0;
      s.lives -= 1;
      setCombo(0);
      setLives(s.lives);
      setBannerNote(`Jawaban kurang tepat! Sisa nyawa: ${s.lives}/3.`);

      window.setTimeout(() => {
        setActiveQuestion(null);
        setQuestionFeedback(null);
        if (s.lives <= 0) {
          endSession();
        } else {
          s.paused = false;
        }
      }, 1500);
    }
  };

  return (
    <div className="bg-slate-950 text-white rounded-3xl p-4 sm:p-6 space-y-4 border border-indigo-900/60">
      {/* Unobtrusive Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs sm:text-sm tabular-nums">
          <div className="flex items-center gap-1.5 text-amber-400 font-bold">
            <Trophy className="w-4 h-4" />
            <span>SKOR: {score}</span>
          </div>
          <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
            <Crosshair className="w-4 h-4" />
            <span>AMUNISI: {ammo}</span>
          </div>
          <div className="flex items-center gap-1.5 text-sky-300 font-bold">
            <Sparkles className="w-4 h-4" />
            <span>SOAL: {starsSolved}</span>
          </div>
          <div className="flex items-center gap-1.5 text-violet-300 font-bold">
            <Flame className="w-4 h-4" />
            <span>KOMBO: {combo}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs sm:text-sm tabular-nums">
          <div className="flex items-center gap-1.5 text-rose-400 font-bold">
            <Heart className="w-4 h-4 fill-rose-500" />
            <span>NYAWA: {lives}/3</span>
          </div>
          <button
            type="button"
            onClick={endSession}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-sans font-semibold"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Selesai</span>
          </button>
        </div>
      </div>

      {/* Arena Canvas + Question Modal Overlay */}
      <div className="relative mx-auto max-w-[760px] rounded-2xl overflow-hidden border border-indigo-500/40 bg-[#090D24]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={(e) => {
            updatePointerTarget(e.clientX, e.clientY, e.pointerType === 'touch');
            if (e.pointerType !== 'touch') fireLaser();
          }}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse' || e.buttons > 0) {
              updatePointerTarget(e.clientX, e.clientY, e.pointerType === 'touch');
            }
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) {
              updatePointerTarget(e.touches[0].clientX, e.touches[0].clientY, true);
            }
          }}
          className="w-full aspect-[3/2] block touch-none select-none cursor-crosshair"
        />

        {activeQuestion && (
          <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div className="bg-white text-slate-900 rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 border-2 border-amber-400 shadow-2xl">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-indigo-700">
                <span>Bintang Soal #{starsSolved + 1} · {activeQuestion.category}</span>
                <span className="text-amber-600">Hadiah: Amunisi Laser</span>
              </div>

              <h3 className="text-base sm:text-lg font-display font-extrabold text-slate-900 leading-snug">
                {activeQuestion.question}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeQuestion.options.map((opt, idx) => {
                  const chosen = questionFeedback?.selectedIndex === idx;
                  const isCorrectOpt = idx === activeQuestion.correctIndex;
                  let btnStyle =
                    'bg-slate-50 hover:bg-indigo-50 border-slate-300 text-slate-900';
                  if (questionFeedback) {
                    if (isCorrectOpt) {
                      btnStyle = 'bg-emerald-50 border-emerald-600 text-emerald-900';
                    } else if (chosen) {
                      btnStyle = 'bg-rose-50 border-rose-600 text-rose-900';
                    } else {
                      btnStyle = 'bg-slate-50 border-slate-200 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={Boolean(questionFeedback)}
                      onClick={() => handleAnswerOption(idx)}
                      className={`min-h-[46px] px-4 py-2.5 rounded-xl border-2 font-mono font-bold text-sm text-left flex items-center justify-between gap-2 transition-colors ${btnStyle}`}
                    >
                      <span>{opt}</span>
                      {questionFeedback && isCorrectOpt && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      {questionFeedback && chosen && !isCorrectOpt && (
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {questionFeedback && !questionFeedback.isCorrect && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 font-medium leading-relaxed">
                  {activeQuestion.explanation}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Control Bar for Desktop + HP */}
      <div className="flex flex-wrap items-center justify-between gap-3 max-w-[760px] mx-auto">
        <p className="text-xs text-sky-200 font-medium flex items-center gap-1.5">
          <Rocket className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{bannerNote}</span>
        </p>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoFire((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
              autoFire
                ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200'
                : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            Auto-Tembak: {autoFire ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={fireLaser}
            disabled={ammo <= 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-extrabold transition-colors"
          >
            <Crosshair className="w-4 h-4" />
            <span>Tembak ({ammo})</span>
          </button>
        </div>
      </div>
    </div>
  );
}
