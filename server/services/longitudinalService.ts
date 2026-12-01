import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  analyzeLongitudinalWaves,
  evaluateScreeningDecision,
} from '../../shared/decisionEngine.js';
import type {
  AiPatternAnalysis,
  AssessmentReminder,
  CompanionPreference,
  CounselingPlan,
  DssRecommendation,
  LongitudinalCaseBundle,
  MatchedRuleTrace,
  PlanDecisionRecord,
  PlanStatus,
  Role,
  ScreeningSession,
  SupportRequest,
} from '../../shared/types.js';
import { queryAll, queryOne } from '../db/database.js';

export function hashMonitoringPin(pin: string): string {
  return crypto.createHash('sha256').update(`carebridge-pin:${pin.trim()}`).digest('hex');
}

export function generateMonitoringPin(): string {
  return String(100000 + Math.floor(Math.random() * 899999));
}

export interface RawScreeningRow {
  id: string;
  consent_id: string;
  anonymous_code: string;
  client_code: string | null;
  access_pin_hash: string | null;
  request_id: string | null;
  wave_number: number;
  assessment_type: 'awal' | 'lanjutan';
  age_range: string;
  location_post: string;
  safety_status: ScreeningSession['safetyStatus'];
  emotional_state: ScreeningSession['emotionalState'];
  sleep_difficulty: ScreeningSession['sleepDifficulty'];
  primary_need: string;
  additional_notes: string;
  activity_difficulty: ScreeningSession['activityDifficulty'];
  has_trusted_support: ScreeningSession['hasTrustedSupport'];
  practical_needs_json: string;
  social_support_needed_json: string;
  service_choice: string;
  recommended_track: ScreeningSession['recommendedTrack'];
  matched_rules_json: string;
  analysis_json: string;
  created_at: string;
}

function normalizeCompanionChoice(choice: string): CompanionPreference {
  if (
    choice === 'cukup_informasi' ||
    choice === 'ingin_berbicara_kader' ||
    choice === 'ingin_konselor' ||
    choice === 'butuh_bantuan_segera'
  ) {
    return choice;
  }
  if (choice === 'konselor') return 'ingin_konselor';
  if (choice === 'kader') return 'ingin_berbicara_kader';
  if (choice === 'bantuan_segera') return 'butuh_bantuan_segera';
  return 'cukup_informasi';
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapScreeningSession(row: RawScreeningRow): ScreeningSession {
  const practicalNeeds = safeJsonParse<string[]>(row.practical_needs_json, ['Tidak ada kebutuhan praktis mendesak']);
  const socialSupportNeeded = safeJsonParse<string[]>(row.social_support_needed_json, ['Informasi praktis cara menenangkan diri']);
  const companionPreference = normalizeCompanionChoice(row.service_choice);
  const storedMatchedRules = safeJsonParse<MatchedRuleTrace[]>(row.matched_rules_json, []);
  const storedAnalysisBundle = safeJsonParse<{
    aiAnalysis?: AiPatternAnalysis;
    dssRecommendation?: DssRecommendation;
  }>(row.analysis_json, {});

  // Always compute crisp fallback AI & DSS layers if row originated before v3
  const fallbackDecision =
    !storedAnalysisBundle.aiAnalysis || !storedAnalysisBundle.dssRecommendation || storedMatchedRules.length === 0
      ? evaluateScreeningDecision({
          understoodConfidentiality: true,
          agreedToProceed: true,
          isAnonymous: true,
          nickname: '',
          ageRange: row.age_range,
          locationPost: row.location_post,
          agreedFollowUpContact: false,
          contactInfo: '',
          safetyStatus: row.safety_status,
          emotionalState: row.emotional_state,
          sleepDifficulty: row.sleep_difficulty,
          activityDifficulty: row.activity_difficulty,
          primaryNeed: row.primary_need,
          additionalNotes: row.additional_notes ?? '',
          hasTrustedSupport: row.has_trusted_support,
          practicalNeeds: practicalNeeds.length > 0 ? practicalNeeds : ['Tidak ada kebutuhan praktis mendesak'],
          socialSupportNeeded:
            socialSupportNeeded.length > 0 ? socialSupportNeeded : ['Informasi praktis cara menenangkan diri'],
          companionPreference,
        })
      : null;

  return {
    id: row.id,
    consentId: row.consent_id,
    anonymousCode: row.anonymous_code,
    clientCode: row.client_code ?? row.anonymous_code.replace('Pengguna #', 'CB-'),
    requestId: row.request_id,
    waveNumber: row.wave_number ?? 1,
    assessmentType: row.assessment_type ?? 'awal',
    ageRange: row.age_range,
    locationPost: row.location_post,
    safetyStatus: row.safety_status,
    emotionalState: row.emotional_state,
    sleepDifficulty: row.sleep_difficulty,
    primaryNeed: row.primary_need,
    additionalNotes: row.additional_notes ?? '',
    activityDifficulty: row.activity_difficulty,
    hasTrustedSupport: row.has_trusted_support,
    practicalNeeds,
    socialSupportNeeded,
    companionPreference,
    recommendedTrack: row.recommended_track,
    matchedRules: storedMatchedRules.length > 0 ? storedMatchedRules : (fallbackDecision?.matchedRules ?? []),
    aiAnalysis: storedAnalysisBundle.aiAnalysis ?? fallbackDecision?.aiAnalysis,
    dssRecommendation: storedAnalysisBundle.dssRecommendation ?? fallbackDecision?.dssRecommendation,
    createdAt: row.created_at,
  };
}

export function getActivePlanForRequest(
  db: DatabaseSync,
  requestId: string,
  includePrivateNotes = true,
): CounselingPlan | null {
  const row = queryOne<{
    id: string;
    request_id: string;
    client_code: string;
    plan_title: string;
    focus_areas_json: string;
    counselor_notes: string;
    frequency_days: number;
    next_assessment_due_at: string | null;
    plan_status: PlanStatus;
    last_decision_type: CounselingPlan['lastDecisionType'];
    last_dss_action: CounselingPlan['lastDssAction'];
    updated_by_name: string;
    updated_at: string;
  }>(db, 'SELECT * FROM counseling_plans WHERE request_id = ?', requestId);

  if (!row) return null;
  return {
    id: row.id,
    requestId: row.request_id,
    clientCode: row.client_code,
    planTitle: row.plan_title,
    focusAreas: safeJsonParse<string[]>(row.focus_areas_json, []),
    counselorNotes: includePrivateNotes ? row.counselor_notes : '',
    frequencyDays: row.frequency_days,
    nextAssessmentDueAt: row.next_assessment_due_at,
    planStatus: row.plan_status,
    lastDecisionType: row.last_decision_type,
    lastDssAction: row.last_dss_action,
    updatedByName: row.updated_by_name,
    updatedAt: row.updated_at,
  };
}

export function getWavesForCase(
  db: DatabaseSync,
  params: { requestId?: string | null; clientCode?: string | null; screeningSessionId?: string | null },
): ScreeningSession[] {
  let rows: RawScreeningRow[] = [];
  if (params.clientCode) {
    rows = queryAll<RawScreeningRow>(
      db,
      `SELECT s.* FROM screening_sessions s
       JOIN consent_records c ON c.id = s.consent_id
       WHERE s.client_code = ? AND c.withdrawn_at IS NULL
       ORDER BY s.wave_number ASC, s.created_at ASC`,
      params.clientCode,
    );
  }
  if (rows.length === 0 && params.requestId) {
    rows = queryAll<RawScreeningRow>(
      db,
      `SELECT s.* FROM screening_sessions s
       JOIN consent_records c ON c.id = s.consent_id
       WHERE s.request_id = ? AND c.withdrawn_at IS NULL
       ORDER BY s.wave_number ASC, s.created_at ASC`,
      params.requestId,
    );
  }
  if (rows.length === 0 && params.screeningSessionId) {
    rows = queryAll<RawScreeningRow>(
      db,
      `SELECT s.* FROM screening_sessions s
       JOIN consent_records c ON c.id = s.consent_id
       WHERE s.id = ? AND c.withdrawn_at IS NULL`,
      params.screeningSessionId,
    );
  }
  return rows.map(mapScreeningSession);
}

export function buildLongitudinalBundle(
  db: DatabaseSync,
  options: {
    request: SupportRequest | null;
    clientCode: string;
    viewerRole: Role | 'konseli';
  },
): LongitudinalCaseBundle {
  const isKonselor = options.viewerRole === 'konselor';
  const req = options.request;
  const waves = getWavesForCase(db, {
    requestId: req?.id ?? null,
    clientCode: options.clientCode,
    screeningSessionId: req?.screeningSessionId ?? null,
  });

  const activePlan = req ? getActivePlanForRequest(db, req.id, isKonselor) : null;
  const comparison = analyzeLongitudinalWaves(waves, activePlan);

  const decisions: PlanDecisionRecord[] =
    req && isKonselor
      ? queryAll<{
          id: string;
          request_id: string;
          assessment_session_id: string | null;
          counselor_id: string;
          counselor_name: string;
          dss_recommended_track: PlanDecisionRecord['dssRecommendedTrack'];
          dss_action: PlanDecisionRecord['dssAction'];
          decision_type: PlanDecisionRecord['decisionType'];
          high_risk_reviewed: number;
          rationale: string;
          resulting_plan_summary: string;
          created_at: string;
        }>(
          db,
          'SELECT * FROM plan_decision_records WHERE request_id = ? ORDER BY created_at DESC',
          req.id,
        ).map((d) => ({
          id: d.id,
          requestId: d.request_id,
          assessmentSessionId: d.assessment_session_id,
          counselorId: d.counselor_id,
          counselorName: d.counselor_name,
          dssRecommendedTrack: d.dss_recommended_track,
          dssAction: d.dss_action,
          decisionType: d.decision_type,
          highRiskReviewed: d.high_risk_reviewed === 1,
          rationale: d.rationale,
          resultingPlanSummary: d.resulting_plan_summary,
          createdAt: d.created_at,
        }))
      : [];

  const reminders: AssessmentReminder[] = queryAll<{
    id: string;
    request_id: string;
    client_code: string;
    due_date: string;
    channel_note: string;
    status: AssessmentReminder['status'];
    created_at: string;
  }>(
    db,
    'SELECT * FROM assessment_reminders WHERE client_code = ? OR request_id = ? ORDER BY due_date DESC',
    options.clientCode,
    req?.id ?? '',
  ).map((r) => ({
    id: r.id,
    requestId: r.request_id,
    clientCode: r.client_code,
    dueDate: r.due_date,
    channelNote: r.channel_note,
    status: r.status,
    createdAt: r.created_at,
  }));

  const safeRequest: SupportRequest | null = req
    ? isKonselor
      ? req
      : {
          ...req,
          counselorFollowUpSummary: null,
          contactInfo: options.viewerRole === 'konseli' ? null : req.contactInfo,
        }
    : null;

  return {
    clientCode: options.clientCode,
    request: safeRequest,
    waves,
    comparison,
    activePlan,
    decisions,
    reminders,
  };
}

export function enrichSupportRequestsWithLongitudinal(
  db: DatabaseSync,
  requests: SupportRequest[],
): SupportRequest[] {
  return requests.map((req) => {
    const clientCode = req.clientCode ?? req.anonymousCode.replace('Pengguna #', 'CB-');
    const waves = getWavesForCase(db, {
      requestId: req.id,
      clientCode,
      screeningSessionId: req.screeningSessionId ?? null,
    });
    const plan = getActivePlanForRequest(db, req.id, false);
    const comparison = analyzeLongitudinalWaves(waves, plan);

    const isDirectHighRiskTrack =
      req.serviceTrack === 'bantuan_segera' && req.status !== 'selesai';

    return {
      ...req,
      clientCode,
      waveCount: waves.length,
      hasHighRiskSignal: comparison.highRiskSignal || isDirectHighRiskTrack,
      needsPlanReview: comparison.suggestPlanReview && req.status !== 'selesai',
      planStatus: plan?.planStatus ?? 'belum_ditetapkan',
      nextAssessmentDueAt: plan?.nextAssessmentDueAt ?? null,
    };
  });
}
