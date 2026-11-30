export type TopicKey = 'bilangan-berpangkat' | 'teorema-pythagoras' | 'plsv-ptlsv';
export type CognitiveLevel = 'L1' | 'L2' | 'L3';
export type ClassRoom = '8A' | '8B' | '8C' | '8D' | '8E' | '8F' | '8G' | '8H' | 'Guru';
export type QuizMode = 'full-asas' | 'topic-practice' | 'quick-mix';

export type DiagramSpec =
  | {
      type: 'right-triangle';
      labels: { base: string; height: string; hypotenuse: string; rightAngleAt?: 'BL' | 'BR' };
      angleNote?: string;
    }
  | {
      type: 'special-triangle';
      angleA: string;
      angleB: string;
      base: string;
      height: string;
      hypotenuse: string;
    }
  | {
      type: 'rectangle-diagonal';
      widthLabel: string;
      heightLabel: string;
      diagonalLabel: string;
      isSquare?: boolean;
    }
  | {
      type: 'ladder-wall';
      wallLabel: string;
      groundLabel: string;
      ladderLabel: string;
    }
  | {
      type: 'compass-path';
      leg1Label: string;
      leg1Dir: string;
      leg2Label: string;
      leg2Dir: string;
      resultLabel: string;
    }
  | {
      type: 'composite-trapezoid';
      topLabel: string;
      bottomLabel: string;
      slantLabel: string;
      heightLabel: string;
    }
  | {
      type: 'isosceles-triangle';
      slantLabel: string;
      baseLabel: string;
      heightLabel: string;
    }
  | {
      type: 'rectangle-perimeter';
      lengthLabel: string;
      widthLabel: string;
    };

export interface NumberLineOption {
  value: number;
  operator: '<' | '<=' | '>' | '>=';
  label: string;
}

export interface SolutionStep {
  title: string;
  math: string;
  explanation: string;
  voiceText: string;
}

export interface QuizQuestion {
  id: number;
  topic: TopicKey;
  topicLabel: string;
  level: CognitiveLevel;
  levelLabel: string;
  indicator: string;
  prompt: string;
  diagram?: DiagramSpec;
  options: string[];
  optionNumberLines?: NumberLineOption[];
  correctIndex: number;
  steps: SolutionStep[];
}

export interface MasteryMap {
  bilanganBerpangkat: number;
  teoremaPythagoras: number;
  plsvPtlsv: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  className: ClassRoom;
  absenNumber: string;
  role: 'student' | 'teacher';
  totalXp: number;
  quizzesCompleted: number;
  bestScore: number;
  avgAccuracy: number;
  streakBest: number;
  badges: string[];
  masteryByTopic: MasteryMap;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  className: ClassRoom;
  totalXp: number;
  bestScore: number;
  avgAccuracy: number;
  quizzesCompleted: number;
  badgesCount: number;
  updatedAt?: unknown;
}

export interface ScorePair {
  correct: number;
  total: number;
}

export interface QuizAttempt {
  id: string;
  studentId: string;
  studentName: string;
  className: ClassRoom;
  mode: QuizMode;
  topicFilter: 'all' | TopicKey;
  score: number;
  correctCount: number;
  totalQuestions: number;
  accuracy: number;
  xpEarned: number;
  durationSeconds: number;
  maxStreak: number;
  topicBreakdown: {
    bilanganBerpangkat: ScorePair;
    teoremaPythagoras: ScorePair;
    plsvPtlsv: ScorePair;
  };
  levelBreakdown: {
    L1: ScorePair;
    L2: ScorePair;
    L3: ScorePair;
  };
  wrongQuestionIds: number[];
  createdAt?: unknown;
}

export interface GameScore {
  id: string;
  studentId: string;
  studentName: string;
  className: ClassRoom;
  gameType: 'speed-duel' | 'balance-lab';
  score: number;
  accuracy: number;
  levelReached: number;
  xpEarned: number;
  createdAt?: unknown;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  criteria: string;
  accent: 'blue' | 'emerald' | 'amber' | 'violet';
}

export const TEACHER_EMAIL = 'ratnawulandari96@guru.smp.belajar.id';
export const TEACHER_NAME = 'Ratna Dwi Wulandari, S.Pd.';
export const SCHOOL_NAME = 'SMPN 2 Balung, Kabupaten Jember';

export const CLASSROOMS: ClassRoom[] = ['8A', '8B', '8C', '8D', '8E', '8F', '8G', '8H'];
