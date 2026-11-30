import { GameScore } from '../types';

export interface GameMathChallenge {
  category: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface RankedGamePlayer {
  studentId: string;
  studentName: string;
  className: string;
  spaceBest: number;
  climberBest: number;
  bestScore: number;
  bestAccuracy: number;
  sessionsCount: number;
  bestGameType: 'speed-duel' | 'balance-lab';
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffleWithCorrect(
  correct: string,
  distractors: string[]
): {
  options: string[];
  correctIndex: number;
} {
  const unique = Array.from(new Set([correct, ...distractors])).slice(0, 4);
  let fallback = 1;
  while (unique.length < 4) {
    const candidate = `${randInt(2, 95) + fallback}`;
    if (!unique.includes(candidate)) unique.push(candidate);
    fallback++;
  }
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }
  return { options: unique, correctIndex: unique.indexOf(correct) };
}

/**
 * Endless generator for Game 1 (Pesawat Menghindari Asteroid):
 * Materi: Bilangan Berpangkat, Bentuk Akar, dan Teorema Pythagoras
 */
export function generateSpaceChallenge(level: number): GameMathChallenge {
  const kind = randInt(0, 5);

  if (kind === 0) {
    // Perkalian / Pembagian Bilangan Berpangkat
    const base = randInt(2, 7);
    const e1 = randInt(3, 6 + Math.min(level, 5));
    const e2 = randInt(2, 5);
    const isDivide = randInt(0, 1) === 1 && e1 > e2;
    if (isDivide) {
      const ans = `${base}^${e1 - e2}`;
      const { options, correctIndex } = shuffleWithCorrect(ans, [
        `${base}^${e1 + e2}`,
        `${base}^${Math.max(1, Math.floor(e1 / e2))}`,
        `${base * 2}^${e1 - e2}`,
      ]);
      return {
        category: 'Bilangan Berpangkat',
        question: `Sederhanakan: ${base}^${e1} ÷ ${base}^${e2} = …`,
        options,
        correctIndex,
        explanation: `Pada pembagian bilangan berpangkat dengan basis sama, pangkatnya dikurangi: ${e1} − ${e2} = ${e1 - e2}.`,
      };
    }

    const ans = `${base}^${e1 + e2}`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `${base}^${e1 * e2}`,
      `${base}^${Math.abs(e1 - e2) + 1}`,
      `${base * 2}^${e1 + e2}`,
    ]);
    return {
      category: 'Bilangan Berpangkat',
      question: `Sederhanakan: ${base}^${e1} × ${base}^${e2} = …`,
      options,
      correctIndex,
      explanation: `Pada perkalian bilangan berpangkat dengan basis sama, pangkatnya dijumlahkan: ${e1} + ${e2} = ${e1 + e2}.`,
    };
  }

  if (kind === 1) {
    // Pangkat dipangkatkan / Pangkat nol / Pangkat negatif
    const variant = randInt(0, 2);
    if (variant === 0) {
      const base = randInt(2, 5);
      const a = randInt(2, 4);
      const b = randInt(2, 4);
      const ans = `${base}^${a * b}`;
      const { options, correctIndex } = shuffleWithCorrect(ans, [
        `${base}^${a + b}`,
        `${base * a}^${b}`,
        `${base}^${a * b + 1}`,
      ]);
      return {
        category: 'Sifat Eksponen',
        question: `Hasil dari (${base}^${a})^${b} adalah …`,
        options,
        correctIndex,
        explanation: `Bilangan berpangkat yang dipangkatkan lagi pangkatnya dikalikan: ${a} × ${b} = ${a * b}.`,
      };
    }
    if (variant === 1) {
      const base = randInt(2, 5);
      const exp = randInt(2, 3);
      const val = Math.pow(base, exp);
      const ans = `1/${val}`;
      const { options, correctIndex } = shuffleWithCorrect(ans, [
        `-${val}`,
        `${val}`,
        `1/${base * exp}`,
      ]);
      return {
        category: 'Pangkat Negatif',
        question: `Nilai dari ${base}^(-${exp}) adalah …`,
        options,
        correctIndex,
        explanation: `${base}^(-${exp}) = 1 / (${base}^${exp}) = 1/${val}.`,
      };
    }
    const base = randInt(3, 19);
    const k = randInt(2, 7);
    const ans = `${1 + k}`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `${base + k}`,
      `${k}`,
      `${base}`,
    ]);
    return {
      category: 'Pangkat Nol',
      question: `Nilai dari ${base}^0 + ${k} adalah …`,
      options,
      correctIndex,
      explanation: `Setiap bilangan tak nol pangkat 0 bernilai 1, sehingga 1 + ${k} = ${1 + k}.`,
    };
  }

  if (kind === 2) {
    // Bentuk Akar: penjumlahan atau penyederhanaan
    const pairs = [
      { root: 12, outer: 2, inside: 3 },
      { root: 18, outer: 3, inside: 2 },
      { root: 20, outer: 2, inside: 5 },
      { root: 27, outer: 3, inside: 3 },
      { root: 32, outer: 4, inside: 2 },
      { root: 45, outer: 3, inside: 5 },
      { root: 48, outer: 4, inside: 3 },
      { root: 50, outer: 5, inside: 2 },
      { root: 72, outer: 6, inside: 2 },
      { root: 75, outer: 5, inside: 3 },
    ];
    const p = pairs[randInt(0, pairs.length - 1)];
    const ans = `${p.outer}√${p.inside}`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `${p.inside}√${p.outer}`,
      `${p.outer + 1}√${p.inside}`,
      `${p.outer}√${p.inside + 1}`,
    ]);
    return {
      category: 'Bentuk Akar',
      question: `Bentuk sederhana dari √${p.root} adalah …`,
      options,
      correctIndex,
      explanation: `√${p.root} = √(${p.outer * p.outer} × ${p.inside}) = ${p.outer}√${p.inside}.`,
    };
  }

  if (kind === 3) {
    // Operasi hitung bentuk akar
    const roots = [
      { sq: 16, r: 4 },
      { sq: 25, r: 5 },
      { sq: 36, r: 6 },
      { sq: 49, r: 7 },
      { sq: 64, r: 8 },
      { sq: 81, r: 9 },
      { sq: 100, r: 10 },
      { sq: 121, r: 11 },
      { sq: 144, r: 12 },
    ];
    const p1 = roots[randInt(0, roots.length - 1)];
    const p2 = roots[randInt(0, roots.length - 1)];
    const ans = `${p1.r + p2.r}`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `${p1.r + p2.r + 2}`,
      `${Math.max(1, Math.abs(p1.r - p2.r))}`,
      `${p1.r * p2.r}`,
    ]);
    return {
      category: 'Bentuk Akar',
      question: `Hasil dari √${p1.sq} + √${p2.sq} adalah …`,
      options,
      correctIndex,
      explanation: `√${p1.sq} = ${p1.r} dan √${p2.sq} = ${p2.r}, maka ${p1.r} + ${p2.r} = ${p1.r + p2.r}.`,
    };
  }

  if (kind === 4) {
    // Teorema Pythagoras: cari hipotenusa atau sisi tegak
    const triples = [
      [3, 4, 5],
      [6, 8, 10],
      [5, 12, 13],
      [8, 15, 17],
      [9, 12, 15],
      [7, 24, 25],
      [10, 24, 26],
      [12, 16, 20],
    ];
    const [a, b, c] = triples[randInt(0, triples.length - 1)];
    const askLeg = randInt(0, 1) === 1;
    if (askLeg) {
      const ans = `${b} cm`;
      const { options, correctIndex } = shuffleWithCorrect(ans, [
        `${c - a} cm`,
        `${b + 2} cm`,
        `${b - 1} cm`,
      ]);
      return {
        category: 'Teorema Pythagoras',
        question: `Segitiga siku-siku memiliki hipotenusa ${c} cm dan satu sisi siku-siku ${a} cm. Panjang sisi siku-siku lainnya = …`,
        options,
        correctIndex,
        explanation: `√(${c}² − ${a}²) = √(${c * c - a * a}) = ${b} cm.`,
      };
    }
    const ans = `${c} cm`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `${a + b} cm`,
      `${c + 2} cm`,
      `${c - 1} cm`,
    ]);
    return {
      category: 'Teorema Pythagoras',
      question: `Sisi siku-siku segitiga adalah ${a} cm dan ${b} cm. Panjang sisi miring (hipotenusa) = …`,
      options,
      correctIndex,
      explanation: `√(${a}² + ${b}²) = √(${a * a + b * b}) = ${c} cm.`,
    };
  }

  // Segitiga Istimewa 45-45-90 atau 30-60-90
  const is45 = randInt(0, 1) === 0;
  if (is45) {
    const s = randInt(4, 14);
    const ans = `${s}√2 cm`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `${s}√3 cm`,
      `${s * 2} cm`,
      `${s} cm`,
    ]);
    return {
      category: 'Segitiga Istimewa',
      question: `Persegi bersisi ${s} cm. Panjang diagonal persegi tersebut adalah …`,
      options,
      correctIndex,
      explanation: `Diagonal persegi membentuk segitiga siku-siku 45°-45°-90°, sehingga panjangnya s√2 = ${s}√2 cm.`,
    };
  }
  const shortSide = randInt(4, 12);
  const ans = `${shortSide * 2} cm`;
  const { options, correctIndex } = shuffleWithCorrect(ans, [
    `${shortSide}√3 cm`,
    `${shortSide}√2 cm`,
    `${shortSide + 4} cm`,
  ]);
  return {
    category: 'Segitiga Istimewa',
    question: `Pada segitiga siku-siku bersudut 30°-60°-90°, sisi di depan sudut 30° adalah ${shortSide} cm. Panjang hipotenusa = …`,
    options,
    correctIndex,
    explanation: `Perbandingan sisi 30° : 60° : 90° adalah 1 : √3 : 2, jadi hipotenusa = 2 × ${shortSide} = ${shortSide * 2} cm.`,
  };
}

/**
 * Endless generator for Game 2 (Pemanjat Gunung Aljabar):
 * Materi: PLSV dan PtLSV
 */
export function generateClimberChallenge(level: number): GameMathChallenge {
  const kind = randInt(0, 4);

  if (kind === 0) {
    // PLSV bentuk ax + b = c
    const x = randInt(2, 12 + Math.min(level, 6));
    const a = randInt(2, 6);
    const b = randInt(1, 15);
    const rhs = a * x + b;
    const ans = `x = ${x}`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `x = ${x + 1}`,
      `x = ${Math.max(1, x - 1)}`,
      `x = ${x + 2}`,
    ]);
    return {
      category: 'PLSV Dasar',
      question: `Tentukan nilai x yang memenuhi: ${a}x + ${b} = ${rhs}`,
      options,
      correctIndex,
      explanation: `${a}x = ${rhs} − ${b} = ${a * x}, maka x = ${a * x} ÷ ${a} = ${x}.`,
    };
  }

  if (kind === 1) {
    // PLSV dua ruas: ax + b = cx + d
    const x = randInt(2, 10);
    const a = randInt(5, 8);
    const c = randInt(2, 4);
    const d = randInt(4, 18);
    const b = d - (a - c) * x;
    const leftExpr = b >= 0 ? `${a}x + ${b}` : `${a}x − ${Math.abs(b)}`;
    const ans = `x = ${x}`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `x = ${x + 2}`,
      `x = ${Math.max(1, x - 2)}`,
      `x = ${x + 1}`,
    ]);
    return {
      category: 'PLSV Dua Ruas',
      question: `Selesaikan persamaan: ${leftExpr} = ${c}x + ${d}`,
      options,
      correctIndex,
      explanation: `(${a} − ${c})x = ${d - b}, jadi ${a - c}x = ${(a - c) * x} dan x = ${x}.`,
    };
  }

  if (kind === 2) {
    // PLSV distributif a(x + b) = c
    const a = randInt(2, 5);
    const x = randInt(2, 9);
    const b = randInt(1, 6);
    const rhs = a * (x + b);
    const ans = `x = ${x}`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `x = ${x + b}`,
      `x = ${x + 1}`,
      `x = ${Math.max(1, x - 1)}`,
    ]);
    return {
      category: 'PLSV Distributif',
      question: `Nilai x dari ${a}(x + ${b}) = ${rhs} adalah …`,
      options,
      correctIndex,
      explanation: `Bagi kedua ruas dengan ${a}: x + ${b} = ${x + b}, lalu x = ${x + b} − ${b} = ${x}.`,
    };
  }

  if (kind === 3) {
    // PtLSV koefisien negatif (tanda berbalik!)
    const xVal = randInt(2, 9);
    const coef = randInt(2, 4);
    const c = randInt(12, 24);
    const rhs = c - coef * xVal;
    const ans = `x ≥ ${xVal}`;
    const { options, correctIndex } = shuffleWithCorrect(ans, [
      `x ≤ ${xVal}`,
      `x ≥ ${xVal + 2}`,
      `x ≤ -${xVal}`,
    ]);
    return {
      category: 'PtLSV Koefisien Negatif',
      question: `Penyelesaian dari ${c} − ${coef}x ≤ ${rhs} adalah …`,
      options,
      correctIndex,
      explanation: `−${coef}x ≤ ${rhs - c}. Karena dibagi bilangan negatif (−${coef}), tanda ≤ berbalik menjadi x ≥ ${xVal}.`,
    };
  }

  // PtLSV standar / aplikasi keliling
  const xVal = randInt(3, 10);
  const a = randInt(2, 5);
  const b = randInt(1, 9);
  const rhs = a * xVal - b;
  const ans = `x < ${xVal}`;
  const { options, correctIndex } = shuffleWithCorrect(ans, [
    `x > ${xVal}`,
    `x < ${xVal + 2}`,
    `x ≤ ${Math.max(1, xVal - 1)}`,
  ]);
  return {
    category: 'PtLSV Pertidaksamaan',
    question: `Himpunan penyelesaian dari ${a}x − ${b} < ${rhs} adalah …`,
    options,
    correctIndex,
    explanation: `${a}x < ${rhs + b}, lalu dibagi ${a} menghasilkan x < ${xVal}.`,
  };
}

export function getGameLabel(gameType: 'speed-duel' | 'balance-lab'): string {
  return gameType === 'speed-duel' ? 'Pesawat Asteroid' : 'Pemanjat Gunung';
}

export function buildGameRankings(
  scores: GameScore[],
  modeFilter: 'all' | 'speed-duel' | 'balance-lab',
  classFilter = 'ALL'
): RankedGamePlayer[] {
  const byStudent = new Map<string, RankedGamePlayer>();

  for (const s of scores) {
    if (classFilter !== 'ALL' && s.className !== classFilter) continue;
    const existing = byStudent.get(s.studentId) || {
      studentId: s.studentId,
      studentName: s.studentName || 'Siswa',
      className: s.className || '-',
      spaceBest: 0,
      climberBest: 0,
      bestScore: 0,
      bestAccuracy: 0,
      sessionsCount: 0,
      bestGameType: s.gameType,
    };

    existing.sessionsCount += 1;
    const scoreVal = Number(s.score ?? 0);
    const accVal = Number(s.accuracy ?? 0);

    if (s.gameType === 'speed-duel' && scoreVal > existing.spaceBest) {
      existing.spaceBest = scoreVal;
    }
    if (s.gameType === 'balance-lab' && scoreVal > existing.climberBest) {
      existing.climberBest = scoreVal;
    }

    const relevantScore =
      modeFilter === 'all'
        ? Math.max(existing.spaceBest, existing.climberBest)
        : modeFilter === 'speed-duel'
          ? existing.spaceBest
          : existing.climberBest;

    if (
      (modeFilter === 'all' || s.gameType === modeFilter) &&
      scoreVal >= existing.bestScore
    ) {
      existing.bestAccuracy = Math.max(existing.bestAccuracy, accVal);
      existing.bestGameType = s.gameType;
    }
    existing.bestScore = relevantScore;

    byStudent.set(s.studentId, existing);
  }

  return Array.from(byStudent.values())
    .filter((p) => p.bestScore > 0 || modeFilter === 'all')
    .sort((a, b) => b.bestScore - a.bestScore || b.bestAccuracy - a.bestAccuracy);
}
