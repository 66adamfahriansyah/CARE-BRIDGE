export type Role = 'kader' | 'konselor';

export type SupportRequestStatus =
  | 'baru'
  | 'dalam_proses'
  | 'perlu_supervisi'
  | 'menunggu_rujukan'
  | 'selesai';

export type ServiceTrack = 'edukasi' | 'kader' | 'konselor' | 'bantuan_segera';

export type SupervisionType = 'terjadwal' | 'konsultasi_segera';

export type SupervisionStatus = 'menunggu' | 'ditinjau' | 'arahan_dikirim' | 'selesai';

export type ReferralStatus = 'direncanakan' | 'dikonfirmasi' | 'selesai';

export type ArticleStatus = 'published' | 'draft';

export type AssessmentType = 'awal' | 'lanjutan';

export type DomainTrendDirection = 'membaik' | 'stabil' | 'perlu_perhatian';

export type DssDecisionAction = 'accepted' | 'modified' | 'rejected';

export type CounselorPlanDecisionType =
  | 'initial_plan'
  | 'maintain_plan'
  | 'adjust_plan'
  | 'referral'
  | 'urgent_followup';

export type PlanStatus = 'belum_ditetapkan' | 'aktif' | 'disesuaikan' | 'rujukan' | 'selesai';

export type SafetyStatus = 'aman' | 'kurang_aman' | 'bahaya_langsung';
export type EmotionalState = 'tenang_terkendali' | 'cemas_sedih_ringan' | 'tertekan_berat';
export type SleepDifficulty = 'tidak_ada' | 'kadang' | 'sering_sulit_tidur';
export type ActivityDifficulty = 'tidak' | 'sedikit' | 'cukup_terganggu' | 'sangat_terganggu';
export type CompanionPreference =
  | 'cukup_informasi'
  | 'ingin_berbicara_kader'
  | 'ingin_konselor'
  | 'butuh_bantuan_segera';

export interface User {
  id: string;
  username: string;
  name: string;
  role: Role;
  title: string;
  locationPost: string;
}

export interface ConsentRecord {
  id: string;
  sessionId: string;
  understoodConfidentiality: boolean;
  agreedToProceed: boolean;
  agreedFollowUpContact: boolean;
  consentTimestamp: string;
  withdrawnAt?: string | null;
}

export interface ScreeningInput {
  understoodConfidentiality: boolean;
  agreedToProceed: boolean;
  isAnonymous: boolean;
  nickname: string;
  ageRange: string;
  locationPost: string;
  agreedFollowUpContact: boolean;
  contactInfo: string;
  safetyStatus: SafetyStatus;
  emotionalState: EmotionalState;
  sleepDifficulty: SleepDifficulty;
  activityDifficulty: ActivityDifficulty;
  primaryNeed: string;
  additionalNotes: string;
  hasTrustedSupport: 'ya' | 'terbatas' | 'tidak_ada';
  practicalNeeds: string[];
  socialSupportNeeded: string[];
  companionPreference: CompanionPreference;
  sendRequestToQueue?: boolean;
}

export interface FollowUpAssessmentInput {
  safetyStatus: SafetyStatus;
  emotionalState: EmotionalState;
  sleepDifficulty: SleepDifficulty;
  activityDifficulty: ActivityDifficulty;
  primaryNeed: string;
  additionalNotes?: string;
  hasTrustedSupport: 'ya' | 'terbatas' | 'tidak_ada';
  practicalNeeds: string[];
  socialSupportNeeded: string[];
  companionPreference: CompanionPreference;
}

export interface MatchedRuleTrace {
  code: string;
  label: string;
  triggeredBy: string[];
  basisInEssay: string;
}

export interface AiDomainSnapshot {
  domain: 'safetyStatus' | 'emotionalState' | 'sleepDifficulty' | 'activityDifficulty';
  label: string;
  levelLabel: string;
  comfortScore: number;
  maxScore: number;
}

export interface AiPatternAnalysis {
  isDraft: true;
  summary: string;
  needIndications: string[];
  highRiskSignal: boolean;
  highRiskReasons: string[];
  domainSnapshot: AiDomainSnapshot[];
  disclaimer: string;
}

export interface DssAlternativeOption {
  id: string;
  decisionType: CounselorPlanDecisionType;
  title: string;
  rationale: string;
  suggestedFocus: string[];
  recommendedNextAssessmentDays: number;
}

export interface DssRecommendation {
  primaryTrack: ServiceTrack;
  priorityLabel: 'Segera (Prioritas Tinggi)' | 'Tinggi' | 'Sedang' | 'Mandiri';
  isNonPrescriptive: true;
  alternatives: DssAlternativeOption[];
}

export interface DecisionResult {
  track: ServiceTrack;
  summaryTitle: string;
  summaryDescription: string;
  reasoningSummary: string;
  needBadgeLabel: string;
  shouldCreateRequest: boolean;
  initialStatus: SupportRequestStatus | null;
  isImmediateHelp: boolean;
  authorityNote: string;
  needsProfessionalValidationNote: string;
  matchedRules: MatchedRuleTrace[];
  recommendedCategories: string[];
  nextSteps: string[];
  disclaimer: string;
  ruleCode: string;
  aiAnalysis: AiPatternAnalysis;
  dssRecommendation: DssRecommendation;
}

export interface ScreeningSession {
  id: string;
  consentId: string;
  anonymousCode: string;
  clientCode?: string | null;
  requestId?: string | null;
  waveNumber: number;
  assessmentType: AssessmentType;
  ageRange: string;
  locationPost: string;
  safetyStatus: SafetyStatus;
  emotionalState: EmotionalState;
  sleepDifficulty: SleepDifficulty;
  primaryNeed: string;
  additionalNotes?: string;
  activityDifficulty: ActivityDifficulty;
  hasTrustedSupport: ScreeningInput['hasTrustedSupport'];
  practicalNeeds: string[];
  socialSupportNeeded: string[];
  companionPreference: CompanionPreference;
  recommendedTrack: ServiceTrack;
  matchedRules: MatchedRuleTrace[];
  aiAnalysis?: AiPatternAnalysis;
  dssRecommendation?: DssRecommendation;
  createdAt: string;
}

export interface DomainComparisonItem {
  domain: 'safetyStatus' | 'emotionalState' | 'sleepDifficulty' | 'activityDifficulty';
  domainLabel: string;
  firstValueLabel: string;
  previousValueLabel: string;
  latestValueLabel: string;
  firstScore: number;
  previousScore: number;
  latestScore: number;
  maxScore: number;
  direction: DomainTrendDirection;
}

export interface LongitudinalTimelinePoint {
  waveNumber: number;
  waveLabel: string;
  assessmentType: AssessmentType;
  createdAt: string;
  rasaAman: number;
  kondisiEmosi: number;
  kualitasTidur: number;
  fungsiAktivitas: number;
  highRiskSignal: boolean;
}

export interface LongitudinalComparison {
  clientCode: string;
  totalWaves: number;
  latestWaveNumber: number;
  overallNarrative: string;
  highRiskSignal: boolean;
  highRiskReasons: string[];
  suggestPlanReview: boolean;
  planReviewReasons: string[];
  domainComparisons: DomainComparisonItem[];
  timelineSeries: LongitudinalTimelinePoint[];
}

export interface CounselingPlan {
  id: string;
  requestId: string;
  clientCode: string;
  planTitle: string;
  focusAreas: string[];
  counselorNotes: string;
  frequencyDays: number;
  nextAssessmentDueAt: string | null;
  planStatus: PlanStatus;
  lastDecisionType: CounselorPlanDecisionType | null;
  lastDssAction: DssDecisionAction | null;
  updatedByName: string;
  updatedAt: string;
}

export interface PlanDecisionRecord {
  id: string;
  requestId: string;
  assessmentSessionId: string | null;
  counselorId: string;
  counselorName: string;
  dssRecommendedTrack: ServiceTrack;
  dssAction: DssDecisionAction;
  decisionType: CounselorPlanDecisionType;
  highRiskReviewed: boolean;
  rationale: string;
  resultingPlanSummary: string;
  createdAt: string;
}

export interface AssessmentReminder {
  id: string;
  requestId: string;
  clientCode: string;
  dueDate: string;
  channelNote: string;
  status: 'terjadwal' | 'diingatkan' | 'selesai';
  createdAt: string;
}

export interface FollowUpRecord {
  id: string;
  requestId: string;
  authorId: string;
  authorName: string;
  authorRole: Role;
  note: string;
  actionType:
    | 'penerimaan'
    | 'catatan_kader'
    | 'pengajuan_supervisi'
    | 'arahan_supervisi'
    | 'tindak_lanjut_konselor'
    | 'keputusan_rencana'
    | 'asesmen_lanjutan'
    | 'rujukan'
    | 'selesai';
  isCounselorOnly: boolean;
  createdAt: string;
}

export interface SupervisionRequest {
  id: string;
  requestId: string;
  anonymousCode: string;
  kaderId: string;
  kaderName: string;
  supervisionType: SupervisionType;
  reason: string;
  kaderSummary: string;
  status: SupervisionStatus;
  counselorId?: string | null;
  counselorName?: string | null;
  counselorGuidance?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReferralRecord {
  id: string;
  requestId: string;
  anonymousCode: string;
  counselorId: string;
  counselorName: string;
  destinationFacility: string;
  referralType: string;
  summaryNote: string;
  status: ReferralStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SupportRequest {
  id: string;
  screeningSessionId?: string | null;
  clientCode?: string | null;
  anonymousCode: string;
  displayName: string;
  ageRange: string;
  locationPost: string;
  contactAllowed: boolean;
  contactInfo?: string | null;
  primaryNeed: string;
  needSummary: string;
  activityDifficulty: string;
  socialSupportInfo: string;
  serviceTrack: ServiceTrack;
  status: SupportRequestStatus;
  sourceType: 'skrining' | 'permintaan_cepat';
  assignedKaderId?: string | null;
  assignedKaderName?: string | null;
  assignedCounselorId?: string | null;
  assignedCounselorName?: string | null;
  counselorFollowUpSummary?: string | null;
  supervisionGuidance?: string | null;
  waveCount?: number;
  hasHighRiskSignal?: boolean;
  needsPlanReview?: boolean;
  planStatus?: PlanStatus;
  nextAssessmentDueAt?: string | null;
  createdAt: string;
  updatedAt: string;
  followUps?: FollowUpRecord[];
  supervisions?: SupervisionRequest[];
  referrals?: ReferralRecord[];
}

export interface LongitudinalCaseBundle {
  clientCode: string;
  request: SupportRequest | null;
  waves: ScreeningSession[];
  comparison: LongitudinalComparison;
  activePlan: CounselingPlan | null;
  decisions: PlanDecisionRecord[];
  reminders: AssessmentReminder[];
}

export interface EducationArticle {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  referenceSource: string;
  status: ArticleStatus;
  authorName: string;
  readTimeMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeDocument {
  id: string;
  title: string;
  content: string;
  category: string;
  referenceSource: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  sender: 'user' | 'assistant';
  content: string;
  sources?: Array<{
    id: string;
    title: string;
    category: string;
    referenceSource: string;
    slug?: string;
  }>;
  isEmergencyFlag?: boolean;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  createdAt: string;
  messages: ChatMessage[];
}

export interface AuditEvent {
  id: string;
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  detail: string;
  createdAt: string;
}

export interface KaderDashboardStats {
  permintaanBaru: number;
  dalamProses: number;
  perluSupervisi: number;
  selesai: number;
  activeAssignedCount: number;
  maxRecommendedCaseload: number;
  isDemoData: boolean;
}

export interface ProcessEvaluationMetrics {
  totalRequests: number;
  followedUpRatePercent: number;
  supervisionTotal: number;
  supervisionHandledCount: number;
  referralTotal: number;
  referralConfirmedOrDoneCount: number;
  aiErrorReportsCount: number;
  longitudinalParticipationRatePercent: number;
  multiWaveCasesCount: number;
  planAdjustedCount: number;
  planMaintainedCount: number;
  highRiskCasesCount: number;
  highRiskReviewedCount: number;
  dssActionBreakdown: {
    accepted: number;
    modified: number;
    rejected: number;
  };
  interpretationNote: string;
}

export interface KonselorDashboardStats {
  permintaanLayanan: number;
  supervisiKader: number;
  kasusLanjutan: number;
  rujukanDiproses: number;
  totalSelesai: number;
  monthlyTrend: Array<{
    month: string;
    permintaan: number;
    supervisi: number;
    selesai: number;
  }>;
  categoryBreakdown: Array<{
    category: string;
    total: number;
  }>;
  statusBreakdown: Array<{
    status: SupportRequestStatus;
    label: string;
    total: number;
  }>;
  processEvaluation: ProcessEvaluationMetrics;
  recentActivities: AuditEvent[];
  isDemoData: boolean;
}
