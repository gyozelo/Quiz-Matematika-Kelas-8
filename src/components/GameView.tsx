import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Mountain,
  Play,
  Rocket,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { BADGE_DEFINITIONS } from '../data/badges';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { GameScore } from '../types';
import { buildGameRankings, getGameLabel } from '../utils/gameChallenges';
import { soundFx } from '../utils/soundFx';
import { MountainClimberGame } from './games/MountainClimberGame';
import { GameFinishedPayload, SpaceAsteroidGame } from './games/SpaceAsteroidGame';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';
type MiniGameType = 'speed-duel' | 'balance-lab';

export function GameView() {
  const { firebaseUser, profile, saveGameScore, signInWithGoogle } = useAuth();

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [gameType, setGameType] = useState<MiniGameType>('speed-duel');
  const [sessionResult, setSessionResult] = useState<GameFinishedPayload>({
    score: 0,
    correctCount: 0,
    totalAnswered: 0,
    levelReached: 1,
  });
  const [gameScores, setGameScores] = useState<GameScore[]>([]);
  const [rankFilter, setRankFilter] = useState<'all' | MiniGameType>('all');
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const savedScoreRef = useRef(false);

  useEffect(() => {
    if (!firebaseUser) {
      setGameScores([]);
      return;
    }
    const q = query(
      collection(db, 'gameScores'),
      where('score', '>=', 0),
      orderBy('score', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setGameScores(snap.docs.map((d) => d.data() as GameScore));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'gameScores')
    );
    return () => unsub();
  }, [firebaseUser]);

  const rankedPlayers = useMemo(() => {
    return buildGameRankings(gameScores, rankFilter, 'ALL').slice(0, 15);
  }, [gameScores, rankFilter]);

  const startGame = (selectedType: MiniGameType) => {
    savedScoreRef.current = false;
    setGameType(selectedType);
    setUnlockedBadges([]);
    setGameState('PLAYING');
  };

  const handleGameOver = async (payload: GameFinishedPayload) => {
    soundFx.playVictory();
    setSessionResult(payload);
    setGameState('GAME_OVER');

    if (firebaseUser && profile && !savedScoreRef.current) {
      savedScoreRef.current = true;
      setSaving(true);
      const accuracy =
        payload.totalAnswered > 0
          ? (payload.correctCount / payload.totalAnswered) * 100
          : 0;
      const xpEarned = Math.min(2000, Math.max(20, Math.round(payload.score / 5)));
      try {
        const unlocked = await saveGameScore({
          gameType,
          score: payload.score,
          accuracy,
          levelReached: Math.max(1, payload.levelReached),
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

  return (
    <main className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {gameState === 'TITLE_MENU' && (
        <>
          <div className="space-y-2">
            <p className="text-xs font-bold text-indigo-700">
              Arena Game Edukasi Matematika Kelas 8
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900">
              Petualangan Game Matematika Tanpa Batas
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Mainkan dari laptop maupun HP! Jawab soal sebanyak-banyaknya untuk mengumpulkan amunisi atau sandal ajaib, raih skor setinggi mungkin dengan batas 3 nyawa, dan bersaing di peringkat kelas.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Game 1: Pesawat Menghindari Asteroid */}
            <div className="bg-gradient-to-br from-indigo-700 via-violet-700 to-purple-700 text-white rounded-3xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono text-amber-300 font-bold">
                    GAME 01 · 3 NYAWA · SOAL TANPA BATAS
                  </span>
                  <Rocket className="w-6 h-6 text-amber-300" />
                </div>
                <h2 className="text-xl font-display font-extrabold mb-2">
                  Pesawat Menghindari Asteroid
                </h2>
                <p className="text-sm text-indigo-100 leading-relaxed mb-3">
                  Kendalikan pesawat dengan <strong>Mouse, Panah Keyboard, atau Sentuh di HP</strong>. Ambil Bintang Emas berisi soal <strong>Bilangan Berpangkat, Bentuk Akar &amp; Pythagoras</strong>.
                </p>
                <p className="text-xs text-sky-200 leading-relaxed">
                  Jawab benar untuk memunculkan <strong>Amunisi Laser</strong> yang bisa diambil pesawat untuk menembak jatuh asteroid dan menggandakan skor!
                </p>
              </div>
              <button
                type="button"
                onClick={() => startGame('speed-duel')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-extrabold rounded-xl transition-colors"
              >
                <Play className="w-4 h-4" />
                <span>Terbangkan Pesawat</span>
              </button>
            </div>

            {/* Game 2: Pemanjat Gunung Aljabar */}
            <div className="bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 text-white rounded-3xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono text-emerald-100 font-bold">
                    GAME 02 · 3 NYAWA · SOAL TANPA BATAS
                  </span>
                  <Mountain className="w-6 h-6 text-amber-300" />
                </div>
                <h2 className="text-xl font-display font-extrabold mb-2">
                  Pemanjat Gunung Aljabar (PLSV &amp; PtLSV)
                </h2>
                <p className="text-sm text-emerald-50 leading-relaxed mb-3">
                  Arahkan pemanjat dengan <strong>Mouse, Panah Keyboard, atau Sentuh di HP</strong> sambil menghindari batu tebing. Ambil <strong>Buah Pisang</strong> berisi soal PLSV &amp; PtLSV!
                </p>
                <p className="text-xs text-amber-100 leading-relaxed">
                  Jawab benar untuk mendapatkan hadiah <strong>Sandal Ajaib</strong> agar pemanjat mendaki gunung jauh lebih cepat dan skor terus melesat!
                </p>
              </div>
              <button
                type="button"
                onClick={() => startGame('balance-lab')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-white hover:bg-emerald-50 text-emerald-900 text-sm font-extrabold rounded-xl transition-colors"
              >
                <Mountain className="w-4 h-4" />
                <span>Mulai Memanjat Gunung</span>
              </button>
            </div>
          </div>

          {/* Hall of Fame Game Edukasi dengan Sistem Perangkingan */}
          <section className="bg-white border border-indigo-100 rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <h3 className="text-base font-display font-extrabold text-slate-900">
                  Peringkat Skor Game Edukasi (Real-Time)
                </h3>
              </div>

              <div className="flex items-center gap-1 p-1 bg-indigo-50 rounded-xl self-start sm:self-auto">
                {[
                  { id: 'all' as const, label: 'Semua Game' },
                  { id: 'speed-duel' as const, label: 'Pesawat Asteroid' },
                  { id: 'balance-lab' as const, label: 'Pemanjat Gunung' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRankFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                      rankFilter === tab.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-indigo-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {!firebaseUser ? (
              <div className="flex flex-wrap items-center justify-between gap-3 py-2">
                <p className="text-sm text-slate-600">
                  Masuk dengan akun Google siswa untuk menyimpan skor game dan bersaing di peringkat kelas.
                </p>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg"
                >
                  Masuk untuk Simpan Skor
                </button>
              </div>
            ) : rankedPlayers.length === 0 ? (
              <p className="text-sm text-slate-500">
                Belum ada skor game tercatat pada kategori ini. Jadilah siswa pertama yang mencetak rekor!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Peringkat</th>
                      <th className="py-2.5 pr-4 font-semibold">Nama Siswa</th>
                      <th className="py-2.5 pr-4 font-semibold">Kelas</th>
                      <th className="py-2.5 pr-4 font-semibold">Mode Unggulan</th>
                      <th className="py-2.5 pr-4 font-semibold text-right">Akurasi</th>
                      <th className="py-2.5 font-semibold text-right">Skor Tertinggi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {rankedPlayers.map((item, idx) => {
                      const isMe = item.studentId === firebaseUser.uid;
                      return (
                        <tr
                          key={item.studentId}
                          className={isMe ? 'bg-indigo-50/70 font-semibold' : 'hover:bg-slate-50'}
                        >
                          <td className="py-2.5 pr-4 font-mono font-bold text-indigo-700">
                            #{idx + 1}
                          </td>
                          <td className="py-2.5 pr-4 font-semibold text-slate-900">
                            {item.studentName} {isMe ? '(Anda)' : ''}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-600">{item.className}</td>
                          <td className="py-2.5 pr-4 text-slate-600">
                            {getGameLabel(item.bestGameType)}
                          </td>
                          <td className="py-2.5 pr-4 text-right font-mono text-slate-700">
                            {Math.round(item.bestAccuracy)}%
                          </td>
                          <td className="py-2.5 text-right font-mono font-bold text-indigo-700">
                            {item.bestScore}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {gameState === 'PLAYING' &&
        (gameType === 'speed-duel' ? (
          <SpaceAsteroidGame onGameOver={(res) => void handleGameOver(res)} />
        ) : (
          <MountainClimberGame onGameOver={(res) => void handleGameOver(res)} />
        ))}

      {gameState === 'GAME_OVER' && (
        <div className="bg-white border border-indigo-100 rounded-3xl p-6 sm:p-8 max-w-xl mx-auto text-center space-y-6">
          <div>
            <p className="text-xs font-bold text-indigo-700 mb-1">
              {getGameLabel(gameType)} · Sesi Selesai
            </p>
            <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900">
              Skor Akhir:{' '}
              <span className="font-mono text-indigo-700 tabular-nums">
                {sessionResult.score}
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-200 tabular-nums">
            <div>
              <span className="text-xs text-slate-500 block">Soal Benar</span>
              <span className="text-lg font-mono font-bold text-slate-900">
                {sessionResult.correctCount}/{sessionResult.totalAnswered}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Level</span>
              <span className="text-lg font-mono font-bold text-slate-900">
                {sessionResult.levelReached}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Bonus XP</span>
              <span className="text-lg font-mono font-bold text-emerald-600">
                +{Math.min(2000, Math.max(20, Math.round(sessionResult.score / 5)))}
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

          {saving && (
            <p className="text-xs text-slate-500">
              Menyimpan skor ke peringkat siswa dan guru...
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame(gameType)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Main Lagi</span>
            </button>
            <button
              type="button"
              onClick={() => setGameState('TITLE_MENU')}
              className="px-5 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-bold rounded-xl transition-colors whitespace-nowrap"
            >
              Pilih Game &amp; Lihat Peringkat
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
