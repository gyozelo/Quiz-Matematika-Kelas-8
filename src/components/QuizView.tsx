import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Eye,
  FileDown,
  Flame,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BADGE_DEFINITIONS } from '../data/badges';
import { ASAS_QUESTIONS, TOPIC_META } from '../data/questions';
import { QuizMode, QuizQuestion, TopicKey } from '../types';
import { downloadStudentReportPdf } from '../utils/pdfReport';
import { soundFx } from '../utils/soundFx';
import { MathDiagram, NumberLineGraphic } from './MathDiagram';

interface QuizViewProps {
  initialMode?: QuizMode;
  initialTopic?: 'all' | TopicKey;
  autoStart?: boolean;
  onExitToHome: () => void;
}

type QuizPhase = 'SETUP' | 'ACTIVE' | 'SUMMARY';

const TOPIC_ACCENT: Record<
  TopicKey,
  {
    strip: string;
    label: string;
    stepCircle: string;
  }
> = {
  'bilangan-berpangkat': {
    strip: 'from-blue-600 to-cyan-500',
    label: 'text-sky-700',
    stepCircle: 'bg-sky-600 text-white',
  },
  'teorema-pythagoras': {
    strip: 'from-violet-600 to-indigo-500',
    label: 'text-violet-700',
    stepCircle: 'bg-violet-600 text-white',
  },
  'plsv-ptlsv': {
    strip: 'from-emerald-600 to-teal-500',
    label: 'text-emerald-700',
    stepCircle: 'bg-emerald-600 text-white',
  },
};

export function QuizView({
  initialMode = 'topic-practice',
  initialTopic = 'bilangan-berpangkat',
  autoStart = false,
  onExitToHome,
}: QuizViewProps) {
  const { firebaseUser, profile, myAttempts, saveQuizAttempt, signInWithGoogle } = useAuth();

  const [phase, setPhase] = useState<QuizPhase>(autoStart ? 'ACTIVE' : 'SETUP');
  const [mode, setMode] = useState<QuizMode>(initialMode);
  const [topicFilter, setTopicFilter] = useState<'all' | TopicKey>(initialTopic);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answersMap, setAnswersMap] = useState<Record<number, number>>({});
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [revealedStepsCount, setRevealedStepsCount] = useState<number>(99);

  // Completion persistence
  const [savingResult, setSavingResult] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<string[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (autoStart) {
      setMode(initialMode);
      setTopicFilter(initialTopic);
      startFreshSession(initialMode, initialTopic);
    }
  }, [initialMode, initialTopic, autoStart]);

  const activeQuestions: QuizQuestion[] = useMemo(() => {
    if (mode === 'full-asas') {
      return ASAS_QUESTIONS;
    }
    if (mode === 'topic-practice' && topicFilter !== 'all') {
      return ASAS_QUESTIONS.filter((q) => q.topic === topicFilter);
    }
    const mixIds = [1, 5, 10, 13, 14, 17, 20, 24, 29, 37];
    return ASAS_QUESTIONS.filter((q) => mixIds.includes(q.id));
  }, [mode, topicFilter]);

  useEffect(() => {
    if (phase === 'ACTIVE') {
      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [phase]);

  function startFreshSession(selectedMode: QuizMode, selectedTopic: 'all' | TopicKey) {
    setMode(selectedMode);
    setTopicFilter(selectedTopic);
    setCurrentIdx(0);
    setAnswersMap({});
    setStreak(0);
    setMaxStreak(0);
    setElapsedSeconds(0);
    setRevealedStepsCount(99);
    setSavedOnce(false);
    setNewlyUnlockedBadges([]);
    setPhase('ACTIVE');
  }

  const currentQuestion = activeQuestions[currentIdx];
  const selectedOption = currentQuestion ? answersMap[currentQuestion.id] : undefined;
  const hasAnsweredCurrent = selectedOption !== undefined;
  const isCurrentCorrect =
    hasAnsweredCurrent && selectedOption === currentQuestion.correctIndex;

  const handleSelectOption = (optIndex: number) => {
    if (!currentQuestion || hasAnsweredCurrent) return;
    const isCorrect = optIndex === currentQuestion.correctIndex;
    setAnswersMap((prev) => ({ ...prev, [currentQuestion.id]: optIndex }));
    setRevealedStepsCount(currentQuestion.steps.length);

    if (isCorrect) {
      soundFx.playCorrect();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setMaxStreak((prev) => Math.max(prev, nextStreak));
    } else {
      soundFx.playWrong();
      setStreak(0);
    }
  };

  const handleNextOrFinish = async () => {
    if (currentIdx + 1 < activeQuestions.length) {
      setCurrentIdx((prev) => prev + 1);
      return;
    }

    soundFx.playVictory();
    setPhase('SUMMARY');

    if (firebaseUser && profile && !savedOnce) {
      setSavingResult(true);
      try {
        const stats = computeSummaryStats();
        const unlocked = await saveQuizAttempt({
          mode,
          topicFilter,
          score: stats.score,
          correctCount: stats.correctCount,
          totalQuestions: activeQuestions.length,
          accuracy: stats.accuracy,
          xpEarned: stats.xpEarned,
          durationSeconds: elapsedSeconds,
          maxStreak,
          l3Correct: stats.levelBreakdown.L3.correct,
          topicBreakdown: stats.topicBreakdown,
          levelBreakdown: stats.levelBreakdown,
          wrongQuestionIds: stats.wrongIds,
        });
        setNewlyUnlockedBadges(unlocked);
        setSavedOnce(true);
      } catch (err) {
        console.error('Failed saving attempt:', err);
      } finally {
        setSavingResult(false);
      }
    }
  };

  const computeSummaryStats = () => {
    let correctCount = 0;
    const wrongIds: number[] = [];
    const topicBreakdown = {
      bilanganBerpangkat: { correct: 0, total: 0 },
      teoremaPythagoras: { correct: 0, total: 0 },
      plsvPtlsv: { correct: 0, total: 0 },
    };
    const levelBreakdown = {
      L1: { correct: 0, total: 0 },
      L2: { correct: 0, total: 0 },
      L3: { correct: 0, total: 0 },
    };

    for (const q of activeQuestions) {
      const ok = answersMap[q.id] === q.correctIndex;
      if (ok) correctCount++;
      else wrongIds.push(q.id);

      const tKey =
        q.topic === 'bilangan-berpangkat'
          ? 'bilanganBerpangkat'
          : q.topic === 'teorema-pythagoras'
            ? 'teoremaPythagoras'
            : 'plsvPtlsv';
      topicBreakdown[tKey].total += 1;
      if (ok) topicBreakdown[tKey].correct += 1;

      levelBreakdown[q.level].total += 1;
      if (ok) levelBreakdown[q.level].correct += 1;
    }

    const total = activeQuestions.length;
    const accuracy = total > 0 ? (correctCount / total) * 100 : 0;
    const score = Math.round(accuracy);
    const xpEarned = correctCount * 20 + maxStreak * 10 + (score >= 80 ? 50 : 15);

    return {
      correctCount,
      wrongIds,
      accuracy,
      score,
      xpEarned,
      topicBreakdown,
      levelBreakdown,
    };
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (phase === 'SETUP') {
    return (
      <main className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900">
              Pilih Mode Kuis Matematika Kelas 8
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Seluruh soal mengacu pada Kisi-Kisi ASAS Kabupaten Jember 2026/2027 dengan pembahasan langkah demi langkah.
            </p>
          </div>
          <button
            type="button"
            onClick={onExitToHome}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 hover:text-indigo-800 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <button
            type="button"
            onClick={() => startFreshSession('full-asas', 'all')}
            className="text-left bg-gradient-to-br from-indigo-600 to-blue-600 text-white rounded-2xl p-6 transition-transform hover:-translate-y-0.5 flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-bold text-sky-100 mb-2">Simulasi Resmi · 40 Soal</p>
              <h3 className="text-xl font-display font-extrabold mb-2">Simulasi Penuh ASAS</h3>
              <p className="text-sm text-indigo-100 leading-relaxed">
                Uji kemampuan lengkap dari Soal 1 hingga Soal 40 lintas seluruh materi dan level kognitif.
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold bg-amber-400 text-slate-950 px-3.5 py-2 rounded-lg w-fit">
              <span>Mulai 40 Soal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => startFreshSession('quick-mix', 'all')}
            className="text-left bg-gradient-to-br from-emerald-600 to-teal-500 text-white rounded-2xl p-6 transition-transform hover:-translate-y-0.5 flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-bold text-emerald-100 mb-2">Campuran L1–L3 · 10 Soal</p>
              <h3 className="text-xl font-display font-extrabold mb-2">Mode Kilat Terpadu</h3>
              <p className="text-sm text-emerald-50 leading-relaxed">
                Latihan cepat 10 soal pilihan dari Bilangan Berpangkat, Pythagoras, dan PLSV/PtLSV.
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold bg-white text-emerald-800 px-3.5 py-2 rounded-lg w-fit">
              <span>Mulai 10 Soal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <div className="bg-white border border-violet-200 rounded-2xl p-6 flex flex-col justify-between space-y-3">
            <div>
              <p className="text-xs font-bold text-violet-700 mb-2">Fokus Topik · 13–14 Soal</p>
              <h3 className="text-xl font-display font-extrabold text-slate-900 mb-2">
                Latihan per Materi
              </h3>
              <div className="space-y-2.5 mt-4">
                {(Object.keys(TOPIC_META) as TopicKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => startFreshSession('topic-practice', key)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-violet-500 hover:bg-violet-50 text-xs font-bold text-slate-800 flex items-center justify-between transition-colors"
                  >
                    <span>{TOPIC_META[key].shortTitle}</span>
                    <span className="font-mono text-violet-700 tabular-nums">
                      {TOPIC_META[key].count} soal
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (phase === 'SUMMARY') {
    const stats = computeSummaryStats();

    return (
      <main className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="bg-white border border-indigo-200 rounded-3xl overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-sky-100 mb-1">
                Hasil Evaluasi Kuis · Waktu {formatDuration(elapsedSeconds)}
              </p>
              <h1 className="text-2xl sm:text-3xl font-display font-extrabold">
                {stats.score >= 75
                  ? 'Keren! Nilai Kamu Tuntas!'
                  : 'Semangat! Terus Berlatih Ya'}
              </h1>
            </div>
            <div className="bg-white/15 border border-white/25 rounded-2xl px-5 py-3 text-center">
              <span className="text-xs font-semibold text-sky-100 block">Nilai Akhir</span>
              <span className="text-4xl font-display font-extrabold text-amber-300 tabular-nums">
                {stats.score}
              </span>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-slate-200">
              <div className="bg-sky-50 rounded-xl p-3.5">
                <span className="text-xs font-medium text-sky-700 block">Jawaban Benar</span>
                <span className="text-xl font-bold text-slate-900 font-mono tabular-nums">
                  {stats.correctCount} / {activeQuestions.length}
                </span>
              </div>
              <div className="bg-emerald-50 rounded-xl p-3.5">
                <span className="text-xs font-medium text-emerald-700 block">Akurasi</span>
                <span className="text-xl font-bold text-slate-900 font-mono tabular-nums">
                  {stats.accuracy.toFixed(1)}%
                </span>
              </div>
              <div className="bg-amber-50 rounded-xl p-3.5">
                <span className="text-xs font-medium text-amber-700 block">Kombo Tertinggi</span>
                <span className="text-xl font-bold text-amber-700 font-mono tabular-nums">
                  {maxStreak} beruntun
                </span>
              </div>
              <div className="bg-indigo-50 rounded-xl p-3.5">
                <span className="text-xs font-medium text-indigo-700 block">Perolehan XP</span>
                <span className="text-xl font-bold text-indigo-700 font-mono tabular-nums">
                  +{stats.xpEarned} XP
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Analisis per Materi Pokok</h3>
                {[
                  {
                    label: 'Bilangan Berpangkat & Akar',
                    pair: stats.topicBreakdown.bilanganBerpangkat,
                    bar: 'bg-sky-600',
                  },
                  {
                    label: 'Teorema Pythagoras',
                    pair: stats.topicBreakdown.teoremaPythagoras,
                    bar: 'bg-violet-600',
                  },
                  {
                    label: 'PLSV & PtLSV',
                    pair: stats.topicBreakdown.plsvPtlsv,
                    bar: 'bg-emerald-600',
                  },
                ]
                  .filter((item) => item.pair.total > 0)
                  .map((item) => {
                    const pct = Math.round((item.pair.correct / item.pair.total) * 100);
                    return (
                      <div key={item.label}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-700">{item.label}</span>
                          <span className="font-mono text-slate-800 tabular-nums">
                            {item.pair.correct}/{item.pair.total} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${item.bar}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Analisis per Level Kognitif</h3>
                {[
                  { label: 'L1 (Pemahaman)', pair: stats.levelBreakdown.L1 },
                  { label: 'L2 (Aplikasi)', pair: stats.levelBreakdown.L2 },
                  { label: 'L3 (Penalaran HOTS)', pair: stats.levelBreakdown.L3 },
                ]
                  .filter((item) => item.pair.total > 0)
                  .map((item) => {
                    const pct = Math.round((item.pair.correct / item.pair.total) * 100);
                    return (
                      <div key={item.label}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-700">{item.label}</span>
                          <span className="font-mono text-slate-800 tabular-nums">
                            {item.pair.correct}/{item.pair.total} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {newlyUnlockedBadges.length > 0 && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4">
                <div className="flex items-center gap-2 text-amber-800 text-sm font-bold mb-2">
                  <Award className="w-5 h-5" />
                  <span>Lencana Pencapaian Baru Terbuka!</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {newlyUnlockedBadges.map((bId) => {
                    const badge = BADGE_DEFINITIONS.find((b) => b.id === bId);
                    if (!badge) return null;
                    return (
                      <div key={bId} className="bg-white border border-amber-200 rounded-xl p-3">
                        <p className="text-xs font-bold text-slate-900">{badge.title}</p>
                        <p className="text-xs text-slate-600">{badge.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {!firebaseUser && (
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-indigo-950 font-medium">
                  Kamu mengerjakan sebagai tamu. Masuk dengan akun Google agar nilai, XP, lencana, dan laporan PDF tersimpan permanen!
                </p>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-lg whitespace-nowrap shrink-0"
                >
                  Masuk Sekarang
                </button>
              </div>
            )}

            {savingResult && (
              <p className="text-xs text-indigo-700 font-medium">
                Menyimpan progres dan memperbarui papan peringkat...
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => startFreshSession(mode, topicFilter)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Kerjakan Ulang</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('SETUP')}
                  className="px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-xl transition-colors"
                >
                  Pilih Mode Lain
                </button>
              </div>

              {profile && (
                <button
                  type="button"
                  onClick={() => downloadStudentReportPdf(profile, myAttempts)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors"
                >
                  <FileDown className="w-4 h-4" />
                  <span>Unduh Rapor PDF Saya</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!currentQuestion) return null;

  const answeredCount = Object.keys(answersMap).length;
  const progressPct = Math.round((answeredCount / activeQuestions.length) * 100);
  const optionLetters = ['A', 'B', 'C', 'D'];
  const topicStyle = TOPIC_ACCENT[currentQuestion.topic];
  const visibleSteps = currentQuestion.steps.slice(0, revealedStepsCount);

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      {/* Top Quiz Utility Bar with Colorful Progress */}
      <div className="bg-white border border-indigo-100 rounded-2xl overflow-hidden">
        <div className="h-1.5 bg-slate-100 w-full">
          <div
            className="h-full bg-gradient-to-r from-indigo-600 via-sky-500 to-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => setPhase('SETUP')}
              className="inline-flex items-center gap-1 text-indigo-700 hover:text-indigo-900"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Ganti Mode</span>
            </button>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-900">
              Terjawab {answeredCount}/{activeQuestions.length}
            </span>
          </div>

          <div className="flex items-center gap-5 text-xs font-mono tabular-nums">
            <div className="flex items-center gap-1.5 text-amber-600 font-bold">
              <Flame className="w-4 h-4" />
              <span>Kombo: {streak}</span>
            </div>
            <div className="flex items-center gap-1.5 text-indigo-700 font-bold">
              <Clock className="w-4 h-4" />
              <span>{formatDuration(elapsedSeconds)}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !sfxMuted;
                setSfxMuted(next);
                soundFx.setMuted(next);
              }}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-indigo-50"
              title={sfxMuted ? 'Aktifkan Efek Suara' : 'Bisukan Efek Suara'}
            >
              {sfxMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Main Zone: Question & Options */}
        <section className="lg:col-span-7 bg-white border border-indigo-100 rounded-2xl overflow-hidden">
          <div className={`h-1.5 w-full bg-gradient-to-r ${topicStyle.strip}`} />
          <div className="p-6 sm:p-7 space-y-5">
            <div className="text-xs font-semibold text-slate-500 flex flex-wrap items-center gap-2 pb-3 border-b border-slate-100">
              <span className={`font-mono font-bold tabular-nums ${topicStyle.label}`}>
                Soal {currentIdx + 1} dari {activeQuestions.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>Kisi-Kisi #{currentQuestion.id}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.topicLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.levelLabel}</span>
            </div>

            <p className="text-xs font-medium text-slate-500">
              Indikator: {currentQuestion.indicator}
            </p>

            <h2 className="text-lg sm:text-xl font-display font-bold text-slate-900 leading-relaxed">
              {currentQuestion.prompt}
            </h2>

            {currentQuestion.diagram && <MathDiagram spec={currentQuestion.diagram} />}

            <div className="space-y-3 pt-1">
              {currentQuestion.options.map((option, idx) => {
                const isSelected = selectedOption === idx;
                const isCorrectOpt = idx === currentQuestion.correctIndex;

                let btnStyle =
                  'border-slate-200 bg-white hover:border-indigo-500 hover:bg-indigo-50/50 text-slate-900';
                if (hasAnsweredCurrent) {
                  if (isCorrectOpt) {
                    btnStyle = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                  } else if (isSelected && !isCorrectOpt) {
                    btnStyle = 'border-rose-600 bg-rose-50 text-rose-950';
                  } else {
                    btnStyle = 'border-slate-200 bg-slate-50/60 text-slate-500 opacity-75';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={hasAnsweredCurrent}
                    onClick={() => handleSelectOption(idx)}
                    className={`w-full text-left px-4 py-3.5 rounded-xl border-2 transition-colors flex items-start gap-3.5 ${btnStyle}`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono font-bold shrink-0 mt-0.5 ${
                        hasAnsweredCurrent && isCorrectOpt
                          ? 'bg-emerald-600 text-white'
                          : hasAnsweredCurrent && isSelected && !isCorrectOpt
                            ? 'bg-rose-600 text-white'
                            : 'bg-indigo-100 text-indigo-800'
                      }`}
                    >
                      {optionLetters[idx]}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm sm:text-base font-semibold block">{option}</span>
                      {currentQuestion.optionNumberLines &&
                        currentQuestion.optionNumberLines[idx] && (
                          <NumberLineGraphic
                            option={currentQuestion.optionNumberLines[idx]}
                          />
                        )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Question Stepper Strip */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((p) => Math.max(0, p - 1))}
                className="px-3.5 py-2 text-xs font-bold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
              >
                Sebelumnya
              </button>

              <div className="flex items-center gap-1 overflow-x-auto max-w-[260px] sm:max-w-md py-1">
                {activeQuestions.map((q, i) => {
                  const ans = answersMap[q.id];
                  const isDone = ans !== undefined;
                  const isRight = isDone && ans === q.correctIndex;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(i)}
                      className={`w-7 h-7 rounded-md text-[11px] font-mono font-bold shrink-0 transition-colors ${
                        i === currentIdx
                          ? 'bg-indigo-600 text-white'
                          : isDone
                            ? isRight
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>

              {hasAnsweredCurrent ? (
                <button
                  type="button"
                  onClick={() => void handleNextOrFinish()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>
                    {currentIdx + 1 < activeQuestions.length ? 'Soal Berikutnya' : 'Selesai & Lihat Nilai'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (currentIdx + 1 < activeQuestions.length) {
                      setCurrentIdx((p) => p + 1);
                    }
                  }}
                  disabled={currentIdx + 1 >= activeQuestions.length}
                  className="px-3.5 py-2 text-xs font-bold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                >
                  Lewati
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Right Zone: Interactive Step-by-Step Visual Explanation (Text & Math Only) */}
        <aside className="lg:col-span-5 bg-white border border-indigo-100 rounded-2xl p-6 space-y-5">
          {!hasAnsweredCurrent ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                <BookOpenCheck className="w-6 h-6" />
              </div>
              <h3 className="text-base font-display font-bold text-slate-900">
                Pembahasan Langkah demi Langkah
              </h3>
              <p className="text-sm text-slate-600 max-w-xs mx-auto leading-relaxed">
                Pilih salah satu jawaban di sebelah kiri untuk langsung melihat umpan balik dan cara penyelesaiannya secara runtut.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className={`rounded-xl p-4 border-2 flex items-start gap-3 ${
                  isCurrentCorrect
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-rose-50 border-rose-300 text-rose-950'
                }`}
              >
                {isCurrentCorrect ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="text-sm font-bold">
                    {isCurrentCorrect
                      ? 'Mantap! Jawaban Kamu Benar!'
                      : `Kurang Tepat · Kunci Jawaban: ${optionLetters[currentQuestion.correctIndex]}`}
                  </p>
                  <p className="text-xs mt-1 opacity-90">
                    {isCurrentCorrect
                      ? 'Cek lagi langkah penyelesaiannya supaya ingatanmu makin kuat.'
                      : `Jawaban yang benar adalah ${currentQuestion.options[currentQuestion.correctIndex]}. Yuk ikuti langkah di bawah ini:`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-700">
                  Pembahasan Langkah demi Langkah
                </h3>
                {currentQuestion.steps.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedStepsCount((prev) =>
                        prev < currentQuestion.steps.length ? currentQuestion.steps.length : 1
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>
                      {revealedStepsCount < currentQuestion.steps.length
                        ? 'Tampilkan Semua'
                        : 'Mode Bertahap'}
                    </span>
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {visibleSteps.map((step, sIdx) => (
                  <div
                    key={sIdx}
                    className="rounded-xl border border-indigo-100 bg-slate-50/70 p-4"
                  >
                    <div className="flex items-center gap-2.5 mb-2">
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-mono font-bold flex items-center justify-center shrink-0 ${topicStyle.stepCircle}`}
                      >
                        {sIdx + 1}
                      </span>
                      <p className="text-xs sm:text-sm font-bold text-slate-900">
                        {step.title}
                      </p>
                    </div>

                    <pre className="text-xs sm:text-sm font-mono bg-slate-900 text-sky-300 rounded-lg px-3.5 py-2.5 my-2 whitespace-pre-wrap">
                      {step.math}
                    </pre>

                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      {step.explanation}
                    </p>
                  </div>
                ))}
              </div>

              {revealedStepsCount < currentQuestion.steps.length && (
                <button
                  type="button"
                  onClick={() => setRevealedStepsCount((c) => c + 1)}
                  className="w-full py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors"
                >
                  Tampilkan Langkah {revealedStepsCount + 1} dari {currentQuestion.steps.length}
                </button>
              )}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
