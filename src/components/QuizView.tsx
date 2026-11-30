import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  FileDown,
  Flame,
  Play,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BADGE_DEFINITIONS } from '../data/badges';
import { ASAS_QUESTIONS, TOPIC_META } from '../data/questions';
import { QuizMode, QuizQuestion, TopicKey } from '../types';
import { downloadStudentReportPdf } from '../utils/pdfReport';
import { soundFx } from '../utils/soundFx';
import { teacherVoice } from '../utils/teacherVoice';
import { MathDiagram, NumberLineGraphic } from './MathDiagram';

interface QuizViewProps {
  initialMode?: QuizMode;
  initialTopic?: 'all' | TopicKey;
  autoStart?: boolean;
  onExitToHome: () => void;
}

type QuizPhase = 'SETUP' | 'ACTIVE' | 'SUMMARY';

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

  // Teacher voice playback state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeVoiceStep, setActiveVoiceStep] = useState<number | null>(null);
  const [voiceRate, setVoiceRate] = useState(1.0);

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
    return () => {
      teacherVoice.stop();
    };
  }, [initialMode, initialTopic, autoStart]);

  const activeQuestions: QuizQuestion[] = useMemo(() => {
    if (mode === 'full-asas') {
      return ASAS_QUESTIONS;
    }
    if (mode === 'topic-practice' && topicFilter !== 'all') {
      return ASAS_QUESTIONS.filter((q) => q.topic === topicFilter);
    }
    // quick-mix: deterministic balanced 10-question sample across all 3 topics & levels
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
    teacherVoice.stop();
    setIsSpeaking(false);
    setActiveVoiceStep(null);
    setMode(selectedMode);
    setTopicFilter(selectedTopic);
    setCurrentIdx(0);
    setAnswersMap({});
    setStreak(0);
    setMaxStreak(0);
    setElapsedSeconds(0);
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

  const handlePlayFullExplanation = async () => {
    if (!currentQuestion) return;
    if (isSpeaking) {
      teacherVoice.stop();
      setIsSpeaking(false);
      setActiveVoiceStep(null);
      return;
    }

    const intro = isCurrentCorrect
      ? `Hebat, jawaban kamu tepat! Yuk, kita bahas ulang langkah penyelesaiannya pelan-pelan supaya konsepnya makin melekat.`
      : `Tidak apa-apa ya, salah itu wajar saat belajar. Ayo kita pelajari sama-sama langkah demi langkah supaya kamu paham betul konsepnya.`;

    setIsSpeaking(true);
    setActiveVoiceStep(-1);
    await teacherVoice.playStepsSequentially(
      intro,
      currentQuestion.steps,
      (stepIdx) => setActiveVoiceStep(stepIdx),
      () => {
        setIsSpeaking(false);
        setActiveVoiceStep(null);
      }
    );
  };

  const handlePlaySingleStep = async (stepIndex: number) => {
    if (!currentQuestion) return;
    const step = currentQuestion.steps[stepIndex];
    if (!step) return;
    teacherVoice.stop();
    setIsSpeaking(true);
    setActiveVoiceStep(stepIndex);
    await teacherVoice.speakText(step.voiceText);
    setIsSpeaking(false);
    setActiveVoiceStep(null);
  };

  const handleNextOrFinish = async () => {
    teacherVoice.stop();
    setIsSpeaking(false);
    setActiveVoiceStep(null);

    if (currentIdx + 1 < activeQuestions.length) {
      setCurrentIdx((prev) => prev + 1);
      return;
    }

    // Complete quiz & calculate analytics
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
      <main className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
              Pilih Mode Kuis Matematika Kelas 8
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Seluruh soal disusun sesuai Kisi-Kisi ASAS Kabupaten Jember 2026/2027.
            </p>
          </div>
          <button
            type="button"
            onClick={onExitToHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => startFreshSession('full-asas', 'all')}
            className="text-left bg-white border border-slate-200 hover:border-blue-600 rounded-xl p-6 transition-colors flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-medium text-blue-700 mb-2">Simulasi Resmi · 40 Soal</p>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Simulasi Penuh ASAS</h3>
              <p className="text-sm text-slate-600">
                Mencakup seluruh 40 indikator dari Soal 1 hingga Soal 40 lintas semua materi pokok.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <span>Mulai 40 Soal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => startFreshSession('quick-mix', 'all')}
            className="text-left bg-white border border-slate-200 hover:border-blue-600 rounded-xl p-6 transition-colors flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-medium text-emerald-700 mb-2">Campuran L1–L3 · 10 Soal</p>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Mode Kilat Terpadu</h3>
              <p className="text-sm text-slate-600">
                Latihan cepat 10 soal pilihan dari Bilangan Berpangkat, Pythagoras, dan PLSV/PtLSV.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <span>Mulai 10 Soal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-3">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-2">Fokus Topik · 13–14 Soal</p>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Latihan per Materi</h3>
              <div className="space-y-2 mt-3">
                {(Object.keys(TOPIC_META) as TopicKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => startFreshSession('topic-practice', key)}
                    className="w-full text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-blue-600 hover:bg-blue-50/50 text-xs font-semibold text-slate-800 flex items-center justify-between transition-colors"
                  >
                    <span>{TOPIC_META[key].shortTitle}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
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
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1">
                Hasil Evaluasi Kuis · Waktu {formatDuration(elapsedSeconds)}
              </p>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
                {stats.score >= 75 ? 'Capaian Tuntas — Kerja Bagus!' : 'Terus Berlatih — Tingkatkan Pemahaman'}
              </h1>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-xs font-medium text-slate-500 block">Nilai Akhir</span>
              <span
                className={`text-4xl font-display font-bold tabular-nums ${
                  stats.score >= 75 ? 'text-emerald-600' : 'text-amber-600'
                }`}
              >
                {stats.score}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-b border-slate-200">
            <div>
              <span className="text-xs text-slate-500 block">Jawaban Benar</span>
              <span className="text-xl font-bold text-slate-900 font-mono tabular-nums">
                {stats.correctCount} / {activeQuestions.length}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Akurasi</span>
              <span className="text-xl font-bold text-slate-900 font-mono tabular-nums">
                {stats.accuracy.toFixed(1)}%
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Kombo Tertinggi</span>
              <span className="text-xl font-bold text-amber-600 font-mono tabular-nums">
                {maxStreak} beruntun
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Perolehan XP</span>
              <span className="text-xl font-bold text-blue-700 font-mono tabular-nums">
                +{stats.xpEarned} XP
              </span>
            </div>
          </div>

          {/* Breakdown per Materi & Level */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-6">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Analisis per Materi Pokok</h3>
              {[
                { label: 'Bilangan Berpangkat & Akar', pair: stats.topicBreakdown.bilanganBerpangkat },
                { label: 'Teorema Pythagoras', pair: stats.topicBreakdown.teoremaPythagoras },
                { label: 'PLSV & PtLSV', pair: stats.topicBreakdown.plsvPtlsv },
              ]
                .filter((item) => item.pair.total > 0)
                .map((item) => {
                  const pct = Math.round((item.pair.correct / item.pair.total) * 100);
                  return (
                    <div key={item.label}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-slate-700">{item.label}</span>
                        <span className="font-mono text-slate-700 tabular-nums">
                          {item.pair.correct}/{item.pair.total} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${pct >= 75 ? 'bg-emerald-600' : 'bg-amber-500'}`}
                          style={{ width: `${pct}%` }}
                        />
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
                        <span className="font-medium text-slate-700">{item.label}</span>
                        <span className="font-mono text-slate-700 tabular-nums">
                          {item.pair.correct}/{item.pair.total} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-700 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Newly unlocked badges */}
          {newlyUnlockedBadges.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
              <div className="flex items-center gap-2 text-amber-800 text-sm font-bold mb-2">
                <Award className="w-4 h-4" />
                <span>Lencana Pencapaian Baru Terbuka!</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {newlyUnlockedBadges.map((bId) => {
                  const badge = BADGE_DEFINITIONS.find((b) => b.id === bId);
                  if (!badge) return null;
                  return (
                    <div key={bId} className="bg-white border border-amber-200 rounded-lg p-3">
                      <p className="text-xs font-bold text-slate-900">{badge.title}</p>
                      <p className="text-xs text-slate-600">{badge.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!firebaseUser && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-blue-900">
                Anda mengerjakan sebagai tamu. Masuk dengan akun Google agar nilai, XP, lencana, dan laporan PDF tersimpan permanen.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                Masuk Sekarang
              </button>
            </div>
          )}

          {savingResult && (
            <p className="text-xs text-slate-500 mb-4">Menyimpan progres dan memperbarui papan peringkat...</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => startFreshSession(mode, topicFilter)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Kerjakan Ulang</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('SETUP')}
                className="px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg transition-colors"
              >
                Pilih Mode Lain
              </button>
            </div>

            {profile && (
              <button
                type="button"
                onClick={() => downloadStudentReportPdf(profile, myAttempts)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                <FileDown className="w-4 h-4" />
                <span>Unduh Rapor PDF Saya</span>
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  if (!currentQuestion) return null;

  const answeredCount = Object.keys(answersMap).length;
  const optionLetters = ['A', 'B', 'C', 'D'];

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Quiz Utility Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
          <button
            type="button"
            onClick={() => {
              teacherVoice.stop();
              setPhase('SETUP');
            }}
            className="inline-flex items-center gap-1 text-slate-700 hover:text-blue-700 font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ganti Mode</span>
          </button>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-900 font-semibold">
            Terjawab {answeredCount}/{activeQuestions.length}
          </span>
        </div>

        <div className="flex items-center gap-5 text-xs font-mono tabular-nums">
          <div className="flex items-center gap-1.5 text-amber-700 font-semibold">
            <Flame className="w-4 h-4" />
            <span>Kombo: {streak}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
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
            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
            title={sfxMuted ? 'Aktifkan Efek Suara' : 'Bisukan Efek Suara'}
          >
            {sfxMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Main Zone: Question & Options */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5">
          {/* Clean unboxed metadata */}
          <div className="text-xs font-medium text-slate-500 flex flex-wrap items-center gap-2 pb-3 border-b border-slate-100">
            <span className="font-mono font-semibold text-blue-700 tabular-nums">
              Soal {currentIdx + 1} dari {activeQuestions.length}
            </span>
            <span aria-hidden="true">·</span>
            <span>Kisi-Kisi #{currentQuestion.id}</span>
            <span aria-hidden="true">·</span>
            <span>{currentQuestion.topicLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{currentQuestion.levelLabel}</span>
          </div>

          <p className="text-xs text-slate-500">
            Indikator: {currentQuestion.indicator}
          </p>

          <h2 className="text-lg sm:text-xl font-display font-semibold text-slate-900 leading-relaxed">
            {currentQuestion.prompt}
          </h2>

          {currentQuestion.diagram && <MathDiagram spec={currentQuestion.diagram} />}

          <div className="space-y-3 pt-1">
            {currentQuestion.options.map((option, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrectOpt = idx === currentQuestion.correctIndex;

              let btnStyle =
                'border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/40 text-slate-900';
              if (hasAnsweredCurrent) {
                if (isCorrectOpt) {
                  btnStyle = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                } else if (isSelected && !isCorrectOpt) {
                  btnStyle = 'border-red-600 bg-red-50 text-red-950';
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
                  className={`w-full text-left px-4 py-3.5 rounded-xl border transition-colors flex items-start gap-3.5 ${btnStyle}`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono font-bold shrink-0 mt-0.5 ${
                      hasAnsweredCurrent && isCorrectOpt
                        ? 'bg-emerald-600 text-white'
                        : hasAnsweredCurrent && isSelected && !isCorrectOpt
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {optionLetters[idx]}
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="text-sm sm:text-base font-medium block">{option}</span>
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
              onClick={() => {
                teacherVoice.stop();
                setIsSpeaking(false);
                setActiveVoiceStep(null);
                setCurrentIdx((p) => Math.max(0, p - 1));
              }}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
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
                    onClick={() => {
                      teacherVoice.stop();
                      setIsSpeaking(false);
                      setActiveVoiceStep(null);
                      setCurrentIdx(i);
                    }}
                    className={`w-7 h-7 rounded-md text-[11px] font-mono font-semibold shrink-0 transition-colors ${
                      i === currentIdx
                        ? 'bg-blue-700 text-white'
                        : isDone
                          ? isRight
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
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
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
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
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
              >
                Lewati
              </button>
            )}
          </div>
        </section>

        {/* Right Zone: Interactive Step-by-Step Feedback & Teacher Voice */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          {!hasAnsweredCurrent ? (
            <div className="py-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
                <Volume2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Pembahasan Interaktif & Suara Guru
              </h3>
              <p className="text-sm text-slate-600 max-w-xs mx-auto leading-relaxed">
                Pilih salah satu jawaban di sebelah kiri untuk mendapatkan umpan balik langsung serta penjelasan langkah demi langkah bersuara guru Bahasa Indonesia.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Direct Feedback Banner (dual-coded icon + explicit state text) */}
              <div
                className={`rounded-xl p-4 border flex items-start gap-3 ${
                  isCurrentCorrect
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-red-50 border-red-200 text-red-950'
                }`}
              >
                {isCurrentCorrect ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="text-sm font-bold">
                    {isCurrentCorrect
                      ? 'Jawaban Benar! Pemahamanmu Tepat.'
                      : `Kurang Tepat · Kunci Jawaban: ${optionLetters[currentQuestion.correctIndex]}`}
                  </p>
                  <p className="text-xs mt-1 opacity-90">
                    {isCurrentCorrect
                      ? 'Simak kembali langkah di bawah ini untuk memperkuat konsep.'
                      : `Jawaban yang benar adalah ${currentQuestion.options[currentQuestion.correctIndex]}. Pelajari langkah berikut:`}
                  </p>
                </div>
              </div>

              {/* Teacher Voice Control Bar */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => void handlePlayFullExplanation()}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isSpeaking
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-blue-700 hover:bg-blue-800 text-white'
                  }`}
                >
                  {isSpeaking ? (
                    <>
                      <Square className="w-3.5 h-3.5" />
                      <span>Hentikan Suara Guru</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Dengarkan Pembahasan Guru</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
                  {[0.95, 1.0, 1.15].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => {
                        setVoiceRate(rate);
                        teacherVoice.setRate(rate);
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-mono font-semibold ${
                        voiceRate === rate
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Step-by-step explanations */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Pembahasan Langkah demi Langkah
                </h3>

                {currentQuestion.steps.map((step, sIdx) => {
                  const isStepActive = activeVoiceStep === sIdx;
                  return (
                    <div
                      key={sIdx}
                      className={`rounded-xl border p-4 transition-colors ${
                        isStepActive
                          ? 'border-blue-600 bg-blue-50/70'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <p className="text-xs font-bold text-blue-800">
                          Langkah {sIdx + 1}: {step.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => void handlePlaySingleStep(sIdx)}
                          className="p-1 rounded text-slate-500 hover:text-blue-700 hover:bg-blue-50 shrink-0"
                          title={`Putar suara Langkah ${sIdx + 1}`}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <pre className="text-xs sm:text-sm font-mono bg-slate-900 text-slate-50 rounded-lg px-3 py-2 my-2 whitespace-pre-wrap">
                        {step.math}
                      </pre>

                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {step.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
