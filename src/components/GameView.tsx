import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Clock,
  Flame,
  Gamepad2,
  Heart,
  Play,
  RotateCcw,
  Scale,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { BADGE_DEFINITIONS } from '../data/badges';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { GameScore } from '../types';
import { soundFx } from '../utils/soundFx';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';
type MiniGameType = 'speed-duel' | 'balance-lab';

interface GeneratedChallenge {
  category: string;
  question: string;
  leftScale?: string;
  rightScale?: string;
  options: string[];
  correctIndex: number;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffleWithCorrect(correct: string, distractors: string[]): {
  options: string[];
  correctIndex: number;
} {
  const unique = Array.from(new Set([correct, ...distractors])).slice(0, 4);
  while (unique.length < 4) {
    unique.push(`${randInt(2, 99)}`);
  }
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }
  return { options: unique, correctIndex: unique.indexOf(correct) };
}

function generateSpeedChallenge(level: number): GeneratedChallenge {
  const kind = randInt(0, 3);
  if (kind === 0) {
    // Sifat eksponen
    const base = randInt(2, 7);
    const e1 = randInt(2, 5 + Math.min(level, 4));
    const e2 = randInt(2, 4);
    const ans = `${base}^${e1 + e2}`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `${base}^${e1 * e2}`,
      `${base}^${Math.abs(e1 - e2) + 1}`,
      `${base * 2}^${e1 + e2}`,
    ]);
    return {
      category: 'Bilangan Berpangkat',
      question: `Sederhanakan: ${base}^${e1} × ${base}^${e2} = …`,
      options,
      correctIndex,
    };
  }
  if (kind === 1) {
    // Nilai pangkat & akar
    const roots = [
      { sq: 16, r: 4 },
      { sq: 25, r: 5 },
      { sq: 36, r: 6 },
      { sq: 49, r: 7 },
      { sq: 64, r: 8 },
      { sq: 81, r: 9 },
      { sq: 121, r: 11 },
      { sq: 144, r: 12 },
    ];
    const pick = roots[randInt(0, roots.length - 1)];
    const add = randInt(2, 9);
    const ans = `${pick.r + add}`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `${pick.r + add + 2}`,
      `${Math.max(1, pick.r - add)}`,
      `${pick.r + add + 4}`,
    ]);
    return {
      category: 'Bentuk Akar',
      question: `Hitung cepat: √${pick.sq} + ${add} = …`,
      options,
      correctIndex,
    };
  }
  if (kind === 2) {
    // Tripel Pythagoras
    const triples = [
      [3, 4, 5],
      [6, 8, 10],
      [5, 12, 13],
      [8, 15, 17],
      [9, 12, 15],
      [7, 24, 25],
    ];
    const [a, b, c] = triples[randInt(0, triples.length - 1)];
    const ans = `${c} cm`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `${c + 2} cm`,
      `${a + b} cm`,
      `${c - 1} cm`,
    ]);
    return {
      category: 'Teorema Pythagoras',
      question: `Sisi tegak ${a} cm dan ${b} cm. Panjang hipotenusa = …`,
      options,
      correctIndex,
    };
  }
  // PLSV cepat
  const x = randInt(2, 10);
  const a = randInt(2, 5);
  const b = randInt(1, 9);
  const rhs = a * x + b;
  const ans = `x = ${x}`;
  const { options, correctIndex } = shuffleWithCorrect(ans, [
    `x = ${x + 1}`,
    `x = ${x + 2}`,
    `x = ${Math.max(1, x - 1)}`,
  ]);
  return {
    category: 'PLSV Cepat',
    question: `Jika ${a}x + ${b} = ${rhs}, nilai x adalah …`,
    options,
    correctIndex,
  };
}

function generateBalanceChallenge(round: number): GeneratedChallenge {
  if (round % 3 === 0) {
    // PtLSV koefisien negatif
    const xVal = randInt(2, 8);
    const coef = randInt(2, 4);
    const c = randInt(10, 20);
    const rhs = c - coef * xVal;
    const ans = `x ≥ ${xVal}`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `x ≤ ${xVal}`,
      `x ≥ ${xVal + 2}`,
      `x ≤ ${-xVal}`,
    ]);
    return {
      category: 'PtLSV Koefisien Negatif',
      question: 'Tentukan himpunan penyelesaian agar neraca tepat:',
      leftScale: `${c} − ${coef}x`,
      rightScale: `≤ ${rhs}`,
      options,
      correctIndex,
    };
  }

  // PLSV dua ruas atau distributif
  const x = randInt(2, 9);
  const a = randInt(4, 7);
  const b = randInt(1, 3);
  const diffCoef = a - b;
  const rightConst = randInt(2, 12);
  const leftConst = rightConst - diffCoef * x;
  const leftStr =
    leftConst >= 0 ? `${a}x + ${leftConst}` : `${a}x − ${Math.abs(leftConst)}`;
  const rightStr = `${b}x + ${rightConst}`;

  const ans = `x = ${x}`;
  const { options, correctIndex } = shuffleWithCorrect(ans, [
    `x = ${x + 1}`,
    `x = ${Math.max(1, x - 2)}`,
    `x = ${x + 3}`,
  ]);

  return {
    category: 'Neraca PLSV Dua Ruas',
    question: 'Seimbangkan neraca aljabar dengan memilih nilai x yang benar:',
    leftScale: leftStr,
    rightScale: rightStr,
    options,
    correctIndex,
  };
}

export function GameView() {
  const { firebaseUser, profile, saveGameScore, signInWithGoogle } = useAuth();

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [gameType, setGameType] = useState<MiniGameType>('speed-duel');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeLeft, setTimeLeft] = useState(60);
  const [combo, setCombo] = useState(0);
  const [round, setRound] = useState(1);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [challenge, setChallenge] = useState<GeneratedChallenge>(() =>
    generateSpeedChallenge(1)
  );
  const [feedback, setFeedback] = useState<'none' | 'correct' | 'wrong'>('none');
  const [topScores, setTopScores] = useState<GameScore[]>([]);
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const timerRef = useRef<number | null>(null);
  const savedScoreRef = useRef(false);

  useEffect(() => {
    if (!firebaseUser) {
      setTopScores([]);
      return;
    }
    const q = query(
      collection(db, 'gameScores'),
      orderBy('score', 'desc'),
      limit(8)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setTopScores(snap.docs.map((d) => d.data() as GameScore));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'gameScores')
    );
    return () => unsub();
  }, [firebaseUser]);

  const finishGame = async (
    finalScore: number,
    finalCorrect: number,
    finalTotal: number,
    finalRound: number
  ) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    soundFx.playVictory();
    setGameState('GAME_OVER');

    if (firebaseUser && profile && !savedScoreRef.current) {
      savedScoreRef.current = true;
      setSaving(true);
      const accuracy = finalTotal > 0 ? (finalCorrect / finalTotal) * 100 : 0;
      const xpEarned = Math.min(2000, Math.max(20, Math.round(finalScore / 5)));
      try {
        const unlocked = await saveGameScore({
          gameType,
          score: finalScore,
          accuracy,
          levelReached: Math.max(1, finalRound),
          xpEarned,
        });
        setUnlockedBadges(unlocked);
      } catch (err) {
        console.error('Failed saving game score:', err);
      } finally {
        setSaving(false);
      }
    }
  };

  useEffect(() => {
    if (gameState !== 'PLAYING') {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          void finishGame(score, correctCount, totalAnswered, round);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [gameState, score, correctCount, totalAnswered, round]);

  const startGame = (selectedType: MiniGameType) => {
    savedScoreRef.current = false;
    setGameType(selectedType);
    setScore(0);
    setLives(3);
    setTimeLeft(selectedType === 'speed-duel' ? 60 : 75);
    setCombo(0);
    setRound(1);
    setCorrectCount(0);
    setTotalAnswered(0);
    setFeedback('none');
    setUnlockedBadges([]);
    setChallenge(
      selectedType === 'speed-duel'
        ? generateSpeedChallenge(1)
        : generateBalanceChallenge(1)
    );
    setGameState('PLAYING');
  };

  const handleAnswer = (optIdx: number) => {
    if (gameState !== 'PLAYING' || feedback !== 'none') return;
    const isCorrect = optIdx === challenge.correctIndex;
    const nextTotal = totalAnswered + 1;
    setTotalAnswered(nextTotal);

    if (isCorrect) {
      soundFx.playCorrect();
      const nextCombo = combo + 1;
      const multiplier = Math.min(4, 1 + Math.floor(nextCombo / 3));
      const gained = 100 * multiplier;
      const nextScore = score + gained;
      const nextCorrect = correctCount + 1;
      const nextRound = round + 1;

      setCombo(nextCombo);
      setScore(nextScore);
      setCorrectCount(nextCorrect);
      setRound(nextRound);
      setFeedback('correct');

      window.setTimeout(() => {
        setFeedback('none');
        setChallenge(
          gameType === 'speed-duel'
            ? generateSpeedChallenge(nextRound)
            : generateBalanceChallenge(nextRound)
        );
      }, 320);
    } else {
      soundFx.playWrong();
      const nextLives = lives - 1;
      setCombo(0);
      setLives(nextLives);
      setFeedback('wrong');

      window.setTimeout(() => {
        setFeedback('none');
        if (nextLives <= 0) {
          void finishGame(score, correctCount, nextTotal, round);
        } else {
          const nextRound = round + 1;
          setRound(nextRound);
          setChallenge(
            gameType === 'speed-duel'
              ? generateSpeedChallenge(nextRound)
              : generateBalanceChallenge(nextRound)
          );
        }
      }, 420);
    }
  };

  const multiplier = Math.min(4, 1 + Math.floor(combo / 3));

  return (
    <main className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {gameState === 'TITLE_MENU' && (
        <>
          <div className="space-y-2">
            <p className="text-xs font-bold text-indigo-700">
              Arena Game Edukasi Matematika Kelas 8
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900">
              Asah Kecepatan & Ketepatan Berhitung
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Kumpulkan poin kombo, raih XP tambahan untuk papan peringkat kelas, dan buka lencana Juara Arena Matematika dengan mencapai skor minimal 500!
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-gradient-to-br from-indigo-700 via-violet-700 to-purple-700 text-white rounded-3xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono text-amber-300 font-bold">
                    MODE 01 · 60 DETIK · 3 NYAWA
                  </span>
                  <Zap className="w-6 h-6 text-amber-300" />
                </div>
                <h2 className="text-xl font-display font-extrabold mb-2">
                  Duel Cepat Eksponen & Pythagoras
                </h2>
                <p className="text-sm text-indigo-100 leading-relaxed">
                  Jawab tantangan hitung cepat bilangan berpangkat, bentuk akar, Tripel Pythagoras, dan PLSV sebelum waktu habis. Kombo beruntun menggandakan skor hingga 4x!
                </p>
              </div>
              <button
                type="button"
                onClick={() => startGame('speed-duel')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-extrabold rounded-xl transition-colors"
              >
                <Play className="w-4 h-4" />
                <span>Mulai Duel Cepat</span>
              </button>
            </div>

            <div className="bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 text-white rounded-3xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono text-emerald-100 font-bold">
                    MODE 02 · 75 DETIK · 3 NYAWA
                  </span>
                  <Scale className="w-6 h-6 text-amber-300" />
                </div>
                <h2 className="text-xl font-display font-extrabold mb-2">
                  Laboratorium Neraca Aljabar (PLSV & PtLSV)
                </h2>
                <p className="text-sm text-emerald-50 leading-relaxed">
                  Seimbangkan neraca persamaan dua ruas dan taklukkan jebakan koefisien negatif pada pertidaksamaan untuk mencetak skor tinggi!
                </p>
              </div>
              <button
                type="button"
                onClick={() => startGame('balance-lab')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-white hover:bg-emerald-50 text-emerald-900 text-sm font-extrabold rounded-xl transition-colors"
              >
                <Gamepad2 className="w-4 h-4" />
                <span>Mulai Neraca Aljabar</span>
              </button>
            </div>
          </div>

          {/* Hall of Fame Game Edukasi */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Skor Tertinggi Arena Game (Real-Time)
                </h3>
              </div>
              {!firebaseUser && (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Masuk untuk Simpan Skor
                </button>
              )}
            </div>

            {!firebaseUser ? (
              <p className="text-sm text-slate-500">
                Masuk dengan akun Google siswa untuk melihat dan bersaing di papan skor Game Edukasi secara real-time.
              </p>
            ) : topScores.length === 0 ? (
              <p className="text-sm text-slate-500">
                Belum ada skor game tercatat. Jadilah siswa pertama yang mencetak rekor!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Peringkat</th>
                      <th className="py-2.5 pr-4 font-semibold">Nama Siswa</th>
                      <th className="py-2.5 pr-4 font-semibold">Kelas</th>
                      <th className="py-2.5 pr-4 font-semibold">Mode Game</th>
                      <th className="py-2.5 pr-4 font-semibold text-right">Akurasi</th>
                      <th className="py-2.5 font-semibold text-right">Skor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {topScores.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-4 font-mono font-bold text-slate-700">
                          #{idx + 1}
                        </td>
                        <td className="py-2.5 pr-4 font-semibold text-slate-900">
                          {item.studentName}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-600">{item.className}</td>
                        <td className="py-2.5 pr-4 text-slate-600">
                          {item.gameType === 'speed-duel' ? 'Duel Cepat' : 'Neraca Aljabar'}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono text-slate-700">
                          {Math.round(item.accuracy)}%
                        </td>
                        <td className="py-2.5 text-right font-mono font-bold text-blue-700">
                          {item.score}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {gameState === 'PLAYING' && (
        <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Unobtrusive HUD */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-5 font-mono text-sm tabular-nums">
              <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
                <Trophy className="w-4 h-4" />
                <span>SKOR: {score}</span>
              </div>
              <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                <Flame className="w-4 h-4" />
                <span>KOMBO: {combo} (x{multiplier})</span>
              </div>
            </div>

            <div className="flex items-center gap-5 font-mono text-sm tabular-nums">
              <div className="flex items-center gap-1.5 text-red-400 font-bold">
                <Heart className="w-4 h-4" />
                <span>NYAWA: {lives}/3</span>
              </div>
              <div
                className={`flex items-center gap-1.5 font-bold ${
                  timeLeft <= 10 ? 'text-red-400' : 'text-sky-300'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{timeLeft}d</span>
              </div>
            </div>
          </div>

          {/* Arena Track Progress */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-400 font-mono tabular-nums">
              <span>Ronde {round} · {challenge.category}</span>
              <span>Target Lencana: 500 poin</span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-200"
                style={{ width: `${Math.min(100, (score / 1000) * 100)}%` }}
              />
            </div>
          </div>

          {/* Active Challenge Stage */}
          <div
            className={`rounded-2xl p-6 sm:p-8 border transition-colors ${
              feedback === 'correct'
                ? 'bg-emerald-950/60 border-emerald-500'
                : feedback === 'wrong'
                  ? 'bg-red-950/60 border-red-500'
                  : 'bg-slate-800/70 border-slate-700'
            }`}
          >
            <h2 className="text-xl sm:text-2xl font-display font-bold text-center mb-5">
              {challenge.question}
            </h2>

            {challenge.leftScale && challenge.rightScale && (
              <div className="max-w-md mx-auto mb-6 grid grid-cols-3 items-center gap-2 text-center font-mono">
                <div className="bg-slate-900 border border-slate-700 rounded-xl py-3 px-2 text-base sm:text-lg font-bold text-sky-300">
                  {challenge.leftScale}
                </div>
                <div className="text-xs font-bold text-amber-400">
                  <Scale className="w-6 h-6 mx-auto mb-1" />
                  <span>{challenge.rightScale.startsWith('≤') ? 'PERTIDAKSAMAAN' : 'SEIMBANG (=)'}</span>
                </div>
                <div className="bg-slate-900 border border-slate-700 rounded-xl py-3 px-2 text-base sm:text-lg font-bold text-emerald-300">
                  {challenge.rightScale}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-2xl mx-auto">
              {challenge.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleAnswer(idx)}
                  className="min-h-[52px] px-5 py-3.5 rounded-xl bg-white hover:bg-blue-50 text-slate-900 font-mono font-bold text-base transition-transform active:scale-[0.98]"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void finishGame(score, correctCount, totalAnswered, round)}
              className="text-xs font-semibold text-slate-400 hover:text-white"
            >
              Akhiri Sesi Game
            </button>
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-xl mx-auto text-center space-y-6">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1">
              Sesi Arena Game Selesai
            </p>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
              Skor Akhir: <span className="font-mono text-blue-700 tabular-nums">{score}</span>
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-200 tabular-nums">
            <div>
              <span className="text-xs text-slate-500 block">Benar</span>
              <span className="text-lg font-mono font-bold text-slate-900">
                {correctCount}/{totalAnswered}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Ronde</span>
              <span className="text-lg font-mono font-bold text-slate-900">{round}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Bonus XP</span>
              <span className="text-lg font-mono font-bold text-emerald-600">
                +{Math.min(2000, Math.max(20, Math.round(score / 5)))}
              </span>
            </div>
          </div>

          {unlockedBadges.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-left">
              <div className="flex items-center gap-2 text-amber-800 text-xs font-bold mb-1">
                <Award className="w-4 h-4" />
                <span>Lencana Baru Diraih!</span>
              </div>
              {unlockedBadges.map((id) => {
                const b = BADGE_DEFINITIONS.find((x) => x.id === id);
                return b ? (
                  <p key={id} className="text-xs text-slate-800 font-semibold">
                    {b.title} — {b.description}
                  </p>
                ) : null;
              })}
            </div>
          )}

          {saving && <p className="text-xs text-slate-500">Menyimpan skor ke papan peringkat...</p>}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame(gameType)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Main Lagi</span>
            </button>
            <button
              type="button"
              onClick={() => setGameState('TITLE_MENU')}
              className="px-5 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              Pilih Game Lain
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
