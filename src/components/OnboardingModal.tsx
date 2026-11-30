import React, { useState } from 'react';
import { UserCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { CLASSROOMS, ClassRoom } from '../types';

export function OnboardingModal() {
  const { firebaseUser, needsOnboarding, completeOnboarding, logout } = useAuth();
  const [displayName, setDisplayName] = useState(firebaseUser?.displayName || '');
  const [className, setClassName] = useState<ClassRoom>('8A');
  const [absenNumber, setAbsenNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!firebaseUser || !needsOnboarding) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (displayName.trim().length < 2) {
      setError('Mohon isi nama lengkap minimal 2 huruf.');
      return;
    }
    setSubmitting(true);
    try {
      await completeOnboarding(displayName, className, absenNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil siswa.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-xl">
        <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
          <UserCheck className="w-5 h-5" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-1">
          Lengkapi Data Profil Siswa
        </h2>
        <p className="text-sm text-slate-600 mb-6">
          Data ini digunakan untuk menyimpan progres kuis, lencana pencapaian, peringkat kelas, dan laporan PDF Anda.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Lengkap Siswa
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={80}
              required
              placeholder="Contoh: Ahmad Fajar Pratama"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kelas
              </label>
              <select
                value={className}
                onChange={(e) => setClassName(e.target.value as ClassRoom)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {CLASSROOMS.map((cls) => (
                  <option key={cls} value={cls}>
                    Kelas {cls}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                No. Absen
              </label>
              <input
                type="text"
                value={absenNumber}
                onChange={(e) => setAbsenNumber(e.target.value)}
                maxLength={20}
                placeholder="Contoh: 14"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-600 font-medium">{error}</p>
          )}

          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Ganti Akun
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Menyimpan...' : 'Simpan & Mulai Belajar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
