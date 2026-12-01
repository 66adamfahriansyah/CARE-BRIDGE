import type {
  ActivityDifficulty,
  AiDomainSnapshot,
  AiPatternAnalysis,
  CounselingPlan,
  DecisionResult,
  DomainComparisonItem,
  DomainTrendDirection,
  DssAlternativeOption,
  DssRecommendation,
  EmotionalState,
  LongitudinalComparison,
  LongitudinalTimelinePoint,
  MatchedRuleTrace,
  SafetyStatus,
  ScreeningInput,
  ScreeningSession,
  ServiceTrack,
  SleepDifficulty,
} from './types.js';

const NON_CLINICAL_DISCLAIMER =
  'Hasil ini merupakan keluaran analisis pola terstruktur dan Decision Support System (DSS) konseptual — BUKAN diagnosis psikologis, bukan skor klinis, dan tidak menggantikan penilaian konselor profesional.';

const AI_DRAFT_DISCLAIMER =
  'Draf Analisis Pola AI (Rule-Based Pattern Analyzer): menyajikan sinyal kecenderungan dari laporan diri untuk ditinjau konselor. Bukan diagnosis maupun keputusan otomatis.';

const PROTOTYPE_VALIDATION_NOTE =
  'Catatan layanan: Pertanyaan skrining dan aturan rekomendasi ini merupakan rancangan prototipe konseptual yang tetap memerlukan validasi instrumen dan peninjauan protokol bersama konselor serta mitra layanan kesehatan jiwa setempat.';

export function safetyLevelMeta(v: SafetyStatus): { label: string; score: number; maxScore: number } {
  switch (v) {
    case 'aman':
      return { label: 'Cukup aman', score: 3, maxScore: 3 };
    case 'kurang_aman':
      return { label: 'Kurang tenang / kurang stabil', score: 2, maxScore: 3 };
    case 'bahaya_langsung':
      return { label: 'Tidak aman / butuh bantuan segera', score: 1, maxScore: 3 };
  }
}

export function emotionLevelMeta(v: EmotionalState): { label: string; score: number; maxScore: number } {
  switch (v) {
    case 'tenang_terkendali':
      return { label: 'Relatif tenang & terkendali', score: 3, maxScore: 3 };
    case 'cemas_sedih_ringan':
      return { label: 'Sering cemas, khawatir, atau sedih', score: 2, maxScore: 3 };
    case 'tertekan_berat':
      return { label: 'Terasa sangat berat / kewalahan', score: 1, maxScore: 3 };
  }
}

export function sleepLevelMeta(v: SleepDifficulty): { label: string; score: number; maxScore: number } {
  switch (v) {
    case 'tidak_ada':
      return { label: 'Tidur cukup baik', score: 3, maxScore: 3 };
    case 'kadang':
      return { label: 'Kadang sulit tidur', score: 2, maxScore: 3 };
    case 'sering_sulit_tidur':
      return { label: 'Sering sulit tidur hampir setiap malam', score: 1, maxScore: 3 };
  }
}

export function activityLevelMeta(v: ActivityDifficulty): { label: string; score: number; maxScore: number } {
  switch (v) {
    case 'tidak':
      return { label: 'Tidak terganggu', score: 4, maxScore: 4 };
    case 'sedikit':
      return { label: 'Sedikit terganggu', score: 3, maxScore: 4 };
    case 'cukup_terganggu':
      return { label: 'Cukup terganggu', score: 2, maxScore: 4 };
    case 'sangat_terganggu':
      return { label: 'Sangat terganggu', score: 1, maxScore: 4 };
  }
}

function buildDomainSnapshot(input: Pick<
  ScreeningInput,
  'safetyStatus' | 'emotionalState' | 'sleepDifficulty' | 'activityDifficulty'
>): AiDomainSnapshot[] {
  const s = safetyLevelMeta(input.safetyStatus);
  const e = emotionLevelMeta(input.emotionalState);
  const sl = sleepLevelMeta(input.sleepDifficulty);
  const a = activityLevelMeta(input.activityDifficulty);

  return [
    { domain: 'safetyStatus', label: 'Rasa Aman', levelLabel: s.label, comfortScore: s.score, maxScore: s.maxScore },
    { domain: 'emotionalState', label: 'Kondisi Emosional', levelLabel: e.label, comfortScore: e.score, maxScore: e.maxScore },
    { domain: 'sleepDifficulty', label: 'Kualitas Tidur', levelLabel: sl.label, comfortScore: sl.score, maxScore: sl.maxScore },
    { domain: 'activityDifficulty', label: 'Aktivitas Harian', levelLabel: a.label, comfortScore: a.score, maxScore: a.maxScore },
  ];
}

function deriveRecommendedCategories(
  input: Pick<
    ScreeningInput,
    'emotionalState' | 'sleepDifficulty' | 'activityDifficulty' | 'primaryNeed' | 'hasTrustedSupport' | 'practicalNeeds' | 'socialSupportNeeded'
  >,
  recommendedTrack: ServiceTrack,
): string[] {
  const categories = new Set<string>();

  if (
    input.emotionalState !== 'tenang_terkendali' ||
    input.sleepDifficulty !== 'tidak_ada' ||
    input.activityDifficulty === 'cukup_terganggu' ||
    input.activityDifficulty === 'sangat_terganggu' ||
    input.primaryNeed.toLowerCase().includes('tenang') ||
    input.primaryNeed.toLowerCase().includes('cemas') ||
    input.primaryNeed.toLowerCase().includes('tidur')
  ) {
    categories.add('Teknik sederhana untuk menenangkan diri');
    categories.add('Mengenali respons stres setelah bencana');
  }

  if (
    input.hasTrustedSupport !== 'ya' ||
    input.socialSupportNeeded.some((s) => s.toLowerCase().includes('komunitas'))
  ) {
    categories.add('Dukungan sosial berbasis komunitas');
  }

  if (
    input.practicalNeeds.some((p) => p.toLowerCase().includes('anak') || p.toLowerCase().includes('keluarga')) ||
    input.socialSupportNeeded.some(
      (s) => s.toLowerCase().includes('keluarga') || s.toLowerCase().includes('anak'),
    )
  ) {
    categories.add('Mendukung keluarga dan orang terdekat');
  }

  if (recommendedTrack === 'kader') {
    categories.add('Peran kader pendamping');
  }

  if (recommendedTrack === 'konselor' || recommendedTrack === 'bantuan_segera') {
    categories.add('Kapan perlu meminta bantuan profesional');
  }

  if (categories.size === 0) {
    categories.add('Mengenali respons stres setelah bencana');
    categories.add('Teknik sederhana untuk menenangkan diri');
    categories.add('Cara mengakses CARE BRIDGE');
  }

  return Array.from(categories);
}

function collectHumanFactors(input: Pick<
  ScreeningInput,
  | 'safetyStatus'
  | 'emotionalState'
  | 'sleepDifficulty'
  | 'activityDifficulty'
  | 'hasTrustedSupport'
  | 'practicalNeeds'
  | 'companionPreference'
>): string[] {
  const factors: string[] = [];

  if (input.safetyStatus === 'bahaya_langsung') {
    factors.push('Melaporkan kondisi rasa aman: sedang menghadapi bahaya langsung / keadaan tidak aman');
  } else if (input.safetyStatus === 'kurang_aman') {
    factors.push('Melaporkan rasa aman masih kurang stabil');
  }

  if (input.emotionalState === 'tertekan_berat') {
    factors.push('Perasaan saat ini terasa sangat berat / kewalahan');
  } else if (input.emotionalState === 'cemas_sedih_ringan') {
    factors.push('Merasakan cemas, khawatir, atau sedih ringan');
  }

  if (input.sleepDifficulty === 'sering_sulit_tidur') {
    factors.push('Sering mengalami kesulitan tidur hampir setiap malam');
  } else if (input.sleepDifficulty === 'kadang') {
    factors.push('Kadang mengalami gangguan tidur');
  }

  if (input.activityDifficulty === 'sangat_terganggu') {
    factors.push('Aktivitas sehari-hari terasa sangat terganggu');
  } else if (input.activityDifficulty === 'cukup_terganggu') {
    factors.push('Aktivitas sehari-hari cukup terganggu');
  }

  if (input.hasTrustedSupport === 'tidak_ada') {
    factors.push('Belum memiliki keluarga atau orang terdekat yang mendampingi saat ini');
  } else if (input.hasTrustedSupport === 'terbatas') {
    factors.push('Dukungan orang terdekat masih terbatas');
  }

  const realPracticalNeeds = input.practicalNeeds.filter(
    (p) => !p.toLowerCase().includes('tidak ada kebutuhan'),
  );
  if (realPracticalNeeds.length > 0) {
    factors.push(`Kebutuhan praktis yang belum terpenuhi: ${realPracticalNeeds.join(', ')}`);
  }

  if (input.companionPreference === 'butuh_bantuan_segera') {
    factors.push('Menyatakan membutuhkan bantuan segera');
  } else if (input.companionPreference === 'ingin_konselor') {
    factors.push('Menginginkan berbicara dengan konselor profesional');
  } else if (input.companionPreference === 'ingin_berbicara_kader') {
    factors.push('Menginginkan berbicara dengan kader pendamping komunitas');
  } else {
    factors.push('Memilih informasi dan panduan mandiri sebagai langkah awal');
  }

  return factors;
}

function buildDssRecommendation(
  track: ServiceTrack,
  primaryNeed: string,
  highRiskReasons: string[],
  needIndications: string[],
): DssRecommendation {
  const focusBase = [primaryNeed, ...needIndications.slice(0, 2)].filter(Boolean);

  if (track === 'bantuan_segera') {
    const alternatives: DssAlternativeOption[] = [
      {
        id: 'dss-urgent-review',
        decisionType: 'urgent_followup',
        title: 'Prioritas 1: Tinjauan Segera Konselor & Kontak Keselamatan',
        rationale: `Sinyal risiko tinggi terdeteksi (${highRiskReasons.join('; ') || 'laporan kebutuhan mendesak'}). Konselor perlu menilai kondisi segera sesuai prosedur lembaga.`,
        suggestedFocus: ['Verifikasi keselamatan konseli', 'Kontak langsung petugas/wali terdekat', ...focusBase],
        recommendedNextAssessmentDays: 3,
      },
      {
        id: 'dss-urgent-referral',
        decisionType: 'referral',
        title: 'Alternatif: Rujukan ke Layanan Gawat Darurat / Psikiatri',
        rationale: 'Jika kondisi krisis membutuhkan penanganan medis/spesialistik segera di luar kapasitas pendampingan komunitas.',
        suggestedFocus: ['Rujukan RSUD / Puskesmas / IGD Jiwa', 'Pendampingan keluarga saat serah terima'],
        recommendedNextAssessmentDays: 3,
      },
    ];
    return {
      primaryTrack: 'bantuan_segera',
      priorityLabel: 'Segera (Prioritas Tinggi)',
      isNonPrescriptive: true,
      alternatives,
    };
  }

  if (track === 'konselor') {
    const alternatives: DssAlternativeOption[] = [
      {
        id: 'dss-konselor-plan',
        decisionType: 'initial_plan',
        title: 'Alternatif Utama: Tetapkan Rencana Konseling Terstruktur & Asesmen 14 Hari',
        rationale: 'Pola jawaban menunjukkan tekanan emosional atau hambatan aktivitas signifikan yang sesuai untuk ditangani konselor dengan pemantauan berkala.',
        suggestedFocus: ['Eksplorasi beban emosional & pola tidur', 'Penetapan target harian bertahap', ...focusBase],
        recommendedNextAssessmentDays: 14,
      },
      {
        id: 'dss-konselor-referral',
        decisionType: 'referral',
        title: 'Alternatif Tambahan: Pertimbangkan Rujukan Kolaboratif',
        rationale: 'Gunakan opsi ini bila saat wawancara awal ditemukan kebutuhan kesehatan fisik, perlindungan, atau layanan psikolog/psikiater lanjutan.',
        suggestedFocus: ['Koordinasi rujukan Puskesmas / RSUD', 'Pemantauan pascarujukan'],
        recommendedNextAssessmentDays: 7,
      },
    ];
    return {
      primaryTrack: 'konselor',
      priorityLabel: 'Tinggi',
      isNonPrescriptive: true,
      alternatives,
    };
  }

  if (track === 'kader') {
    const alternatives: DssAlternativeOption[] = [
      {
        id: 'dss-kader-plan',
        decisionType: 'initial_plan',
        title: 'Alternatif Utama: Pendampingan Komunitas (PFA) + Pemantauan 14 Hari',
        rationale: 'Pola jawaban mengindikasikan kebutuhan dukungan emosional/sosial awal atau kebutuhan praktis tanpa krisis keselamatan akut.',
        suggestedFocus: ['Pendampingan empatik kader & relaksasi dasar', 'Penguatan jejaring dukungan terdekat', ...focusBase],
        recommendedNextAssessmentDays: 14,
      },
      {
        id: 'dss-kader-adjust',
        decisionType: 'adjust_plan',
        title: 'Alternatif Tambahan: Jadwalkan Supervisi / Konseling Konselor',
        rationale: 'Konselor dapat mengambil alih atau menyesuaikan rencana jika pada sesi berikutnya kendala tidur/aktivitas tidak membaik.',
        suggestedFocus: ['Evaluasi respons terhadap pendampingan awal', 'Rencana asesmen lanjutan 7 hari'],
        recommendedNextAssessmentDays: 7,
      },
    ];
    return {
      primaryTrack: 'kader',
      priorityLabel: 'Sedang',
      isNonPrescriptive: true,
      alternatives,
    };
  }

  return {
    primaryTrack: 'edukasi',
    priorityLabel: 'Mandiri',
    isNonPrescriptive: true,
    alternatives: [
      {
        id: 'dss-self-care',
        decisionType: 'initial_plan',
        title: 'Alternatif Utama: Edukasi Mandiri & Cek Ulang Berkala (21 Hari)',
        rationale: 'Domain rasa aman, tidur, dan aktivitas harian relatif terjaga saat ini; konseli dapat memanfaatkan materi edukasi dan tetap memantau perkembangan.',
        suggestedFocus: ['Perawatan diri & kebersihan tidur', 'CARE Assistant (informasi lokal)'],
        recommendedNextAssessmentDays: 21,
      },
    ],
  };
}

/**
 * Pure, deterministic pattern-analysis and non-prescriptive DSS engine aligned with
 * CARE BRIDGE architecture: separates Screening Answers -> AI Pattern Analysis (Draft)
 * -> DSS Non-Prescriptive Alternatives -> Counselor Final Decision.
 */
export function evaluateScreeningDecision(input: ScreeningInput): DecisionResult {
  const matchedRules: MatchedRuleTrace[] = [];
  const humanFactors = collectHumanFactors(input);
  const domainSnapshot = buildDomainSnapshot(input);
  const realPracticalNeeds = input.practicalNeeds.filter(
    (p) => !p.toLowerCase().includes('tidak ada kebutuhan'),
  );
  const needsHealthOrProtection = realPracticalNeeds.some(
    (p) =>
      p.toLowerCase().includes('kesehatan') || p.toLowerCase().includes('perlindungan'),
  );

  // 1. Immediate safety / crisis escalation rule
  const immediateTriggers: string[] = [];
  if (input.safetyStatus === 'bahaya_langsung') {
    immediateTriggers.push('Status rasa aman: berada dalam bahaya langsung atau situasi krisis');
  }
  if (input.companionPreference === 'butuh_bantuan_segera') {
    immediateTriggers.push('Preferensi bantuan: memilih membutuhkan bantuan segera');
  }

  if (immediateTriggers.length > 0) {
    matchedRules.push({
      code: 'RULE_IMMEDIATE_SAFETY_ESCALATION',
      label: 'Sinyal Risiko Tinggi & Eskalasi Segera kepada Petugas',
      triggeredBy: immediateTriggers,
      basisInEssay:
        'Protokol Keselamatan: Ketika ditemukan indikasi risiko tinggi atau keadaan tidak aman, sistem mengirim sinyal langsung ke petugas/konselor berwenang tanpa menunggu antrean.',
    });

    const aiAnalysis: AiPatternAnalysis = {
      isDraft: true,
      summary: `Pola jawaban menandai adanya sinyal risiko tinggi (${immediateTriggers.join('; ')}) disertai fokus kebutuhan: ${input.primaryNeed}.`,
      needIndications: humanFactors,
      highRiskSignal: true,
      highRiskReasons: immediateTriggers,
      domainSnapshot,
      disclaimer: AI_DRAFT_DISCLAIMER,
    };

    const dssRecommendation = buildDssRecommendation(
      'bantuan_segera',
      input.primaryNeed,
      immediateTriggers,
      humanFactors,
    );

    const recommendedCategories = deriveRecommendedCategories(input, 'bantuan_segera');
    const shouldCreateRequest = input.sendRequestToQueue ?? true;

    return {
      track: 'bantuan_segera',
      ruleCode: 'RULE_IMMEDIATE_SAFETY_ESCALATION',
      summaryTitle: 'Bantuan Segera & Eskalasi Langsung kepada Petugas',
      summaryDescription:
        'Jawaban Anda menunjukkan kondisi yang memerlukan perhatian segera atau rasa tidak aman. Prioritas utama adalah terhubung langsung dengan konselor/petugas berwenang atau layanan darurat.',
      reasoningSummary: `Sinyal ini dipicu oleh: ${immediateTriggers.join('; ')}. Sesuai alur CARE BRIDGE, sistem menandai risiko tinggi agar konselor/petugas segera meninjau dan menentukan tindak lanjut atau rujukan sesuai prosedur.`,
      needBadgeLabel: 'Bantuan Segera — Hubungi Petugas Secara Langsung',
      shouldCreateRequest,
      initialStatus: shouldCreateRequest ? 'baru' : null,
      isImmediateHelp: true,
      authorityNote:
        'Sistem hanya memberikan sinyal. Keputusan eskalasi, penetapan rencana konseling, dan rujukan ke layanan darurat atau psikiatri berada pada konselor atau petugas berwenang (119 / 112).',
      needsProfessionalValidationNote:
        'Dalam prototipe ini, sistem mencatat sinyal risiko tinggi ke antrean prioritas konselor bila Anda menyetujui, namun tidak otomatis menelepon layanan darurat sungguhan.',
      matchedRules,
      recommendedCategories,
      nextSteps: [
        'Segera datangi petugas layanan kesehatan/konseling terdekat atau hubungi layanan darurat 119 / 112.',
        'Mintalah anggota keluarga, teman tepercaya, atau petugas di sekitar untuk menemani saat ini.',
        'Simpan Kode Pemantauan & PIN Anda jika ingin meninjau perkembangan setelah tindak lanjut.',
      ],
      disclaimer: NON_CLINICAL_DISCLAIMER,
      aiAnalysis,
      dssRecommendation,
    };
  }

  // 2. Counselor Professional Pathway Rule
  const counselorTriggers: string[] = [];
  if (input.companionPreference === 'ingin_konselor') {
    counselorTriggers.push('Memilih keinginan untuk terhubung dengan konselor profesional');
  }
  if (
    input.emotionalState === 'tertekan_berat' &&
    input.activityDifficulty === 'sangat_terganggu'
  ) {
    counselorTriggers.push(
      'Kombinasi tekanan emosional terasa sangat berat dan aktivitas sehari-hari sangat terganggu',
    );
  }
  if (
    input.safetyStatus === 'kurang_aman' &&
    input.sleepDifficulty === 'sering_sulit_tidur' &&
    input.hasTrustedSupport === 'tidak_ada'
  ) {
    counselorTriggers.push(
      'Rasa aman kurang stabil disertai sering sulit tidur dan belum memiliki pendamping terdekat',
    );
  }
  if (needsHealthOrProtection && input.activityDifficulty === 'sangat_terganggu') {
    counselorTriggers.push(
      'Memerlukan akses kesehatan/perlindungan mendesak dengan aktivitas harian sangat terganggu',
    );
  }

  if (counselorTriggers.length > 0) {
    matchedRules.push({
      code: 'RULE_COUNSELOR_PROFESSIONAL_NEED',
      label: 'Peninjauan & Penetapan Rencana Konselor Profesional',
      triggeredBy: counselorTriggers,
      basisInEssay:
        'Protokol Layanan Lanjutan: Kombinasi beban emosional, gangguan fungsi harian, atau pilihan konseling profesional disajikan sebagai alternatif DSS bagi konselor untuk meninjau hasil analisis dan menetapkan rencana.',
    });

    const highRiskSignal =
      input.emotionalState === 'tertekan_berat' &&
      input.activityDifficulty === 'sangat_terganggu' &&
      input.sleepDifficulty === 'sering_sulit_tidur' &&
      input.hasTrustedSupport === 'tidak_ada';

    const highRiskReasons = highRiskSignal
      ? ['Kombinasi tertekan berat, aktivitas sangat terganggu, sering sulit tidur, dan tanpa dukungan terdekat']
      : [];

    const aiAnalysis: AiPatternAnalysis = {
      isDraft: true,
      summary: `Pola kebutuhan menunjukkan beban multidimensi (${counselorTriggers.join('; ')}) sehingga analisis diarahkan untuk peninjauan konselor profesional.`,
      needIndications: humanFactors,
      highRiskSignal,
      highRiskReasons,
      domainSnapshot,
      disclaimer: AI_DRAFT_DISCLAIMER,
    };

    const dssRecommendation = buildDssRecommendation(
      'konselor',
      input.primaryNeed,
      highRiskReasons,
      humanFactors,
    );

    const recommendedCategories = deriveRecommendedCategories(input, 'konselor');
    const shouldCreateRequest = input.sendRequestToQueue ?? true;

    return {
      track: 'konselor',
      ruleCode: 'RULE_COUNSELOR_PROFESSIONAL_NEED',
      summaryTitle: 'Rekomendasi: Dihubungkan dengan Konselor Profesional',
      summaryDescription:
        'Berdasarkan kombinasi jawaban Anda mengenai kondisi keseharian, dukungan sosial, atau keinginan konsultasi, DSS menyarankan peninjauan Konselor Profesional untuk penetapan rencana konseling.',
      reasoningSummary: `Analisis pola menemukan: ${counselorTriggers.join('; ')}. Rekomendasi DSS bersifat alternatif pendukung keputusan bagi konselor untuk menyusun rencana dan memantau asesmen berkala.`,
      needBadgeLabel: 'Layanan & Peninjauan Konselor Profesional',
      shouldCreateRequest,
      initialStatus: shouldCreateRequest ? 'baru' : null,
      isImmediateHelp: false,
      authorityNote:
        'Konselor profesional meninjau hasil analisis dan menetapkan rencana konseling, mempertahankan atau menyesuaikannya melalui pemantauan berkala, serta menentukan rujukan bila diperlukan.',
      needsProfessionalValidationNote: PROTOTYPE_VALIDATION_NOTE,
      matchedRules,
      recommendedCategories,
      nextSteps: [
        shouldCreateRequest
          ? 'Permintaan dan hasil analisis awal Anda masuk ke dashboard Konselor Profesional untuk ditinjau.'
          : 'Anda memilih belum mengirim permintaan ke antrean; Anda tetap dapat menghubungi layanan konseling kapan saja.',
        'Simpan Kode Pemantauan & PIN agar Anda dapat mengisi asesmen lanjutan berkala melalui tautan platform daring.',
        'Jika sewaktu-waktu rasa aman menurun atau muncul krisis mendesak, segera gunakan jalur Bantuan Segera.',
      ],
      disclaimer: NON_CLINICAL_DISCLAIMER,
      aiAnalysis,
      dssRecommendation,
    };
  }

  // 3. Kader / Community Companion Pathway Rule
  const kaderTriggers: string[] = [];
  if (input.companionPreference === 'ingin_berbicara_kader') {
    kaderTriggers.push('Memilih ingin berbicara dan didampingi oleh kader komunitas');
  }
  if (
    input.activityDifficulty === 'cukup_terganggu' ||
    input.activityDifficulty === 'sangat_terganggu'
  ) {
    kaderTriggers.push('Aktivitas harian terasa cukup/sangat terganggu');
  }
  if (input.sleepDifficulty === 'sering_sulit_tidur') {
    kaderTriggers.push('Sering mengalami kesulitan tidur');
  }
  if (input.emotionalState === 'tertekan_berat') {
    kaderTriggers.push('Merasakan tekanan emosional yang berat');
  }
  if (input.hasTrustedSupport === 'tidak_ada') {
    kaderTriggers.push('Belum memiliki dukungan keluarga atau orang tepercaya di sekitar');
  }
  if (input.safetyStatus === 'kurang_aman') {
    kaderTriggers.push('Melaporkan rasa aman masih kurang stabil');
  }
  if (realPracticalNeeds.length > 0) {
    kaderTriggers.push(`Membutuhkan penghubung kebutuhan praktis (${realPracticalNeeds.join(', ')})`);
  }

  if (kaderTriggers.length > 0) {
    matchedRules.push({
      code: 'RULE_KADER_COMMUNITY_COMPANION',
      label: 'Pendampingan Awal Komunitas & Pemantauan Berkala',
      triggeredBy: kaderTriggers,
      basisInEssay:
        'Protokol Pendampingan Komunitas: Kader memberikan dukungan psikososial dasar, membantu kebutuhan praktis, serta berkoordinasi dengan konselor melalui supervisi dan pemantauan asesmen lanjutan.',
    });

    const aiAnalysis: AiPatternAnalysis = {
      isDraft: true,
      summary: `Pola kebutuhan menunjukkan hambatan aktivitas/tidur atau kebutuhan dukungan sosial (${kaderTriggers.join('; ')}) tanpa indikasi bahaya akut.`,
      needIndications: humanFactors,
      highRiskSignal: false,
      highRiskReasons: [],
      domainSnapshot,
      disclaimer: AI_DRAFT_DISCLAIMER,
    };

    const dssRecommendation = buildDssRecommendation(
      'kader',
      input.primaryNeed,
      [],
      humanFactors,
    );

    const recommendedCategories = deriveRecommendedCategories(input, 'kader');
    const defaultOptIn = input.companionPreference === 'ingin_berbicara_kader';
    const shouldCreateRequest = input.sendRequestToQueue ?? defaultOptIn;

    return {
      track: 'kader',
      ruleCode: 'RULE_KADER_COMMUNITY_COMPANION',
      summaryTitle: 'Rekomendasi: Pendampingan Awal oleh Kader Komunitas',
      summaryDescription:
        input.companionPreference === 'cukup_informasi'
          ? 'Meskipun Anda memilih informasi mandiri, jawaban Anda menunjukkan adanya gangguan tidur/aktivitas, keterbatasan dukungan sekitar, atau kebutuhan praktis sehingga pendampingan komunitas disarankan.'
          : 'Berdasarkan jawaban Anda, sistem merekomendasikan pendampingan awal bersama Kader Pendamping Komunitas disertai jadwal pemantauan berkala.',
      reasoningSummary: `Rekomendasi DSS disusun dari pola jawaban: ${kaderTriggers.join('; ')}.`,
      needBadgeLabel: 'Pendampingan awal & dukungan komunitas bersama Kader',
      shouldCreateRequest,
      initialStatus: shouldCreateRequest ? 'baru' : null,
      isImmediateHelp: false,
      authorityNote:
        'Kader pendamping memberikan dukungan psikososial dasar (Psychological First Aid) dan penghubung komunitas. Kader bukan terapis; supervisi dan penyesuaian rencana konseling tetap diawasi oleh konselor.',
      needsProfessionalValidationNote: PROTOTYPE_VALIDATION_NOTE,
      matchedRules,
      recommendedCategories,
      nextSteps: [
        shouldCreateRequest
          ? 'Permintaan pendampingan Anda tercatat dengan status "Baru" pada dashboard Kader Pendamping.'
          : 'Anda tetap dapat membaca materi edukasi terlebih dahulu, atau menekan tombol "Hubungi Kader Pendamping" kapan pun siap.',
        'Simpan Kode Pemantauan & PIN untuk mengisi asesmen lanjutan berkala sehingga perubahan kondisi dapat dibandingkan antarwaktu.',
        'Kader dapat berkoordinasi dengan konselor melalui supervisi bila keluhan berlanjut.',
      ],
      disclaimer: NON_CLINICAL_DISCLAIMER,
      aiAnalysis,
      dssRecommendation,
    };
  }

  // 4. General Information & Self-Care Education Rule
  matchedRules.push({
    code: 'RULE_SELF_EDUCATION_AND_PFA_INFO',
    label: 'Informasi Psikososial Mandiri & Pemantauan Berkala',
    triggeredBy: humanFactors,
    basisInEssay:
      'Protokol Informasi Mandiri: Kondisi harian yang relatif stabil diarahkan ke materi edukasi terverifikasi, CARE Assistant, serta pemantauan berkala opsional bila kondisi berubah.',
  });

  const aiAnalysis: AiPatternAnalysis = {
    isDraft: true,
    summary: 'Pola jawaban menunjukkan seluruh domain rasa aman, emosional, tidur, dan aktivitas harian relatif stabil saat pengisian ini.',
    needIndications: humanFactors,
    highRiskSignal: false,
    highRiskReasons: [],
    domainSnapshot,
    disclaimer: AI_DRAFT_DISCLAIMER,
  };

  const dssRecommendation = buildDssRecommendation(
    'edukasi',
    input.primaryNeed,
    [],
    humanFactors,
  );

  const recommendedCategories = deriveRecommendedCategories(input, 'edukasi');
  const shouldCreateRequest = input.sendRequestToQueue ?? false;

  return {
    track: 'edukasi',
    ruleCode: 'RULE_SELF_EDUCATION_AND_PFA_INFO',
    summaryTitle: 'Rekomendasi: Informasi & Edukasi Psikososial Mandiri',
    summaryDescription:
      'Berdasarkan jawaban Anda, kondisi rasa aman, aktivitas harian, serta dukungan sekitar relatif terjaga saat ini. Anda diarahkan ke panduan perawatan diri dan pemantauan opsional.',
    reasoningSummary: `Analisis pola membaca bahwa aktivitas Anda relatif stabil (${humanFactors.join('; ')}). Materi edukasi dan CARE Assistant dapat membantu Anda menjaga ketenangan serta mendukung orang sekitar.`,
    needBadgeLabel: 'Informasi & edukasi pemulihan mandiri',
    shouldCreateRequest,
    initialStatus: shouldCreateRequest ? 'baru' : null,
    isImmediateHelp: false,
    authorityNote:
      'Jalur ini bersifat informasional mandiri. Apabila pada minggu mendatang kondisi berubah, Anda dapat mengisi asesmen lanjutan memakai Kode Pemantauan Anda atau meminta pendampingan manusia.',
    needsProfessionalValidationNote: PROTOTYPE_VALIDATION_NOTE,
    matchedRules,
    recommendedCategories,
    nextSteps: [
      'Pelajari materi edukasi terkurasi yang disesuaikan dengan kebutuhan yang Anda pilih.',
      'Simpan Kode Pemantauan & PIN untuk mengisi asesmen ulang secara berkala jika ingin memantau perkembangan Anda.',
      'Jika suatu saat membutuhkan pendamping, gunakan tombol "Saya Membutuhkan Pendamping".',
    ],
    disclaimer: NON_CLINICAL_DISCLAIMER,
    aiAnalysis,
    dssRecommendation,
  };
}

function classifyDirection(firstScore: number, previousScore: number, latestScore: number): DomainTrendDirection {
  const diffFromPrev = latestScore - previousScore;
  const diffFromFirst = latestScore - firstScore;
  if (diffFromPrev < 0 || diffFromFirst < 0) {
    return 'perlu_perhatian';
  }
  if (diffFromPrev > 0 || diffFromFirst > 0) {
    return 'membaik';
  }
  return 'stabil';
}

/**
 * Longitudinal wave comparison analyzer (konsep esai.docx Paragraf 14, 24-26 & Lampiran 1).
 * Compares repeated assessments across time without overwriting earlier records and flags
 * high-risk indications or domains needing counselor plan review.
 */
export function analyzeLongitudinalWaves(
  waves: ScreeningSession[],
  activePlan?: CounselingPlan | null,
): LongitudinalComparison {
  if (waves.length === 0) {
    return {
      clientCode: '-',
      totalWaves: 0,
      latestWaveNumber: 0,
      overallNarrative: 'Belum ada data asesmen tersimpan untuk dibandingkan.',
      highRiskSignal: false,
      highRiskReasons: [],
      suggestPlanReview: false,
      planReviewReasons: [],
      domainComparisons: [],
      timelineSeries: [],
    };
  }

  const ordered = [...waves].sort((a, b) => a.waveNumber - b.waveNumber || a.createdAt.localeCompare(b.createdAt));
  const first = ordered[0];
  const latest = ordered[ordered.length - 1];
  const previous = ordered.length >= 2 ? ordered[ordered.length - 2] : ordered[0];

  const firstSafety = safetyLevelMeta(first.safetyStatus);
  const prevSafety = safetyLevelMeta(previous.safetyStatus);
  const latestSafety = safetyLevelMeta(latest.safetyStatus);

  const firstEmotion = emotionLevelMeta(first.emotionalState);
  const prevEmotion = emotionLevelMeta(previous.emotionalState);
  const latestEmotion = emotionLevelMeta(latest.emotionalState);

  const firstSleep = sleepLevelMeta(first.sleepDifficulty);
  const prevSleep = sleepLevelMeta(previous.sleepDifficulty);
  const latestSleep = sleepLevelMeta(latest.sleepDifficulty);

  const firstActivity = activityLevelMeta(first.activityDifficulty);
  const prevActivity = activityLevelMeta(previous.activityDifficulty);
  const latestActivity = activityLevelMeta(latest.activityDifficulty);

  const domainComparisons: DomainComparisonItem[] = [
    {
      domain: 'safetyStatus',
      domainLabel: 'Rasa Aman',
      firstValueLabel: firstSafety.label,
      previousValueLabel: prevSafety.label,
      latestValueLabel: latestSafety.label,
      firstScore: firstSafety.score,
      previousScore: prevSafety.score,
      latestScore: latestSafety.score,
      maxScore: latestSafety.maxScore,
      direction: classifyDirection(firstSafety.score, prevSafety.score, latestSafety.score),
    },
    {
      domain: 'emotionalState',
      domainLabel: 'Kondisi Emosional',
      firstValueLabel: firstEmotion.label,
      previousValueLabel: prevEmotion.label,
      latestValueLabel: latestEmotion.label,
      firstScore: firstEmotion.score,
      previousScore: prevEmotion.score,
      latestScore: latestEmotion.score,
      maxScore: latestEmotion.maxScore,
      direction: classifyDirection(firstEmotion.score, prevEmotion.score, latestEmotion.score),
    },
    {
      domain: 'sleepDifficulty',
      domainLabel: 'Kualitas Tidur',
      firstValueLabel: firstSleep.label,
      previousValueLabel: prevSleep.label,
      latestValueLabel: latestSleep.label,
      firstScore: firstSleep.score,
      previousScore: prevSleep.score,
      latestScore: latestSleep.score,
      maxScore: latestSleep.maxScore,
      direction: classifyDirection(firstSleep.score, prevSleep.score, latestSleep.score),
    },
    {
      domain: 'activityDifficulty',
      domainLabel: 'Aktivitas Harian',
      firstValueLabel: firstActivity.label,
      previousValueLabel: prevActivity.label,
      latestValueLabel: latestActivity.label,
      firstScore: firstActivity.score,
      previousScore: prevActivity.score,
      latestScore: latestActivity.score,
      maxScore: latestActivity.maxScore,
      direction: classifyDirection(firstActivity.score, prevActivity.score, latestActivity.score),
    },
  ];

  // High-risk check on the latest wave & trajectory (Lampiran 1: Apakah terdapat indikasi risiko tinggi?)
  const highRiskReasons: string[] = [];
  if (latest.safetyStatus === 'bahaya_langsung') {
    highRiskReasons.push('Gelombang terbaru melaporkan rasa tidak aman / bahaya langsung.');
  }
  if (latest.companionPreference === 'butuh_bantuan_segera') {
    highRiskReasons.push('Konseli memilih membutuhkan bantuan segera pada gelombang terbaru.');
  }
  if (
    latest.emotionalState === 'tertekan_berat' &&
    latest.activityDifficulty === 'sangat_terganggu' &&
    latest.hasTrustedSupport === 'tidak_ada'
  ) {
    highRiskReasons.push(
      'Kombinasi tekanan emosional sangat berat, aktivitas harian sangat terganggu, dan belum ada dukungan terdekat.',
    );
  }
  if (ordered.length >= 2 && latestSafety.score < prevSafety.score && latest.safetyStatus !== 'aman') {
    highRiskReasons.push('Terjadi penurunan rasa aman dibandingkan asesmen sebelumnya.');
  }

  const highRiskSignal = highRiskReasons.length > 0;

  // Plan review suggestion check (Lampiran 1: Apakah rencana perlu disesuaikan?)
  const planReviewReasons: string[] = [];
  for (const item of domainComparisons) {
    if (item.direction === 'perlu_perhatian') {
      planReviewReasons.push(
        `Domain ${item.domainLabel} mengalami penurunan kenyamanan dibanding pengisian sebelumnya (${item.previousValueLabel} → ${item.latestValueLabel}).`,
      );
    }
  }
  if (
    ordered.length >= 2 &&
    latest.emotionalState === 'tertekan_berat' &&
    previous.emotionalState === 'tertekan_berat'
  ) {
    planReviewReasons.push(
      'Kondisi tertekan berat menetap dalam 2 gelombang asesmen berturut-turut (pola not-on-track).',
    );
  }
  if (
    ordered.length >= 2 &&
    latest.sleepDifficulty === 'sering_sulit_tidur' &&
    previous.sleepDifficulty === 'sering_sulit_tidur'
  ) {
    planReviewReasons.push('Kesulitan tidur berat masih bertahan tanpa perubahan sejak asesmen sebelumnya.');
  }
  if (!activePlan) {
    planReviewReasons.push('Konselor belum menetapkan rencana konseling formal untuk kasus ini.');
  }

  const suggestPlanReview = highRiskSignal || planReviewReasons.length > 0;

  const timelineSeries: LongitudinalTimelinePoint[] = ordered.map((w) => ({
    waveNumber: w.waveNumber,
    waveLabel: `G${w.waveNumber} (${w.assessmentType === 'awal' ? 'Awal' : 'Lanjutan'})`,
    assessmentType: w.assessmentType,
    createdAt: w.createdAt,
    rasaAman: safetyLevelMeta(w.safetyStatus).score,
    kondisiEmosi: emotionLevelMeta(w.emotionalState).score,
    kualitasTidur: sleepLevelMeta(w.sleepDifficulty).score,
    fungsiAktivitas: activityLevelMeta(w.activityDifficulty).score,
    highRiskSignal:
      w.safetyStatus === 'bahaya_langsung' ||
      w.companionPreference === 'butuh_bantuan_segera' ||
      Boolean(w.aiAnalysis?.highRiskSignal),
  }));

  const improvedDomains = domainComparisons.filter((d) => d.direction === 'membaik').map((d) => d.domainLabel);
  const concernDomains = domainComparisons.filter((d) => d.direction === 'perlu_perhatian').map((d) => d.domainLabel);

  let overallNarrative: string;
  if (ordered.length === 1) {
    overallNarrative =
      'Baru tersedia 1 titik data (Skrining Awal). Isi asesmen lanjutan secara berkala agar sistem dapat membandingkan tren perkembangan antarwaktu.';
  } else if (highRiskSignal) {
    overallNarrative = `Dari ${ordered.length} gelombang asesmen, terdeteksi sinyal risiko tinggi yang memerlukan peninjauan langsung konselor/petugas berwenang sebelum melanjutkan pendampingan rutin.`;
  } else if (concernDomains.length > 0) {
    overallNarrative = `Perbandingan ${ordered.length} gelombang menunjukkan perlunya peninjauan konselor pada domain: ${concernDomains.join(', ')}. Catatan angka hanya menjadi bahan pertimbangan evaluasi, bukan kesimpulan klinis.`;
  } else if (improvedDomains.length > 0) {
    overallNarrative = `Berdasarkan perbandingan laporan diri di ${ordered.length} gelombang, terdapat kecenderungan lebih stabil pada domain: ${improvedDomains.join(', ')}. Konselor tetap meninjau konteks konseli sebelum mempertahankan atau menyesuaikan rencana.`;
  } else {
    overallNarrative = `Laporan diri di ${ordered.length} gelombang cenderung konsisten di seluruh domain. Konselor dapat mengevaluasi apakah rencana berjalan perlu dipertahankan atau dimodifikasi.`;
  }

  return {
    clientCode: latest.clientCode || latest.anonymousCode,
    totalWaves: ordered.length,
    latestWaveNumber: latest.waveNumber,
    overallNarrative,
    highRiskSignal,
    highRiskReasons,
    suggestPlanReview,
    planReviewReasons,
    domainComparisons,
    timelineSeries,
  };
}
