import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  analyzeLongitudinalWaves,
  evaluateScreeningDecision,
} from '../../shared/decisionEngine.js';
import type { SupportRequest } from '../../shared/types.js';
import { followUpAssessmentSchema } from '../../shared/validation.js';
import { getDb, queryAll, queryOne, withTransaction } from '../db/database.js';
import { HttpError } from '../middleware/errorHandler.js';
import { logAuditEvent } from '../services/audit.js';
import {
  buildLongitudinalBundle,
  getWavesForCase,
  hashMonitoringPin,
  type RawScreeningRow,
} from '../services/longitudinalService.js';

export const monitoringRouter = Router();

const lookupSchema = z.object({
  clientCode: z.string().trim().min(3, 'Masukkan Kode Pemantauan (mis. CB-1039).').max(20),
  pin: z.string().trim().min(4, 'Masukkan PIN akses pemantauan.').max(12),
});

function normalizeClientCode(code: string): string {
  const upper = code.trim().toUpperCase();
  if (upper.startsWith('PENGGUNA #')) {
    return `CB-${upper.replace('PENGGUNA #', '').trim()}`;
  }
  return upper;
}

function verifyClientAccess(
  db: ReturnType<typeof getDb>,
  rawCode: string,
  pin: string,
): { clientCode: string; sessions: RawScreeningRow[]; requestRow: SupportRequest | null } {
  const clientCode = normalizeClientCode(rawCode);
  const pinHash = hashMonitoringPin(pin);

  const sessions = queryAll<RawScreeningRow>(
    db,
    `SELECT s.* FROM screening_sessions s
     JOIN consent_records c ON c.id = s.consent_id
     WHERE UPPER(s.client_code) = ? AND c.withdrawn_at IS NULL
     ORDER BY s.wave_number ASC, s.created_at ASC`,
    clientCode,
  );

  if (sessions.length === 0) {
    throw new HttpError(
      404,
      'Data pemantauan untuk kode tersebut tidak ditemukan atau persetujuan telah ditarik.',
    );
  }

  const hasValidPin = sessions.some(
    (s) => s.access_pin_hash && s.access_pin_hash === pinHash,
  );
  if (!hasValidPin) {
    throw new HttpError(401, 'PIN pemantauan tidak sesuai. Periksa kembali Kode dan PIN Anda.');
  }

  const rawReq = queryOne<{
    id: string;
    screening_session_id: string | null;
    client_code: string | null;
    anonymous_code: string;
    display_name: string;
    age_range: string;
    location_post: string;
    contact_allowed: number;
    contact_info: string | null;
    primary_need: string;
    need_summary: string;
    activity_difficulty: string;
    social_support_info: string;
    service_track: SupportRequest['serviceTrack'];
    status: SupportRequest['status'];
    source_type: SupportRequest['sourceType'];
    assigned_kader_id: string | null;
    assigned_kader_name: string | null;
    assigned_counselor_id: string | null;
    assigned_counselor_name: string | null;
    counselor_follow_up_summary: string | null;
    supervision_guidance: string | null;
    created_at: string;
    updated_at: string;
  }>(db, 'SELECT * FROM support_requests WHERE UPPER(client_code) = ? LIMIT 1', clientCode);

  const requestRow: SupportRequest | null = rawReq
    ? {
        id: rawReq.id,
        screeningSessionId: rawReq.screening_session_id,
        clientCode: rawReq.client_code ?? clientCode,
        anonymousCode: rawReq.anonymous_code,
        displayName: rawReq.display_name,
        ageRange: rawReq.age_range,
        locationPost: rawReq.location_post,
        contactAllowed: rawReq.contact_allowed === 1,
        contactInfo: null, // Never echo raw contact back on unauthenticated lookup
        primaryNeed: rawReq.primary_need,
        needSummary: rawReq.need_summary,
        activityDifficulty: rawReq.activity_difficulty,
        socialSupportInfo: rawReq.social_support_info,
        serviceTrack: rawReq.service_track,
        status: rawReq.status,
        sourceType: rawReq.source_type,
        assignedKaderId: rawReq.assigned_kader_id,
        assignedKaderName: rawReq.assigned_kader_name,
        assignedCounselorId: rawReq.assigned_counselor_id,
        assignedCounselorName: rawReq.assigned_counselor_name,
        counselorFollowUpSummary: null,
        supervisionGuidance: rawReq.supervision_guidance,
        createdAt: rawReq.created_at,
        updatedAt: rawReq.updated_at,
      }
    : null;

  return { clientCode, sessions, requestRow };
}

monitoringRouter.post('/lookup', (req, res, next) => {
  try {
    const parsed = lookupSchema.parse(req.body);
    const db = getDb();
    const { clientCode, requestRow } = verifyClientAccess(db, parsed.clientCode, parsed.pin);

    const bundle = buildLongitudinalBundle(db, {
      request: requestRow,
      clientCode,
      viewerRole: 'konseli',
    });

    res.json({ bundle });
  } catch (err) {
    next(err);
  }
});

monitoringRouter.post('/:clientCode/assessments', (req, res, next) => {
  try {
    const input = followUpAssessmentSchema.parse(req.body);
    const db = getDb();
    const { clientCode, sessions, requestRow } = verifyClientAccess(
      db,
      String(req.params.clientCode),
      input.accessPin,
    );

    const firstSession = sessions[0];
    const nextWaveNumber = Math.max(...sessions.map((s) => s.wave_number || 1)) + 1;
    const now = new Date().toISOString();

    const decision = evaluateScreeningDecision({
      understoodConfidentiality: true,
      agreedToProceed: true,
      isAnonymous: true,
      nickname: '',
      ageRange: firstSession.age_range,
      locationPost: firstSession.location_post,
      agreedFollowUpContact: false,
      contactInfo: '',
      safetyStatus: input.safetyStatus,
      emotionalState: input.emotionalState,
      sleepDifficulty: input.sleepDifficulty,
      activityDifficulty: input.activityDifficulty,
      primaryNeed: input.primaryNeed,
      additionalNotes: input.additionalNotes ?? '',
      hasTrustedSupport: input.hasTrustedSupport,
      practicalNeeds: input.practicalNeeds,
      socialSupportNeeded: input.socialSupportNeeded,
      companionPreference: input.companionPreference,
      sendRequestToQueue: true,
    });

    const newSessionId = `scr-${crypto.randomUUID().slice(0, 8)}`;
    let targetRequestId = requestRow?.id ?? null;

    withTransaction(db, () => {
      // Create linked support request if earlier wave was self-education only and follow-up now warrants support
      if (!targetRequestId && (decision.track !== 'edukasi' || decision.aiAnalysis.highRiskSignal)) {
        targetRequestId = `req-${crypto.randomUUID().slice(0, 8)}`;
        db.prepare(
          `INSERT INTO support_requests (
            id, screening_session_id, client_code, anonymous_code, display_name, age_range,
            location_post, contact_allowed, contact_info, primary_need, need_summary,
            activity_difficulty, social_support_info, service_track, status, source_type,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?, ?, 'baru', 'skrining', ?, ?)`,
        ).run(
          targetRequestId,
          firstSession.id,
          clientCode,
          firstSession.anonymous_code,
          `Anonim (${clientCode})`,
          firstSession.age_range,
          firstSession.location_post,
          input.primaryNeed,
          `Asesmen lanjutan Gelombang ${nextWaveNumber}: ${input.primaryNeed}`,
          input.activityDifficulty,
          input.hasTrustedSupport,
          decision.track,
          now,
          now,
        );
      }

      db.prepare(
        `INSERT INTO screening_sessions (
          id, consent_id, anonymous_code, client_code, access_pin_hash, request_id,
          wave_number, assessment_type, age_range, location_post,
          safety_status, emotional_state, sleep_difficulty, primary_need, additional_notes,
          activity_difficulty, has_trusted_support, practical_needs_json,
          social_support_needed_json, service_choice, recommended_track,
          matched_rules_json, analysis_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'lanjutan', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        newSessionId,
        firstSession.consent_id,
        firstSession.anonymous_code,
        clientCode,
        firstSession.access_pin_hash,
        targetRequestId,
        nextWaveNumber,
        firstSession.age_range,
        firstSession.location_post,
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

      // Recompute trajectory with newly added wave
      const allWaves = getWavesForCase(db, { clientCode, requestId: targetRequestId });
      const comparison = analyzeLongitudinalWaves(allWaves);

      if (targetRequestId) {
        // Mark earlier scheduled reminders as done
        db.prepare(
          `UPDATE assessment_reminders SET status = 'selesai'
           WHERE (client_code = ? OR request_id = ?) AND status != 'selesai'`,
        ).run(clientCode, targetRequestId);

        // If high risk detected (Lampiran 1: Apakah terdapat indikasi risiko tinggi? -> Ya), elevate signal immediately
        if (comparison.highRiskSignal || decision.aiAnalysis.highRiskSignal) {
          db.prepare(
            `UPDATE support_requests
             SET service_track = 'bantuan_segera',
                 status = CASE WHEN status = 'selesai' THEN 'baru' ELSE 'perlu_supervisi' END,
                 need_summary = ?,
                 updated_at = ?
             WHERE id = ?`,
          ).run(
            `[SINYAL RISIKO TINGGI G${nextWaveNumber}] ${comparison.highRiskReasons.join('; ')}`,
            now,
            targetRequestId,
          );

          db.prepare(
            `INSERT INTO follow_up_records (id, request_id, author_id, author_name, author_role, note, action_type, is_counselor_only, created_at)
             VALUES (?, ?, ?, ?, 'konselor', ?, 'asesmen_lanjutan', 0, ?)`,
          ).run(
            `fu-${crypto.randomUUID().slice(0, 8)}`,
            targetRequestId,
            'system',
            'Sinyal Pemantauan CARE BRIDGE',
            `Asesmen Lanjutan Gelombang ${nextWaveNumber} memicu sinyal risiko tinggi: ${comparison.highRiskReasons.join('; ')}`,
            now,
          );
        } else {
          db.prepare(`UPDATE support_requests SET updated_at = ? WHERE id = ?`).run(
            now,
            targetRequestId,
          );
          db.prepare(
            `INSERT INTO follow_up_records (id, request_id, author_id, author_name, author_role, note, action_type, is_counselor_only, created_at)
             VALUES (?, ?, ?, ?, 'kader', ?, 'asesmen_lanjutan', 0, ?)`,
          ).run(
            `fu-${crypto.randomUUID().slice(0, 8)}`,
            targetRequestId,
            'system',
            `Konseli (${clientCode})`,
            `Mengisi Asesmen Lanjutan Gelombang ${nextWaveNumber}. ${comparison.overallNarrative}`,
            now,
          );
        }

        const nextDays = comparison.highRiskSignal ? 3 : 14;
        db.prepare(
          `INSERT INTO assessment_reminders (id, request_id, client_code, due_date, channel_note, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          `rem-${crypto.randomUUID().slice(0, 8)}`,
          targetRequestId,
          clientCode,
          new Date(Date.now() + nextDays * 86400_000).toISOString(),
          comparison.highRiskSignal
            ? 'Tindak lanjut sinyal risiko tinggi — tinjauan konselor segera'
            : `Jadwal Asesmen Lanjutan Gelombang ${nextWaveNumber + 1}`,
          comparison.highRiskSignal ? 'diingatkan' : 'terjadwal',
          now,
        );

        logAuditEvent(db, {
          actorName: `Konseli (${clientCode})`,
          actorRole: 'publik',
          action: comparison.highRiskSignal
            ? 'sinyal_risiko_tinggi'
            : 'asesmen_lanjutan_masuk',
          entityType: 'support_request',
          entityId: targetRequestId,
          detail: comparison.highRiskSignal
            ? `Asesmen lanjutan Gelombang ${nextWaveNumber} untuk ${clientCode} mengirim sinyal risiko tinggi ke konselor.`
            : `${clientCode} menyelesaikan Asesmen Lanjutan Gelombang ${nextWaveNumber}.`,
        });
      }
    });

    // Reload fresh requestRow & return full bundle + decision
    const { requestRow: updatedReq } = verifyClientAccess(db, clientCode, input.accessPin);
    const bundle = buildLongitudinalBundle(db, {
      request: updatedReq,
      clientCode,
      viewerRole: 'konseli',
    });

    res.status(201).json({
      sessionId: newSessionId,
      waveNumber: nextWaveNumber,
      decision,
      bundle,
    });
  } catch (err) {
    next(err);
  }
});

monitoringRouter.delete('/:clientCode/consent', (req, res, next) => {
  try {
    const bodySchema = z.object({
      pin: z.string().trim().min(4),
      reason: z.string().trim().max(300).optional(),
    });
    const parsed = bodySchema.parse(req.body);
    const db = getDb();
    const { clientCode, sessions, requestRow } = verifyClientAccess(
      db,
      String(req.params.clientCode),
      parsed.pin,
    );
    const now = new Date().toISOString();

    withTransaction(db, () => {
      const consentIds = Array.from(new Set(sessions.map((s) => s.consent_id)));
      for (const cId of consentIds) {
        db.prepare('UPDATE consent_records SET withdrawn_at = ? WHERE id = ?').run(now, cId);
      }

      db.prepare(
        `UPDATE screening_sessions
         SET additional_notes = '[Dihapus atas permintaan subjek data]'
         WHERE UPPER(client_code) = ?`,
      ).run(clientCode);

      if (requestRow) {
        db.prepare(
          `UPDATE support_requests
           SET display_name = ?, contact_allowed = 0, contact_info = NULL,
               need_summary = '[Data rincian ditarik oleh subjek data sesuai hak UU PDP]',
               updated_at = ?
           WHERE id = ?`,
        ).run(`Anonim (Data Ditarik — ${clientCode})`, now, requestRow.id);

        logAuditEvent(db, {
          actorName: `Subjek Data (${clientCode})`,
          actorRole: 'publik',
          action: 'penarikan_persetujuan_data',
          entityType: 'support_request',
          entityId: requestRow.id,
          detail: `${clientCode} menarik persetujuan penggunaan data asesmen (UU PDP Pasal 4).`,
        });
      }
    });

    res.json({
      ok: true,
      message: `Persetujuan untuk ${clientCode} telah ditarik dan data narasi/kontak telah dibersihkan dari tampilan aktif.`,
    });
  } catch (err) {
    next(err);
  }
});
