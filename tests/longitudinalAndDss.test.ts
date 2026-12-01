import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { PassThrough } from 'node:stream';
import type { Express } from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  analyzeLongitudinalWaves,
  evaluateScreeningDecision,
} from '../shared/decisionEngine.js';
import type { ScreeningInput } from '../shared/types.js';
import { closeDb } from '../server/db/database.js';
import { createApp } from '../server/index.js';

let app: Express;

async function apiCall(
  urlPath: string,
  options: { method?: string; body?: unknown; token?: string } = {},
) {
  const method = options.method ?? 'GET';
  const payload =
    options.body !== undefined ? Buffer.from(JSON.stringify(options.body), 'utf8') : null;

  const reqStream = new PassThrough() as unknown as Socket;
  const req = new IncomingMessage(reqStream);
  req.method = method;
  req.url = urlPath;
  req.headers = { host: 'localhost' };
  if (payload) {
    req.headers['content-type'] = 'application/json';
    req.headers['content-length'] = String(payload.byteLength);
  }
  if (options.token) {
    req.headers['authorization'] = `Bearer ${options.token}`;
  }

  const res = new ServerResponse(req);
  const chunks: Buffer[] = [];
  res.write = ((chunk: Buffer | string) => {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    return true;
  }) as unknown as ServerResponse['write'];

  const done = new Promise<{ status: number; json: Record<string, any> }>((resolve) => {
    res.end = ((chunk?: Buffer | string) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      resolve({ status: res.statusCode, json: raw ? JSON.parse(raw) : {} });
      return res;
    }) as unknown as ServerResponse['end'];
  });

  app(req, res);
  if (payload) (req as unknown as PassThrough).push(payload);
  (req as unknown as PassThrough).push(null);

  return done;
}

const baseScreening: ScreeningInput = {
  understoodConfidentiality: true,
  agreedToProceed: true,
  isAnonymous: true,
  nickname: '',
  ageRange: '18-25 tahun',
  locationPost: 'Puskesmas Kecamatan Banda Aceh (Kios Layanan Primer)',
  agreedFollowUpContact: true,
  contactInfo: 'WA Simulasi *888',
  safetyStatus: 'aman',
  emotionalState: 'cemas_sedih_ringan',
  sleepDifficulty: 'sering_sulit_tidur',
  activityDifficulty: 'cukup_terganggu',
  primaryNeed: 'Konseling pengelolaan stres dan tidur',
  additionalNotes: 'Sulit fokus akhir-akhir ini',
  hasTrustedSupport: 'terbatas',
  practicalNeeds: ['Tidak ada kebutuhan praktis mendesak'],
  socialSupportNeeded: ['Teman bicara yang mendengarkan tanpa menghakimi'],
  companionPreference: 'ingin_konselor',
  sendRequestToQueue: true,
};

describe('Longitudinal Monitoring, AI/DSS Separation, Lampiran 1 Decisions & Security', () => {
  beforeAll(() => {
    app = createApp({ dbPath: ':memory:' });
  });

  afterAll(() => {
    closeDb();
  });

  it('separates AI pattern draft analysis from non-prescriptive DSS alternatives', () => {
    const decision = evaluateScreeningDecision(baseScreening);
    expect(decision.aiAnalysis.isDraft).toBe(true);
    expect(decision.aiAnalysis.domainSnapshot).toHaveLength(4);
    expect(decision.aiAnalysis.disclaimer).toContain('Bukan diagnosis');
    expect(decision.dssRecommendation.isNonPrescriptive).toBe(true);
    expect(decision.dssRecommendation.alternatives.length).toBeGreaterThanOrEqual(2);
  });

  it('runs complete Lampiran 1 longitudinal loop: Wave 1 -> Counselor Initial Plan -> Wave 2 -> Maintain/Adjust/Referral -> High Risk', async () => {
    // 1. Submit initial screening (Wave 1)
    const submitRes = await apiCall('/api/screenings', {
      method: 'POST',
      body: baseScreening,
    });
    expect(submitRes.status).toBe(201);
    const { clientCode, accessPin, createdRequest } = submitRes.json;
    expect(clientCode).toMatch(/^CB-\d+/);
    expect(accessPin).toMatch(/^\d{6}$/);
    expect(createdRequest.id).toBeTruthy();

    // 2. Reject invalid monitoring PIN
    const badLookup = await apiCall('/api/monitoring/lookup', {
      method: 'POST',
      body: { clientCode, pin: '000000' },
    });
    expect(badLookup.status).toBe(401);

    // 3. Valid konseli lookup shows Wave 1
    const okLookup = await apiCall('/api/monitoring/lookup', {
      method: 'POST',
      body: { clientCode, pin: accessPin },
    });
    expect(okLookup.status).toBe(200);
    expect(okLookup.json.bundle.waves).toHaveLength(1);
    expect(okLookup.json.bundle.comparison.totalWaves).toBe(1);

    // 4. Konselor logs in, reviews AI + DSS, establishes Initial Plan (accepting DSS)
    const konselorLogin = await apiCall('/api/auth/login', {
      method: 'POST',
      body: { username: 'konselor.ratna', password: 'konselor123' },
    });
    const konselorToken = konselorLogin.json.token;

    const initialDecision = await apiCall(`/api/requests/${createdRequest.id}/plan-decision`, {
      method: 'POST',
      token: konselorToken,
      body: {
        dssAction: 'accepted',
        decisionType: 'initial_plan',
        planTitle: 'Rencana Konseling Regulasi Stres & Tidur',
        focusAreas: ['Kebersihan tidur', 'Relaksasi napas'],
        rationale: 'Meninjau draf pola awal, jadwal sesi reguler 2 minggu.',
        nextAssessmentDays: 14,
        highRiskReviewed: false,
      },
    });
    expect(initialDecision.status).toBe(201);
    expect(initialDecision.json.bundle.activePlan.planStatus).toBe('aktif');

    // 5. Konseli fills Wave 2 follow-up assessment showing improvement -> Wave 1 is NOT overwritten
    const wave2Res = await apiCall(`/api/monitoring/${clientCode}/assessments`, {
      method: 'POST',
      body: {
        accessPin,
        safetyStatus: 'aman',
        emotionalState: 'tenang_terkendali',
        sleepDifficulty: 'kadang',
        activityDifficulty: 'sedikit',
        primaryNeed: 'Konseling pengelolaan stres dan tidur',
        additionalNotes: 'Tidur mulai membaik',
        hasTrustedSupport: 'ya',
        practicalNeeds: ['Tidak ada kebutuhan praktis mendesak'],
        socialSupportNeeded: ['Informasi praktis cara menenangkan diri'],
        companionPreference: 'ingin_konselor',
      },
    });
    expect(wave2Res.status).toBe(201);
    expect(wave2Res.json.waveNumber).toBe(2);
    expect(wave2Res.json.bundle.waves).toHaveLength(2);
    expect(wave2Res.json.bundle.comparison.domainComparisons.some((d: any) => d.direction === 'membaik')).toBe(
      true,
    );

    // 6. Lampiran 1 Branch: No adjustment needed -> Counselor maintains running plan
    const maintainRes = await apiCall(`/api/requests/${createdRequest.id}/plan-decision`, {
      method: 'POST',
      token: konselorToken,
      body: {
        dssAction: 'modified',
        decisionType: 'maintain_plan',
        planTitle: 'Rencana Konseling Regulasi Stres & Tidur',
        focusAreas: ['Kebersihan tidur', 'Pemantauan mandiri'],
        rationale: 'Tren membaik antarwaktu dan tidak ada indikasi risiko tinggi; pertahankan rencana berjalan.',
        nextAssessmentDays: 14,
        highRiskReviewed: false,
      },
    });
    expect(maintainRes.status).toBe(201);
    expect(maintainRes.json.bundle.decisions).toHaveLength(2);

    // 7. Konseli submits Wave 3 with high-risk deterioration -> highRiskSignal triggers!
    const wave3HighRisk = await apiCall(`/api/monitoring/${clientCode}/assessments`, {
      method: 'POST',
      body: {
        accessPin,
        safetyStatus: 'bahaya_langsung',
        emotionalState: 'tertekan_berat',
        sleepDifficulty: 'sering_sulit_tidur',
        activityDifficulty: 'sangat_terganggu',
        primaryNeed: 'Bantuan krisis segera',
        additionalNotes: 'Merasa kondisi memburuk drastis dan butuh kontak segera.',
        hasTrustedSupport: 'tidak_ada',
        practicalNeeds: ['Akses layanan kesehatan fisik / perlindungan mendesak'],
        socialSupportNeeded: ['Arahan ke layanan konseling atau kesehatan'],
        companionPreference: 'butuh_bantuan_segera',
      },
    });
    expect(wave3HighRisk.status).toBe(201);
    expect(wave3HighRisk.json.bundle.comparison.highRiskSignal).toBe(true);
    expect(wave3HighRisk.json.bundle.request.serviceTrack).toBe('bantuan_segera');

    // 8. Counselor reviews high-risk signal & establishes Referral
    const referralDecision = await apiCall(`/api/requests/${createdRequest.id}/plan-decision`, {
      method: 'POST',
      token: konselorToken,
      body: {
        dssAction: 'accepted',
        decisionType: 'referral',
        planTitle: 'Rujukan Terkoordinasi Layanan Psikiatri & IGD',
        focusAreas: ['Keselamatan segera', 'Serah terima rumah sakit'],
        rationale: 'Meninjau sinyal risiko tinggi G3, ditetapkan rujukan segera sesuai prosedur.',
        nextAssessmentDays: 3,
        highRiskReviewed: true,
        destinationFacility: 'RSUD dr. Zainoel Abidin',
        referralType: 'IGD / Layanan Kesehatan Jiwa',
      },
    });
    expect(referralDecision.status).toBe(201);
    expect(referralDecision.json.bundle.activePlan.planStatus).toBe('rujukan');
    expect(referralDecision.json.bundle.request.status).toBe('menunggu_rujukan');

    // 9. UU PDP Consent Withdrawal removes active lookup access
    const withdrawRes = await apiCall(`/api/monitoring/${clientCode}/consent`, {
      method: 'DELETE',
      body: { pin: accessPin },
    });
    expect(withdrawRes.status).toBe(200);

    const lookupAfterWithdraw = await apiCall('/api/monitoring/lookup', {
      method: 'POST',
      body: { clientCode, pin: accessPin },
    });
    expect(lookupAfterWithdraw.status).toBe(404);
  });

  it('enforces strict RBAC isolation across kaders and shields counselor plan decisions', async () => {
    const meulabohLogin = await apiCall('/api/auth/login', {
      method: 'POST',
      body: { username: 'kader.meulaboh', password: 'kader123' },
    });
    const meulabohToken = meulabohLogin.json.token;

    // 1. Kader 2 must NOT see Kader 1 supervisions (regression fix on supervisions.ts)
    const supList = await apiCall('/api/supervisions', { token: meulabohToken });
    expect(supList.status).toBe(200);
    expect(
      supList.json.supervisions.some((s: { kaderId: string }) => s.kaderId === 'usr-kader-01'),
    ).toBe(false);

    // 2. Kader cannot submit counselor plan decisions
    const forbiddenPlan = await apiCall('/api/requests/req-1037/plan-decision', {
      method: 'POST',
      token: meulabohToken,
      body: {
        dssAction: 'accepted',
        decisionType: 'maintain_plan',
        planTitle: 'Percobaan kader',
        focusAreas: ['Uji'],
        rationale: 'Percobaan akses tidak sah.',
        nextAssessmentDays: 14,
      },
    });
    expect(forbiddenPlan.status).toBe(403);

    // 3. Assigned kader viewing longitudinal bundle receives 0 private counselor notes/decisions
    const kaderLong = await apiCall('/api/requests/req-1037/longitudinal', { token: meulabohToken });
    expect(kaderLong.status).toBe(200);
    expect(kaderLong.json.bundle.decisions).toEqual([]);
    expect(kaderLong.json.bundle.activePlan.counselorNotes).toBe('');
  });

  it('computes domain comparison trends accurately without claiming clinical cure', () => {
    const mockWave1 = {
      id: 'w1',
      consentId: 'c1',
      anonymousCode: 'Pengguna #9999',
      waveNumber: 1,
      assessmentType: 'awal' as const,
      ageRange: '26-40 tahun',
      locationPost: 'Puskesmas',
      safetyStatus: 'aman' as const,
      emotionalState: 'cemas_sedih_ringan' as const,
      sleepDifficulty: 'kadang' as const,
      primaryNeed: 'Dukungan',
      activityDifficulty: 'sedikit' as const,
      hasTrustedSupport: 'ya' as const,
      practicalNeeds: [],
      socialSupportNeeded: [],
      companionPreference: 'ingin_konselor' as const,
      recommendedTrack: 'konselor' as const,
      matchedRules: [],
      createdAt: '2026-11-01T10:00:00.000Z',
    };
    const mockWave2Worse = {
      ...mockWave1,
      id: 'w2',
      waveNumber: 2,
      assessmentType: 'lanjutan' as const,
      emotionalState: 'tertekan_berat' as const,
      sleepDifficulty: 'sering_sulit_tidur' as const,
      createdAt: '2026-11-15T10:00:00.000Z',
    };

    const comp = analyzeLongitudinalWaves([mockWave1, mockWave2Worse]);
    expect(comp.suggestPlanReview).toBe(true);
    expect(comp.highRiskSignal).toBe(false);
    expect(comp.domainComparisons.find((d) => d.domain === 'sleepDifficulty')?.direction).toBe(
      'perlu_perhatian',
    );
    expect(comp.overallNarrative).toContain('bukan kesimpulan klinis');
  });
});
