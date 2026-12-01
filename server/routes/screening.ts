import crypto from 'node:crypto';
import { Router } from 'express';
import { evaluateScreeningDecision } from '../../shared/decisionEngine.js';
import type { ScreeningInput } from '../../shared/types.js';
import {
  fullScreeningSubmitSchema,
  quickHelpRequestSchema,
} from '../../shared/validation.js';
import { getDb, withTransaction } from '../db/database.js';
import { logAuditEvent } from '../services/audit.js';
import {
  generateMonitoringPin,
  hashMonitoringPin,
} from '../services/longitudinalService.js';

export const screeningRouter = Router();

function generateUniqueIdentityCodes(db: ReturnType<typeof getDb>): {
  anonymousCode: string;
  clientCode: string;
} {
  for (let attempt = 0; attempt < 15; attempt++) {
    const num = 1050 + Math.floor(Math.random() * 8900);
    const clientCode = `CB-${num}`;
    const existing = db
      .prepare('SELECT 1 FROM screening_sessions WHERE client_code = ? LIMIT 1')
      .get(clientCode);
    if (!existing) {
      return {
        anonymousCode: `Pengguna #${num}`,
        clientCode,
      };
    }
  }
  const fallbackNum = String(Date.now()).slice(-5);
  return {
    anonymousCode: `Pengguna #${fallbackNum}`,
    clientCode: `CB-${fallbackNum}`,
  };
}

function difficultyLabel(diff: string): string {
  switch (diff) {
    case 'tidak':
      return 'Tidak merasa terganggu dalam aktivitas harian';
    case 'sedikit':
      return 'Sedikit terganggu';
    case 'cukup_terganggu':
      return 'Cukup terganggu dalam beraktivitas';
    case 'sangat_terganggu':
      return 'Sangat terganggu dalam beraktivitas';
    default:
      return diff;
  }
}

function supportLabel(support: string, needed: string[]): string {
  const base =
    support === 'ya'
      ? 'Memiliki keluarga/teman tepercaya'
      : support === 'terbatas'
        ? 'Dukungan sekitar terbatas'
        : 'Belum memiliki pendamping terdekat saat ini';
  return needed.length > 0 ? `${base} • Kebutuhan: ${needed.join(', ')}` : base;
}

screeningRouter.post('/screenings', (req, res, next) => {
  try {
    const input = fullScreeningSubmitSchema.parse(req.body) as ScreeningInput;
    const decision = evaluateScreeningDecision(input);
    const db = getDb();
    const now = new Date().toISOString();

    const consentId = `cns-${crypto.randomUUID().slice(0, 8)}`;
    const sessionId = `scr-${crypto.randomUUID().slice(0, 8)}`;
    const { anonymousCode, clientCode } = generateUniqueIdentityCodes(db);
    const accessPin = generateMonitoringPin();
    const accessPinHash = hashMonitoringPin(accessPin);

    const displayName = input.isAnonymous
      ? `Anonim (${anonymousCode.replace('Pengguna ', '')})`
      : input.nickname.trim();

    let createdRequest: {
      id: string;
      anonymousCode: string;
      clientCode: string;
      status: string;
      serviceTrack: string;
    } | null = null;

    const requestId =
      decision.shouldCreateRequest && decision.initialStatus
        ? `req-${crypto.randomUUID().slice(0, 8)}`
        : null;

    withTransaction(db, () => {
      db.prepare(
        `INSERT INTO consent_records (
          id, session_id, understood_confidentiality, agreed_to_proceed,
          agreed_follow_up_contact, consent_timestamp
        ) VALUES (?, ?, 1, 1, ?, ?)`,
      ).run(consentId, sessionId, input.agreedFollowUpContact ? 1 : 0, now);

      db.prepare(
        `INSERT INTO screening_sessions (
          id, consent_id, anonymous_code, client_code, access_pin_hash, request_id,
          wave_number, assessment_type, age_range, location_post,
          safety_status, emotional_state, sleep_difficulty, primary_need, additional_notes,
          activity_difficulty, has_trusted_support, practical_needs_json,
          social_support_needed_json, service_choice, recommended_track,
          matched_rules_json, analysis_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 1, 'awal', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        sessionId,
        consentId,
        anonymousCode,
        clientCode,
        accessPinHash,
        requestId,
        input.ageRange,
        input.locationPost,
        input.safetyStatus,
        input.emotionalState,
        input.sleepDifficulty,
        input.primaryNeed,
        input.additionalNotes ?? '',
        input.activityDifficulty,
        input.hasTrustedSupport,
        JSON.stringify(input.practicalNeeds),
        JSON.stringify(input.socialSupportNeeded),
        input.companionPreference,
        decision.track,
        JSON.stringify(decision.matchedRules),
        JSON.stringify({
          aiAnalysis: decision.aiAnalysis,
          dssRecommendation: decision.dssRecommendation,
        }),
        now,
      );

      if (requestId && decision.initialStatus) {
        const practicalFiltered = input.practicalNeeds.filter(
          (p) => !p.toLowerCase().includes('tidak ada kebutuhan'),
        );
        const summaryParts = [
          input.primaryNeed,
          practicalFiltered.length > 0 ? `Kebutuhan praktis: ${practicalFiltered.join(', ')}` : '',
          `Aturan: ${decision.ruleCode}`,
          input.additionalNotes ? `Catatan: ${input.additionalNotes}` : '',
        ].filter(Boolean);

        db.prepare(
          `INSERT INTO support_requests (
            id, screening_session_id, client_code, anonymous_code, display_name, age_range,
            location_post, contact_allowed, contact_info, primary_need, need_summary,
            activity_difficulty, social_support_info, service_track, status, source_type,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'skrining', ?, ?)`,
        ).run(
          requestId,
          sessionId,
          clientCode,
          anonymousCode,
          displayName,
          input.ageRange,
          input.locationPost,
          input.agreedFollowUpContact ? 1 : 0,
          input.agreedFollowUpContact ? input.contactInfo.trim() : null,
          input.primaryNeed,
          summaryParts.join(' — '),
          difficultyLabel(input.activityDifficulty),
          supportLabel(input.hasTrustedSupport, input.socialSupportNeeded),
          decision.track,
          decision.initialStatus,
          now,
          now,
        );

        const defaultDays = decision.aiAnalysis.highRiskSignal ? 3 : 14;
        const nextDue = new Date(Date.now() + defaultDays * 86400_000).toISOString();
        db.prepare(
          `INSERT INTO assessment_reminders (id, request_id, client_code, due_date, channel_note, status, created_at)
           VALUES (?, ?, ?, ?, ?, 'terjadwal', ?)`,
        ).run(
          `rem-${crypto.randomUUID().slice(0, 8)}`,
          requestId,
          clientCode,
          nextDue,
          input.agreedFollowUpContact && input.contactInfo.trim()
            ? `Pengingat asesmen lanjutan via ${input.contactInfo.trim()}`
            : 'Pengingat asesmen lanjutan via Platform Daring CARE BRIDGE',
          now,
        );

        createdRequest = {
          id: requestId,
          anonymousCode,
          clientCode,
          status: decision.initialStatus,
          serviceTrack: decision.track,
        };

        logAuditEvent(db, {
          actorName: `Konseli (${clientCode})`,
          actorRole: 'publik',
          action: decision.aiAnalysis.highRiskSignal
            ? 'sinyal_risiko_tinggi'
            : decision.track === 'konselor'
              ? 'permintaan_konseling_baru'
              : 'permintaan_pendampingan_baru',
          entityType: 'support_request',
          entityId: requestId,
          detail: decision.aiAnalysis.highRiskSignal
            ? `Sinyal risiko tinggi terdeteksi pada skrining awal ${clientCode} (${input.locationPost}).`
            : `${clientCode} mengirim skrining awal (${decision.track}) dari ${input.locationPost}.`,
        });
      }
    });

    res.status(201).json({
      sessionId,
      consentId,
      anonymousCode,
      clientCode,
      accessPin,
      decision,
      createdRequest,
      submittedAt: now,
    });
  } catch (err) {
    next(err);
  }
});

screeningRouter.post('/requests/quick', (req, res, next) => {
  try {
    const input = quickHelpRequestSchema.parse(req.body);
    const db = getDb();
    const now = new Date().toISOString();
    const requestId = `req-${crypto.randomUUID().slice(0, 8)}`;
    const { anonymousCode, clientCode } = generateUniqueIdentityCodes(db);
    const displayName =
      input.isAnonymous || !input.nickname?.trim()
        ? `Anonim (${anonymousCode.replace('Pengguna ', '')})`
        : input.nickname.trim();

    withTransaction(db, () => {
      db.prepare(
        `INSERT INTO support_requests (
          id, screening_session_id, client_code, anonymous_code, display_name, age_range,
          location_post, contact_allowed, contact_info, primary_need, need_summary,
          activity_difficulty, social_support_info, service_track, status, source_type,
          created_at, updated_at
        ) VALUES (?, NULL, ?, ?, ?, 'Tidak disebutkan', ?, ?, ?, ?, ?, 'Permintaan langsung tanpa skrining', 'Menunggu kontak awal petugas', ?, 'baru', 'permintaan_cepat', ?, ?)`,
      ).run(
        requestId,
        clientCode,
        anonymousCode,
        displayName,
        input.locationPost,
        input.agreedFollowUpContact ? 1 : 0,
        input.agreedFollowUpContact ? input.contactInfo?.trim() || null : null,
        input.primaryNeed,
        `Permintaan cepat tanpa skrining: ${input.primaryNeed}`,
        input.preferredTrack,
        now,
        now,
      );

      logAuditEvent(db, {
        actorName: `Konseli (${clientCode})`,
        actorRole: 'publik',
        action: 'permintaan_cepat_tanpa_skrining',
        entityType: 'support_request',
        entityId: requestId,
        detail: `${clientCode} mengajukan permintaan pendampingan langsung (${input.preferredTrack}) dari ${input.locationPost}.`,
      });
    });

    res.status(201).json({
      request: {
        id: requestId,
        anonymousCode,
        clientCode,
        status: 'baru',
        serviceTrack: input.preferredTrack,
        locationPost: input.locationPost,
        createdAt: now,
      },
    });
  } catch (err) {
    next(err);
  }
});
