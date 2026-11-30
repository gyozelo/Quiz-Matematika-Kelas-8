import {
  ArrowRight,
  Award,
  BookOpen,
  Compass,
  FileDown,
  Gamepad2,
  GraduationCap,
  Layers,
  Play,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BADGE_DEFINITIONS } from '../data/badges';
import { TOPIC_META } from '../data/questions';
import { QuizMode, SCHOOL_NAME, TEACHER_NAME, TopicKey } from '../types';
import { downloadStudentReportPdf } from '../utils/pdfReport';
import { AppRoute } from './TopNav';

interface HomeViewProps {
  onStartQuiz: (mode: QuizMode, topic: 'all' | TopicKey) => void;
  onNavigate: (route: AppRoute) => void;
}

const TOPIC_STYLES: Record<
  TopicKey,
  {
    strip: string;
    cardBg: string;
    border: string;
    eyebrow: string;
    bar: string;
    button: string;
  }
> = {
  'bilangan-berpangkat': {
    strip: 'from-blue-600 to-cyan-500',
    cardBg: 'bg-sky-50/40',
    border: 'border-sky-200 hover:border-sky-400',
    eyebrow: 'text-sky-700',
    bar: 'bg-sky-600',
    button: 'bg-sky-600 hover:bg-sky-700 text-white',
  },
  'teorema-pythagoras': {
    strip: 'from-violet-600 to-indigo-500',
    cardBg: 'bg-violet-50/40',
    border: 'border-violet-200 hover:border-violet-400',
    eyebrow: 'text-violet-700',
    bar: 'bg-violet-600',
    button: 'bg-violet-600 hover:bg-violet-700 text-white',
  },
  'plsv-ptlsv': {
    strip: 'from-emerald-600 to-teal-500',
    cardBg: 'bg-emerald-50/40',
    border: 'border-emerald-200 hover:border-emerald-400',
    eyebrow: 'text-emerald-700',
    bar: 'bg-emerald-600',
    button: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  },
};

export function HomeView({ onStartQuiz, onNavigate }: HomeViewProps) {
  const { firebaseUser, profile, myAttempts, isTeacher, signInWithGoogle } = useAuth();

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12">
      {/* Colorful Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-white border border-indigo-100 rounded-3xl p-6 sm:p-9 flex flex-col justify-center space-y-5">
          <div className="text-xs font-semibold text-indigo-700 flex flex-wrap items-center gap-2">
            <span>{SCHOOL_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>Guru: {TEACHER_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>Kelas VIII Ganjil</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-display font-extrabold tracking-tight text-slate-900 leading-[1.15] text-balance">
            Belajar Matematika Kelas 8 Jadi Seru, Jelas, dan Siap ASAS
          </h1>

          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Taklukkan 40 indikator resmi Kisi-Kisi ASAS Kabupaten Jember lewat kuis interaktif, pembahasan langkah demi langkah yang mudah dipahami, arena game matematika, serta koleksi lencana dan peringkat kelas secara langsung!
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onStartQuiz('full-asas', 'all')}
              className="inline-flex items-center gap-2 px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4" />
              <span>Mulai Simulasi 40 Soal</span>
            </button>

            <button
              type="button"
              onClick={() => onStartQuiz('quick-mix', 'all')}
              className="inline-flex items-center gap-2 px-5 py-3 bg-amber-400 hover:bg-amber-500 text-slate-950 text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Zap className="w-4 h-4" />
              <span>Mode Kilat 10 Soal</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('game')}
              className="inline-flex items-center gap-2 px-4 py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Gamepad2 className="w-4 h-4" />
              <span>Game Edukasi</span>
            </button>
          </div>
        </div>

        {/* Right Colorful Math Visual Showcase Card */}
        <div className="lg:col-span-5 bg-gradient-to-br from-indigo-700 via-blue-700 to-cyan-600 text-white rounded-3xl p-6 sm:p-7 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-display font-bold">
                  Peta Petualangan ASAS 2026/2027
                </h2>
                <p className="text-xs text-sky-100 mt-0.5">
                  3 Materi Utama · 40 Soal Pilihan Ganda
                </p>
              </div>
              <Compass className="w-6 h-6 text-amber-300 shrink-0" />
            </div>

            {/* Illustrated Math Graphic for 13-year-olds */}
            <div className="bg-white/10 border border-white/20 rounded-2xl p-4">
              <svg
                viewBox="0 0 360 155"
                className="w-full h-auto"
                aria-label="Ilustrasi geometri Pythagoras, eksponen, dan aljabar"
              >
                {/* Right Triangle */}
                <polygon
                  points="25,130 125,130 25,40"
                  fill="rgba(255,255,255,0.16)"
                  stroke="#FDE047"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <polyline points="25,116 39,116 39,130" fill="none" stroke="#FDE047" strokeWidth="2" />
                <text x="72" y="146" textAnchor="middle" className="fill-sky-100 text-[11px] font-mono font-bold">
                  a² + b² = c²
                </text>

                {/* Exponent Box */}
                <rect
                  x="150"
                  y="30"
                  width="86"
                  height="68"
                  rx="12"
                  fill="rgba(16, 185, 129, 0.28)"
                  stroke="#6EE7B7"
                  strokeWidth="2"
                />
                <text x="193" y="60" textAnchor="middle" className="fill-white text-[18px] font-mono font-bold">
                  2⁵ × 2³
                </text>
                <text x="193" y="82" textAnchor="middle" className="fill-emerald-200 text-[12px] font-mono font-semibold">
                  = 2⁸
                </text>

                {/* Algebra Balance Card */}
                <rect
                  x="252"
                  y="45"
                  width="92"
                  height="86"
                  rx="12"
                  fill="rgba(255, 255, 255, 0.16)"
                  stroke="#BAE6FD"
                  strokeWidth="2"
                />
                <text x="298" y="76" textAnchor="middle" className="fill-amber-300 text-[13px] font-mono font-bold">
                  3x + 5 = 20
                </text>
                <line x1="268" y1="88" x2="328" y2="88" stroke="#BAE6FD" strokeWidth="1.5" />
                <text x="298" y="110" textAnchor="middle" className="fill-white text-[14px] font-mono font-bold">
                  x = 5
                </text>
              </svg>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-white/20 flex items-center justify-between gap-3">
            {!firebaseUser ? (
              <>
                <span className="text-xs text-sky-100">
                  Masuk akun siswa untuk simpan XP, lencana & rapor PDF.
                </span>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors"
                >
                  Masuk Siswa
                </button>
              </>
            ) : isTeacher ? (
              <>
                <span className="text-xs text-sky-100">
                  Akun Guru SMPN 2 Balung aktif.
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('teacher')}
                  className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors"
                >
                  Dashboard Guru
                </button>
              </>
            ) : (
              <>
                <span className="text-xs text-sky-50 font-semibold tabular-nums">
                  {profile?.totalXp ?? 0} XP · {profile?.badges?.length ?? 0} Lencana Terbuka
                </span>
                {profile && (
                  <button
                    type="button"
                    onClick={() => downloadStudentReportPdf(profile, myAttempts)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-white text-indigo-800 hover:bg-sky-50 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Unduh PDF</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* 4 Colorful Feature Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-sky-200 rounded-2xl p-5">
          <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center mb-3">
            <BookOpen className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-sky-700">Indikator Kisi-Kisi</p>
          <p className="text-2xl font-display font-extrabold text-slate-900 tabular-nums mt-0.5">
            40 Butir
          </p>
          <p className="text-xs text-slate-600 mt-1">Lengkap Level L1, L2, dan L3</p>
        </div>

        <div className="bg-white border border-violet-200 rounded-2xl p-5">
          <div className="w-9 h-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center mb-3">
            <Layers className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-violet-700">Pembahasan Interaktif</p>
          <p className="text-2xl font-display font-extrabold text-slate-900 mt-0.5">
            Langkah Jelas
          </p>
          <p className="text-xs text-slate-600 mt-1">Umpan balik langsung tiap jawaban</p>
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-5">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mb-3">
            <Award className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-amber-700">Gamifikasi Belajar</p>
          <p className="text-2xl font-display font-extrabold text-slate-900 tabular-nums mt-0.5">
            {BADGE_DEFINITIONS.length} Lencana
          </p>
          <p className="text-xs text-slate-600 mt-1">XP, kombo, game, & peringkat</p>
        </div>

        <div className="bg-white border border-emerald-200 rounded-2xl p-5">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3">
            <GraduationCap className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-emerald-700">Pemantauan Guru</p>
          <p className="text-2xl font-display font-extrabold text-slate-900 mt-0.5">
            Real-Time & PDF
          </p>
          <p className="text-xs text-slate-600 mt-1">Rekap analisis kelas otomatis</p>
        </div>
      </section>

      {/* Color-coded Topic Cards */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-display font-extrabold text-slate-900">
              Pilih Arena Latihan per Materi
            </h2>
            <p className="text-sm text-slate-600">
              Setiap topik dilengkapi diagram geometri, garis bilangan, dan pembahasan langkah demi langkah.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('leaderboard')}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-700 hover:text-indigo-800 whitespace-nowrap shrink-0"
          >
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>Lihat Papan Peringkat</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(Object.keys(TOPIC_META) as TopicKey[]).map((key, index) => {
            const meta = TOPIC_META[key];
            const style = TOPIC_STYLES[key];
            const masteryValue =
              key === 'bilangan-berpangkat'
                ? profile?.masteryByTopic.bilanganBerpangkat
                : key === 'teorema-pythagoras'
                  ? profile?.masteryByTopic.teoremaPythagoras
                  : profile?.masteryByTopic.plsvPtlsv;

            return (
              <div
                key={key}
                className={`bg-white border rounded-2xl overflow-hidden flex flex-col justify-between transition-colors ${style.border}`}
              >
                <div className={`h-2 w-full bg-gradient-to-r ${style.strip}`} />
                <div className={`p-6 flex-1 flex flex-col justify-between ${style.cardBg}`}>
                  <div>
                    <div className={`text-xs font-bold mb-2 flex items-center gap-2 ${style.eyebrow}`}>
                      <span>Materi 0{index + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span>{meta.questionRange}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{meta.count} Soal</span>
                    </div>
                    <h3 className="text-lg font-display font-bold text-slate-900 mb-2">
                      {meta.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed mb-4">
                      {meta.description}
                    </p>
                  </div>

                  <div className="space-y-4 pt-3 border-t border-slate-200/70">
                    {profile && profile.role === 'student' && (
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-600 font-medium">Penguasaan Anda</span>
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {Math.round(masteryValue ?? 0)}%
                          </span>
                        </div>
                        <div className="h-2 bg-white rounded-full overflow-hidden border border-slate-200">
                          <div
                            className={`h-full rounded-full transition-all ${style.bar}`}
                            style={{ width: `${Math.round(masteryValue ?? 0)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onStartQuiz('topic-practice', key)}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-colors ${style.button}`}
                    >
                      <span>Latihan {meta.shortTitle}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
