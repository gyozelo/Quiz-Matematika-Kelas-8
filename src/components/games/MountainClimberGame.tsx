import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Footprints,
  Heart,
  LogOut,
  Mountain,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { GameMathChallenge, generateClimberChallenge } from '../../utils/gameChallenges';
import { soundFx } from '../../utils/soundFx';
import { GameFinishedPayload } from './SpaceAsteroidGame';

interface MountainClimberGameProps {
  onGameOver: (payload: GameFinishedPayload) => void;
}

interface FallingRock {
  id: number;
  x: number;
  y: number;
  radius: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  vertices: number[];
}

interface BananaItem {
  id: number;
  x: number;
  y: number;
  vy: number;
  sway: number;
}

interface SandalPickup {
  id: number;
  x: number;
  y: number;
  vy: number;
  pulse: number;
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

const CANVAS_W = 720;
const CANVAS_H = 480;

export function MountainClimberGame({ onGameOver }: MountainClimberGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onGameOverRef = useRef(onGameOver);
  onGameOverRef.current = onGameOver;

  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [altitude, setAltitude] = useState(120);
  const [sandalsCount, setSandalsCount] = useState(0);
  const [boostLeft, setBoostLeft] = useState(0);
  const [bananasSolved, setBananasSolved] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bannerNote, setBannerNote] = useState<string | null>(
    'Gerakkan pemanjat dengan Mouse, Panah Keyboard, atau Sentuh di HP. Ambil Buah Pisang (?) untuk meraih Sandal Ajaib!'
  );

  const [activeQuestion, setActiveQuestion] = useState<GameMathChallenge | null>(null);
  const [questionFeedback, setQuestionFeedback] = useState<{
    selectedIndex: number;
    isCorrect: boolean;
  } | null>(null);

  const simRef = useRef({
    climberX: CANVAS_W / 2,
    climberY: CANVAS_H - 86,
    targetX: null as number | null,
    targetY: null as number | null,
    invulnTimer: 0,
    boostTimer: 0,
    rockTimer: 1.0,
    bananaTimer: 1.4,
    nextId: 1,
    scrollOffset: 0,
    altitude: 120,
    lastAltScoreStep: 120,
    score: 0,
    lives: 3,
    sandalsCount: 0,
    bananasSolved: 0,
    correctCount: 0,
    totalAnswered: 0,
    combo: 0,
    paused: false,
    ended: false,
    rocks: [] as FallingRock[],
    bananas: [] as BananaItem[],
    sandals: [] as SandalPickup[],
    particles: [] as Particle[],
    keys: new Set<string>(),
  });

  const spawnBurst = (x: number, y: number, color: string, count = 14) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 40 + Math.random() * 125;
      s.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
        size: 2.5 + Math.random() * 3,
      });
    }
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
      levelReached: 1 + Math.floor(s.bananasSolved / 2),
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown'
      ) {
        if (!simRef.current.paused && !simRef.current.ended) {
          e.preventDefault();
        }
        simRef.current.targetX = null;
        simRef.current.targetY = null;
      }
      if (code === 'KeyA' || code === 'KeyD' || code === 'KeyW' || code === 'KeyS') {
        simRef.current.targetX = null;
        simRef.current.targetY = null;
      }
      simRef.current.keys.add(code);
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

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const makeRock = (level: number): FallingRock => {
      const s = simRef.current;
      const radius = 17 + Math.random() * 14;
      const climbFactor = s.boostTimer > 0 ? 1.45 : 1;
      const speedBoost = Math.min(165, level * 13);
      return {
        id: s.nextId++,
        x: 78 + Math.random() * (CANVAS_W - 156),
        y: -radius - 12,
        radius,
        vy: (125 + Math.random() * 65 + speedBoost) * climbFactor,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 3.0,
        vertices: Array.from({ length: 8 }, () => 0.76 + Math.random() * 0.34),
      };
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const s = simRef.current;

      if (!s.paused && !s.ended) {
        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.boostTimer > 0) {
          s.boostTimer = Math.max(0, s.boostTimer - dt);
          setBoostLeft(Math.ceil(s.boostTimer));
          if (Math.random() < 0.45) {
            s.particles.push({
              x: s.climberX + (Math.random() - 0.5) * 14,
              y: s.climberY + 20,
              vx: (Math.random() - 0.5) * 30,
              vy: 90 + Math.random() * 50,
              life: 0.35,
              maxLife: 0.35,
              color: '#34D399',
              size: 3,
            });
          }
        } else {
          setBoostLeft(0);
        }

        const speedMultiplier = (1 + Math.min(1.2, s.sandalsCount * 0.14)) * (s.boostTimer > 0 ? 1.9 : 1);
        const scrollRate = 85 * speedMultiplier;
        s.scrollOffset = (s.scrollOffset + scrollRate * dt) % 80;
        s.altitude += 14 * speedMultiplier * dt;
        const roundedAlt = Math.floor(s.altitude);
        setAltitude(roundedAlt);
        if (roundedAlt - s.lastAltScoreStep >= 25) {
          s.lastAltScoreStep = roundedAlt;
          s.score += s.boostTimer > 0 ? 35 : 15;
          setScore(s.score);
        }

        // Climber movement
        const moveSpeed = 330;
        let dx = 0;
        let dy = 0;
        if (s.keys.has('ArrowLeft') || s.keys.has('KeyA')) dx -= 1;
        if (s.keys.has('ArrowRight') || s.keys.has('KeyD')) dx += 1;
        if (s.keys.has('ArrowUp') || s.keys.has('KeyW')) dy -= 1;
        if (s.keys.has('ArrowDown') || s.keys.has('KeyS')) dy += 1;

        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          s.climberX += (dx / len) * moveSpeed * dt;
          s.climberY += (dy / len) * moveSpeed * dt;
        } else if (s.targetX !== null && s.targetY !== null) {
          const lerp = Math.min(1, dt * 15);
          s.climberX += (s.targetX - s.climberX) * lerp;
          s.climberY += (s.targetY - s.climberY) * lerp;
        }

        // Keep climber on the cliff face
        s.climberX = Math.max(76, Math.min(CANVAS_W - 76, s.climberX));
        s.climberY = Math.max(54, Math.min(CANVAS_H - 42, s.climberY));

        const level = 1 + Math.floor(s.bananasSolved / 2);

        // Spawn falling rocks
        s.rockTimer -= dt;
        if (s.rockTimer <= 0) {
          s.rocks.push(makeRock(level));
          const baseInt = Math.max(0.42, 1.1 - level * 0.06);
          s.rockTimer = baseInt + Math.random() * 0.45;
        }

        // Spawn Buah Pisang Soal endlessly
        s.bananaTimer -= dt;
        if (s.bananaTimer <= 0 && s.bananas.length === 0) {
          s.bananas.push({
            id: s.nextId++,
            x: 94 + Math.random() * (CANVAS_W - 188),
            y: -28,
            vy: 84 + Math.min(40, level * 4),
            sway: Math.random() * Math.PI * 2,
          });
          s.bananaTimer = 3.0;
        }

        // Update Sandal Ajaib pickups
        for (let i = s.sandals.length - 1; i >= 0; i--) {
          const sd = s.sandals[i];
          sd.y += sd.vy * dt;
          sd.pulse += dt * 5.5;
          if (Math.hypot(sd.x - s.climberX, sd.y - s.climberY) < 38) {
            s.sandalsCount += 1;
            s.boostTimer = 8.0;
            s.score += 100;
            setSandalsCount(s.sandalsCount);
            setBoostLeft(8);
            setScore(s.score);
            spawnBurst(sd.x, sd.y, '#10B981', 16);
            soundFx.playPowerUp();
            setBannerNote(
              `Sandal Ajaib #${s.sandalsCount} dipakai! Kecepatan memanjat meningkat pesat!`
            );
            s.sandals.splice(i, 1);
          } else if (sd.y > CANVAS_H + 35) {
            s.sandals.splice(i, 1);
          }
        }

        // Update Buah Pisang Soal
        for (let i = s.bananas.length - 1; i >= 0; i--) {
          const b = s.bananas[i];
          b.y += b.vy * dt;
          b.sway += dt * 3;
          if (Math.hypot(b.x - s.climberX, b.y - s.climberY) < 38) {
            s.bananas.splice(i, 1);
            s.paused = true;
            setQuestionFeedback(null);
            setActiveQuestion(generateClimberChallenge(level));
            soundFx.playPowerUp();
            break;
          } else if (b.y > CANVAS_H + 35) {
            s.bananas.splice(i, 1);
            s.bananaTimer = 1.6;
          }
        }

        // Update falling rocks & collision
        for (let i = s.rocks.length - 1; i >= 0; i--) {
          const r = s.rocks[i];
          r.y += r.vy * dt;
          r.rot += r.rotSpeed * dt;
          if (s.invulnTimer <= 0 && Math.hypot(r.x - s.climberX, r.y - s.climberY) < r.radius + 16) {
            s.rocks.splice(i, 1);
            s.lives -= 1;
            s.combo = 0;
            s.invulnTimer = 1.6;
            setLives(s.lives);
            setCombo(0);
            spawnBurst(s.climberX, s.climberY, '#F43F5E', 16);
            soundFx.playWrong();
            setBannerNote(
              s.lives > 0
                ? `Terkena batu tebing! Sisa nyawa: ${s.lives}/3.`
                : 'Nyawa habis! Pendakian selesai.'
            );
            if (s.lives <= 0) {
              endSession();
              break;
            }
            continue;
          }
          if (r.y > CANVAS_H + r.radius + 20) {
            s.rocks.splice(i, 1);
          }
        }
      }

      // Particles
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      // DRAW CLIFF SCENE
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        // Sky side bands
        const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        skyGrad.addColorStop(0, '#0284C7');
        skyGrad.addColorStop(0.6, '#38BDF8');
        skyGrad.addColorStop(1, '#BAE6FD');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Side clouds
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (let c = 0; c < 4; c++) {
          const cy = ((c * 140 + s.scrollOffset * 0.6) % (CANVAS_H + 60)) - 30;
          const cx = c % 2 === 0 ? 28 : CANVAS_W - 28;
          ctx.beginPath();
          ctx.arc(cx, cy, 22, 0, Math.PI * 2);
          ctx.arc(cx + 14, cy + 6, 16, 0, Math.PI * 2);
          ctx.fill();
        }

        // Main mountain cliff face
        const cliffGrad = ctx.createLinearGradient(54, 0, CANVAS_W - 54, 0);
        cliffGrad.addColorStop(0, '#57534E');
        cliffGrad.addColorStop(0.15, '#78716C');
        cliffGrad.addColorStop(0.5, '#A8A29E');
        cliffGrad.addColorStop(0.85, '#78716C');
        cliffGrad.addColorStop(1, '#44403C');
        ctx.fillStyle = cliffGrad;
        ctx.fillRect(54, 0, CANVAS_W - 108, CANVAS_H);

        // Scrolling cliff ledges & handholds
        ctx.strokeStyle = 'rgba(68, 64, 60, 0.45)';
        ctx.lineWidth = 3;
        for (let row = -1; row < 8; row++) {
          const y = row * 80 + s.scrollOffset;
          ctx.beginPath();
          ctx.moveTo(85, y);
          ctx.lineTo(220, y + 10);
          ctx.moveTo(310, y + 36);
          ctx.lineTo(445, y + 28);
          ctx.moveTo(510, y + 8);
          ctx.lineTo(635, y + 18);
          ctx.stroke();

          // Small mossy tufts on edges
          ctx.fillStyle = '#10B981';
          ctx.fillRect(54, y + 14, 10, 22);
          ctx.fillRect(CANVAS_W - 64, y + 40, 10, 22);
        }

        // Sandal Ajaib Pickups (Winged glowing emerald/gold sandals)
        for (const sd of s.sandals) {
          const r = 20 + Math.sin(sd.pulse) * 3;
          ctx.save();
          ctx.translate(sd.x, sd.y);
          ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
          ctx.beginPath();
          ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
          ctx.fill();

          // Wings
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(-16, -2);
          ctx.lineTo(-27, -11);
          ctx.lineTo(-20, 4);
          ctx.moveTo(16, -2);
          ctx.lineTo(27, -11);
          ctx.lineTo(20, 4);
          ctx.fill();

          // Sandal body
          ctx.fillStyle = '#10B981';
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-14, -10, 28, 20, 7);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#FEF08A';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚡', 0, 1);
          ctx.restore();
        }

        // Buah Pisang Soal
        for (const b of s.bananas) {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(Math.sin(b.sway) * 0.14);

          // Glow halo
          ctx.fillStyle = 'rgba(250, 204, 21, 0.30)';
          ctx.beginPath();
          ctx.arc(0, 0, 26, 0, Math.PI * 2);
          ctx.fill();

          // Curved banana body
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#CA8A04';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-14, -10);
          ctx.quadraticCurveTo(18, -14, 14, 16);
          ctx.quadraticCurveTo(2, 6, -14, -10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Green tip
          ctx.fillStyle = '#15803D';
          ctx.fillRect(-16, -13, 5, 5);

          // Question badge
          ctx.fillStyle = '#1E1B4B';
          ctx.beginPath();
          ctx.arc(8, -8, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', 8, -7.5);

          ctx.restore();
        }

        // Falling Rocks
        for (const r of s.rocks) {
          ctx.save();
          ctx.translate(r.x, r.y);
          ctx.rotate(r.rot);
          ctx.fillStyle = '#44403C';
          ctx.strokeStyle = '#D6D3D1';
          ctx.lineWidth = 2;
          ctx.beginPath();
          r.vertices.forEach((v, idx) => {
            const ang = (Math.PI * 2 * idx) / r.vertices.length;
            const px = Math.cos(ang) * r.radius * v;
            const py = Math.sin(ang) * r.radius * v;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Climber Character
        const blinkSkip = s.invulnTimer > 0 && Math.floor(s.invulnTimer * 12) % 2 === 0;
        if (!blinkSkip) {
          ctx.save();
          ctx.translate(s.climberX, s.climberY);

          // Magic Sandals boost aura
          if (s.boostTimer > 0) {
            ctx.strokeStyle = '#34D399';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, 29, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Climbing arms animation
          const armSwing = Math.sin(s.scrollOffset * 0.16) * 5;
          ctx.strokeStyle = '#FDBA74';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-10, -4);
          ctx.lineTo(-16, -16 + armSwing);
          ctx.moveTo(10, -4);
          ctx.lineTo(16, -16 - armSwing);
          ctx.stroke();

          // Legs & Magic Sandals glow
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(-6, 12);
          ctx.lineTo(-9, 23 - armSwing * 0.5);
          ctx.moveTo(6, 12);
          ctx.lineTo(9, 23 + armSwing * 0.5);
          ctx.stroke();

          ctx.fillStyle = s.boostTimer > 0 || s.sandalsCount > 0 ? '#10B981' : '#F59E0B';
          ctx.fillRect(-13, 21 - armSwing * 0.5, 8, 5);
          ctx.fillRect(5, 21 + armSwing * 0.5, 8, 5);

          // Backpack
          ctx.fillStyle = '#0F766E';
          ctx.beginPath();
          ctx.roundRect(-14, -8, 28, 20, 6);
          ctx.fill();

          // Jacket
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.roundRect(-10, -8, 20, 22, 6);
          ctx.fill();

          // Helmet / Head
          ctx.fillStyle = '#FDE68A';
          ctx.beginPath();
          ctx.arc(0, -15, 9, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#0284C7';
          ctx.beginPath();
          ctx.arc(0, -17, 10, Math.PI, Math.PI * 2);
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
    simRef.current.targetY = (clientY - rect.top) * scaleY - (isTouch ? 24 : 0);
  };

  const handleAnswerOption = (optIdx: number) => {
    if (!activeQuestion || questionFeedback) return;
    const s = simRef.current;
    const isCorrect = optIdx === activeQuestion.correctIndex;
    s.totalAnswered += 1;
    setQuestionFeedback({ selectedIndex: optIdx, isCorrect });

    if (isCorrect) {
      soundFx.playCorrect();
      const nextCombo = s.combo + 1;
      const mult = Math.min(4, 1 + Math.floor(nextCombo / 2));
      const gained = 150 * mult;
      s.combo = nextCombo;
      s.correctCount += 1;
      s.bananasSolved += 1;
      s.score += gained;

      // Spawn Sandal Ajaib reward right ahead on the cliff path!
      s.sandals.push({
        id: s.nextId++,
        x: Math.max(95, Math.min(CANVAS_W - 95, s.climberX + (Math.random() > 0.5 ? 55 : -55))),
        y: 64,
        vy: 74,
        pulse: 0,
      });

      setCombo(s.combo);
      setBananasSolved(s.bananasSolved);
      setScore(s.score);
      setBannerNote(
        `Benar! (+${gained} poin) Ambil Sandal Ajaib di tebing agar memanjat lebih cepat!`
      );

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
    <div className="bg-slate-900 text-white rounded-3xl p-4 sm:p-6 space-y-4 border border-emerald-700/50">
      {/* Unobtrusive Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs sm:text-sm tabular-nums">
          <div className="flex items-center gap-1.5 text-amber-400 font-bold">
            <Trophy className="w-4 h-4" />
            <span>SKOR: {score}</span>
          </div>
          <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
            <Footprints className="w-4 h-4" />
            <span>SANDAL: {sandalsCount}{boostLeft > 0 ? ` (${boostLeft}d)` : ''}</span>
          </div>
          <div className="flex items-center gap-1.5 text-sky-300 font-bold">
            <Mountain className="w-4 h-4" />
            <span>{altitude} mdpl</span>
          </div>
          <div className="flex items-center gap-1.5 text-yellow-300 font-bold">
            <Sparkles className="w-4 h-4" />
            <span>SOAL: {bananasSolved}</span>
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
      <div className="relative mx-auto max-w-[760px] rounded-2xl overflow-hidden border border-emerald-500/40 bg-sky-700">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={(e) =>
            updatePointerTarget(e.clientX, e.clientY, e.pointerType === 'touch')
          }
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
          className="w-full aspect-[3/2] block touch-none select-none cursor-pointer"
        />

        {activeQuestion && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div className="bg-white text-slate-900 rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 border-2 border-emerald-500 shadow-2xl">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-700">
                <span>Buah Pisang Soal #{bananasSolved + 1} · {activeQuestion.category}</span>
                <span className="text-amber-600">Hadiah: Sandal Ajaib</span>
              </div>

              <h3 className="text-base sm:text-lg font-display font-extrabold text-slate-900 leading-snug">
                {activeQuestion.question}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeQuestion.options.map((opt, idx) => {
                  const chosen = questionFeedback?.selectedIndex === idx;
                  const isCorrectOpt = idx === activeQuestion.correctIndex;
                  let btnStyle =
                    'bg-slate-50 hover:bg-emerald-50 border-slate-300 text-slate-900';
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

      {/* Bottom Guide Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 max-w-[760px] mx-auto">
        <p className="text-xs text-emerald-200 font-medium flex items-center gap-1.5">
          <Mountain className="w-4 h-4 text-amber-300 shrink-0" />
          <span>{bannerNote}</span>
        </p>
        <span className="text-[11px] font-mono text-slate-400">
          Mouse · Panah Keyboard · Sentuh HP
        </span>
      </div>
    </div>
  );
}
