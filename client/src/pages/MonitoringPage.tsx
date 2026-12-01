import React, { useEffect, useState } from 'react';
import type {
  CompanionPreference,
  EmotionalState,
  LongitudinalCaseBundle,
  SafetyStatus,
  SleepDifficulty,
} from '@shared/types';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ClipboardPlus,
  HeartHandshake,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { EscalationBanner } from '@/components/EscalationBanner';
import { LongitudinalTrendView } from '@/components/LongitudinalTrendView';
import { Modal } from '@/components/Modal';
import { PrototypeBanner } from '@/components/PrototypeBanner';
import { PublicFooter } from '@/components/PublicFooter';
import { PublicHeader } from '@/components/PublicHeader';
import { PlanStatusBadge, StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api } from '@/services/api';
import { formatDateTime } from '@/utils/formatTime';

const DEMO_CASES = [
  {
    code: 'CB-1039',
    pin: '123456',
    label: 'Stabilisasi (2 Gelombang — Rencana Dipertahankan)',
    badge: 'bg-[#E7F7EE] text-[#157347] border-[#BEEAD2]',
  },
  {
    code: 'CB-1037',
    pin: '123456',
    label: 'Perlu Peninjauan (2 Gelombang — Keluhan Tidur Meningkat)',
    badge: 'bg-[#FFF4E5] text-[#C2610C] border-[#FDE2BA]',
  },
  {
    code: 'CB-1045',
    pin: '123456',
    label: 'Sinyal Risiko Tinggi (Gelombang 2 Memicu Eskalasi)',
    badge: 'bg-[#FDECEC] text-[#B42318] border-[#F5C2C2]',
  },
];

export function MonitoringPage() {
  const location = useLocation();
  const { showToast } = useToast();
  const navState = location.state as { clientCode?: string; accessPin?: string } | null;

  const [clientCode, setClientCode] = useState(navState?.clientCode ?? '');
  const [pin, setPin] = useState(navState?.accessPin ?? '');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [bundle, setBundle] = useState<LongitudinalCaseBundle | null>(null);

  // Follow-up assessment wave state
  const [formOpen, setFormOpen] = useState(false);
  const [safetyStatus, setSafetyStatus] = useState<SafetyStatus>('aman');
  const [emotionalState, setEmotionalState] = useState<EmotionalState>('cemas_sedih_ringan');
  const [sleepDifficulty, setSleepDifficulty] = useState<SleepDifficulty>('kadang');
  const [activityDifficulty, setActivityDifficulty] = useState<
    'tidak' | 'sedikit' | 'cukup_terganggu' | 'sangat_terganggu'
  >('sedikit');
  const [primaryNeed, setPrimaryNeed] = useState('Pemantauan dukungan emosional & rutinitas');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [hasTrustedSupport, setHasTrustedSupport] = useState<'ya' | 'terbatas' | 'tidak_ada'>('ya');
  const [companionPreference, setCompanionPreference] =
    useState<CompanionPreference>('ingin_berbicara_kader');
  const [submittingWave, setSubmittingWave] = useState(false);

  // Privacy consent withdrawal modal (UU PDP Pasal 4)
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  const performLookup = async (code: string, accessPin: string) => {
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await api.monitoring.lookup(code, accessPin);
      setBundle(res.bundle);
      setClientCode(res.bundle.clientCode);
      setPin(accessPin);
      const latest = res.bundle.waves[res.bundle.waves.length - 1];
      if (latest) {
        setSafetyStatus(latest.safetyStatus);
        setEmotionalState(latest.emotionalState);
        setSleepDifficulty(latest.sleepDifficulty);
        setActivityDifficulty(latest.activityDifficulty);
        setPrimaryNeed(latest.primaryNeed);
        setHasTrustedSupport(latest.hasTrustedSupport);
        setCompanionPreference(latest.companionPreference);
      }
    } catch (err) {
      setBundle(null);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuka data pemantauan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (navState?.clientCode && navState?.accessPin) {
      performLookup(navState.clientCode, navState.accessPin);
    }
  }, [navState?.clientCode, navState?.accessPin]);

  useEffect(() => {
    const onCleared = () => {
      setBundle(null);
      setClientCode('');
      setPin('');
      setFormOpen(false);
    };
    window.addEventListener('cb:session-cleared', onCleared);
    return () => window.removeEventListener('cb:session-cleared', onCleared);
  }, []);

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientCode.trim() || !pin.trim()) {
      setErrorMsg('Isi Kode Pemantauan dan PIN terlebih dahulu.');
      return;
    }
    performLookup(clientCode, pin);
  };

  const handleSubmitWave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle) return;
    setSubmittingWave(true);
    try {
      const res = await api.monitoring.submitAssessment(bundle.clientCode, {
        accessPin: pin,
        safetyStatus,
        emotionalState,
        sleepDifficulty,
        activityDifficulty,
        primaryNeed: primaryNeed.trim() || 'Asesmen lanjutan berkala',
        additionalNotes: additionalNotes.trim(),
        hasTrustedSupport,
        practicalNeeds: ['Tidak ada kebutuhan praktis mendesak'],
        socialSupportNeeded: ['Evaluasi perkembangan konseling'],
        companionPreference,
      });
      setBundle(res.bundle);
      setFormOpen(false);
      setAdditionalNotes('');
      showToast(`Asesmen lanjutan Gelombang ${res.waveNumber} tersimpan`, {
        description: res.bundle.comparison.highRiskSignal
          ? 'Sistem mendeteksi sinyal risiko tinggi dan meneruskan notifikasi ke konselor.'
          : 'Grafik tren perkembangan Anda telah diperbarui.',
      });
    } catch (err) {
      showToast('Gagal menyimpan asesmen lanjutan', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSubmittingWave(false);
    }
  };

  const handleWithdrawConsent = async () => {
    if (!bundle) return;
    setWithdrawing(true);
    try {
      const res = await api.monitoring.withdrawConsent(bundle.clientCode, pin);
      setWithdrawOpen(false);
      setBundle(null);
      setClientCode('');
      setPin('');
      showToast('Persetujuan data ditarik', {
        description: res.message,
        variant: 'info',
      });
    } catch (err) {
      showToast('Gagal menarik persetujuan', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F5FBF8]">
      <PrototypeBanner />
      <PublicHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CBE5D7] bg-white px-3 py-1 text-xs font-bold text-[#135D43]">
              <CalendarClock className="h-3.5 w-3.5" />
              Lapis 2 Platform Daring — Pemantauan Berkala (Longitudinal Monitoring)
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-[#0E2D24] sm:text-3xl">
              Asesmen Lanjutan &amp; Tren Perkembangan Konseli
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#47655B]">
              Masukkan Kode Pemantauan &amp; PIN untuk mengisi asesmen lanjutan secara berkala,
              membandingkan perubahan kondisi antarwaktu, atau mengelola persetujuan data (UU PDP).
            </p>
          </div>
          {bundle && (
            <button
              type="button"
              onClick={() => {
                setBundle(null);
                setFormOpen(false);
              }}
              className="rounded-xl border border-[#CFE3D8] bg-white px-4 py-2 text-xs font-bold text-[#135D43] hover:bg-[#EFF8F3]"
            >
              Ganti Kode Pemantauan
            </button>
          )}
        </div>

        {!bundle ? (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Access Lookup Form */}
            <div className="cb-card-elevated p-6 sm:p-8 lg:col-span-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EBF7F0] text-[#135D43]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#0E2D24]">
                    Buka Catatan Pemantauan Anda
                  </h2>
                  <p className="text-xs text-[#47655B]">
                    Kode dan PIN diberikan setelah Anda menyelesaikan Skrining Awal.
                  </p>
                </div>
              </div>

              <form onSubmit={handleLookupSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="cb-monitor-code" className="block text-sm font-bold text-[#0E2D24]">
                    Kode Pemantauan
                  </label>
                  <input
                    id="cb-monitor-code"
                    type="text"
                    value={clientCode}
                    onChange={(e) => setClientCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: CB-1039"
                    className="mt-1.5 w-full rounded-xl border border-[#CFE3D8] bg-[#FAFDFB] px-4 py-2.5 font-mono text-sm uppercase"
                  />
                </div>

                <div>
                  <label htmlFor="cb-monitor-pin" className="block text-sm font-bold text-[#0E2D24]">
                    PIN Akses (6 digit)
                  </label>
                  <input
                    id="cb-monitor-pin"
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Masukkan PIN akses Anda"
                    className="mt-1.5 w-full rounded-xl border border-[#CFE3D8] bg-[#FAFDFB] px-4 py-2.5 font-mono text-sm"
                  />
                </div>

                {errorMsg && (
                  <p role="alert" className="rounded-xl bg-[#FDECEC] px-3.5 py-2.5 text-xs font-semibold text-[#C93434]">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#135D43] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#0E4834] disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Memverifikasi...
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      Buka Riwayat &amp; Asesmen Lanjutan
                    </>
                  )}
                </button>
              </form>

              <div className="mt-5 border-t border-[#EAF2EE] pt-4 text-xs text-[#47655B]">
                Belum pernah melakukan skrining?{' '}
                <Link to="/skrining" className="font-bold text-[#135D43] underline">
                  Mulai Skrining Awal →
                </Link>
              </div>
            </div>

            {/* Quick Demo Showcase */}
            <div className="cb-card p-6 lg:col-span-6">
              <h2 className="text-base font-extrabold text-[#0E2D24]">
                Contoh Simulasi Pemantauan Longitudinal (Demo)
              </h2>
              <p className="mt-1 text-xs text-[#47655B]">
                Pilih salah satu kasus simulasi di bawah untuk melihat bagaimana perbandingan
                antargelombang bekerja pada skenario berbeda (PIN demo: <code>123456</code>):
              </p>

              <div className="mt-4 space-y-3">
                {DEMO_CASES.map((item) => (
                  <div
                    key={item.code}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCEAE3] bg-[#F8FCFA] p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-[#0E2D24]">
                          {item.code}
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${item.badge}`}>
                          Demo
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#28473D]">{item.label}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => performLookup(item.code, item.pin)}
                      className="rounded-xl bg-[#135D43] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0E4834]"
                    >
                      Buka Kasus Ini
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="cb-step-enter space-y-6">
            {bundle.comparison.highRiskSignal && <EscalationBanner />}

            {/* Top Action & Active Plan Summary */}
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="cb-card p-5 lg:col-span-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-extrabold text-[#135D43]">
                        {bundle.clientCode}
                      </span>
                      {bundle.request && <StatusBadge status={bundle.request.status} />}
                      <PlanStatusBadge
                        status={bundle.activePlan?.planStatus ?? 'belum_ditetapkan'}
                      />
                    </div>
                    <h2 className="mt-2 text-base font-extrabold text-[#0E2D24]">
                      {bundle.activePlan
                        ? `Rencana Aktif: ${bundle.activePlan.planTitle}`
                        : 'Menunggu Peninjauan Rencana Konseling oleh Konselor'}
                    </h2>
                    {bundle.activePlan && bundle.activePlan.focusAreas.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {bundle.activePlan.focusAreas.map((f, i) => (
                          <span
                            key={i}
                            className="rounded-full bg-[#EFF8F3] px-2.5 py-0.5 text-xs font-semibold text-[#135D43]"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setFormOpen((p) => !p)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#135D43] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#0E4834]"
                  >
                    <ClipboardPlus className="h-4 w-4" />
                    {formOpen
                      ? 'Tutup Form Asesmen'
                      : `Isi Asesmen Gelombang ${bundle.comparison.latestWaveNumber + 1}`}
                  </button>
                </div>

                {bundle.activePlan?.nextAssessmentDueAt && (
                  <p className="mt-3 rounded-xl bg-[#F4FBF7] px-3.5 py-2 text-xs font-semibold text-[#135D43]">
                    Jadwal asesmen lanjutan berikutnya:{' '}
                    {formatDateTime(bundle.activePlan.nextAssessmentDueAt)}
                  </p>
                )}
              </div>

              {/* Reminders & UU PDP Controls */}
              <div className="cb-card flex flex-col justify-between p-5 lg:col-span-5">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0E2D24]">
                    <ShieldCheck className="h-4 w-4 text-[#135D43]" />
                    Pengingat &amp; Hak Subjek Data (UU PDP)
                  </h3>
                  <div className="mt-2 space-y-1.5 text-xs">
                    {bundle.reminders.slice(0, 2).map((rem) => (
                      <div
                        key={rem.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FCFA] px-3 py-2"
                      >
                        <span className="truncate font-medium text-[#28473D]">
                          {rem.channelNote}
                        </span>
                        <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-[#135D43]">
                          {rem.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EAF2EE] pt-3">
                  <Link
                    to="/bantuan"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B42318] hover:underline"
                  >
                    <HeartHandshake className="h-3.5 w-3.5" />
                    Butuh Bantuan Segera?
                  </Link>
                  <button
                    type="button"
                    onClick={() => setWithdrawOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#F3D0D0] bg-[#FFF8F8] px-3 py-1.5 text-xs font-bold text-[#B42318] hover:bg-[#FEECEC]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Tarik Persetujuan Data
                  </button>
                </div>
              </div>
            </div>

            {/* Follow-up Assessment Wave Form (Lampiran 1: Konseli mengisi asesmen lanjutan secara berkala) */}
            {formOpen && (
              <form
                onSubmit={handleSubmitWave}
                className="cb-card-elevated cb-step-enter space-y-4 border-2 border-[#135D43]/30 p-6"
              >
                <div className="border-b border-[#EAF2EE] pb-3">
                  <h2 className="text-lg font-extrabold text-[#0E2D24]">
                    Asesmen Lanjutan Berkala — Gelombang {bundle.comparison.latestWaveNumber + 1}
                  </h2>
                  <p className="text-xs text-[#47655B]">
                    Jawaban baru ini akan dibandingkan dengan gelombang sebelumnya tanpa menimpa
                    catatan lama.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-[#0E2D24]">1. Rasa Aman Saat Ini</label>
                    <select
                      value={safetyStatus}
                      onChange={(e) => setSafetyStatus(e.target.value as SafetyStatus)}
                      className="mt-1 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2.5 text-sm"
                    >
                      <option value="aman">Merasa cukup aman saat ini</option>
                      <option value="kurang_aman">Merasa kurang tenang / kurang aman</option>
                      <option value="bahaya_langsung">Sedang tidak aman / butuh bantuan segera</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0E2D24]">2. Kondisi Perasaan</label>
                    <select
                      value={emotionalState}
                      onChange={(e) => setEmotionalState(e.target.value as EmotionalState)}
                      className="mt-1 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2.5 text-sm"
                    >
                      <option value="tenang_terkendali">Relatif tenang dan terkendali</option>
                      <option value="cemas_sedih_ringan">Sering cemas, khawatir, atau sedih</option>
                      <option value="tertekan_berat">Terasa sangat berat dan kewalahan</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0E2D24]">3. Kualitas Tidur</label>
                    <select
                      value={sleepDifficulty}
                      onChange={(e) => setSleepDifficulty(e.target.value as SleepDifficulty)}
                      className="mt-1 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2.5 text-sm"
                    >
                      <option value="tidak_ada">Tidur cukup baik</option>
                      <option value="kadang">Kadang sulit tidur / mudah terbangun</option>
                      <option value="sering_sulit_tidur">Sering sulit tidur hampir setiap malam</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0E2D24]">4. Aktivitas Harian</label>
                    <select
                      value={activityDifficulty}
                      onChange={(e) =>
                        setActivityDifficulty(
                          e.target.value as 'tidak' | 'sedikit' | 'cukup_terganggu' | 'sangat_terganggu',
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2.5 text-sm"
                    >
                      <option value="tidak">Tidak terganggu</option>
                      <option value="sedikit">Sedikit terganggu</option>
                      <option value="cukup_terganggu">Cukup terganggu</option>
                      <option value="sangat_terganggu">Sangat terganggu</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0E2D24]">
                      5. Dukungan Orang Terdekat
                    </label>
                    <select
                      value={hasTrustedSupport}
                      onChange={(e) =>
                        setHasTrustedSupport(e.target.value as 'ya' | 'terbatas' | 'tidak_ada')
                      }
                      className="mt-1 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2.5 text-sm"
                    >
                      <option value="ya">Ya, ada orang terdekat mendampingi</option>
                      <option value="terbatas">Ada namun terbatas</option>
                      <option value="tidak_ada">Belum ada pendamping terdekat</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0E2D24]">
                      6. Kebutuhan Pendampingan Saat Ini
                    </label>
                    <select
                      value={companionPreference}
                      onChange={(e) =>
                        setCompanionPreference(e.target.value as CompanionPreference)
                      }
                      className="mt-1 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2.5 text-sm"
                    >
                      <option value="cukup_informasi">Cukup panduan mandiri saat ini</option>
                      <option value="ingin_berbicara_kader">Berbicara dengan kader pendamping</option>
                      <option value="ingin_konselor">Dihubungkan / lanjut bersama konselor</option>
                      <option value="butuh_bantuan_segera">Membutuhkan bantuan segera</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0E2D24]">
                    Fokus Kebutuhan &amp; Perkembangan yang Dirasakan
                  </label>
                  <input
                    type="text"
                    required
                    value={primaryNeed}
                    onChange={(e) => setPrimaryNeed(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0E2D24]">
                    Catatan Tambahan untuk Konselor / Pendamping (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    placeholder="Tuliskan hal yang membantu atau kendala sejak asesmen terakhir..."
                    className="mt-1 w-full rounded-xl border border-[#CFE3D8] p-3 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="rounded-xl border border-[#DCEAE3] px-4 py-2 text-sm font-semibold text-[#47655B]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submittingWave}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#135D43] px-5 py-2 text-sm font-bold text-white hover:bg-[#0E4834] disabled:opacity-60"
                  >
                    {submittingWave ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Menyimpan Gelombang...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Kirim Asesmen Lanjutan
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Longitudinal Trend Visualization */}
            <LongitudinalTrendView
              comparison={bundle.comparison}
              waves={bundle.waves}
              isCounselorView={false}
            />
          </div>
        )}
      </main>

      <Modal
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        title="Konfirmasi Penarikan Persetujuan Data (UU PDP)"
        description="Sesuai hak subjek data, catatan narasi & informasi kontak Anda akan dihapus dari tampilan aktif."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl bg-[#FFF4F4] p-3.5 text-xs text-[#7A1818]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Setelah persetujuan ditarik, Kode Pemantauan <strong>{bundle?.clientCode}</strong>{' '}
              tidak lagi dapat dibuka kembali untuk pemantauan lanjutan.
            </span>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setWithdrawOpen(false)}
              className="rounded-xl border border-[#DCEAE3] px-4 py-2 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={withdrawing}
              onClick={handleWithdrawConsent}
              className="rounded-xl bg-[#D92D20] px-4 py-2 text-sm font-bold text-white hover:bg-[#B42318]"
            >
              {withdrawing ? 'Memproses...' : 'Ya, Tarik Persetujuan Data'}
            </button>
          </div>
        </div>
      </Modal>

      <PublicFooter />
    </div>
  );
}
