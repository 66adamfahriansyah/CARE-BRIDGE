import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { evaluateScreeningDecision } from '../../shared/decisionEngine.js';
import { withTransaction } from './database.js';
import { hashMonitoringPin } from '../services/longitudinalService.js';

function daysAhead(days: number): string {
  const date = new Date(Date.now() + days * 86400_000);
  return date.toISOString();
}

export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(`carebridge-demo:${password}`).digest('hex');
}

function daysAgo(days: number, hoursOffset = 0): string {
  const date = new Date(Date.now() - days * 86400_000 - hoursOffset * 3600_000);
  return date.toISOString();
}

function monthsAgoDate(monthsAgo: number, day = 12): string {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  d.setDate(day);
  d.setHours(10, 0, 0, 0);
  return d.toISOString();
}

export function seedDatabaseIfEmpty(db: DatabaseSync): void {
  const existingUsers = db.prepare('SELECT COUNT(*) as total FROM users').get() as {
    total: number;
  };
  if (existingUsers.total > 0) {
    return;
  }
  seedFreshDemoData(db);
}

export function resetDemoData(db: DatabaseSync): void {
  withTransaction(db, () => {
    db.exec(`
      DELETE FROM chat_messages;
      DELETE FROM chat_sessions;
      DELETE FROM audit_events;
      DELETE FROM assessment_reminders;
      DELETE FROM plan_decision_records;
      DELETE FROM counseling_plans;
      DELETE FROM referral_records;
      DELETE FROM supervision_requests;
      DELETE FROM follow_up_records;
      DELETE FROM support_requests;
      DELETE FROM screening_sessions;
      DELETE FROM consent_records;
      DELETE FROM education_articles;
      DELETE FROM knowledge_documents;
      DELETE FROM revoked_sessions;
      DELETE FROM sessions;
      DELETE FROM users;
    `);
    seedFreshDemoData(db);
  });
}

function seedFreshDemoData(db: DatabaseSync): void {
  const insertUser = db.prepare(`
    INSERT INTO users (id, username, password_hash, name, role, title, location_post, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertUser.run(
    'usr-kader-01',
    'kader.jatim',
    hashPassword('kader123'),
    'Rizky Pratama',
    'kader',
    'Kader Pendamping Komunitas',
    'Puskesmas Ketabang Surabaya (Kios Layanan Primer)',
    daysAgo(90),
  );
  insertUser.run(
    'usr-kader-02',
    'kader.malang',
    hashPassword('kader123'),
    'Dewi Kartika',
    'kader',
    'Kader Pendamping Lapangan',
    'Posko Layanan Komunitas Malang Raya',
    daysAgo(85),
  );
  insertUser.run(
    'usr-konselor-01',
    'konselor.ratna',
    hashPassword('konselor123'),
    'Dr. Ratna Dewi, M.Psi.',
    'konselor',
    'Konselor Profesional',
    'Koordinator Klinis & Supervisi — Jawa Timur',
    daysAgo(120),
  );

  // Consent & longitudinal screening records for seeded requests (demo PIN: 123456)
  const demoPinHash = hashMonitoringPin('123456');
  const insertConsent = db.prepare(`
    INSERT INTO consent_records (id, session_id, understood_confidentiality, agreed_to_proceed, agreed_follow_up_contact, consent_timestamp)
    VALUES (?, ?, 1, 1, ?, ?)
  `);
  const insertScreeningFull = db.prepare(`
    INSERT INTO screening_sessions (
      id, consent_id, anonymous_code, client_code, access_pin_hash, request_id,
      wave_number, assessment_type, age_range, location_post, safety_status, emotional_state,
      sleep_difficulty, primary_need, additional_notes, activity_difficulty, has_trusted_support,
      practical_needs_json, social_support_needed_json, service_choice, recommended_track,
      matched_rules_json, analysis_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedWave = (p: {
    id: string;
    consentId: string;
    anonymousCode: string;
    clientCode: string;
    requestId: string;
    waveNumber: number;
    assessmentType: 'awal' | 'lanjutan';
    ageRange: string;
    locationPost: string;
    safetyStatus: 'aman' | 'kurang_aman' | 'bahaya_langsung';
    emotionalState: 'tenang_terkendali' | 'cemas_sedih_ringan' | 'tertekan_berat';
    sleepDifficulty: 'tidak_ada' | 'kadang' | 'sering_sulit_tidur';
    activityDifficulty: 'tidak' | 'sedikit' | 'cukup_terganggu' | 'sangat_terganggu';
    primaryNeed: string;
    additionalNotes?: string;
    hasTrustedSupport: 'ya' | 'terbatas' | 'tidak_ada';
    practicalNeeds?: string[];
    socialSupportNeeded: string[];
    companionPreference:
      | 'cukup_informasi'
      | 'ingin_berbicara_kader'
      | 'ingin_konselor'
      | 'butuh_bantuan_segera';
    agreedFollowUpContact?: boolean;
    createdAt: string;
  }) => {
    const practicalNeeds = p.practicalNeeds ?? ['Tidak ada kebutuhan praktis mendesak'];
    const decision = evaluateScreeningDecision({
      understoodConfidentiality: true,
      agreedToProceed: true,
      isAnonymous: true,
      nickname: '',
      ageRange: p.ageRange,
      locationPost: p.locationPost,
      agreedFollowUpContact: p.agreedFollowUpContact ?? true,
      contactInfo: 'Layanan Demo',
      safetyStatus: p.safetyStatus,
      emotionalState: p.emotionalState,
      sleepDifficulty: p.sleepDifficulty,
      activityDifficulty: p.activityDifficulty,
      primaryNeed: p.primaryNeed,
      additionalNotes: p.additionalNotes ?? '',
      hasTrustedSupport: p.hasTrustedSupport,
      practicalNeeds,
      socialSupportNeeded: p.socialSupportNeeded,
      companionPreference: p.companionPreference,
    });

    insertConsent.run(
      p.consentId,
      p.id,
      p.agreedFollowUpContact === false ? 0 : 1,
      p.createdAt,
    );

    insertScreeningFull.run(
      p.id,
      p.consentId,
      p.anonymousCode,
      p.clientCode,
      demoPinHash,
      p.requestId,
      p.waveNumber,
      p.assessmentType,
      p.ageRange,
      p.locationPost,
      p.safetyStatus,
      p.emotionalState,
      p.sleepDifficulty,
      p.primaryNeed,
      p.additionalNotes ?? '',
      p.activityDifficulty,
      p.hasTrustedSupport,
      JSON.stringify(practicalNeeds),
      JSON.stringify(p.socialSupportNeeded),
      p.companionPreference,
      decision.track,
      JSON.stringify(decision.matchedRules),
      JSON.stringify({
        aiAnalysis: decision.aiAnalysis,
        dssRecommendation: decision.dssRecommendation,
      }),
      p.createdAt,
    );
  };

  const insertRequest = db.prepare(`
    INSERT INTO support_requests (
      id, screening_session_id, client_code, anonymous_code, display_name, age_range, location_post,
      contact_allowed, contact_info, primary_need, need_summary, activity_difficulty,
      social_support_info, service_track, status, source_type,
      assigned_kader_id, assigned_kader_name, assigned_counselor_id, assigned_counselor_name,
      counselor_follow_up_summary, supervision_guidance, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // 1. Pengguna #1042 (CB-1042) - Baru (kader)
  seedWave({
    id: 'scr-1042',
    consentId: 'cns-1042',
    anonymousCode: 'Pengguna #1042',
    clientCode: 'CB-1042',
    requestId: 'req-1042',
    waveNumber: 1,
    assessmentType: 'awal',
    ageRange: '26-40 tahun',
    locationPost: 'Posko Layanan Psikososial Surabaya (Dinsos Jatim)',
    safetyStatus: 'aman',
    emotionalState: 'cemas_sedih_ringan',
    sleepDifficulty: 'sering_sulit_tidur',
    activityDifficulty: 'cukup_terganggu',
    primaryNeed: 'Dukungan emosional',
    hasTrustedSupport: 'terbatas',
    socialSupportNeeded: ['Teman bicara yang menenangkan', 'Informasi pemulihan psikososial'],
    companionPreference: 'ingin_berbicara_kader',
    createdAt: daysAgo(0, 2),
  });
  insertRequest.run(
    'req-1042',
    'scr-1042',
    'CB-1042',
    'Pengguna #1042',
    'Anonim (#1042)',
    '26-40 tahun',
    'Posko Layanan Psikososial Surabaya (Dinsos Jatim)',
    1,
    'Meja Layanan Sektor B / WA Simulasi *042',
    'Dukungan emosional',
    'Merasa mudah terkejut dan cemas; ingin berbicara dengan pendamping komunitas.',
    'Cukup terganggu saat istirahat malam',
    'Dukungan keluarga terbatas karena keluarga tinggal berjauhan',
    'kader',
    'baru',
    'skrining',
    null,
    null,
    null,
    null,
    null,
    null,
    daysAgo(0, 2),
    daysAgo(0, 2),
  );

  // 2. Pengguna #1039 (CB-1039) - Longitudinal 2 Gelombang (Stabilisasi -> Pertahankan Rencana)
  seedWave({
    id: 'scr-1039',
    consentId: 'cns-1039',
    anonymousCode: 'Pengguna #1039',
    clientCode: 'CB-1039',
    requestId: 'req-1039',
    waveNumber: 1,
    assessmentType: 'awal',
    ageRange: '18-25 tahun',
    locationPost: 'Pusat Konseling Kampus & Remaja — Malang',
    safetyStatus: 'aman',
    emotionalState: 'cemas_sedih_ringan',
    sleepDifficulty: 'sering_sulit_tidur',
    activityDifficulty: 'cukup_terganggu',
    primaryNeed: 'Informasi & edukasi',
    additionalNotes: 'Sulit berkonsentrasi dan sering tegang saat malam hari.',
    hasTrustedSupport: 'ya',
    socialSupportNeeded: ['Panduan teknik relaksasi', 'Kegiatan kelompok warga'],
    companionPreference: 'ingin_berbicara_kader',
    createdAt: daysAgo(18, 2),
  });
  seedWave({
    id: 'scr-1039-w2',
    consentId: 'cns-1039-w2',
    anonymousCode: 'Pengguna #1039',
    clientCode: 'CB-1039',
    requestId: 'req-1039',
    waveNumber: 2,
    assessmentType: 'lanjutan',
    ageRange: '18-25 tahun',
    locationPost: 'Pusat Konseling Kampus & Remaja — Malang',
    safetyStatus: 'aman',
    emotionalState: 'tenang_terkendali',
    sleepDifficulty: 'kadang',
    activityDifficulty: 'sedikit',
    primaryNeed: 'Informasi & edukasi',
    additionalNotes: 'Latihan pernapasan 4-4-6 dan rutinitas tidur mulai membantu.',
    hasTrustedSupport: 'ya',
    socialSupportNeeded: ['Panduan teknik relaksasi'],
    companionPreference: 'ingin_berbicara_kader',
    createdAt: daysAgo(3, 1),
  });
  insertRequest.run(
    'req-1039',
    'scr-1039',
    'CB-1039',
    'Pengguna #1039',
    'Siti A. (Simulasi)',
    '18-25 tahun',
    'Pusat Konseling Kampus & Remaja — Malang',
    1,
    'WA Simulasi *039 / Tautan Daring',
    'Informasi & edukasi',
    'Membutuhkan panduan mengelola rasa tegang dan menjaga rutinitas istirahat serta studi.',
    'Sedikit terganggu (membaik dibanding gelombang awal)',
    'Ada orang tua dan teman terdekat yang mendukung',
    'kader',
    'dalam_proses',
    'skrining',
    'usr-kader-01',
    'Rizky Pratama',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'Perkembangan gelombang 2 lebih stabil; rencana pendampingan relaksasi dan komunitas tetap dipertahankan.',
    null,
    daysAgo(18, 2),
    daysAgo(0, 3),
  );

  // 3. Pengguna #1035 (CB-1035) - Perlu Supervisi (kader -> supervisi konselor)
  seedWave({
    id: 'scr-1035',
    consentId: 'cns-1035',
    anonymousCode: 'Pengguna #1035',
    clientCode: 'CB-1035',
    requestId: 'req-1035',
    waveNumber: 1,
    assessmentType: 'awal',
    ageRange: '41-60 tahun',
    locationPost: 'Posko Layanan Komunitas Sidoarjo',
    safetyStatus: 'kurang_aman',
    emotionalState: 'tertekan_berat',
    sleepDifficulty: 'sering_sulit_tidur',
    activityDifficulty: 'cukup_terganggu',
    primaryNeed: 'Pendampingan lanjutan',
    hasTrustedSupport: 'tidak_ada',
    socialSupportNeeded: ['Pendampingan rutin', 'Konsultasi profesional'],
    companionPreference: 'ingin_berbicara_kader',
    createdAt: daysAgo(1, 2),
  });
  insertRequest.run(
    'req-1035',
    'scr-1035',
    'CB-1035',
    'Pengguna #1035',
    'Anonim (#1035)',
    '41-60 tahun',
    'Posko Layanan Komunitas Sidoarjo',
    1,
    'Puskesmas & Posko Sidoarjo',
    'Pendampingan lanjutan',
    'Mengalami sulit tidur berkepanjangan dan kesulitan menjalani rutinitas harian.',
    'Cukup hingga sangat terganggu dalam beraktivitas',
    'Belum memiliki pendamping terdekat saat ini',
    'kader',
    'perlu_supervisi',
    'skrining',
    'usr-kader-01',
    'Rizky Pratama',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    null,
    null,
    daysAgo(1, 2),
    daysAgo(0, 6),
  );

  // 4. Pengguna #1044 (CB-1044) - Baru (permintaan cepat tanpa skrining)
  insertRequest.run(
    'req-1044',
    null,
    'CB-1044',
    'Pengguna #1044',
    'Anonim (#1044)',
    'Tidak disebutkan',
    'Posko Layanan Komunitas Malang Raya',
    1,
    'Meja Layanan Komunitas Sektor 2',
    'Butuh teman bicara segera',
    'Mengajukan permintaan pendampingan langsung tanpa skrining karena merasa kewalahan mengurus keluarga.',
    'Belum diisi (permintaan cepat)',
    'Menunggu asesmen awal oleh kader',
    'kader',
    'baru',
    'permintaan_cepat',
    null,
    null,
    null,
    null,
    null,
    null,
    daysAgo(0, 1),
    daysAgo(0, 1),
  );

  // 5. Pengguna #1041 (CB-1041) - Konseling Profesional Baru (menunggu Rencana Awal konselor)
  seedWave({
    id: 'scr-1041',
    consentId: 'cns-1041',
    anonymousCode: 'Pengguna #1041',
    clientCode: 'CB-1041',
    requestId: 'req-1041',
    waveNumber: 1,
    assessmentType: 'awal',
    ageRange: '26-40 tahun',
    locationPost: 'Lembaga Konseling Masyarakat Jawa Timur — Surabaya',
    safetyStatus: 'aman',
    emotionalState: 'tertekan_berat',
    sleepDifficulty: 'sering_sulit_tidur',
    activityDifficulty: 'sangat_terganggu',
    primaryNeed: 'Konseling profesional',
    additionalNotes: 'Membutuhkan sesi awal dengan konselor untuk memetakan beban pikiran dan rutinitas kerja.',
    hasTrustedSupport: 'terbatas',
    socialSupportNeeded: ['Sesi dengan konselor profesional'],
    companionPreference: 'ingin_konselor',
    createdAt: daysAgo(0, 2),
  });
  insertRequest.run(
    'req-1041',
    'scr-1041',
    'CB-1041',
    'Pengguna #1041',
    'Anonim (#1041)',
    '26-40 tahun',
    'Lembaga Konseling Masyarakat Jawa Timur — Surabaya',
    1,
    'Kontak Simulasi Lembaga Layanan *041',
    'Konseling profesional',
    'Meminta konsultasi langsung dengan konselor terkait beban emosional berat yang mengganggu aktivitas harian.',
    'Sangat terganggu',
    'Memiliki rekan namun ingin berbicara dengan profesional',
    'konselor',
    'baru',
    'skrining',
    null,
    null,
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'Menunggu peninjauan hasil analisis pola dan penetapan rencana konseling awal.',
    null,
    daysAgo(0, 2),
    daysAgo(0, 2),
  );

  // 6. Pengguna #1032 (CB-1032) - Menunggu Rujukan ke RSUD Dr. Soetomo Surabaya (konselor)
  seedWave({
    id: 'scr-1032',
    consentId: 'cns-1032',
    anonymousCode: 'Pengguna #1032',
    clientCode: 'CB-1032',
    requestId: 'req-1032',
    waveNumber: 1,
    assessmentType: 'awal',
    ageRange: '41-60 tahun',
    locationPost: 'Puskesmas Ketabang Surabaya (Kios Layanan Primer)',
    safetyStatus: 'kurang_aman',
    emotionalState: 'tertekan_berat',
    sleepDifficulty: 'sering_sulit_tidur',
    activityDifficulty: 'sangat_terganggu',
    primaryNeed: 'Pendampingan & rujukan fasilitas',
    hasTrustedSupport: 'terbatas',
    practicalNeeds: ['Akses layanan kesehatan fisik / perlindungan mendesak'],
    socialSupportNeeded: ['Konselor profesional', 'Rujukan layanan kesehatan'],
    companionPreference: 'ingin_konselor',
    createdAt: daysAgo(2, 4),
  });
  insertRequest.run(
    'req-1032',
    'scr-1032',
    'CB-1032',
    'Pengguna #1032',
    'Anonim (#1032)',
    '41-60 tahun',
    'Puskesmas Ketabang Surabaya (Kios Layanan Primer)',
    1,
    'Unit Koordinasi Kesehatan Puskesmas',
    'Pendampingan & rujukan fasilitas',
    'Membutuhkan layanan lanjutan terintegrasi di fasilitas kesehatan tingkat lanjut.',
    'Sangat terganggu',
    'Didampingi keponakan saat melapor',
    'konselor',
    'menunggu_rujukan',
    'skrining',
    'usr-kader-01',
    'Rizky Pratama',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'Sudah dilakukan asesmen konselor awal; disiapkan rujukan terkoordinasi ke Poli Psikologi RSUD Dr. Soetomo Surabaya.',
    'Kader mendampingi administrasi rujukan dan memantau kenyamanan konseli hingga serah terima.',
    daysAgo(2, 4),
    daysAgo(0, 5),
  );

  // 7-10. Completed cases across recent months so Recharts statistics & Riwayat match real DB data!
  const completedSeeds = [
    {
      id: 'req-1028',
      code: 'Pengguna #1028',
      name: 'Anonim (#1028)',
      age: '26-40 tahun',
      loc: 'Posko Layanan Komunitas Sidoarjo',
      need: 'Dukungan emosional',
      summary: 'Kecemasan ringan yang membaik setelah dua sesi pendampingan.',
      track: 'kader',
      date: monthsAgoDate(0, 6),
    },
    {
      id: 'req-1021',
      code: 'Pengguna #1021',
      name: 'Hendra M. (Simulasi)',
      age: '18-25 tahun',
      loc: 'Lembaga Konseling Masyarakat Jawa Timur — Surabaya',
      need: 'Dukungan sosial komunitas',
      summary: 'Berhasil terhubung dengan kelompok dukungan komunitas.',
      track: 'kader',
      date: monthsAgoDate(1, 14),
    },
    {
      id: 'req-1018',
      code: 'Pengguna #1018',
      name: 'Anonim (#1018)',
      age: '26-40 tahun',
      loc: 'Puskesmas & Layanan Komunitas Daerah Lainnya (Jawa Timur)',
      need: 'Konseling profesional',
      summary: 'Sesi konseling selesai dengan rencana perawatan diri berkelanjutan.',
      track: 'konselor',
      date: monthsAgoDate(2, 18),
    },
    {
      id: 'req-1012',
      code: 'Pengguna #1012',
      name: 'Anonim (#1012)',
      age: '41-60 tahun',
      loc: 'Posko Layanan Komunitas Jember & Lumajang',
      need: 'Dukungan keluarga',
      summary: 'Pendampingan keluarga selesai dengan dukungan sosial stabil.',
      track: 'kader',
      date: monthsAgoDate(3, 10),
    },
    {
      id: 'req-1007',
      code: 'Pengguna #1007',
      name: 'Anonim (#1007)',
      age: '18-25 tahun',
      loc: 'Posko Layanan Komunitas Sidoarjo',
      need: 'Informasi & edukasi',
      summary: 'Sesi psikoedukasi dan grounding selesai.',
      track: 'kader',
      date: monthsAgoDate(4, 20),
    },
    {
      id: 'req-1003',
      code: 'Pengguna #1003',
      name: 'Anonim (#1003)',
      age: '26-40 tahun',
      loc: 'Puskesmas Ketabang Surabaya (Kios Layanan Primer)',
      need: 'Pendampingan lanjutan',
      summary: 'Kasus awal prototipe selesai dengan dukungan komunitas.',
      track: 'konselor',
      date: monthsAgoDate(5, 8),
    },
  ];

  for (const item of completedSeeds) {
    insertRequest.run(
      item.id,
      null,
      item.code.replace('Pengguna #', 'CB-'),
      item.code,
      item.name,
      item.age,
      item.loc,
      0,
      null,
      item.need,
      item.summary,
      'Sedikit terganggu',
      'Memiliki dukungan keluarga/tetangga di sekitar',
      item.track,
      'selesai',
      'skrining',
      'usr-kader-01',
      'Rizky Pratama',
      item.track === 'konselor' ? 'usr-konselor-01' : null,
      item.track === 'konselor' ? 'Dr. Ratna Dewi, M.Psi.' : null,
      item.track === 'konselor' ? 'Tindak lanjut konseling selesai dengan stabil.' : null,
      'Tetap jaga rutinitas istirahat dan koneksi dengan kelompok komunitas.',
      item.date,
      item.date,
    );
  }

  // 11. Pengguna #1037 (CB-1037) - Longitudinal 2 Gelombang (Menunjukkan pola perlu penyesuaian rencana!)
  seedWave({
    id: 'scr-1037-w1',
    consentId: 'cns-1037-w1',
    anonymousCode: 'Pengguna #1037',
    clientCode: 'CB-1037',
    requestId: 'req-1037',
    waveNumber: 1,
    assessmentType: 'awal',
    ageRange: '26-40 tahun',
    locationPost: 'Puskesmas Ketabang Surabaya (Kios Layanan Primer)',
    safetyStatus: 'aman',
    emotionalState: 'cemas_sedih_ringan',
    sleepDifficulty: 'kadang',
    activityDifficulty: 'sedikit',
    primaryNeed: 'Konseling profesional',
    additionalNotes: 'Mulai merasa kewalahan menyeimbangkan pekerjaan dan peran merawat orang tua.',
    hasTrustedSupport: 'terbatas',
    socialSupportNeeded: ['Sesi dengan konselor profesional'],
    companionPreference: 'ingin_konselor',
    createdAt: daysAgo(21, 5),
  });
  seedWave({
    id: 'scr-1037-w2',
    consentId: 'cns-1037-w2',
    anonymousCode: 'Pengguna #1037',
    clientCode: 'CB-1037',
    requestId: 'req-1037',
    waveNumber: 2,
    assessmentType: 'lanjutan',
    ageRange: '26-40 tahun',
    locationPost: 'Puskesmas Ketabang Surabaya (Kios Layanan Primer)',
    safetyStatus: 'aman',
    emotionalState: 'tertekan_berat',
    sleepDifficulty: 'sering_sulit_tidur',
    activityDifficulty: 'cukup_terganggu',
    primaryNeed: 'Konseling profesional',
    additionalNotes: 'Sulit tidur makin sering dalam 2 minggu terakhir meskipun sudah mencoba panduan mandiri.',
    hasTrustedSupport: 'terbatas',
    socialSupportNeeded: ['Sesi dengan konselor profesional', 'Bantuan mendampingi keluarga / anak / lansia'],
    companionPreference: 'ingin_konselor',
    createdAt: daysAgo(1, 2),
  });
  insertRequest.run(
    'req-1037',
    'scr-1037-w1',
    'CB-1037',
    'Pengguna #1037',
    'Anonim (#1037)',
    '26-40 tahun',
    'Puskesmas Ketabang Surabaya (Kios Layanan Primer)',
    1,
    'WA Simulasi *037 / Tautan Daring',
    'Konseling profesional',
    'Asesmen lanjutan gelombang 2 menunjukkan tekanan emosional dan gangguan tidur meningkat dibanding awal.',
    'Cukup terganggu',
    'Memiliki anggota keluarga namun dukungan harian terbatas',
    'konselor',
    'dalam_proses',
    'skrining',
    'usr-kader-02',
    'Dewi Kartika',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'Sesi awal telah berjalan; asesmen gelombang 2 menandai perlunya peninjauan penyesuaian rencana.',
    null,
    daysAgo(21, 5),
    daysAgo(0, 7),
  );

  // 12. Pengguna #1045 (CB-1045) - Sinyal Risiko Tinggi pada Asesmen Lanjutan (Lampiran 1 High-Risk Branch)
  seedWave({
    id: 'scr-1045-w1',
    consentId: 'cns-1045-w1',
    anonymousCode: 'Pengguna #1045',
    clientCode: 'CB-1045',
    requestId: 'req-1045',
    waveNumber: 1,
    assessmentType: 'awal',
    ageRange: '18-25 tahun',
    locationPost: 'Lembaga Konseling Masyarakat Jawa Timur — Surabaya',
    safetyStatus: 'kurang_aman',
    emotionalState: 'cemas_sedih_ringan',
    sleepDifficulty: 'kadang',
    activityDifficulty: 'cukup_terganggu',
    primaryNeed: 'Konseling profesional',
    hasTrustedSupport: 'terbatas',
    socialSupportNeeded: ['Arahan ke layanan konseling atau kesehatan'],
    companionPreference: 'ingin_konselor',
    createdAt: daysAgo(10, 3),
  });
  seedWave({
    id: 'scr-1045-w2',
    consentId: 'cns-1045-w2',
    anonymousCode: 'Pengguna #1045',
    clientCode: 'CB-1045',
    requestId: 'req-1045',
    waveNumber: 2,
    assessmentType: 'lanjutan',
    ageRange: '18-25 tahun',
    locationPost: 'Lembaga Konseling Masyarakat Jawa Timur — Surabaya',
    safetyStatus: 'bahaya_langsung',
    emotionalState: 'tertekan_berat',
    sleepDifficulty: 'sering_sulit_tidur',
    activityDifficulty: 'sangat_terganggu',
    primaryNeed: 'Bantuan segera & keselamatan diri',
    additionalNotes: 'Merasa kondisi memburuk drastis dan membutuhkan kontak konselor/petugas segera.',
    hasTrustedSupport: 'tidak_ada',
    practicalNeeds: ['Akses layanan kesehatan fisik / perlindungan mendesak'],
    socialSupportNeeded: ['Arahan ke layanan konseling atau kesehatan'],
    companionPreference: 'butuh_bantuan_segera',
    createdAt: daysAgo(0, 1),
  });
  insertRequest.run(
    'req-1045',
    'scr-1045-w1',
    'CB-1045',
    'Pengguna #1045',
    'Anonim (#1045)',
    '18-25 tahun',
    'Lembaga Konseling Masyarakat Jawa Timur — Surabaya',
    1,
    'WA Simulasi *045 (Prioritas)',
    'Bantuan segera & keselamatan diri',
    'Asesmen lanjutan gelombang 2 memicu sinyal risiko tinggi — memerlukan tinjauan konselor segera.',
    'Sangat terganggu dalam beraktivitas',
    'Belum memiliki pendamping terdekat saat ini',
    'bantuan_segera',
    'baru',
    'skrining',
    null,
    null,
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    null,
    null,
    daysAgo(10, 3),
    daysAgo(0, 1),
  );

  // Longitudinal Counseling Plans, Decisions, & Reminders (Lampiran 1)
  const insertPlan = db.prepare(`
    INSERT INTO counseling_plans (
      id, request_id, client_code, plan_title, focus_areas_json, counselor_notes,
      frequency_days, next_assessment_due_at, plan_status, last_decision_type, last_dss_action,
      updated_by_name, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertDecision = db.prepare(`
    INSERT INTO plan_decision_records (
      id, request_id, assessment_session_id, counselor_id, counselor_name,
      dss_recommended_track, dss_action, decision_type, high_risk_reviewed,
      rationale, resulting_plan_summary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertReminder = db.prepare(`
    INSERT INTO assessment_reminders (
      id, request_id, client_code, due_date, channel_note, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  // Plan for CB-1039 (Maintained after Wave 2 stability)
  insertPlan.run(
    'plan-1039',
    'req-1039',
    'CB-1039',
    'Pendampingan Komunitas & Regulasi Tidur Bertahap',
    JSON.stringify(['Latihan pernapasan 4-4-6 malam hari', 'Dukungan kelompok sebaya kampus/komunitas']),
    'Gelombang 2 menunjukkan perbaikan kenyamanan tidur dan aktivitas; pertahankan rencana yang berjalan dan pantau ulang 14 hari.',
    14,
    daysAhead(11),
    'aktif',
    'maintain_plan',
    'accepted',
    'Dr. Ratna Dewi, M.Psi.',
    daysAgo(2, 4),
  );
  insertDecision.run(
    'dec-1039-1',
    'req-1039',
    'scr-1039',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'kader',
    'accepted',
    'initial_plan',
    0,
    'Meninjau hasil analisis pola awal: kendala tidur & cemas sesuai untuk pendampingan kader terstruktur.',
    'Ditetapkan Rencana Awal: Pendampingan komunitas & regulasi tidur (asesmen ulang 14 hari).',
    daysAgo(17, 2),
  );
  insertDecision.run(
    'dec-1039-2',
    'req-1039',
    'scr-1039-w2',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'kader',
    'accepted',
    'maintain_plan',
    0,
    'Hasil perbandingan Gelombang 1 vs Gelombang 2 menunjukkan tidur & aktivitas lebih stabil; tidak ada indikasi risiko tinggi.',
    'Rencana konseling yang sedang berjalan dipertahankan dengan pemantauan berkala berikutnya.',
    daysAgo(2, 4),
  );
  insertReminder.run(
    'rem-1039-w2',
    'req-1039',
    'CB-1039',
    daysAgo(4),
    'Tautan Platform Daring CARE BRIDGE (WA *039)',
    'selesai',
    daysAgo(17, 2),
  );
  insertReminder.run(
    'rem-1039-w3',
    'req-1039',
    'CB-1039',
    daysAhead(11),
    'Pengingat Otomatis Platform Daring — Asesmen Gelombang 3',
    'terjadwal',
    daysAgo(2, 4),
  );

  // Plan for CB-1037 (Initial plan set 20d ago; now Wave 2 worsening awaits counselor adjustment decision!)
  insertPlan.run(
    'plan-1037',
    'req-1037',
    'CB-1037',
    'Dukungan Konseling Pengelolaan Beban Pengasuh Keluarga',
    JSON.stringify(['Manajemen kelelahan pengasuh', 'Jadwal istirahat terstruktur']),
    'Rencana awal ditetapkan setelah Gelombang 1. Gelombang 2 baru saja masuk dengan penurunan skor kenyamanan tidur & emosi — perlu tinjauan penyesuaian rencana.',
    14,
    daysAhead(1),
    'aktif',
    'initial_plan',
    'accepted',
    'Dr. Ratna Dewi, M.Psi.',
    daysAgo(20, 4),
  );
  insertDecision.run(
    'dec-1037-1',
    'req-1037',
    'scr-1037-w1',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'konselor',
    'modified',
    'initial_plan',
    0,
    'Konselor menerima prioritas konseling namun memodifikasi fokus agar memasukkan dukungan pembagian peran pengasuhan keluarga.',
    'Rencana Awal Konseling Pengasuh Keluarga (pemantauan tiap 14 hari).',
    daysAgo(20, 4),
  );
  insertReminder.run(
    'rem-1037-w2',
    'req-1037',
    'CB-1037',
    daysAgo(2),
    'Tautan Platform Daring CARE BRIDGE (WA *037)',
    'selesai',
    daysAgo(20, 4),
  );
  insertReminder.run(
    'rem-1037-w3',
    'req-1037',
    'CB-1037',
    daysAhead(1),
    'Evaluasi penyesuaian rencana setelah Gelombang 2',
    'diingatkan',
    daysAgo(1, 2),
  );

  // Plan for CB-1032 (Referral plan)
  insertPlan.run(
    'plan-1032',
    'req-1032',
    'CB-1032',
    'Koordinasi Rujukan Layanan Psikologi Klinis RSUD Dr. Soetomo',
    JSON.stringify(['Stabilisasi awal sebelum serah terima', 'Koordinasi poli psikologi RSUD Dr. Soetomo']),
    'Konselor memutuskan rujukan ke RSUD Dr. Soetomo Surabaya setelah meninjau gangguan tidur berat berkepanjangan.',
    7,
    daysAhead(5),
    'rujukan',
    'referral',
    'accepted',
    'Dr. Ratna Dewi, M.Psi.',
    daysAgo(0, 5),
  );
  insertDecision.run(
    'dec-1032-1',
    'req-1032',
    'scr-1032',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'konselor',
    'accepted',
    'referral',
    1,
    'Meninjau keterbatasan kapasitas komunitas pada gejala berat yang menetap, ditetapkan rujukan terkoordinasi ke RSUD Dr. Soetomo.',
    'Rujukan ke RSUD Dr. Soetomo Surabaya dengan pemantauan pascarujukan 7 hari.',
    daysAgo(0, 5),
  );
  insertReminder.run(
    'rem-1041-w2',
    'req-1041',
    'CB-1041',
    daysAhead(14),
    'Jadwal pengisian asesmen lanjutan pertama via Platform Daring',
    'terjadwal',
    daysAgo(0, 2),
  );
  insertReminder.run(
    'rem-1045-urgent',
    'req-1045',
    'CB-1045',
    daysAhead(1),
    'Tindak lanjut sinyal risiko tinggi — segera hubungi konseli/wali',
    'diingatkan',
    daysAgo(0, 1),
  );

  // Follow-up records
  const insertFollowUp = db.prepare(`
    INSERT INTO follow_up_records (id, request_id, author_id, author_name, author_role, note, action_type, is_counselor_only, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertFollowUp.run(
    'fu-01',
    'req-1039',
    'usr-kader-01',
    'Rizky Pratama',
    'kader',
    'Permintaan diterima. Telah menyapa penyintas di Posko Blok C dan membagikan panduan teknik pernapasan 4-4-6.',
    'penerimaan',
    0,
    daysAgo(0, 4),
  );
  insertFollowUp.run(
    'fu-02',
    'req-1035',
    'usr-kader-01',
    'Rizky Pratama',
    'kader',
    'Penyintas tampak sangat kelelahan dan sulit tidur 5 hari berturut-turut. Meminta supervisi konselor untuk arahan pendampingan lanjutan.',
    'pengajuan_supervisi',
    0,
    daysAgo(0, 6),
  );
  insertFollowUp.run(
    'fu-03',
    'req-1032',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'konselor',
    'Catatan profesional: Dilakukan stabilisasi awal non-farmakologis dan disiapkan koordinasi rujukan ke RSUD Dr. Soetomo Surabaya.',
    'tindak_lanjut_konselor',
    1,
    daysAgo(0, 5),
  );

  // Supervision requests
  const insertSupervision = db.prepare(`
    INSERT INTO supervision_requests (
      id, request_id, anonymous_code, kader_id, kader_name, supervision_type, reason, kader_summary,
      status, counselor_id, counselor_name, counselor_guidance, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertSupervision.run(
    'sup-01',
    'req-1035',
    'Pengguna #1035',
    'usr-kader-01',
    'Rizky Pratama',
    'konsultasi_segera',
    'Kesulitan tidur berat dan belum memiliki pendamping keluarga di posko.',
    'Sudah dilakukan pendampingan awal dan grounding ringan, namun penyintas masih sering terjaga malam dan terpisah dari kerabat.',
    'menunggu',
    null,
    null,
    null,
    daysAgo(0, 6),
    daysAgo(0, 6),
  );

  insertSupervision.run(
    'sup-02',
    'req-1039',
    'Pengguna #1039',
    'usr-kader-01',
    'Rizky Pratama',
    'terjadwal',
    'Meminta arahan materi ramah anak untuk membantu adiknya.',
    'Penyintas menanyakan cara menjelaskan situasi hujan deras pada adik usia 8 tahun tanpa memicu panik.',
    'arahan_dikirim',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'Gunakan aktivitas menggambar atau bercerita yang menenangkan, jaga rutinitas waktu tidur, dan hindari paparan berita bencana berulang di depan anak.',
    daysAgo(0, 8),
    daysAgo(0, 3),
  );

  // Referral records
  const insertReferral = db.prepare(`
    INSERT INTO referral_records (
      id, request_id, anonymous_code, counselor_id, counselor_name,
      destination_facility, referral_type, summary_note, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertReferral.run(
    'ref-01',
    'req-1032',
    'Pengguna #1032',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'RSUD Dr. Soetomo Surabaya',
    'Layanan Psikologi Klinis & Kesehatan Terpadu',
    'Rujukan terkoordinasi untuk evaluasi psikologis lanjutan dan pemeriksaan keluhan tidur.',
    'dikonfirmasi',
    daysAgo(0, 5),
    daysAgo(0, 4),
  );

  insertReferral.run(
    'ref-02',
    'req-1018',
    'Pengguna #1018',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'Puskesmas Ketabang — Surabaya (Jawa Timur)',
    'Konseling Komunitas & Kesehatan Dasar',
    'Tindak lanjut di puskesmas terdekat agar pendampingan tetap berlanjut.',
    'selesai',
    monthsAgoDate(2, 16),
    monthsAgoDate(2, 18),
  );

  // Education Articles covering ALL 7 required categories!
  const insertArticle = db.prepare(`
    INSERT INTO education_articles (
      id, slug, title, summary, content, category, reference_source,
      status, author_name, read_time_minutes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const articles = [
    {
      id: 'art-01',
      slug: 'mengenali-respons-stres-setelah-bencana',
      title: 'Mengenali Respons Stres yang Wajar Setelah Bencana',
      summary:
        'Reaksi emosional dan fisik seperti sulit tidur, mudah terkejut, atau sedih adalah respons alami tubuh menghadapi peristiwa berat.',
      content: `Setelah mengalami bencana seperti banjir, gempa bumi, atau kehilangan tempat tinggal, banyak penyintas merasakan perubahan pada perasaan, pikiran, dan tubuh. Penting untuk memahami bahwa respons ini adalah reaksi wajar manusia terhadap situasi yang tidak biasa, bukan tanda kelemahan pribadi.

Beberapa respons yang sering muncul meliputi:
1. Respons emosional: mudah cemas, sedih mendalam, merasa hampa, atau mudah tersinggung.
2. Respons fisik: sulit tidur, jantung berdebar saat mendengar suara keras, otot tegang, atau nafsu makan menurun.
3. Respons pikiran: sulit berkonsentrasi atau terus teringat momen kejadian.

Pada sebagian besar orang, reaksi ini perlahan mereda seiring rasa aman kembali terbangun dan adanya dukungan orang sekitar. Yang terpenting adalah tidak menghakimi diri sendiri dan memberi waktu bagi tubuh untuk beristirahat.

Catatan penting: Informasi ini bersifat edukasi umum dan tidak menggantikan konsultasi tenaga kesehatan jiwa profesional apabila keluhan terus memberat atau mengganggu aktivitas sehari-hari.`,
      category: 'Mengenali respons stres setelah bencana',
      referenceSource:
        'WHO (Psychological First Aid: Guide for Field Workers) & Kemenkes RI (Pedoman Dukungan Kesehatan Jiwa dan Psikososial)',
      status: 'published',
      readTime: 4,
      days: 15,
    },
    {
      id: 'art-02',
      slug: 'teknik-sederhana-menenangkan-diri-grounding',
      title: 'Teknik Pernapasan dan Grounding 5-4-3-2-1 untuk Menenangkan Diri',
      summary:
        'Langkah praktis 3 menit yang dapat dilakukan kapan saja di posko maupun rumah saat rasa cemas tiba-tiba muncul.',
      content: `Saat rasa takut atau panik muncul secara tiba-tiba, pikiran kita sering terasa melompat ke kejadian masa lalu atau kekhawatiran masa depan. Teknik grounding membantu membawa kesadaran kita kembali ke saat ini dengan aman.

Langkah Pernapasan Tenang (4-4-6):
1. Duduk atau berdiri dengan posisi nyaman, letakkan satu tangan di dada atau perut.
2. Tarik napas perlahan melalui hidung selama 4 hitungan.
3. Tahan napas dengan lembut selama 4 hitungan.
4. Hembuskan napas perlahan melalui mulut selama 6 hitungan. Ulangi 4 hingga 6 kali.

Langkah Grounding 5-4-3-2-1:
- Sebutkan dalam hati 5 benda yang dapat Anda lihat di sekitar Anda.
- Sentuh 4 tekstur benda yang berbeda (misalnya baju, kursi, alas duduk).
- Dengarkan 3 suara lembut di sekitar Anda.
- Rasakan 2 aroma yang ada di dekat Anda (atau tarik napas udara segar).
- Ucapkan 1 kalimat penguat untuk diri sendiri, misalnya: "Saat ini saya berada di tempat yang aman."

Lakukan perlahan tanpa memaksa diri. Jika merasa pusing, hentikan sejenak dan bernapaslah secara normal.`,
      category: 'Teknik sederhana untuk menenangkan diri',
      referenceSource:
        'WHO — Doing What Matters in Times of Stress: An Illustrated Guide (Panduan Manajemen Stres Berbasis Komunitas)',
      status: 'published',
      readTime: 3,
      days: 14,
    },
    {
      id: 'art-03',
      slug: 'mendukung-keluarga-dan-anak-di-masa-pemulihan',
      title: 'Mendukung Keluarga, Anak, dan Lansia Pascabencana dengan Penuh Kehangatan',
      summary:
        'Cara mendengarkan anggota keluarga tanpa memaksa mereka bercerita serta menjaga rasa aman bagi anak-anak di pengungsian.',
      content: `Dalam situasi pascakrisis maupun tekanan kehidupan sehari-hari, ikatan keluarga adalah salah satu sumber kekuatan terbesar. Namun setiap anggota keluarga—termasuk anak-anak dan lansia—memiliki cara berbeda dalam mengekspresikan ketakutan atau kesedihannya.

Cara mendampingi orang terdekat dengan empatik:
1. Hadir dan dengarkan tanpa menghakimi: Terkadang menemani dalam diam jauh lebih menenangkan daripada memberi banyak nasihat.
2. Jangan memaksa bercerita: Biarkan anggota keluarga berbagi cerita sesuai kesiapan mereka.
3. Ciptakan rutinitas sederhana untuk anak: Waktu makan, bermain ringan, atau mendongeng sebelum tidur membantu anak kembali merasa aman.
4. Batasi paparan berita atau video bencana yang berulang di depan anak maupun lansia yang mudah cemas.

Jika Anda sendiri merasa sangat lelah karena merawat keluarga, ingatlah bahwa Anda juga berhak mendapatkan dukungan dari kader maupun relawan posko.`,
      category: 'Mendukung keluarga dan orang terdekat',
      referenceSource:
        'Kementerian Sosial RI & UNICEF Indonesia — Pedoman Dukungan Psikososial Keluarga dan Anak pada Masa Tanggap Darurat',
      status: 'published',
      readTime: 5,
      days: 12,
    },
    {
      id: 'art-04',
      slug: 'kekuatan-dukungan-sosial-berbasis-komunitas',
      title: 'Membangun Dukungan Sosial Berbasis Komunitas dan Gotong Royong',
      summary:
        'Kebersamaan RT/RW, karang taruna, posyandu, dan kelompok warga berperan penting mencegah rasa terisolasi dalam masa pemulihan.',
      content: `Masyarakat di Jawa Timur dan berbagai daerah memiliki tradisi guyub rukun serta gotong royong yang kuat di tingkat RT/RW, karang taruna, posyandu, maupun balai desa. Riset psikososial menunjukkan bahwa keterhubungan sosial yang sehat membantu mempercepat pemulihan warga.

Bentuk dukungan komunitas yang dapat dimulai secara sederhana:
- Saling menyapa dan menanyakan kabar tetangga di tenda atau hunian sementara, terutama lansia dan ibu hamil.
- Mengadakan kegiatan positif bersama seperti dapur umum gotong royong, ruang bermain anak, atau sesi berbagi cerita yang aman.
- Menghindari penyebaran kabar simpang siur (hoaks) yang memicu kepanikan bersama.

CARE BRIDGE hadir sebagai jembatan antara semangat kepedulian warga di tingkat komunitas dengan pendampingan terstruktur bersama kader dan konselor.`,
      category: 'Dukungan sosial berbasis komunitas',
      referenceSource:
        'IASC Guidelines on Mental Health and Psychosocial Support in Emergency Settings (Adaptasi Konteks Komunitas)',
      status: 'published',
      readTime: 4,
      days: 10,
    },
    {
      id: 'art-05',
      slug: 'mengenal-peran-kader-pendamping-care-bridge',
      title: 'Mengenal Peran Kader Pendamping Komunitas di CARE BRIDGE',
      summary:
        'Apa yang dilakukan kader pendamping, batas kewenangannya, dan bagaimana kader bekerja sama dengan konselor profesional.',
      content: `Kader pendamping CARE BRIDGE adalah relawan komunitas terlatih yang menjadi penghubung pertama bagi penyintas yang membutuhkan teman bicara, dukungan emosional awal (Psychological First Aid), atau informasi layanan.

Apa yang dilakukan kader pendamping:
1. Mendengarkan keluhan dan kebutuhan penyintas dengan penuh hormat serta menjaga kerahasiaan.
2. Memberikan informasi edukasi dasar mengenai respons stres dan perawatan diri.
3. Membantu penyintas terhubung dengan aktivitas dukungan sosial atau bantuan posko.
4. Mengajukan supervisi kepada konselor profesional apabila menemui kasus yang membutuhkan arahan ahli.

Batas kewenangan kader:
Kader bukan dokter atau psikolog klinis. Kader tidak membuat diagnosis gangguan jiwa maupun meresepkan pengobatan, dan selalu berkoordinasi dengan konselor untuk layanan lanjutan.`,
      category: 'Peran kader pendamping',
      referenceSource:
        'Panduan Operasional Layanan Dukungan Psikososial Berbasis Komunitas — Prototipe CARE BRIDGE',
      status: 'published',
      readTime: 4,
      days: 8,
    },
    {
      id: 'art-06',
      slug: 'kapan-perlu-meminta-bantuan-profesional',
      title: 'Kapan Perlu Meminta Bantuan Konselor atau Tenaga Profesional?',
      summary:
        'Kenali tanda-tanda kapan dukungan mandiri perlu ditingkatkan menjadi pendampingan konselor profesional atau bantuan segera.',
      content: `Meminta bantuan profesional adalah langkah bijak untuk menjaga kesehatan diri, sama halnya seperti berobat ketika mengalami luka fisik.

Pertimbangkan untuk terhubung dengan konselor atau tenaga kesehatan profesional apabila:
- Rasa cemas, sedih, atau takut tidak kunjung mereda setelah beberapa minggu atau justru semakin berat.
- Kesulitan tidur, makan, atau merawat diri berlangsung terus-menerus hingga menghambat aktivitas harian.
- Muncul perasaan putus asa mendalam atau pikiran untuk menyakiti diri sendiri.

Apabila Anda atau orang di sekitar Anda berada dalam bahaya langsung atau krisis akut, jangan menunda: segera hubungi petugas posko terdekat, layanan darurat 119, atau kunjungi unit gawat darurat rumah sakit terdekat.`,
      category: 'Kapan perlu meminta bantuan profesional',
      referenceSource:
        'Kementerian Kesehatan RI — Layanan Kesehatan Jiwa dan Pedoman Rujukan Psikososial',
      status: 'published',
      readTime: 4,
      days: 6,
    },
    {
      id: 'art-07',
      slug: 'cara-mengakses-layanan-care-bridge',
      title: 'Cara Mengakses Layanan CARE BRIDGE dengan Aman dan Tanpa Rasa Takut',
      summary:
        'Panduan singkat menggunakan skrining mandiri, permintaan pendamping tanpa skrining, mode kiosk, dan privasi data.',
      content: `CARE BRIDGE dirancang agar mudah diakses baik melalui kios skrining digital di lembaga konseling/puskesmas maupun platform daring dari perangkat pribadi.

Pilihan jalur yang tersedia:
1. Mulai Skrining Awal: Mengisi 6 langkah singkat secara sukarela dan anonim tanpa NIK; hasil dianalisis untuk membantu konselor menyusun rencana pendampingan.
2. Pemantauan Berkala & Asesmen Lanjutan: Setelah mendapat Kode Pemantauan & PIN, konseli dapat mengisi asesmen lanjutan berkala untuk melihat tren perkembangan antarwaktu.
3. Saya Membutuhkan Pendamping: Jika ingin langsung meminta bantuan tanpa mengisi skrining panjang.
4. Informasi & CARE Assistant: Membaca materi edukasi atau bertanya kepada asisten lokal untuk informasi umum.
5. Bantuan Segera: Jalur cepat untuk kontak darurat 119/112 dan eskalasi langsung kepada petugas.

Jika Anda menggunakan komputer atau kios bersama, tekan tombol "Selesai dan Hapus Sesi" setelah selesai agar data sementara Anda terhapus dari layar perangkat.`,
      category: 'Cara mengakses CARE BRIDGE',
      referenceSource: 'Dokumentasi Prototipe CARE BRIDGE — Privasi & Aksesibilitas Penyintas',
      status: 'published',
      readTime: 3,
      days: 4,
    },
  ];

  for (const a of articles) {
    insertArticle.run(
      a.id,
      a.slug,
      a.title,
      a.summary,
      a.content,
      a.category,
      a.referenceSource,
      a.status,
      'Dr. Ratna Dewi, M.Psi.',
      a.readTime,
      daysAgo(a.days),
      daysAgo(a.days),
    );
  }

  // Knowledge documents for CARE Assistant local retrieval
  const insertKnowledge = db.prepare(`
    INSERT INTO knowledge_documents (id, title, content, category, reference_source, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const knowledgeDocs = [
    {
      id: 'DOC-01',
      title: 'Mengatasi Rasa Cemas dan Napas Tenang Pascabencana',
      content:
        'Setelah bencana, merasa cemas atau mudah terkejut adalah hal yang wajar. Hal sederhana yang dapat dilakukan: tarik napas perlahan selama 4 hitungan, tahan 4 hitungan, dan hembuskan 6 hitungan; fokus pada 5 benda yang dapat dilihat di sekitar (grounding); serta bercerita kepada orang terdekat atau kader pendamping.',
      category: 'Cara sederhana merawat diri',
      ref: 'WHO — Doing What Matters in Times of Stress',
    },
    {
      id: 'DOC-02',
      title: 'Respons Stres Umum Setelah Bencana',
      content:
        'Respons stres pascabencana dapat berupa sulit tidur, jantung berdebar, sedih berulang, mudah lelah, atau sulit fokus. Ini adalah reaksi normal tubuh setelah peristiwa krisis. Beristirahatlah cukup, batasi paparan berita yang membuat tegang, dan hubungi pendamping jika berlangsung lama.',
      category: 'Respons stres pascabencana',
      ref: 'WHO Psychological First Aid & Kemenkes RI',
    },
    {
      id: 'DOC-03',
      title: 'Mendukung Keluarga dan Anak di Posko',
      content:
        'Untuk membantu keluarga dan anak: dengarkan tanpa menghakimi, jangan memaksa mereka bercerita sebelum siap, pertahankan rutinitas harian sederhana seperti jam makan dan tidur, serta jauhkan anak dari gambar atau video bencana yang berulang.',
      category: 'Dukungan kepada keluarga',
      ref: 'Kemensos RI & UNICEF Panduan Dukungan Psikososial',
    },
    {
      id: 'DOC-04',
      title: 'Cara Mengakses Layanan dan Meminta Pendamping CARE BRIDGE',
      content:
        'Anda dapat mengakses layanan CARE BRIDGE melalui: (1) tombol Mulai Skrining di beranda untuk diarahkan sesuai kebutuhan, (2) tombol Saya Membutuhkan Pendamping jika ingin meminta bantuan tanpa mengisi skrining, atau (3) menu Bantuan untuk jalur darurat. Identitas Anda dapat tetap anonim tanpa NIK.',
      category: 'Cara mengakses layanan',
      ref: 'Panduan Pengguna Prototipe CARE BRIDGE',
    },
    {
      id: 'DOC-05',
      title: 'Peran Kader Pendamping dan Konselor Profesional',
      content:
        'Kader pendamping adalah relawan komunitas terlatih yang memberikan dukungan emosional awal, menemani konseli, dan menghubungkan kebutuhan ke posko/lembaga layanan. Konselor profesional meninjau hasil analisis pola & DSS, menetapkan serta menyesuaikan rencana konseling, memberikan supervisi kepada kader, dan merencanakan rujukan ke puskesmas atau rumah sakit.',
      category: 'Peran kader dan konselor',
      ref: 'Pedoman Alur Layanan CARE BRIDGE',
    },
    {
      id: 'DOC-06',
      title: 'Pemantauan Berkala (Longitudinal Monitoring) & Kode Pemantauan',
      content:
        'Asesmen awal memberi gambaran satu waktu, sedangkan pemantauan berkala menghubungkan skrining awal dengan asesmen lanjutan agar perubahan kondisi rasa aman, emosi, tidur, dan aktivitas harian dapat dibandingkan antarwaktu. Konseli memakai Kode Pemantauan (mis. CB-1039) dan PIN untuk mengisi asesmen lanjutan atau menggunakan hak privasi sesuai UU PDP.',
      category: 'Cara mengakses CARE BRIDGE',
      ref: 'Dokumentasi Alur Longitudinal CARE BRIDGE',
    },
  ];

  for (const doc of knowledgeDocs) {
    insertKnowledge.run(doc.id, doc.title, doc.content, doc.category, doc.ref, daysAgo(5));
  }

  // Initial Audit events
  const insertAudit = db.prepare(`
    INSERT INTO audit_events (id, actor_id, actor_name, actor_role, action, entity_type, entity_id, detail, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertAudit.run(
    'aud-01',
    null,
    'Konseli (#1045)',
    'publik',
    'sinyal_risiko_tinggi',
    'support_request',
    'req-1045',
    'Sinyal risiko tinggi terdeteksi pada asesmen lanjutan Gelombang 2 untuk CB-1045 (menunggu tinjauan konselor).',
    daysAgo(0, 1),
  );
  insertAudit.run(
    'aud-02',
    null,
    'Konseli (#1041)',
    'publik',
    'permintaan_konseling_baru',
    'support_request',
    'req-1041',
    'Permintaan konseling baru dari Lembaga Konseling Masyarakat (Pengguna #1041)',
    daysAgo(0, 2),
  );
  insertAudit.run(
    'aud-03',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'konselor',
    'supervisi_selesai',
    'supervision_request',
    'sup-02',
    'Supervisi kader selesai untuk Pengguna #1039 (arahan pendampingan dikirim)',
    daysAgo(0, 3),
  );
  insertAudit.run(
    'aud-04',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'konselor',
    'rujukan_dibuat',
    'referral_record',
    'ref-01',
    'Rujukan ke RSUD Dr. Soetomo Surabaya dikonfirmasi untuk Pengguna #1032',
    daysAgo(0, 5),
  );
  insertAudit.run(
    'aud-05',
    'usr-konselor-01',
    'Dr. Ratna Dewi, M.Psi.',
    'konselor',
    'keputusan_rencana_konselor',
    'counseling_plan',
    'plan-1039',
    'Konselor meninjau Gelombang 2 CB-1039 dan memutuskan mempertahankan rencana yang sedang berjalan.',
    daysAgo(2, 4),
  );
}
