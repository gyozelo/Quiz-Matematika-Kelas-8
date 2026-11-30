import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { evaluateEarnedBadges } from '../data/badges';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import {
  ClassRoom,
  GameScore,
  MasteryMap,
  QuizAttempt,
  TEACHER_EMAIL,
  TEACHER_NAME,
  UserProfile,
} from '../types';

interface SaveAttemptInput {
  mode: 'full-asas' | 'topic-practice' | 'quick-mix';
  topicFilter: 'all' | 'bilangan-berpangkat' | 'teorema-pythagoras' | 'plsv-ptlsv';
  score: number;
  correctCount: number;
  totalQuestions: number;
  accuracy: number;
  xpEarned: number;
  durationSeconds: number;
  maxStreak: number;
  l3Correct: number;
  topicBreakdown: QuizAttempt['topicBreakdown'];
  levelBreakdown: QuizAttempt['levelBreakdown'];
  wrongQuestionIds: number[];
}

interface SaveGameInput {
  gameType: 'speed-duel' | 'balance-lab';
  score: number;
  accuracy: number;
  levelReached: number;
  xpEarned: number;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  myAttempts: QuizAttempt[];
  isAuthReady: boolean;
  isTeacher: boolean;
  needsOnboarding: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  completeOnboarding: (displayName: string, className: ClassRoom, absenNumber: string) => Promise<void>;
  saveQuizAttempt: (input: SaveAttemptInput) => Promise<string[]>;
  saveGameScore: (input: SaveGameInput) => Promise<string[]>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [myAttempts, setMyAttempts] = useState<QuizAttempt[]>([]);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const isBootstrappedTeacher =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === TEACHER_EMAIL;

  const isTeacher = isBootstrappedTeacher || isAdminDoc;

  useEffect(() => {
    getRedirectResult(auth).catch((err: unknown) => {
      const code = (err as { code?: string } | undefined)?.code || '';
      if (code && code !== 'auth/no-auth-event') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        if (code === 'auth/unauthorized-domain') {
          setAuthError(
            `Domain akses (${host}) belum terdaftar pada Authorized domains di Firebase Authentication.`
          );
        } else {
          setAuthError(
            `Login Google gagal (${code}). Silakan coba masuk kembali.`
          );
        }
      }
    });

    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthError(null);
      if (!user) {
        setFirebaseUser(null);
        setProfile(null);
        setMyAttempts([]);
        setIsAdminDoc(false);
        setNeedsOnboarding(false);
        setIsAuthReady(true);
        return;
      }

      setIsAuthReady(false);
      try {
        // Check admin registry
        const adminRef = doc(db, 'admins', user.uid);
        const adminSnap = await getDoc(adminRef);
        const hasAdmin = adminSnap.exists();
        setIsAdminDoc(hasAdmin);

        const userEmail = (user.email || '').toLowerCase();
        // If bootstrapped teacher, ensure admin doc & profile exist before exposing ready state
        if (user.emailVerified && userEmail === TEACHER_EMAIL) {
          if (!hasAdmin) {
            await setDoc(adminRef, {
              uid: user.uid,
              email: user.email || TEACHER_EMAIL,
              displayName: TEACHER_NAME.slice(0, 80),
              createdAt: serverTimestamp(),
            });
            setIsAdminDoc(true);
          }
          const userRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userRef);
          if (!userSnap.exists()) {
            const batch = writeBatch(db);
            batch.set(userRef, {
              uid: user.uid,
              displayName: TEACHER_NAME.slice(0, 80),
              className: 'Guru',
              absenNumber: '-',
              role: 'teacher',
              totalXp: 0,
              quizzesCompleted: 0,
              bestScore: 0,
              avgAccuracy: 0,
              streakBest: 0,
              badges: [],
              masteryByTopic: {
                bilanganBerpangkat: 0,
                teoremaPythagoras: 0,
                plsvPtlsv: 0,
              },
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            batch.set(doc(db, 'users', user.uid, 'private', 'info'), {
              uid: user.uid,
              email: (user.email || '').slice(0, 200),
              updatedAt: serverTimestamp(),
            });
            await batch.commit();
          }
          setNeedsOnboarding(false);
        } else {
          const userSnap = await getDoc(doc(db, 'users', user.uid));
          setNeedsOnboarding(!userSnap.exists());
        }
      } catch (err) {
        console.error('Auth initialization check error:', err);
      } finally {
        setFirebaseUser(user);
        setIsAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  // Listen to user's own profile in real time when signed in
  useEffect(() => {
    if (!firebaseUser) return;
    const userPath = `users/${firebaseUser.uid}`;
    const unsub = onSnapshot(
      doc(db, 'users', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
          setNeedsOnboarding(false);
        } else {
          setProfile(null);
          if ((firebaseUser.email || '').toLowerCase() !== TEACHER_EMAIL && !isAdminDoc) {
            setNeedsOnboarding(true);
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userPath);
      }
    );
    return () => unsub();
  }, [firebaseUser]);

  // Listen to student's own attempts in real time (skip for teachers; sort client-side to avoid composite index requirement)
  useEffect(() => {
    if (!firebaseUser || !profile || profile.role === 'teacher') {
      setMyAttempts([]);
      return;
    }
    const q = query(
      collection(db, 'attempts'),
      where('studentId', '==', firebaseUser.uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as QuizAttempt);
        items.sort((a, b) => {
          const secA = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          const secB = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          return secB - secA;
        });
        setMyAttempts(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'attempts');
      }
    );
    return () => unsub();
  }, [firebaseUser, profile?.uid, profile?.role]);

  const signInWithGoogle = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string } | undefined)?.code || '';
      // Outside iframe (e.g. mobile Chrome standalone), fall back to redirect when popup is blocked
      if (
        !isInIframe &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirErr: unknown) {
          const rCode = (redirErr as { code?: string } | undefined)?.code || '';
          setAuthError(
            `Login Google di browser HP gagal (${rCode || 'redirect error'}). Pastikan menggunakan Google Chrome atau Safari.`
          );
          return;
        }
      }

      if (code === 'auth/popup-blocked') {
        setAuthError(
          'Jendela login Google diblokir oleh browser HP. Izinkan pop-up pada browser Chrome/Safari lalu coba lagi.'
        );
      } else if (code === 'auth/operation-not-supported-in-this-environment') {
        setAuthError(
          'Browser dalam aplikasi (seperti WhatsApp/Instagram) tidak mendukung login Google. Silakan buka tautan di Google Chrome atau Safari.'
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Login dibatalkan sebelum selesai. Silakan klik Masuk Siswa/Akun lagi.');
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `Domain akses (${host}) belum terdaftar pada Authorized domains di Firebase Authentication.`
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Koneksi internet terganggu saat menghubungi layanan login Google. Periksa jaringan lalu coba lagi.');
      } else {
        const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
        setAuthError(`Gagal masuk akun (${code || 'error'}): ${msg}`);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const completeOnboarding = async (
    rawName: string,
    className: ClassRoom,
    rawAbsen: string
  ) => {
    if (!firebaseUser) return;
    const displayName = rawName.trim().slice(0, 80);
    if (displayName.length < 2) {
      throw new Error('Nama lengkap minimal 2 karakter.');
    }
    const absenNumber = rawAbsen.trim().slice(0, 20);
    const uid = firebaseUser.uid;
    const batch = writeBatch(db);

    const newProfile: Record<string, unknown> = {
      uid,
      displayName,
      className,
      absenNumber,
      role: 'student',
      totalXp: 0,
      quizzesCompleted: 0,
      bestScore: 0,
      avgAccuracy: 0,
      streakBest: 0,
      badges: [],
      masteryByTopic: {
        bilanganBerpangkat: 0,
        teoremaPythagoras: 0,
        plsvPtlsv: 0,
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(doc(db, 'users', uid), newProfile);
    batch.set(doc(db, 'users', uid, 'private', 'info'), {
      uid,
      email: (firebaseUser.email || '').slice(0, 200),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leaderboard', uid), {
      uid,
      displayName,
      className,
      totalXp: 0,
      bestScore: 0,
      avgAccuracy: 0,
      quizzesCompleted: 0,
      badgesCount: 0,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setNeedsOnboarding(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  };

  const saveQuizAttempt = async (input: SaveAttemptInput): Promise<string[]> => {
    if (!firebaseUser || !profile) return [];
    const uid = firebaseUser.uid;
    const attemptId = sanitizeId(`att_${uid}_${Date.now()}`);

    const computeTopicPct = (
      pair: { correct: number; total: number },
      prevPct: number
    ): number => {
      if (pair.total === 0) return prevPct;
      const sessionPct = Math.round((pair.correct / pair.total) * 100);
      return prevPct === 0
        ? sessionPct
        : Math.round(prevPct * 0.4 + sessionPct * 0.6);
    };

    const nextMastery: MasteryMap = {
      bilanganBerpangkat: clamp(
        computeTopicPct(
          input.topicBreakdown.bilanganBerpangkat,
          profile.masteryByTopic.bilanganBerpangkat
        ),
        0,
        100
      ),
      teoremaPythagoras: clamp(
        computeTopicPct(
          input.topicBreakdown.teoremaPythagoras,
          profile.masteryByTopic.teoremaPythagoras
        ),
        0,
        100
      ),
      plsvPtlsv: clamp(
        computeTopicPct(
          input.topicBreakdown.plsvPtlsv,
          profile.masteryByTopic.plsvPtlsv
        ),
        0,
        100
      ),
    };

    const nextCount = clamp(profile.quizzesCompleted + 1, 0, 10000);
    const nextAvgAccuracy = Number(
      clamp(
        (profile.avgAccuracy * profile.quizzesCompleted + input.accuracy) / nextCount,
        0,
        100
      ).toFixed(1)
    );
    const nextBestScore = clamp(Math.max(profile.bestScore, input.score), 0, 100);
    const nextStreakBest = clamp(Math.max(profile.streakBest, input.maxStreak), 0, 1000);
    const nextXp = clamp(profile.totalXp + input.xpEarned, 0, 1000000);

    const nextBadges = evaluateEarnedBadges({
      existingBadges: profile.badges,
      quizzesCompletedAfter: nextCount,
      mastery: nextMastery,
      maxStreak: nextStreakBest,
      l3Correct: input.l3Correct,
      mode: input.mode,
      score: input.score,
    });
    const newlyUnlocked = nextBadges.filter((b) => !profile.badges.includes(b));

    const batch = writeBatch(db);
    batch.set(doc(db, 'attempts', attemptId), {
      id: attemptId,
      studentId: uid,
      studentName: profile.displayName.slice(0, 80),
      className: profile.className,
      mode: input.mode,
      topicFilter: input.topicFilter,
      score: clamp(Math.round(input.score), 0, 100),
      correctCount: clamp(input.correctCount, 0, 40),
      totalQuestions: clamp(input.totalQuestions, 1, 40),
      accuracy: Number(clamp(input.accuracy, 0, 100).toFixed(1)),
      xpEarned: clamp(input.xpEarned, 0, 5000),
      durationSeconds: clamp(Math.round(input.durationSeconds), 0, 14400),
      maxStreak: clamp(input.maxStreak, 0, 40),
      topicBreakdown: input.topicBreakdown,
      levelBreakdown: input.levelBreakdown,
      wrongQuestionIds: input.wrongQuestionIds.slice(0, 40),
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', uid), {
      totalXp: nextXp,
      quizzesCompleted: nextCount,
      bestScore: nextBestScore,
      avgAccuracy: nextAvgAccuracy,
      streakBest: nextStreakBest,
      badges: nextBadges,
      masteryByTopic: nextMastery,
      updatedAt: serverTimestamp(),
    });

    if (profile.role === 'student') {
      batch.set(doc(db, 'leaderboard', uid), {
        uid,
        displayName: profile.displayName.slice(0, 80),
        className: profile.className,
        totalXp: nextXp,
        bestScore: nextBestScore,
        avgAccuracy: nextAvgAccuracy,
        quizzesCompleted: nextCount,
        badgesCount: nextBadges.length,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      return newlyUnlocked;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `attempts/${attemptId}`);
    }
  };

  const saveGameScore = async (input: SaveGameInput): Promise<string[]> => {
    if (!firebaseUser || !profile) return [];
    const uid = firebaseUser.uid;
    const scoreId = sanitizeId(`game_${uid}_${Date.now()}`);
    const nextXp = clamp(profile.totalXp + input.xpEarned, 0, 1000000);
    const nextBadges = evaluateEarnedBadges({
      existingBadges: profile.badges,
      quizzesCompletedAfter: profile.quizzesCompleted,
      mastery: profile.masteryByTopic,
      maxStreak: profile.streakBest,
      l3Correct: 0,
      gameScore: input.score,
    });
    const newlyUnlocked = nextBadges.filter((b) => !profile.badges.includes(b));

    const batch = writeBatch(db);
    const payload: GameScore = {
      id: scoreId,
      studentId: uid,
      studentName: profile.displayName.slice(0, 80),
      className: profile.className,
      gameType: input.gameType,
      score: clamp(Math.round(input.score), 0, 100000),
      accuracy: Number(clamp(input.accuracy, 0, 100).toFixed(1)),
      levelReached: clamp(Math.round(input.levelReached), 1, 50),
      xpEarned: clamp(Math.round(input.xpEarned), 0, 2000),
      createdAt: serverTimestamp(),
    };
    batch.set(doc(db, 'gameScores', scoreId), payload);

    batch.update(doc(db, 'users', uid), {
      totalXp: nextXp,
      badges: nextBadges,
      updatedAt: serverTimestamp(),
    });

    if (profile.role === 'student') {
      batch.set(doc(db, 'leaderboard', uid), {
        uid,
        displayName: profile.displayName.slice(0, 80),
        className: profile.className,
        totalXp: nextXp,
        bestScore: profile.bestScore,
        avgAccuracy: profile.avgAccuracy,
        quizzesCompleted: profile.quizzesCompleted,
        badgesCount: nextBadges.length,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      return newlyUnlocked;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `gameScores/${scoreId}`);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        myAttempts,
        isAuthReady,
        isTeacher,
        needsOnboarding,
        authError,
        signInWithGoogle,
        logout,
        completeOnboarding,
        saveQuizAttempt,
        saveGameScore,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
