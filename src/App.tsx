import { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameView } from './components/GameView';
import { HomeView } from './components/HomeView';
import { LeaderboardView } from './components/LeaderboardView';
import { OnboardingModal } from './components/OnboardingModal';
import { QuizView } from './components/QuizView';
import { StudentProfileView } from './components/StudentProfileView';
import { TeacherDashboardView } from './components/TeacherDashboardView';
import { AppRoute, TopNav } from './components/TopNav';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { QuizMode, SCHOOL_NAME, TEACHER_NAME, TopicKey } from './types';

function AppShell() {
  const { isAuthReady, authError } = useAuth();
  const [activeRoute, setActiveRoute] = useState<AppRoute>('home');
  const [quizConfig, setQuizConfig] = useState<{
    mode: QuizMode;
    topic: 'all' | TopicKey;
    autoStart: boolean;
    key: number;
  }>({
    mode: 'topic-practice',
    topic: 'bilangan-berpangkat',
    autoStart: false,
    key: 0,
  });

  const handleNavigate = (route: AppRoute) => {
    if (route === 'quiz') {
      setQuizConfig((prev) => ({
        ...prev,
        autoStart: false,
        key: prev.key + 1,
      }));
    }
    setActiveRoute(route);
  };

  const handleStartQuiz = (mode: QuizMode, topic: 'all' | TopicKey) => {
    setQuizConfig((prev) => ({
      mode,
      topic,
      autoStart: true,
      key: prev.key + 1,
    }));
    setActiveRoute('quiz');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FF] text-slate-900">
      <TopNav activeRoute={activeRoute} onNavigate={handleNavigate} />

      {authError && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2.5 text-center text-xs font-medium text-rose-700">
          {authError}
        </div>
      )}

      <div className="flex-1">
        {!isAuthReady ? (
          <div className="max-w-[1200px] mx-auto px-6 py-16 text-center text-sm font-medium text-indigo-700">
            Menyiapkan arena belajar Matematika 8...
          </div>
        ) : (
          <>
            {activeRoute === 'home' && (
              <HomeView onStartQuiz={handleStartQuiz} onNavigate={handleNavigate} />
            )}
            {activeRoute === 'quiz' && (
              <QuizView
                key={quizConfig.key}
                initialMode={quizConfig.mode}
                initialTopic={quizConfig.topic}
                autoStart={quizConfig.autoStart}
                onExitToHome={() => handleNavigate('home')}
              />
            )}
            {activeRoute === 'game' && <GameView />}
            {activeRoute === 'leaderboard' && <LeaderboardView />}
            {activeRoute === 'profile' && <StudentProfileView />}
            {activeRoute === 'teacher' && <TeacherDashboardView />}
          </>
        )}
      </div>

      <footer className="border-t border-indigo-100 bg-white mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600">
          <span className="font-medium">
            MathStudio 8 · {SCHOOL_NAME} · Guru: {TEACHER_NAME}
          </span>
          <span>Mengacu pada Kisi-Kisi ASAS Matematika Kelas VIII Kurikulum Merdeka 2026/2027</span>
        </div>
      </footer>

      <OnboardingModal />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
