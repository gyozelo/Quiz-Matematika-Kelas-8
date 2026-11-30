import { useEffect, useMemo, useState } from 'react';
import { Award, Medal, Trophy } from 'lucide-react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { CLASSROOMS, LeaderboardEntry } from '../types';

export function LeaderboardView() {
  const { firebaseUser, signInWithGoogle } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'totalXp' | 'bestScore' | 'avgAccuracy'>('totalXp');

  useEffect(() => {
    if (!firebaseUser) {
      setEntries([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'leaderboard'),
      where('totalXp', '>=', 0),
      orderBy('totalXp', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setEntries(snap.docs.map((d) => d.data() as LeaderboardEntry));
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'leaderboard');
      }
    );
    return () => unsub();
  }, [firebaseUser]);

  const filtered = useMemo(() => {
    const base =
      classFilter === 'ALL'
        ? entries
        : entries.filter((e) => e.className === classFilter);
    return base.slice().sort((a, b) => b[sortBy] - a[sortBy] || b.totalXp - a.totalXp);
  }, [entries, classFilter, sortBy]);

  if (!firebaseUser) {
    return (
      <main className="max-w-[760px] mx-auto px-4 sm:px-6 py-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <Trophy className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-display font-bold text-slate-900">
          Papan Peringkat Real-Time Siswa
        </h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Silakan masuk dengan akun Google siswa atau guru untuk memantau peringkat XP, nilai tertinggi, dan lencana antar kelas secara langsung.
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
    <main className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Pembaruan Langsung · Kelas VIII</p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
            Leaderboard Matematika ASAS
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="ALL">Semua Kelas (8A–8H)</option>
            {CLASSROOMS.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'totalXp' as const, label: 'Total XP' },
              { id: 'bestScore' as const, label: 'Nilai Terbaik' },
              { id: 'avgAccuracy' as const, label: 'Akurasi' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSortBy(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  sortBy === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Top 3 Podium */}
      {filtered.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {filtered.slice(0, 3).map((item, idx) => {
            const podiumStyle =
              idx === 0
                ? 'bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-300'
                : idx === 1
                  ? 'bg-gradient-to-br from-sky-50 to-indigo-50 border-sky-200'
                  : 'bg-gradient-to-br from-orange-50 to-amber-50/40 border-orange-200';
            const topBar =
              idx === 0
                ? 'bg-amber-500'
                : idx === 1
                  ? 'bg-sky-500'
                  : 'bg-orange-500';
            return (
              <div
                key={item.uid}
                className={`rounded-2xl overflow-hidden border ${podiumStyle}`}
              >
                <div className={`h-1.5 w-full ${topBar}`} />
                <div className="p-5">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-mono font-extrabold text-slate-800">
                      Peringkat #{idx + 1}
                    </span>
                    <Medal
                      className={`w-6 h-6 ${
                        idx === 0
                          ? 'text-amber-500'
                          : idx === 1
                            ? 'text-sky-600'
                            : 'text-orange-600'
                      }`}
                    />
                  </div>
                  <h3 className="text-base font-display font-bold text-slate-900 truncate">
                    {item.displayName}
                  </h3>
                  <p className="text-xs text-slate-600 mb-4">
                    Kelas {item.className} · {item.quizzesCompleted} kuis selesai
                  </p>
                  <div className="flex items-center justify-between text-xs pt-3 border-t border-slate-200/70 tabular-nums">
                    <span className="font-mono font-extrabold text-indigo-700">
                      {item.totalXp} XP
                    </span>
                    <span className="font-mono font-semibold text-slate-700">
                      Nilai {item.bestScore} · {item.avgAccuracy.toFixed(0)}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Full Leaderboard Table */}
      <section className="bg-white border border-indigo-100 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Memuat data papan peringkat...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800">
              Belum ada siswa pada peringkat kelas ini.
            </p>
            <p className="text-xs text-slate-500">
              Selesaikan kuis atau game edukasi untuk mencatatkan skor pertama!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-indigo-50/70 border-b border-indigo-100 text-xs text-indigo-900">
                <tr>
                  <th className="py-3 px-4 font-bold">Peringkat</th>
                  <th className="py-3 px-4 font-bold">Nama Siswa</th>
                  <th className="py-3 px-4 font-bold">Kelas</th>
                  <th className="py-3 px-4 font-bold text-right">Kuis</th>
                  <th className="py-3 px-4 font-bold text-right">Lencana</th>
                  <th className="py-3 px-4 font-bold text-right">Akurasi</th>
                  <th className="py-3 px-4 font-bold text-right">Nilai Terbaik</th>
                  <th className="py-3 px-4 font-bold text-right">Total XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filtered.map((item, idx) => {
                  const isMe = item.uid === firebaseUser.uid;
                  return (
                    <tr
                      key={item.uid}
                      className={isMe ? 'bg-indigo-50/80' : 'hover:bg-slate-50'}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-slate-700">
                        #{idx + 1}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {item.displayName} {isMe ? '(Kamu)' : ''}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{item.className}</td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700">
                        {item.quizzesCompleted}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          <Award className="w-3.5 h-3.5 text-amber-500" />
                          {item.badgesCount}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700">
                        {item.avgAccuracy.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700">
                        {item.bestScore}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-extrabold text-indigo-700">
                        {item.totalXp}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
