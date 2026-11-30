import {
  ArrowRight,
  Award,
  BookOpen,
  FileDown,
  Gamepad2,
  GraduationCap,
  Play,
  Trophy,
  Volume2,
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

export function HomeView({ onStartQuiz, onNavigate }: HomeViewProps) {
  const { firebaseUser, profile, myAttempts, isTeacher, signInWithGoogle } = useAuth();

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
          <div className="text-xs font-medium text-slate-500 flex flex-wrap items-center gap-2">
            <span>{SCHOOL_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>Guru: {TEACHER_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>Kelas VIII Ganjil</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-display font-bold tracking-tight text-slate-900 leading-[1.15] text-balance">
            Kuis Interaktif Matematika Kelas 8 Sesuai Kisi-Kisi ASAS
          </h1>

          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Pelajari 40 indikator resmi ASAS melalui latihan bertahap, pembahasan langkah demi langkah dengan suara penjelasan guru Bahasa Indonesia, lencana pencapaian, arena game edukasi, serta pemantauan hasil belajar secara real-time.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onStartQuiz('full-asas', 'all')}
              className="inline-flex items-center gap-2 px-5 py-3 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4" />
              <span>Mulai Simulasi 40 Soal</span>
            </button>

            <button
              type="button"
              onClick={() => onStartQuiz('quick-mix', 'all')}
              className="inline-flex items-center gap-2 px-5 py-3 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <span>Mode Kilat 10 Soal</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('game')}
              className="inline-flex items-center gap-2 px-4 py-3 text-blue-700 hover:text-blue-800 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <Gamepad2 className="w-4 h-4" />
              <span>Buka Game Edukasi</span>
            </button>
          </div>
        </div>

        {/* Right visual summary card matching lg:h-full */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Struktur Kisi-Kisi ASAS 2026/2027
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  40 Soal Pilihan Ganda · Alokasi 120 Menit
                </p>
              </div>
              <BookOpen className="w-5 h-5 text-blue-700 shrink-0" />
            </div>

            <div className="divide-y divide-slate-100 mt-2">
              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    01. Bilangan Berpangkat & Akar
                  </p>
                  <p className="text-xs text-slate-500">Eksponen, pangkat negatif, notasi ilmiah</p>
                </div>
                <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                  13 soal
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    02. Teorema Pythagoras
                  </p>
                  <p className="text-xs text-slate-500">Tripel, sudut khusus, bangun datar, cerita</p>
                </div>
                <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                  13 soal
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    03. PLSV & Pertidaksamaan (PtLSV)
                  </p>
                  <p className="text-xs text-slate-500">Model aljabar, pecahan, garis bilangan</p>
                </div>
                <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                  14 soal
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            {!firebaseUser ? (
              <>
                <span className="text-xs text-slate-600">
                  Masuk agar skor, lencana, & rapor tersimpan.
                </span>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Masuk Sekarang
                </button>
              </>
            ) : isTeacher ? (
              <>
                <span className="text-xs text-slate-600">
                  Akun Guru terverifikasi aktif.
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('teacher')}
                  className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Buka Dashboard Guru
                </button>
              </>
            ) : (
              <>
                <span className="text-xs text-slate-600 tabular-nums">
                  Capaian Anda: {profile?.totalXp ?? 0} XP · {profile?.badges.length ?? 0} Lencana
                </span>
                {profile && (
                  <button
                    type="button"
                    onClick={() => downloadStudentReportPdf(profile, myAttempts)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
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

      {/* 4-column KPI / Feature Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Indikator Kisi-Kisi</span>
            <BookOpen className="w-4 h-4 text-blue-700" />
          </div>
          <p className="text-2xl font-display font-bold text-slate-900 tabular-nums">40 Butir</p>
          <p className="text-xs text-slate-500 mt-1">Level L1, L2, dan L3</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Suara Pembahasan</span>
            <Volume2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-display font-bold text-slate-900">Bahasa Indonesia</p>
          <p className="text-xs text-slate-500 mt-1">Penjelasan bertahap per langkah</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Lencana Gamifikasi</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-display font-bold text-slate-900 tabular-nums">
            {BADGE_DEFINITIONS.length} Lencana
          </p>
          <p className="text-xs text-slate-500 mt-1">XP, kombo, & papan peringkat</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Laporan Guru</span>
            <GraduationCap className="w-4 h-4 text-slate-700" />
          </div>
          <p className="text-2xl font-display font-bold text-slate-900">Real-Time & PDF</p>
          <p className="text-xs text-slate-500 mt-1">Analisis progres siswa otomatis</p>
        </div>
      </section>

      {/* Latihan per Materi */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-display font-bold text-slate-900">
              Latihan Terfokus per Materi Pokok
            </h2>
            <p className="text-sm text-slate-600">
              Pilih topik yang ingin didalami beserta diagram geometri dan pembahasan suara guru.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('leaderboard')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
          >
            <Trophy className="w-4 h-4" />
            <span>Lihat Peringkat Kelas</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(Object.keys(TOPIC_META) as TopicKey[]).map((key, index) => {
            const meta = TOPIC_META[key];
            const masteryValue =
              key === 'bilangan-berpangkat'
                ? profile?.masteryByTopic.bilanganBerpangkat
                : key === 'teorema-pythagoras'
                  ? profile?.masteryByTopic.teoremaPythagoras
                  : profile?.masteryByTopic.plsvPtlsv;

            return (
              <div
                key={key}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-blue-300 transition-colors"
              >
                <div>
                  <div className="text-xs font-medium text-slate-500 mb-2 flex items-center gap-2">
                    <span>Materi 0{index + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span>{meta.questionRange}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{meta.count} Soal</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">{meta.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed mb-4">
                    {meta.description}
                  </p>
                </div>

                <div className="space-y-4 pt-3 border-t border-slate-100">
                  {profile && profile.role === 'student' && (
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-500">Penguasaan Anda</span>
                        <span className="font-mono font-semibold text-slate-800 tabular-nums">
                          {Math.round(masteryValue ?? 0)}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-700 rounded-full transition-all"
                          style={{ width: `${Math.round(masteryValue ?? 0)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onStartQuiz('topic-practice', key)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    <span>Latihan {meta.shortTitle}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
