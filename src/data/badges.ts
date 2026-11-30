import { BadgeDefinition, MasteryMap } from '../types';

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'langkah-pertama',
    title: 'Penjelajah Pertama',
    description: 'Menyelesaikan sesi kuis Matematika Kelas 8 untuk pertama kalinya.',
    criteria: 'Selesaikan minimal 1 sesi kuis',
    accent: 'blue',
  },
  {
    id: 'master-pangkat',
    title: 'Ahli Eksponen & Akar',
    description: 'Menguasai sifat perpangkatan, bentuk akar, dan notasi ilmiah dengan sangat baik.',
    criteria: 'Penguasaan Bilangan Berpangkat ≥ 85%',
    accent: 'emerald',
  },
  {
    id: 'ahli-pythagoras',
    title: 'Arsitek Pythagoras',
    description: 'Tangguh menghitung hipotenusa, tripel Pythagoras, dan soal bangun datar.',
    criteria: 'Penguasaan Teorema Pythagoras ≥ 85%',
    accent: 'violet',
  },
  {
    id: 'jagoan-aljabar',
    title: 'Jagoan Aljabar',
    description: 'Cermat menyelesaikan PLSV, PtLSV, dan pertidaksamaan koefisien negatif.',
    criteria: 'Penguasaan PLSV & PtLSV ≥ 85%',
    accent: 'amber',
  },
  {
    id: 'penakluk-l3',
    title: 'Pemikir Kritis HOTS',
    description: 'Mampu menaklukkan soal penalaran kontekstual Level Kognitif L3.',
    criteria: 'Benar ≥ 8 soal Level L3 dalam satu sesi',
    accent: 'violet',
  },
  {
    id: 'kombo-lima',
    title: 'Kombo 5 Beruntun',
    description: 'Fokus tinggi menjawab 5 soal benar berturut-turut tanpa kesalahan.',
    criteria: 'Raih streak ≥ 5 jawaban benar beruntun',
    accent: 'amber',
  },
  {
    id: 'juara-asas',
    title: 'Bintang ASAS Jember',
    description: 'Pencapaian istimewa pada simulasi penuh 40 soal ASAS Kabupaten Jember.',
    criteria: 'Raih nilai ≥ 90 pada Simulasi Penuh 40 Soal',
    accent: 'emerald',
  },
  {
    id: 'pejuang-game',
    title: 'Juara Arena Matematika',
    description: 'Tangkas dan akurat menaklukkan tantangan di Game Edukasi Matematika.',
    criteria: 'Raih skor ≥ 500 pada Game Edukasi',
    accent: 'blue',
  },
];

export function evaluateEarnedBadges(params: {
  existingBadges: string[];
  quizzesCompletedAfter: number;
  mastery: MasteryMap;
  maxStreak: number;
  l3Correct: number;
  mode?: string;
  score?: number;
  gameScore?: number;
}): string[] {
  const set = new Set<string>(params.existingBadges);

  if (params.quizzesCompletedAfter >= 1) set.add('langkah-pertama');
  if (params.mastery.bilanganBerpangkat >= 85) set.add('master-pangkat');
  if (params.mastery.teoremaPythagoras >= 85) set.add('ahli-pythagoras');
  if (params.mastery.plsvPtlsv >= 85) set.add('jagoan-aljabar');
  if (params.maxStreak >= 5) set.add('kombo-lima');
  if (params.l3Correct >= 8) set.add('penakluk-l3');
  if (params.mode === 'full-asas' && (params.score ?? 0) >= 90) set.add('juara-asas');
  if ((params.gameScore ?? 0) >= 500) set.add('pejuang-game');

  return Array.from(set).slice(0, 20);
}
