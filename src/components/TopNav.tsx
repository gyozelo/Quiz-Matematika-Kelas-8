import { LogIn, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

export type AppRoute = 'home' | 'quiz' | 'game' | 'leaderboard' | 'profile' | 'teacher';

interface TopNavProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function TopNav({ activeRoute, onNavigate }: TopNavProps) {
  const { firebaseUser, profile, isTeacher, signInWithGoogle, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: AppRoute; label: string }[] = [
    { id: 'home', label: 'Beranda' },
    { id: 'quiz', label: 'Kuis ASAS' },
    { id: 'game', label: 'Game Edukasi' },
    { id: 'leaderboard', label: 'Peringkat' },
    ...(isTeacher
      ? [{ id: 'teacher' as AppRoute, label: 'Dashboard Guru' }]
      : firebaseUser
        ? [{ id: 'profile' as AppRoute, label: 'Progres Saya' }]
        : []),
  ];

  const handleNav = (id: AppRoute) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-indigo-100">
      <div className="h-1 w-full bg-gradient-to-r from-indigo-600 via-sky-500 to-emerald-500" />
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark (single line) */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="text-lg font-display font-extrabold tracking-tight bg-gradient-to-r from-indigo-700 to-sky-600 bg-clip-text text-transparent whitespace-nowrap shrink-0"
        >
          MathStudio 8
        </button>

        {/* Zone 2: 4-5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
          {navItems.map((item) => {
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`py-1.5 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  active
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-600 hover:text-indigo-700'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {firebaseUser ? (
            <div className="hidden sm:flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleNav(isTeacher ? 'teacher' : 'profile')}
                className="text-xs font-semibold text-indigo-800 hover:text-indigo-600 truncate max-w-[160px] whitespace-nowrap"
                title={profile?.displayName || firebaseUser.email || ''}
              >
                {profile ? `${profile.displayName} (${profile.className})` : firebaseUser.displayName}
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Masuk Akun</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-indigo-50"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-indigo-100 bg-white px-4 py-3 space-y-1">
          {firebaseUser && (
            <div className="px-3 py-2 mb-1 bg-indigo-50/70 rounded-lg text-xs">
              <p className="font-bold text-indigo-900 truncate">
                {profile ? `${profile.displayName} (${profile.className})` : firebaseUser.displayName}
              </p>
              <p className="text-[11px] text-indigo-700 truncate">{firebaseUser.email}</p>
            </div>
          )}
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold ${
                activeRoute === item.id
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
          {firebaseUser && (
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-rose-600 hover:bg-rose-50"
            >
              Keluar Akun
            </button>
          )}
        </div>
      )}
    </header>
  );
}
