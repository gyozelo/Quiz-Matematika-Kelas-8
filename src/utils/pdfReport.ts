import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BADGE_DEFINITIONS } from '../data/badges';
import { ASAS_QUESTIONS } from '../data/questions';
import { QuizAttempt, SCHOOL_NAME, TEACHER_NAME, UserProfile } from '../types';

function formatTanggalIndonesia(date: Date = new Date()): string {
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function getPredikat(score: number): string {
  if (score >= 90) return 'Sangat Baik (A)';
  if (score >= 75) return 'Baik / Tuntas (B)';
  if (score >= 60) return 'Cukup / Perlu Penguatan (C)';
  return 'Perlu Pendampingan (D)';
}

export function downloadStudentReportPdf(
  student: UserProfile,
  attempts: QuizAttempt[]
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, pageWidth, 36, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('LAPORAN PROGRES BELAJAR SISWA · SMPN 2 BALUNG', 14, 13);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `ASAS Matematika Kelas VIII (Ganjil) · Kurikulum Merdeka · ${SCHOOL_NAME}`,
    14,
    20
  );
  doc.text(
    `Guru Pengampu: ${TEACHER_NAME}  ·  Tanggal Cetak: ${formatTanggalIndonesia()}`,
    14,
    27
  );

  // Identity block
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Identitas & Ringkasan Capaian', 14, 46);

  autoTable(doc, {
    startY: 49,
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 3 },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    body: [
      ['Nama Siswa', student.displayName, 'Total XP', `${student.totalXp} XP`],
      ['Kelas / No. Absen', `${student.className} / ${student.absenNumber || '-'}`, 'Kuis Selesai', `${student.quizzesCompleted} sesi`],
      ['Nilai Terbaik', `${student.bestScore} (${getPredikat(student.bestScore)})`, 'Rata-rata Akurasi', `${student.avgAccuracy.toFixed(1)}%`],
      ['Streak Terbaik', `${student.streakBest} soal beruntun`, 'Lencana Diraih', `${student.badges.length} / ${BADGE_DEFINITIONS.length}`],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 38 },
      1: { cellWidth: 54 },
      2: { fontStyle: 'bold', cellWidth: 38 },
      3: { cellWidth: 52 },
    },
  });

  // Topic Mastery
  const afterIdentityY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Penguasaan Materi Pokok Kisi-Kisi', 14, afterIdentityY);

  autoTable(doc, {
    startY: afterIdentityY + 3,
    theme: 'striped',
    styles: { fontSize: 9.5, cellPadding: 3 },
    headStyles: { fillColor: [29, 78, 216], textColor: [255, 255, 255] },
    head: [['Materi Pokok', 'Cakupan Soal', 'Penguasaan', 'Status Ketercapaian']],
    body: [
      [
        'Bilangan Berpangkat & Bentuk Akar',
        'Soal 1 – 13',
        `${Math.round(student.masteryByTopic.bilanganBerpangkat)}%`,
        student.masteryByTopic.bilanganBerpangkat >= 75 ? 'Tuntas (KKM ≥ 75%)' : 'Perlu Latihan Tambahan',
      ],
      [
        'Teorema Pythagoras',
        'Soal 14 – 26',
        `${Math.round(student.masteryByTopic.teoremaPythagoras)}%`,
        student.masteryByTopic.teoremaPythagoras >= 75 ? 'Tuntas (KKM ≥ 75%)' : 'Perlu Latihan Tambahan',
      ],
      [
        'Persamaan & Pertidaksamaan Linier Satu Variabel',
        'Soal 27 – 40',
        `${Math.round(student.masteryByTopic.plsvPtlsv)}%`,
        student.masteryByTopic.plsvPtlsv >= 75 ? 'Tuntas (KKM ≥ 75%)' : 'Perlu Latihan Tambahan',
      ],
    ],
  });

  // Recent Attempts
  const afterTopicY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Riwayat Pengerjaan Kuis Terbaru', 14, afterTopicY);

  const attemptRows =
    attempts.length > 0
      ? attempts.slice(0, 10).map((a, idx) => [
          `${idx + 1}`,
          a.mode === 'full-asas'
            ? 'Simulasi ASAS (40 Soal)'
            : a.mode === 'topic-practice'
              ? `Latihan (${a.topicFilter})`
              : 'Mode Kilat (10 Soal)',
          `${a.correctCount}/${a.totalQuestions}`,
          `${a.score}`,
          `${Math.round(a.accuracy)}%`,
          `+${a.xpEarned} XP`,
        ])
      : [['-', 'Belum ada riwayat kuis tersimpan', '-', '-', '-', '-']];

  autoTable(doc, {
    startY: afterTopicY + 3,
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    head: [['No', 'Mode Kuis', 'Benar', 'Nilai', 'Akurasi', 'XP']],
    body: attemptRows,
  });

  // Remedial indicators
  const wrongCounts = new Map<number, number>();
  for (const att of attempts) {
    for (const qId of att.wrongQuestionIds || []) {
      wrongCounts.set(qId, (wrongCounts.get(qId) ?? 0) + 1);
    }
  }
  const topWeak = Array.from(wrongCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const afterAttemptsY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Rekomendasi Indikator untuk Diulang', 14, afterAttemptsY);

  const weakRows =
    topWeak.length > 0
      ? topWeak.map(([qId, count]) => {
          const q = ASAS_QUESTIONS.find((item) => item.id === qId);
          return [
            `Soal #${qId}`,
            q?.topicLabel || '-',
            q?.levelLabel || '-',
            q?.indicator || '-',
            `${count}x salah`,
          ];
        })
      : [['-', 'Tidak ada catatan kesalahan berulang', '-', 'Pertahankan prestasi belajar!', '-']];

  autoTable(doc, {
    startY: afterAttemptsY + 3,
    theme: 'striped',
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [220, 38, 38], textColor: [255, 255, 255] },
    head: [['No. Soal', 'Materi', 'Level', 'Indikator Kisi-Kisi', 'Frekuensi']],
    body: weakRows,
  });

  const afterWeakY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  if (afterWeakY < 268) {
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`Balung, Jember, ${formatTanggalIndonesia()}`, pageWidth - 74, afterWeakY);
    doc.text('Guru Mata Pelajaran Matematika,', pageWidth - 74, afterWeakY + 5);
    doc.setFont('helvetica', 'bold');
    doc.text(TEACHER_NAME, pageWidth - 74, afterWeakY + 20);
  }

  const safeName = student.displayName.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Laporan_Matematika8_${safeName}_${student.className}.pdf`);
}

export function downloadClassReportPdf(
  students: UserProfile[],
  attempts: QuizAttempt[],
  classFilter: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`REKAPITULASI & ANALISIS HASIL BELAJAR SISWA · ${SCHOOL_NAME.toUpperCase()}`, 14, 12);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `ASAS Matematika Kelas VIII · Guru: ${TEACHER_NAME} · Filter Kelas: ${classFilter === 'ALL' ? 'Semua Kelas (8A–8H)' : `Kelas ${classFilter}`} · Tanggal: ${formatTanggalIndonesia()}`,
    14,
    21
  );

  const onlyStudents = students.filter((s) => s.role === 'student');
  const totalStudents = onlyStudents.length;
  const avgBest =
    totalStudents > 0
      ? onlyStudents.reduce((acc, s) => acc + s.bestScore, 0) / totalStudents
      : 0;
  const tuntasCount = onlyStudents.filter((s) => s.bestScore >= 75).length;
  const tuntasPct = totalStudents > 0 ? (tuntasCount / totalStudents) * 100 : 0;

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Ringkasan Kelas: ${totalStudents} Siswa Terdaftar  ·  Rata-rata Nilai Terbaik: ${avgBest.toFixed(1)}  ·  Ketuntasan (≥ 75): ${tuntasCount} siswa (${tuntasPct.toFixed(1)}%)  ·  Total Sesi Kuis: ${attempts.length}`,
    14,
    41
  );

  // Student summary table
  const rows = onlyStudents
    .slice()
    .sort((a, b) => b.bestScore - a.bestScore || b.totalXp - a.totalXp)
    .map((s, idx) => [
      `${idx + 1}`,
      s.displayName,
      s.className,
      s.absenNumber || '-',
      `${s.quizzesCompleted}`,
      `${s.bestScore}`,
      `${s.avgAccuracy.toFixed(1)}%`,
      `${Math.round(s.masteryByTopic.bilanganBerpangkat)}%`,
      `${Math.round(s.masteryByTopic.teoremaPythagoras)}%`,
      `${Math.round(s.masteryByTopic.plsvPtlsv)}%`,
      s.bestScore >= 75 ? 'Tuntas' : 'Remedial',
    ]);

  autoTable(doc, {
    startY: 46,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [29, 78, 216], textColor: [255, 255, 255] },
    head: [
      [
        'No',
        'Nama Siswa',
        'Kelas',
        'Absen',
        'Sesi',
        'Nilai Terbaik',
        'Akurasi',
        'Pangkat & Akar',
        'Pythagoras',
        'PLSV/PtLSV',
        'Status',
      ],
    ],
    body:
      rows.length > 0
        ? rows
        : [['-', 'Belum ada data siswa pada filter ini', '-', '-', '-', '-', '-', '-', '-', '-', '-']],
  });

  // Top remedial indicators across class
  const wrongMap = new Map<number, number>();
  for (const att of attempts) {
    for (const qId of att.wrongQuestionIds || []) {
      wrongMap.set(qId, (wrongMap.get(qId) ?? 0) + 1);
    }
  }
  const topRemedial = Array.from(wrongMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const afterTableY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Analisis Indikator Kisi-Kisi dengan Tingkat Kesalahan Tertinggi', 14, afterTableY);

  autoTable(doc, {
    startY: afterTableY + 3,
    theme: 'striped',
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [220, 38, 38], textColor: [255, 255, 255] },
    head: [['No. Soal', 'Materi Pokok', 'Level Kognitif', 'Indikator Kisi-Kisi', 'Total Salah']],
    body:
      topRemedial.length > 0
        ? topRemedial.map(([qId, count]) => {
            const q = ASAS_QUESTIONS.find((item) => item.id === qId);
            return [
              `#${qId}`,
              q?.topicLabel || '-',
              q?.levelLabel || '-',
              q?.indicator || '-',
              `${count} kali`,
            ];
          })
        : [['-', '-', '-', 'Belum ada data kesalahan soal', '-']],
  });

  const afterRemedialY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  if (afterRemedialY < 185) {
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`Balung, Jember, ${formatTanggalIndonesia()}`, pageWidth - 78, afterRemedialY);
    doc.text('Guru Mata Pelajaran Matematika,', pageWidth - 78, afterRemedialY + 5);
    doc.setFont('helvetica', 'bold');
    doc.text(TEACHER_NAME, pageWidth - 78, afterRemedialY + 18);
  }

  doc.save(`Rekap_Kelas_ASAS_Matematika8_${classFilter}.pdf`);
}
