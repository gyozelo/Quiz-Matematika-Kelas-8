import { Award, CheckCircle2, FileDown, Flame, Lock, Target, Trophy } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BADGE_DEFINITIONS } from '../data/badges';
import { downloadStudentReportPdf } from '../utils/pdfReport';

export function StudentProfileView() {
  const { firebaseUser, profile, myAttempts, signInWithGoogle } = useAuth();

  if (!firebaseUser || !profile) {
    return (
      <main className="max-w-[760px] mx-auto px-4 sm:px-6 py-12 text-center space-y-4">
        <h1 className="text-2xl font-display font-bold text-slate-900">
          Profil & Progres Belajar Siswa
        </h1>
        <p className="text-sm text-slate-600">
          Masuk dengan akun Google untuk melihat riwayat nilai, penguasaan per materi, koleksi lencana, dan mengunduh rapor PDF Anda.
        </p>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg"
        >
          Masuk dengan Google
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Colorful Header Summary */}
      <section className="bg-gradient-to-r from-indigo-700 via-blue-600 to-cyan-500 text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-sky-100">
            Kelas {profile.className} · No. Absen {profile.absenNumber || '-'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold mt-1">
            {profile.displayName}
          </h1>
          <p className="text-xs text-sky-50 font-medium mt-1.5 tabular-nums">
            Total {profile.totalXp} XP · {profile.badges.length} dari {BADGE_DEFINITIONS.length} Lencana Diraih
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadStudentReportPdf(profile, myAttempts)}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          <FileDown className="w-4 h-4" />
          <span>Unduh Rapor Progres (PDF)</span>
        </button>
      </section>

      {/* 4 KPI cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white border border-emerald-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 mb-2">
            <span>Nilai Terbaik</span>
            <Trophy className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-display font-extrabold text-slate-900">{profile.bestScore}</p>
        </div>
        <div className="bg-white border border-sky-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-sky-700 mb-2">
            <span>Rata-rata Akurasi</span>
            <Target className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-display font-extrabold text-slate-900">
            {profile.avgAccuracy.toFixed(1)}%
          </p>
        </div>
        <div className="bg-white border border-amber-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700 mb-2">
            <span>Streak Terbaik</span>
            <Flame className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-display font-extrabold text-slate-900">
            {profile.streakBest} soal
          </p>
        </div>
        <div className="bg-white border border-violet-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-violet-700 mb-2">
            <span>Sesi Kuis</span>
            <CheckCircle2 className="w-4 h-4 text-violet-600" />
          </div>
          <p className="text-2xl font-display font-extrabold text-slate-900">
            {profile.quizzesCompleted}
          </p>
        </div>
      </section>

      {/* Mastery per Materi */}
      <section className="bg-white border border-indigo-100 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-display font-extrabold text-slate-900">
          Penguasaan per Materi Kisi-Kisi
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              title: 'Bilangan Berpangkat & Akar',
              val: profile.masteryByTopic.bilanganBerpangkat,
              bar: 'bg-sky-600',
            },
            {
              title: 'Teorema Pythagoras',
              val: profile.masteryByTopic.teoremaPythagoras,
              bar: 'bg-violet-600',
            },
            {
              title: 'PLSV & PtLSV',
              val: profile.masteryByTopic.plsvPtlsv,
              bar: 'bg-emerald-600',
            },
          ].map((item) => {
            const pct = Math.round(item.val);
            return (
              <div key={item.title} className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-slate-800">{item.title}</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">{pct}%</span>
                </div>
                <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${item.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  {pct >= 75 ? 'Status: Tuntas (KKM ≥ 75%)' : 'Status: Perlu latihan lanjutan'}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Koleksi Lencana Gamifikasi */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-display font-extrabold text-slate-900">
            Koleksi Lencana Pencapaian
          </h2>
          <p className="text-xs text-slate-600">
            Selesaikan target kuis dan game edukasi untuk membuka seluruh lencana!
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BADGE_DEFINITIONS.map((badge) => {
            const unlocked = profile.badges.includes(badge.id);
            const accentBox =
              badge.accent === 'emerald'
                ? 'bg-emerald-100 text-emerald-700'
                : badge.accent === 'violet'
                  ? 'bg-violet-100 text-violet-700'
                  : badge.accent === 'blue'
                    ? 'bg-sky-100 text-sky-700'
                    : 'bg-amber-100 text-amber-700';
            const cardBorder =
              badge.accent === 'emerald'
                ? 'border-emerald-300'
                : badge.accent === 'violet'
                  ? 'border-violet-300'
                  : badge.accent === 'blue'
                    ? 'border-sky-300'
                    : 'border-amber-300';

            return (
              <div
                key={badge.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  unlocked
                    ? `bg-white ${cardBorder}`
                    : 'bg-slate-50 border-slate-200 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      unlocked ? accentBox : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {unlocked ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      unlocked ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {unlocked ? 'Terbuka' : 'Terkunci'}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{badge.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {badge.description}
                </p>
                <p className="text-[11px] font-medium text-slate-500 mt-2 pt-2 border-t border-slate-100">
                  Syarat: {badge.criteria}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Riwayat Kuis */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">Riwayat Pengerjaan Kuis</h2>
        </div>
        {myAttempts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada riwayat kuis yang selesai. Mulai kerjakan kuis untuk melihat rekam belajar Anda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Mode Kuis</th>
                  <th className="py-3 px-4 font-semibold text-right">Benar</th>
                  <th className="py-3 px-4 font-semibold text-right">Akurasi</th>
                  <th className="py-3 px-4 font-semibold text-right">Nilai</th>
                  <th className="py-3 px-4 font-semibold text-right">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {myAttempts.map((att) => (
                  <tr key={att.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {att.mode === 'full-asas'
                        ? 'Simulasi ASAS (40 Soal)'
                        : att.mode === 'topic-practice'
                          ? `Latihan · ${att.topicFilter}`
                          : 'Mode Kilat (10 Soal)'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700">
                      {att.correctCount}/{att.totalQuestions}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700">
                      {att.accuracy.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      {att.score}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-blue-700">
                      +{att.xpEarned}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
