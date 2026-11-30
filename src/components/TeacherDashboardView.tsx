import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileDown,
  Gamepad2,
  Search,
  ShieldAlert,
  TrendingUp,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { ASAS_QUESTIONS } from '../data/questions';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { CLASSROOMS, GameScore, QuizAttempt, SCHOOL_NAME, TEACHER_EMAIL, TEACHER_NAME, UserProfile } from '../types';
import { buildGameRankings } from '../utils/gameChallenges';
import {
  downloadClassReportPdf,
  downloadStudentReportPdf,
} from '../utils/pdfReport';

export function TeacherDashboardView() {
  const { firebaseUser, isAuthReady, isTeacher, signInWithGoogle } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [gameScores, setGameScores] = useState<GameScore[]>([]);
  const [gameFilter, setGameFilter] = useState<'all' | 'speed-duel' | 'balance-lab'>('all');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadSeq, setReloadSeq] = useState(0);
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!isAuthReady || !firebaseUser || !isTeacher) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);

    const captureFirestoreError = (err: unknown, path: string) => {
      setLoading(false);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        const raw = err instanceof Error ? err.message : String(err);
        setLoadError(
          raw.includes('permission') || raw.includes('insufficient')
            ? `Akses database ditolak untuk akun ${firebaseUser.email || '-'}. Pastikan masuk dengan akun guru terdaftar (${TEACHER_EMAIL}).`
            : `Gagal memuat data dari server (${path}): ${wrapped instanceof Error ? raw : 'gangguan koneksi'}`
        );
      }
    };

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UserProfile);
        list.sort((a, b) => Number(b.bestScore ?? 0) - Number(a.bestScore ?? 0));
        setUsers(list);
        setLoading(false);
      },
      (err) => captureFirestoreError(err, 'users')
    );

    const unsubAttempts = onSnapshot(
      collection(db, 'attempts'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as QuizAttempt);
        list.sort((a, b) => {
          const secA = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          const secB = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          return secB - secA;
        });
        setAttempts(list);
      },
      (err) => captureFirestoreError(err, 'attempts')
    );

    const unsubGameScores = onSnapshot(
      query(
        collection(db, 'gameScores'),
        where('score', '>=', 0),
        orderBy('score', 'desc')
      ),
      (snap) => {
        setGameScores(snap.docs.map((d) => d.data() as GameScore));
      },
      (err) => captureFirestoreError(err, 'gameScores')
    );

    return () => {
      unsubUsers();
      unsubAttempts();
      unsubGameScores();
    };
  }, [isAuthReady, firebaseUser, isTeacher, reloadSeq]);

  const gameRankings = useMemo(() => {
    const base = buildGameRankings(gameScores, gameFilter, classFilter);
    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter(
      (r) =>
        r.studentName.toLowerCase().includes(q) ||
        r.className.toLowerCase().includes(q)
    );
  }, [gameScores, gameFilter, classFilter, searchQuery]);

  const students = useMemo(() => {
    return users.filter((u) => {
      if (u.role !== 'student') return false;
      if (classFilter !== 'ALL' && u.className !== classFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          (u.displayName || '').toLowerCase().includes(q) ||
          (u.className || '').toLowerCase().includes(q) ||
          (u.absenNumber || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, classFilter, searchQuery]);

  const filteredAttempts = useMemo(() => {
    if (classFilter === 'ALL') return attempts;
    return attempts.filter((a) => a.className === classFilter);
  }, [attempts, classFilter]);

  const analytics = useMemo(() => {
    const totalStudents = students.length;
    const avgScore =
      totalStudents > 0
        ? students.reduce((acc, s) => acc + Number(s.bestScore ?? 0), 0) / totalStudents
        : 0;
    const tuntasCount = students.filter((s) => Number(s.bestScore ?? 0) >= 75).length;
    const tuntasPct = totalStudents > 0 ? (tuntasCount / totalStudents) * 100 : 0;

    // Topic averages across students
    const topicAvg = {
      pangkat:
        totalStudents > 0
          ? students.reduce((a, s) => a + Number(s.masteryByTopic?.bilanganBerpangkat ?? 0), 0) /
            totalStudents
          : 0,
      pythagoras:
        totalStudents > 0
          ? students.reduce((a, s) => a + Number(s.masteryByTopic?.teoremaPythagoras ?? 0), 0) /
            totalStudents
          : 0,
      plsv:
        totalStudents > 0
          ? students.reduce((a, s) => a + Number(s.masteryByTopic?.plsvPtlsv ?? 0), 0) /
            totalStudents
          : 0,
    };

    // Cognitive level accuracy across filtered attempts
    const levelAgg = {
      L1: { correct: 0, total: 0 },
      L2: { correct: 0, total: 0 },
      L3: { correct: 0, total: 0 },
    };
    const wrongCounts = new Map<number, number>();

    for (const att of filteredAttempts) {
      levelAgg.L1.correct += att.levelBreakdown?.L1?.correct ?? 0;
      levelAgg.L1.total += att.levelBreakdown?.L1?.total ?? 0;
      levelAgg.L2.correct += att.levelBreakdown?.L2?.correct ?? 0;
      levelAgg.L2.total += att.levelBreakdown?.L2?.total ?? 0;
      levelAgg.L3.correct += att.levelBreakdown?.L3?.correct ?? 0;
      levelAgg.L3.total += att.levelBreakdown?.L3?.total ?? 0;

      for (const qId of att.wrongQuestionIds || []) {
        wrongCounts.set(qId, (wrongCounts.get(qId) ?? 0) + 1);
      }
    }

    const topRemedial = Array.from(wrongCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([qId, count]) => ({
        question: ASAS_QUESTIONS.find((q) => q.id === qId),
        qId,
        count,
      }));

    return {
      totalStudents,
      avgScore,
      tuntasCount,
      tuntasPct,
      topicAvg,
      levelAgg,
      topRemedial,
    };
  }, [students, filteredAttempts]);

  if (!firebaseUser) {
    return (
      <main className="max-w-[760px] mx-auto px-4 sm:px-6 py-12 text-center space-y-4">
        <h1 className="text-2xl font-display font-bold text-slate-900">
          Dashboard Administrasi & Analisis Guru
        </h1>
        <p className="text-sm text-slate-600">
          Masuk menggunakan akun guru terverifikasi ({TEACHER_EMAIL}) untuk memantau hasil belajar siswa secara real-time dan mengunduh laporan PDF.
        </p>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg"
        >
          Masuk Akun Guru
        </button>
      </main>
    );
  }

  if (!isTeacher) {
    return (
      <main className="max-w-[760px] mx-auto px-4 sm:px-6 py-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-display font-bold text-slate-900">
          Akses Khusus Guru / Administrator
        </h1>
        <p className="text-sm text-slate-600">
          Halaman pemantauan seluruh siswa ini hanya dapat diakses oleh akun guru terdaftar ({TEACHER_EMAIL}). Anda saat ini masuk sebagai siswa.
        </p>
      </main>
    );
  }

  const studentAttempts = selectedStudent
    ? attempts.filter((a) => a.studentId === selectedStudent.uid)
    : [];

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header & Top Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {SCHOOL_NAME} · Guru Pengampu: {TEACHER_NAME}
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
            Analisis Hasil Belajar ASAS Matematika 8
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-800"
          >
            <option value="ALL">Semua Kelas (8A–8H)</option>
            {CLASSROOMS.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => downloadClassReportPdf(students, filteredAttempts, classFilter)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            <span>Unduh Laporan Kelas (PDF)</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-rose-800 leading-relaxed">
            <strong className="font-bold block mb-0.5">Gagal memuat data dashboard</strong>
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => setReloadSeq((n) => n + 1)}
            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Coba Muat Ulang
          </button>
        </div>
      )}

      {/* 4-column KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Siswa Terdaftar</span>
            <Users className="w-4 h-4 text-blue-700" />
          </div>
          <p className="text-2xl font-display font-bold text-slate-900">
            {analytics.totalStudents} siswa
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Rata-rata Nilai Terbaik</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-display font-bold text-slate-900">
            {analytics.avgScore.toFixed(1)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Ketuntasan (KKM ≥ 75)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-display font-bold text-slate-900">
            {analytics.tuntasPct.toFixed(1)}%
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {analytics.tuntasCount} dari {analytics.totalStudents} siswa
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Total Sesi Kuis</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-display font-bold text-slate-900">
            {filteredAttempts.length} sesi
          </p>
        </div>
      </section>

      {/* Topic & Cognitive Level Analytics + Top Remedial Indicators */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <h2 className="text-base font-bold text-slate-900">
            Analisis Penguasaan Materi & Level Kognitif
          </h2>

          <div className="space-y-3">
            <p className="text-xs font-semibold text-slate-500">Rata-rata Penguasaan Materi Pokok</p>
            {[
              { label: 'Bilangan Berpangkat & Akar', val: analytics.topicAvg.pangkat, bar: 'bg-sky-600' },
              { label: 'Teorema Pythagoras', val: analytics.topicAvg.pythagoras, bar: 'bg-violet-600' },
              { label: 'PLSV & PtLSV', val: analytics.topicAvg.plsv, bar: 'bg-emerald-600' },
            ].map((t) => (
              <div key={t.label}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700">{t.label}</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {t.val.toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${t.bar}`}
                    style={{ width: `${Math.round(t.val)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500">Ketepatan Berdasarkan Level Kognitif</p>
            {(
              [
                { key: 'L1', label: 'L1 (Pemahaman)' },
                { key: 'L2', label: 'L2 (Aplikasi)' },
                { key: 'L3', label: 'L3 (Penalaran HOTS)' },
              ] as const
            ).map((lvl) => {
              const pair = analytics.levelAgg[lvl.key];
              const pct = pair.total > 0 ? (pair.correct / pair.total) * 100 : 0;
              return (
                <div key={lvl.key}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{lvl.label}</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {pair.total > 0 ? `${pct.toFixed(1)}% (${pair.correct}/${pair.total})` : 'Belum ada data'}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full"
                      style={{ width: `${Math.round(pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Remedial Indicators */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Indikator Kisi-Kisi dengan Kesalahan Tertinggi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Prioritas pembahasan ulang atau remedial di kelas.
            </p>
          </div>

          {analytics.topRemedial.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Belum ada data kesalahan soal pada filter kelas ini.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {analytics.topRemedial.map((item) => (
                <div key={item.qId} className="py-3 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono font-semibold text-red-700">
                      Soal #{item.qId} · {item.question?.topicLabel} · {item.question?.level}
                    </p>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {item.question?.indicator}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-red-700 whitespace-nowrap tabular-nums">
                    {item.count}x salah
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Student Monitoring Data Grid */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            Pemantauan Progres Tiap Siswa
          </h2>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama siswa atau kelas..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Memuat data siswa secara real-time...
          </div>
        ) : students.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada siswa terdaftar yang sesuai dengan filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Nama Siswa</th>
                  <th className="py-3 px-4 font-semibold">Kelas</th>
                  <th className="py-3 px-4 font-semibold text-right">Sesi</th>
                  <th className="py-3 px-4 font-semibold text-right">Nilai Terbaik</th>
                  <th className="py-3 px-4 font-semibold text-right">Akurasi</th>
                  <th className="py-3 px-4 font-semibold text-right">Pangkat</th>
                  <th className="py-3 px-4 font-semibold text-right">Pythagoras</th>
                  <th className="py-3 px-4 font-semibold text-right">PLSV</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {students.map((stu) => {
                  const stuAttempts = attempts.filter((a) => a.studentId === stu.uid);
                  return (
                    <tr key={stu.uid} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {stu.displayName}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {stu.className} {stu.absenNumber ? `· #${stu.absenNumber}` : ''}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700">
                        {Number(stu.quizzesCompleted ?? 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold">
                        <span
                          className={
                            Number(stu.bestScore ?? 0) >= 75 ? 'text-emerald-700' : 'text-amber-700'
                          }
                        >
                          {Number(stu.bestScore ?? 0)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700">
                        {Number(stu.avgAccuracy ?? 0).toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700">
                        {Math.round(Number(stu.masteryByTopic?.bilanganBerpangkat ?? 0))}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700">
                        {Math.round(Number(stu.masteryByTopic?.teoremaPythagoras ?? 0))}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700">
                        {Math.round(Number(stu.masteryByTopic?.plsvPtlsv ?? 0))}%
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedStudent(stu)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-100 rounded-md"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadStudentReportPdf(stu, stuAttempts)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-md"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Peringkat & Analisis Game Edukasi Siswa */}
      <section className="bg-white border border-indigo-100 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="w-5 h-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Peringkat Skor Game Edukasi Siswa
              </h2>
              <p className="text-xs text-slate-500">
                Pemantauan skor terbaik dan peringkat siswa pada game Pesawat Asteroid &amp; Pemanjat Gunung.
              </p>
            </div>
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
                onClick={() => setGameFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                  gameFilter === tab.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-indigo-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {gameRankings.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada skor game edukasi yang tercatat untuk filter kelas/mode ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Rank</th>
                  <th className="py-3 px-4 font-semibold">Nama Siswa</th>
                  <th className="py-3 px-4 font-semibold">Kelas</th>
                  <th className="py-3 px-4 font-semibold text-right">Sesi Game</th>
                  <th className="py-3 px-4 font-semibold text-right">Pesawat Asteroid</th>
                  <th className="py-3 px-4 font-semibold text-right">Pemanjat Gunung</th>
                  <th className="py-3 px-4 font-semibold text-right">Akurasi Terbaik</th>
                  <th className="py-3 px-4 font-semibold text-right">Skor Peringkat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {gameRankings.map((row, idx) => (
                  <tr key={row.studentId} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-bold text-indigo-700">
                      <span className="inline-flex items-center gap-1">
                        {idx === 0 && <Trophy className="w-3.5 h-3.5 text-amber-500" />}
                        #{idx + 1}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {row.studentName}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{row.className}</td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700">
                      {row.sessionsCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-sky-700 font-semibold">
                      {row.spaceBest}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-700 font-semibold">
                      {row.climberBest}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700">
                      {Math.round(row.bestAccuracy)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-indigo-700">
                      {row.bestScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Student Detail Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs text-slate-500">
                  Kelas {selectedStudent.className} · Absen {selectedStudent.absenNumber || '-'}
                </p>
                <h3 className="text-xl font-bold text-slate-900">
                  {selectedStudent.displayName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 text-center py-2 tabular-nums">
              <div className="bg-slate-50 rounded-xl p-3">
                <span className="text-xs text-slate-500 block">Nilai Terbaik</span>
                <span className="text-xl font-mono font-bold text-slate-900">
                  {Number(selectedStudent.bestScore ?? 0)}
                </span>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <span className="text-xs text-slate-500 block">Akurasi</span>
                <span className="text-xl font-mono font-bold text-slate-900">
                  {Number(selectedStudent.avgAccuracy ?? 0).toFixed(1)}%
                </span>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <span className="text-xs text-slate-500 block">Total XP</span>
                <span className="text-xl font-mono font-bold text-blue-700">
                  {Number(selectedStudent.totalXp ?? 0)}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-bold text-slate-900">Riwayat Sesi Kuis</h4>
              {studentAttempts.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada sesi kuis.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {studentAttempts.map((att) => (
                    <div
                      key={att.id}
                      className="px-4 py-2.5 flex items-center justify-between text-xs tabular-nums"
                    >
                      <span className="font-medium text-slate-800">
                        {att.mode === 'full-asas'
                          ? 'Simulasi ASAS 40 Soal'
                          : att.mode === 'topic-practice'
                            ? `Latihan (${att.topicFilter})`
                            : 'Mode Kilat 10 Soal'}
                      </span>
                      <span className="font-mono text-slate-700">
                        Benar {att.correctCount}/{att.totalQuestions} · Nilai{' '}
                        <strong>{att.score}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => downloadStudentReportPdf(selectedStudent, studentAttempts)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg"
              >
                <FileDown className="w-4 h-4" />
                <span>Unduh PDF Siswa Ini</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
