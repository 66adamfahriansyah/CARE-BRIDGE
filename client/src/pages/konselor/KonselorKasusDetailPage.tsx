import React, { useCallback, useEffect, useState } from 'react';
import {
  DECISION_TYPE_LABEL,
  DSS_ACTION_LABEL,
  SERVICE_TRACK_LABEL,
} from '@shared/status';
import type {
  CounselorPlanDecisionType,
  DssAlternativeOption,
  DssDecisionAction,
  LongitudinalCaseBundle,
  SupportRequestStatus,
} from '@shared/types';
import {
  ArrowLeft,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  GitBranch,
  History,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { DashboardLayout } from '@/components/DashboardLayout';
import { ErrorState, SkeletonRows } from '@/components/EmptyState';
import { LongitudinalTrendView } from '@/components/LongitudinalTrendView';
import { PlanStatusBadge, StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api } from '@/services/api';
import { formatDateTime } from '@/utils/formatTime';

export function KonselorKasusDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();

  const [bundle, setBundle] = useState<LongitudinalCaseBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Decision Form State (Lampiran 1 Decision Flow)
  const [dssAction, setDssAction] = useState<DssDecisionAction>('accepted');
  const [decisionType, setDecisionType] = useState<CounselorPlanDecisionType>('initial_plan');
  const [planTitle, setPlanTitle] = useState('');
  const [focusAreasText, setFocusAreasText] = useState('');
  const [rationale, setRationale] = useState('');
  const [nextAssessmentDays, setNextAssessmentDays] = useState(14);
  const [highRiskReviewed, setHighRiskReviewed] = useState(false);
  const [requestStatusAfter, setRequestStatusAfter] =
    useState<Exclude<SupportRequestStatus, 'baru'>>('dalam_proses');
  const [destinationFacility, setDestinationFacility] = useState(
    'RSUD dr. Zainoel Abidin (RSUDZA) Banda Aceh',
  );
  const [referralType, setReferralType] = useState('Layanan Psikologi Klinis / Psikiatri');
  const [saving, setSaving] = useState(false);

  // Manual Reminder Form
  const [remDays, setRemDays] = useState(7);
  const [remNote, setRemNote] = useState('Pengingat pengisian asesmen lanjutan via platform daring');
  const [savingReminder, setSavingReminder] = useState(false);

  const loadBundle = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.requests.getLongitudinal(id);
      const b = res.bundle;
      setBundle(b);

      // Smart defaults mapped cleanly to Lampiran 1 decision state (never overwriting existing data)
      const latestWave = b.waves[b.waves.length - 1];
      if (b.comparison.highRiskSignal) {
        setDecisionType('urgent_followup');
        setNextAssessmentDays(3);
        setRequestStatusAfter('perlu_supervisi');
      } else if (b.activePlan && b.comparison.suggestPlanReview && b.waves.length >= 2) {
        setDecisionType('adjust_plan');
        setNextAssessmentDays(7);
        setRequestStatusAfter('dalam_proses');
      } else if (b.activePlan) {
        setDecisionType('maintain_plan');
        setNextAssessmentDays(b.activePlan.frequencyDays || 14);
        setRequestStatusAfter('dalam_proses');
      } else {
        setDecisionType('initial_plan');
        setNextAssessmentDays(
          latestWave?.dssRecommendation?.alternatives[0]?.recommendedNextAssessmentDays ?? 14,
        );
      }

      if (b.activePlan) {
        setPlanTitle(b.activePlan.planTitle);
        setFocusAreasText(b.activePlan.focusAreas.join(', '));
      } else {
        const firstAlt = latestWave?.dssRecommendation?.alternatives[0];
        setPlanTitle(
          firstAlt?.title.replace(/^Alternatif.*?:\s*/i, '') ||
            `Rencana Pendampingan ${b.request?.primaryNeed ?? 'Konseling'}`,
        );
        setFocusAreasText(
          firstAlt?.suggestedFocus.join(', ') || b.request?.primaryNeed || 'Stabilisasi emosional',
        );
      }
      setHighRiskReviewed(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat analisis kasus longitudinal.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadBundle();
    const onReset = () => loadBundle();
    window.addEventListener('cb:demo-reset', onReset);
    return () => window.removeEventListener('cb:demo-reset', onReset);
  }, [loadBundle]);

  const applyDssAlternative = (alt: DssAlternativeOption) => {
    setDssAction('accepted');
    setDecisionType(alt.decisionType);
    setPlanTitle(alt.title.replace(/^Alternatif.*?:\s*|^Prioritas.*?:\s*/i, ''));
    setFocusAreasText(alt.suggestedFocus.join(', '));
    setNextAssessmentDays(alt.recommendedNextAssessmentDays);
    if (alt.decisionType === 'referral') {
      setRequestStatusAfter('menunggu_rujukan');
    } else if (alt.decisionType === 'urgent_followup') {
      setRequestStatusAfter('perlu_supervisi');
    } else {
      setRequestStatusAfter('dalam_proses');
    }
    showToast('Alternatif DSS dimuat ke form keputusan — silakan tinjau atau modifikasi');
  };

  const handleSaveDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !bundle) return;

    if (bundle.comparison.highRiskSignal && !highRiskReviewed) {
      showToast('Centang konfirmasi peninjauan sinyal risiko tinggi terlebih dahulu', {
        variant: 'error',
      });
      return;
    }

    const focusAreas = focusAreasText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (focusAreas.length === 0) {
      showToast('Tentukan minimal satu fokus pendampingan', { variant: 'error' });
      return;
    }

    setSaving(true);
    try {
      const latestWave = bundle.waves[bundle.waves.length - 1];
      const res = await api.requests.savePlanDecision(id, {
        assessmentSessionId: latestWave?.id,
        dssAction,
        decisionType,
        planTitle: planTitle.trim(),
        focusAreas,
        rationale: rationale.trim(),
        nextAssessmentDays,
        highRiskReviewed: bundle.comparison.highRiskSignal ? highRiskReviewed : false,
        requestStatusAfter: decisionType === 'referral' ? 'menunggu_rujukan' : requestStatusAfter,
        destinationFacility: decisionType === 'referral' ? destinationFacility : undefined,
        referralType: decisionType === 'referral' ? referralType : undefined,
      });
      setBundle(res.bundle);
      setRationale('');
      showToast(`Keputusan konselor tersimpan (${DECISION_TYPE_LABEL[decisionType]})`);
    } catch (err) {
      showToast('Gagal menyimpan keputusan konselor', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSavingReminder(true);
    try {
      const dueDate = new Date(Date.now() + remDays * 86400_000).toISOString();
      await api.requests.createReminder(id, { dueDate, channelNote: remNote });
      showToast('Jadwal pengingat asesmen berhasil ditambahkan');
      await loadBundle();
    } catch (err) {
      showToast('Gagal menjadwalkan pengingat', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingReminder(false);
    }
  };

  return (
    <DashboardLayout
      title={`Peninjauan Kasus & Pemantauan Longitudinal${bundle ? ` — ${bundle.clientCode}` : ''}`}
      subtitle="Memisahkan Hasil Skrining, Draf Analisis Pola AI, Alternatif DSS, dan Keputusan Akhir Konselor"
      onDemoReset={loadBundle}
    >
      <div className="mb-4 flex items-center justify-between">
        <Link
          to="/konselor/permintaan"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2 text-xs font-bold text-[#135D43] hover:bg-[#EFF8F3]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Daftar Permintaan
        </Link>
      </div>

      {loading ? (
        <SkeletonRows rows={6} />
      ) : errorMsg || !bundle ? (
        <ErrorState message={errorMsg || 'Data kasus tidak tersedia.'} onRetry={loadBundle} />
      ) : (
        <div className="cb-step-enter space-y-6">
          {/* Case Summary Header */}
          <div className="cb-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-lg font-extrabold text-[#135D43]">
                    {bundle.clientCode}
                  </span>
                  <span className="text-sm font-bold text-[#47655B]">
                    ({bundle.request?.anonymousCode})
                  </span>
                  {bundle.request && <StatusBadge status={bundle.request.status} />}
                  <PlanStatusBadge
                    status={bundle.activePlan?.planStatus ?? 'belum_ditetapkan'}
                  />
                </div>
                <p className="mt-1 text-sm font-bold text-[#0E2D24]">
                  {bundle.request?.primaryNeed} —{' '}
                  <span className="font-medium text-[#47655B]">{bundle.request?.locationPost}</span>
                </p>
                {bundle.request && (
                  <p className="mt-1 text-xs text-[#47655B]">
                    Jalur Awal: <strong>{SERVICE_TRACK_LABEL[bundle.request.serviceTrack]}</strong>{' '}
                    • Kontak:{' '}
                    {bundle.request.contactAllowed && bundle.request.contactInfo
                      ? bundle.request.contactInfo
                      : 'Anonim tanpa kontak langsung'}
                  </p>
                )}
              </div>

              {bundle.activePlan && (
                <div className="rounded-xl border border-[#CBE5D7] bg-[#EFF8F3] px-4 py-2.5 text-xs">
                  <p className="font-bold text-[#135D43]">
                    Rencana Berjalan: {bundle.activePlan.planTitle}
                  </p>
                  {bundle.activePlan.nextAssessmentDueAt && (
                    <p className="mt-0.5 text-[#28473D]">
                      Asesmen Berikutnya: {formatDateTime(bundle.activePlan.nextAssessmentDueAt)}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 1. Longitudinal Monitoring Trends & Wave History */}
          {bundle.waves.length > 0 ? (
            <LongitudinalTrendView
              comparison={bundle.comparison}
              waves={bundle.waves}
              isCounselorView={true}
            />
          ) : (
            <div className="cb-card p-5 text-sm text-[#47655B]">
              Kasus ini berasal dari permintaan cepat tanpa pengisian skrining awal (belum ada data
              gelombang asesmen). Anda tetap dapat menetapkan rencana pendampingan di bawah.
            </div>
          )}

          {/* 2. Separated AI Pattern Draft + DSS Alternatives */}
          {bundle.waves.length > 0 && (
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Left: AI Pattern Analysis (Draft Only) */}
              {bundle.waves[bundle.waves.length - 1].aiAnalysis && (
                <div className="cb-card border-[#DCCDFC] bg-[#FAF7FF] p-5 lg:col-span-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EFE7FE] px-2.5 py-1 text-[11px] font-extrabold uppercase text-[#6D28D9]">
                      <BrainCircuit className="h-3.5 w-3.5" />
                      Draf Analisis Pola AI (Gelombang Terbaru)
                    </span>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[#2F1D54]">
                    {bundle.waves[bundle.waves.length - 1].aiAnalysis?.summary}
                  </p>
                  <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs text-[#4C3575]">
                    {bundle.waves[bundle.waves.length - 1].aiAnalysis?.needIndications.map(
                      (ind, idx) => (
                        <li key={idx}>{ind}</li>
                      ),
                    )}
                  </ul>
                  <p className="mt-3 text-[11px] font-medium text-[#5B478A]">
                    {bundle.waves[bundle.waves.length - 1].aiAnalysis?.disclaimer}
                  </p>
                </div>
              )}

              {/* Right: DSS Non-Prescriptive Alternatives */}
              {bundle.waves[bundle.waves.length - 1].dssRecommendation && (
                <div className="cb-card p-5 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#E6F7F5] px-2.5 py-1 text-[11px] font-extrabold uppercase text-[#0F766E]">
                      <GitBranch className="h-3.5 w-3.5" />
                      Alternatif DSS (Tidak Preskriptif)
                    </span>
                    <span className="text-xs font-bold text-[#0F766E]">
                      Prioritas:{' '}
                      {bundle.waves[bundle.waves.length - 1].dssRecommendation?.priorityLabel}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#47655B]">
                    Klik alternatif di bawah untuk memuat saran ke form keputusan, lalu tentukan
                    apakah Anda menerima, memodifikasi, atau menolak rekomendasi tersebut.
                  </p>

                  <div className="mt-3 space-y-2.5">
                    {bundle.waves[bundle.waves.length - 1].dssRecommendation?.alternatives.map(
                      (alt) => (
                        <div
                          key={alt.id}
                          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#DCEAE3] bg-[#F8FCFA] p-3.5 text-xs"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="font-extrabold text-[#0E2D24]">{alt.title}</p>
                            <p className="text-[#47655B]">{alt.rationale}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => applyDssAlternative(alt)}
                            className="shrink-0 rounded-lg border border-[#135D43]/30 bg-white px-3 py-1.5 font-bold text-[#135D43] hover:bg-[#135D43] hover:text-white"
                          >
                            Muat ke Keputusan
                          </button>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. Counselor Decision Engine Form (Lampiran 1 Decision Flow) */}
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={handleSaveDecision} className="cb-card-elevated space-y-4 p-6 lg:col-span-7">
              <div className="border-b border-[#EAF2EE] pb-3">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0E2D24] sm:text-lg">
                  <ClipboardCheck className="h-5 w-5 text-[#135D43]" />
                  Keputusan Konselor &amp; Penetapan Rencana (Alur Evaluasi)
                </h2>
                <p className="mt-0.5 text-xs text-[#47655B]">
                  Konselor memegang keputusan akhir: tetapkan rencana awal, pertahankan rencana
                  berjalan, sesuaikan rencana, atau tetapkan rujukan.
                </p>
              </div>

              {/* Sikap Konselor terhadap DSS */}
              <div>
                <label className="block text-xs font-bold text-[#0E2D24]">
                  1. Sikap Profesional terhadap Alternatif DSS
                </label>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {(['accepted', 'modified', 'rejected'] as DssDecisionAction[]).map((act) => (
                    <button
                      key={act}
                      type="button"
                      onClick={() => setDssAction(act)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors ${
                        dssAction === act
                          ? 'border-2 border-[#135D43] bg-[#ECF8F1] text-[#135D43]'
                          : 'border-[#DCEAE3] bg-white text-[#47655B] hover:bg-[#F5FBF8]'
                      }`}
                    >
                      {DSS_ACTION_LABEL[act]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cabang Keputusan Lampiran 1 */}
              <div>
                <label className="block text-xs font-bold text-[#0E2D24]">
                  2. Keputusan Rencana Konseling
                </label>
                <select
                  value={decisionType}
                  onChange={(e) => setDecisionType(e.target.value as CounselorPlanDecisionType)}
                  className="mt-1.5 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0E2D24]"
                >
                  <option value="initial_plan">{DECISION_TYPE_LABEL.initial_plan}</option>
                  <option value="maintain_plan">{DECISION_TYPE_LABEL.maintain_plan}</option>
                  <option value="adjust_plan">{DECISION_TYPE_LABEL.adjust_plan}</option>
                  <option value="referral">{DECISION_TYPE_LABEL.referral}</option>
                  <option value="urgent_followup">{DECISION_TYPE_LABEL.urgent_followup}</option>
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#0E2D24]">
                    Judul Rencana Konseling / Tindak Lanjut
                  </label>
                  <input
                    type="text"
                    required
                    value={planTitle}
                    onChange={(e) => setPlanTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0E2D24]">
                    Jadwal Asesmen Lanjutan Berikutnya
                  </label>
                  <select
                    value={nextAssessmentDays}
                    onChange={(e) => setNextAssessmentDays(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2 text-sm"
                  >
                    <option value={3}>3 hari lagi (Pemantauan Intensif)</option>
                    <option value={7}>7 hari lagi (Mingguan)</option>
                    <option value={14}>14 hari lagi (Standar 2 Minggu)</option>
                    <option value={21}>21 hari lagi</option>
                    <option value={30}>30 hari lagi (Bulanan)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0E2D24]">
                  Fokus Pendampingan (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  required
                  value={focusAreasText}
                  onChange={(e) => setFocusAreasText(e.target.value)}
                  placeholder="Contoh: Regulasi tidur, Dukungan keluarga, Evaluasi koping"
                  className="mt-1 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2 text-sm"
                />
              </div>

              {decisionType === 'referral' && (
                <div className="grid gap-3 rounded-xl border border-[#B8EAE4] bg-[#E6F7F5]/60 p-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-[#0F766E]">
                      Fasilitas Tujuan Rujukan
                    </label>
                    <input
                      type="text"
                      required
                      value={destinationFacility}
                      onChange={(e) => setDestinationFacility(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#B8EAE4] bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0F766E]">
                      Jenis Layanan Rujukan
                    </label>
                    <input
                      type="text"
                      required
                      value={referralType}
                      onChange={(e) => setReferralType(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#B8EAE4] bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#0E2D24]">
                  Pertimbangan Profesional Konselor
                </label>
                <textarea
                  rows={3}
                  required
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  placeholder="Jelaskan dasar evaluasi klinis/kontekstual atas perkembangan konseli dan alasan memilih keputusan di atas..."
                  className="mt-1 w-full rounded-xl border border-[#CFE3D8] p-3 text-sm"
                />
              </div>

              {decisionType !== 'referral' && (
                <div>
                  <label className="block text-xs font-bold text-[#0E2D24]">
                    Status Kasus Setelah Keputusan
                  </label>
                  <select
                    value={requestStatusAfter}
                    onChange={(e) =>
                      setRequestStatusAfter(
                        e.target.value as Exclude<SupportRequestStatus, 'baru'>,
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2 text-sm"
                  >
                    <option value="dalam_proses">Dalam Proses (Pemantauan Berjalan)</option>
                    <option value="perlu_supervisi">Perlu Supervisi / Tindak Lanjut Khusus</option>
                    <option value="selesai">Selesai (Evaluasi Akhir Tercapai)</option>
                  </select>
                </div>
              )}

              {bundle.comparison.highRiskSignal && (
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border-2 border-[#E66767] bg-[#FFF2F2] p-3.5 text-xs font-bold text-[#7A1818]">
                  <input
                    type="checkbox"
                    checked={highRiskReviewed}
                    onChange={(e) => setHighRiskReviewed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#D92D20]"
                  />
                  <span className="inline-flex items-start gap-1.5">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-[#D92D20]" />
                    Saya menyatakan telah meninjau sinyal risiko tinggi beserta jawaban pemicunya
                    dan menetapkan tindak lanjut atau rujukan sesuai prosedur.
                  </span>
                </label>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#135D43] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#0E4834] disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menyimpan Keputusan...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Simpan Keputusan Konselor
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Right Sidebar: Decision Audit History + Assessment Reminders */}
            <div className="space-y-5 lg:col-span-5">
              <div className="cb-card p-5">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0E2D24]">
                  <History className="h-4 w-4 text-[#1D65C1]" />
                  Jejak Keputusan Konselor &amp; Audit DSS ({bundle.decisions.length})
                </h3>
                {bundle.decisions.length === 0 ? (
                  <p className="mt-3 text-xs text-[#5B7A6F]">
                    Belum ada keputusan rencana formal yang dicatat untuk kasus ini.
                  </p>
                ) : (
                  <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto pr-1">
                    {bundle.decisions.map((dec) => (
                      <div
                        key={dec.id}
                        className="rounded-xl border border-[#EAF2EE] bg-[#F8FCFA] p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-extrabold text-[#135D43]">
                            {DECISION_TYPE_LABEL[dec.decisionType]}
                          </span>
                          <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#1D65C1]">
                            {DSS_ACTION_LABEL[dec.dssAction]}
                          </span>
                        </div>
                        <p className="mt-1 font-medium text-[#0E2D24]">{dec.resultingPlanSummary}</p>
                        <p className="mt-1 text-[#47655B]">{dec.rationale}</p>
                        <p className="mt-1 text-[11px] text-[#6A837B]">
                          {dec.counselorName} • {formatDateTime(dec.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="cb-card p-5">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0E2D24]">
                  <CalendarClock className="h-4 w-4 text-[#135D43]" />
                  Jadwal &amp; Pengingat Asesmen Berkala ({bundle.reminders.length})
                </h3>
                <div className="mt-3 space-y-2">
                  {bundle.reminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#EAF2EE] bg-[#F8FCFA] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#0E2D24]">{rem.channelNote}</p>
                        <p className="text-[11px] text-[#5B7A6F]">
                          Jatuh tempo: {formatDateTime(rem.dueDate)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#135D43]">
                        {rem.status}
                      </span>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddReminder} className="mt-4 space-y-2 border-t border-[#EAF2EE] pt-3">
                  <p className="text-xs font-bold text-[#0E2D24]">Kirim / Tambah Jadwal Pengingat</p>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={remDays}
                      onChange={(e) => setRemDays(Number(e.target.value))}
                      className="rounded-lg border border-[#CFE3D8] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value={3}>+3 hari</option>
                      <option value={7}>+7 hari</option>
                      <option value={14}>+14 hari</option>
                    </select>
                    <input
                      type="text"
                      value={remNote}
                      onChange={(e) => setRemNote(e.target.value)}
                      className="col-span-2 rounded-lg border border-[#CFE3D8] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingReminder}
                    className="w-full rounded-lg border border-[#135D43] bg-[#EFF8F3] px-3 py-1.5 text-xs font-bold text-[#135D43] hover:bg-[#135D43] hover:text-white"
                  >
                    {savingReminder ? 'Menjadwalkan...' : 'Jadwalkan Pengingat Asesmen'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
