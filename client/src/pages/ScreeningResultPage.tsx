import { useState } from 'react';
import { DECISION_TYPE_LABEL } from '@shared/status';
import type { DecisionResult, ScreeningInput } from '@shared/types';
import {
  AlertCircle,
  BookOpen,
  BrainCircuit,
  CalendarClock,
  Check,
  ChevronRight,
  Copy,
  FileText,
  GitBranch,
  Headphones,
  Home,
  Info,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { BotanicalCorners, BrandLogo } from '@/components/BrandLogo';
import { EscalationBanner } from '@/components/EscalationBanner';
import { PrototypeBanner } from '@/components/PrototypeBanner';
import { QuickHelpModal } from '@/components/QuickHelpModal';
import { StatusBadge } from '@/components/StatusBadge';
import { SCREENING_DRAFT_KEY, SCREENING_RESULT_KEY } from '@/context/KioskContext';
import { useToast } from '@/context/ToastContext';

interface StoredScreeningResult {
  sessionId: string;
  anonymousCode: string;
  clientCode?: string;
  accessPin?: string;
  decision: DecisionResult;
  inputSnapshot?: ScreeningInput;
  createdRequest: {
    id: string;
    anonymousCode: string;
    clientCode?: string;
    status: 'baru';
    serviceTrack: string;
  } | null;
}

export function ScreeningResultPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [quickHelpOpen, setQuickHelpOpen] = useState(false);
  const [quickTrack, setQuickTrack] = useState<'kader' | 'konselor'>('kader');

  const stored: StoredScreeningResult | null = (() => {
    try {
      const raw = sessionStorage.getItem(SCREENING_RESULT_KEY);
      return raw ? (JSON.parse(raw) as StoredScreeningResult) : null;
    } catch {
      return null;
    }
  })();

  const handleEditAndRecalculate = () => {
    if (stored?.inputSnapshot) {
      sessionStorage.setItem(SCREENING_DRAFT_KEY, JSON.stringify(stored.inputSnapshot));
    }
    navigate('/skrining');
  };

  const handleCopyCredentials = async () => {
    if (!stored?.clientCode || !stored?.accessPin) return;
    try {
      await navigator.clipboard.writeText(
        `Kode Pemantauan: ${stored.clientCode}\nPIN Akses: ${stored.accessPin}`,
      );
      showToast('Kode Pemantauan & PIN disalin ke clipboard');
    } catch {
      showToast('Catat Kode & PIN di layar sebelum meninggalkan halaman', { variant: 'info' });
    }
  };

  if (!stored) {
    return (
      <div className="relative flex min-h-screen flex-col bg-[#F3FAF6]">
        <PrototypeBanner />
        <BotanicalCorners />
        <header className="relative z-10 border-b border-[#DCEAE3] bg-white/95">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
            <Link to="/">
              <BrandLogo compact />
            </Link>
            <Link
              to="/"
              aria-label="Kembali ke beranda"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DCEAE3] bg-[#EFF8F3] text-[#135D43]"
            >
              <Home className="h-5 w-5" />
            </Link>
          </div>
        </header>
        <main className="relative z-10 mx-auto flex max-w-xl flex-1 items-center px-4 py-12">
          <div className="cb-card-elevated w-full p-8 text-center">
            <h1 className="text-xl font-extrabold text-[#0E2D24]">
              Belum Ada Hasil Skrining Aktif
            </h1>
            <p className="mt-2 text-sm text-[#47655B]">
              Silakan lengkapi skrining awal terlebih dahulu atau buka halaman Pemantauan Berkala
              bila Anda sudah memiliki Kode Pemantauan &amp; PIN.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/skrining"
                className="rounded-xl bg-[#135D43] px-5 py-2.5 text-sm font-bold text-white"
              >
                Mulai Skrining
              </Link>
              <Link
                to="/pemantauan"
                className="rounded-xl border border-[#CFE3D8] bg-[#EFF8F3] px-5 py-2.5 text-sm font-bold text-[#135D43]"
              >
                Buka Pemantauan
              </Link>
              <button
                type="button"
                onClick={() => setQuickHelpOpen(true)}
                className="rounded-xl border border-[#CFE3D8] bg-white px-5 py-2.5 text-sm font-bold text-[#135D43]"
              >
                Minta Pendamping Langsung
              </button>
            </div>
          </div>
        </main>
        <QuickHelpModal open={quickHelpOpen} onClose={() => setQuickHelpOpen(false)} />
      </div>
    );
  }

  const { decision, clientCode, accessPin } = stored;

  return (
    <div className="relative flex min-h-screen flex-col bg-[#F3FAF6]">
      <PrototypeBanner />
      <BotanicalCorners />

      <header className="relative z-10 border-b border-[#DCEAE3] bg-white/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/">
            <BrandLogo compact />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/pemantauan"
              className="hidden rounded-xl border border-[#CFE3D8] bg-[#EFF8F3] px-3.5 py-2 text-xs font-bold text-[#135D43] hover:bg-[#DCF1E5] sm:inline-flex"
            >
              Pemantauan Berkala
            </Link>
            <Link
              to="/"
              aria-label="Kembali ke beranda"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DCEAE3] bg-[#EFF8F3] text-[#135D43] hover:bg-[#DCEFE4]"
            >
              <Home className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {decision.isImmediateHelp && (
          <div className="mb-6">
            <EscalationBanner hideBantuanLink={false} />
          </div>
        )}

        <div className="cb-card-elevated cb-step-enter p-6 sm:p-8">
          {/* Header Banner */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAF2EE] pb-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1B8A5A] text-white shadow-sm">
                <Check className="h-7 w-7 stroke-[2.5]" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold leading-tight text-[#0E2D24]">
                  Hasil Skrining Awal &amp; Rekomendasi Pendampingan
                </h1>
                <p className="mt-1 text-sm text-[#47655B]">
                  Keluaran sistem dipisahkan secara jelas antara{' '}
                  <strong>Hasil Skrining</strong>, <strong>Draf Analisis Pola AI</strong>, dan{' '}
                  <strong>Alternatif DSS</strong> untuk ditinjau konselor.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[#EFF8F3] px-3 py-1 font-bold text-[#135D43]">
                {stored.anonymousCode}
              </span>
              {stored.createdRequest ? (
                <StatusBadge status={stored.createdRequest.status} />
              ) : (
                <span className="rounded-full border border-[#DCEAE3] bg-white px-3 py-1 font-semibold text-[#47655B]">
                  Jalur Mandiri (Belum Masuk Antrean)
                </span>
              )}
            </div>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-12">
            {/* LEFT 7 COLS: Separated Layer 1 (Screening), Layer 2 (AI Analysis Draft), Layer 3 (DSS Non-Prescriptive) */}
            <div className="space-y-5 lg:col-span-7">
              {/* 1. Ringkasan Hasil Skrining */}
              <section className="rounded-2xl border border-[#C6E5D4] bg-[#ECF8F1] p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#135D43] shadow-2xs">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <span className="inline-block rounded-md bg-white px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-[#135D43]">
                      1. Hasil Skrining Awal
                    </span>
                    <h2 className="text-base font-extrabold text-[#0E2D24] sm:text-lg">
                      {decision.summaryTitle}
                    </h2>
                    <p className="text-xs leading-relaxed text-[#27463C]">
                      {decision.summaryDescription}
                    </p>
                  </div>
                </div>
              </section>

              {/* 2. Draf Analisis Pola AI (Non-Diagnosis) */}
              {decision.aiAnalysis && (
                <section className="space-y-3 rounded-2xl border border-[#DCCDFC] bg-[#FAF7FF] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EFE7FE] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#6D28D9]">
                      <BrainCircuit className="h-3.5 w-3.5" />
                      2. Analisis Pola AI (Draf — Bukan Diagnosis)
                    </span>
                    {decision.aiAnalysis.highRiskSignal && (
                      <span className="rounded-full bg-[#D92D20] px-2.5 py-0.5 text-[11px] font-bold text-white">
                        Sinyal Risiko Tinggi Terdeteksi
                      </span>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-[#2F1D54]">
                    {decision.aiAnalysis.summary}
                  </p>

                  {/* Domain Snapshot Bars */}
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {decision.aiAnalysis.domainSnapshot.map((d) => {
                      const pct = Math.round((d.comfortScore / d.maxScore) * 100);
                      return (
                        <div
                          key={d.domain}
                          className="rounded-xl border border-[#E5DDFB] bg-white p-3 text-xs"
                        >
                          <div className="flex items-center justify-between font-bold text-[#0E2D24]">
                            <span>{d.label}</span>
                            <span className="text-[#6D28D9]">
                              {d.comfortScore}/{d.maxScore}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#47655B]">{d.levelLabel}</p>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#EFEAFD]">
                            <div
                              className="h-full rounded-full bg-[#7C3AED]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-[11px] font-medium text-[#5B478A]">
                    {decision.aiAnalysis.disclaimer}
                  </p>
                </section>
              )}

              {/* 3. Alternatif Rekomendasi DSS (Non-Preskriptif) */}
              <section className="space-y-3 rounded-2xl border border-[#DCEAE3] bg-[#F8FCFA] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#E6F7F5] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#0F766E]">
                    <GitBranch className="h-3.5 w-3.5" />
                    3. Alternatif Decision Support System (DSS)
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E]">
                    Prioritas: {decision.dssRecommendation?.priorityLabel ?? 'Sedang'}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-[#28473D]">{decision.reasoningSummary}</p>

                {decision.dssRecommendation?.alternatives.map((alt) => (
                  <div
                    key={alt.id}
                    className="rounded-xl border border-[#D4E8DF] bg-white p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <p className="font-extrabold text-[#0E2D24]">{alt.title}</p>
                      <span className="rounded-md bg-[#EFF8F3] px-2 py-0.5 text-[10px] font-bold text-[#135D43]">
                        {DECISION_TYPE_LABEL[alt.decisionType]}
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed text-[#425F54]">{alt.rationale}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {alt.suggestedFocus.map((f, i) => (
                        <span
                          key={i}
                          className="rounded-full border border-[#DCEAE3] bg-[#F8FCFA] px-2.5 py-0.5 text-[11px] text-[#28473D]"
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}

                <p className="text-[11px] font-medium text-[#47655B]">
                  {decision.authorityNote}
                </p>
              </section>

              {/* Disclaimers */}
              <div className="space-y-2 rounded-2xl border border-[#DCEAE3] bg-white p-4 text-xs">
                <div className="flex items-start gap-2 font-semibold text-[#135D43]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Transparansi &amp; Batas Kewenangan</span>
                </div>
                <p className="rounded-lg bg-[#FFFDF4] p-2.5 text-[11px] text-[#6B5012]">
                  {decision.needsProfessionalValidationNote}
                </p>
                <p className="text-[11px] font-medium text-[#5E7C70]">{decision.disclaimer}</p>
              </div>
            </div>

            {/* RIGHT 5 COLS: Longitudinal Access Credentials + Follow-up Actions */}
            <div className="flex flex-col justify-between space-y-5 lg:col-span-5">
              <div className="space-y-4">
                {/* 4. Kode Pemantauan Berkala & PIN (Longitudinal Key) */}
                {clientCode && accessPin && (
                  <div className="rounded-2xl border-2 border-[#135D43]/30 bg-[#EBF7F0] p-5 shadow-xs">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#135D43]">
                      <KeyRound className="h-4 w-4" />
                      4. Kunci Pemantauan Berkala &amp; Privasi
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#224739]">
                      Simpan Kode &amp; PIN ini untuk mengisi <strong>asesmen lanjutan berkala</strong>{' '}
                      (mis. 2 minggu lagi), melihat tren perkembangan Anda, atau menarik persetujuan
                      data (UU PDP).
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-[#CBE5D7] bg-white p-3">
                        <span className="block text-[10px] font-bold uppercase text-[#5B7A6F]">
                          Kode Pemantauan
                        </span>
                        <span className="font-mono text-base font-extrabold text-[#0E2D24]">
                          {clientCode}
                        </span>
                      </div>
                      <div className="rounded-xl border border-[#CBE5D7] bg-white p-3">
                        <span className="block text-[10px] font-bold uppercase text-[#5B7A6F]">
                          PIN Akses
                        </span>
                        <span className="font-mono text-base font-extrabold text-[#135D43]">
                          {accessPin}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleCopyCredentials}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#135D43]/30 bg-white px-3 py-2 text-xs font-bold text-[#135D43] hover:bg-[#F5FBF8]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Salin Kode &amp; PIN
                      </button>
                      <Link
                        to="/pemantauan"
                        state={{ clientCode, accessPin }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#135D43] px-3 py-2 text-xs font-bold text-white hover:bg-[#0E4834]"
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        Buka Pemantauan Berkala
                      </Link>
                    </div>
                  </div>
                )}

                <div className="space-y-2 rounded-2xl border border-[#DCEAE3] bg-[#F8FCFA] p-4">
                  <h2 className="text-sm font-bold text-[#0E2D24]">Langkah Selanjutnya:</h2>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-[#425F54]">
                    {decision.nextSteps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1B8A5A]" />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#2A5E4A]">
                    Materi Edukasi yang Disarankan:
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {decision.recommendedCategories.map((cat) => (
                      <Link
                        key={cat}
                        to={`/informasi?category=${encodeURIComponent(cat)}`}
                        className="rounded-full border border-[#CBE5D7] bg-[#EFF8F3] px-3 py-1 text-xs font-semibold text-[#135D43] hover:bg-[#135D43] hover:text-white"
                      >
                        {cat}
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <Link
                    to="/informasi"
                    className="cb-kiosk-target flex items-center justify-between rounded-2xl border border-[#DCEAE3] bg-white p-3.5 shadow-2xs hover:border-[#1B8A5A] hover:bg-[#F5FBF8]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF4FF] text-[#1D65C1]">
                        <BookOpen className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#0E2D24]">
                          Informasi &amp; Edukasi Psikososial
                        </p>
                        <p className="text-xs text-[#557368]">Panduan perawatan diri &amp; keluarga</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#6A837B]" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setQuickTrack('kader');
                      setQuickHelpOpen(true);
                    }}
                    className="cb-kiosk-target flex w-full items-center justify-between rounded-2xl border border-[#DCEAE3] bg-white p-3.5 text-left shadow-2xs hover:border-[#1B8A5A] hover:bg-[#F5FBF8]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E7F7EE] text-[#135D43]">
                        <Users className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#0E2D24]">
                          {stored.createdRequest?.serviceTrack === 'kader'
                            ? 'Tambah Kontak / Minta Kader Lagi'
                            : 'Hubungi Kader Pendamping'}
                        </p>
                        <p className="text-xs text-[#557368]">Dukungan awal komunitas</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#6A837B]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setQuickTrack('konselor');
                      setQuickHelpOpen(true);
                    }}
                    className="cb-kiosk-target flex w-full items-center justify-between rounded-2xl border border-[#DCEAE3] bg-white p-3.5 text-left shadow-2xs hover:border-[#1B8A5A] hover:bg-[#F5FBF8]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6F7F5] text-[#0F766E]">
                        <Headphones className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#0E2D24]">
                          Dihubungkan dengan Konselor
                        </p>
                        <p className="text-xs text-[#557368]">
                          Peninjauan rencana &amp; rujukan profesional
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#6A837B]" />
                  </button>

                  <Link
                    to="/bantuan"
                    className="cb-kiosk-target flex items-center justify-between rounded-2xl border border-[#F5B7B1] bg-[#FFF0F0] p-3.5 shadow-2xs hover:bg-[#FFE4E4]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D92D20] text-white">
                        <AlertCircle className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-[#B42318]">Bantuan Segera</p>
                        <p className="text-xs font-semibold text-[#8E2222]">
                          Kontak Darurat &amp; Eskalasi Langsung
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#B42318]" />
                  </Link>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-[#C5DDF8] bg-[#EEF6FD] p-3.5 text-xs font-medium text-[#184B8A]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D65C1]" />
                  <span>
                    Jika dalam keadaan darurat, segera hubungi petugas layanan terdekat atau layanan
                    darurat 119 / 112.
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAF2EE] pt-4">
                <button
                  type="button"
                  onClick={handleEditAndRecalculate}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFE3D8] bg-white px-3.5 py-2.5 text-xs font-bold text-[#135D43] hover:bg-[#EFF8F3]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Ubah Jawaban &amp; Hitung Ulang
                </button>
                <Link
                  to="/assistant"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#135D43] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0E4834]"
                >
                  Tanya CARE Assistant
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      <QuickHelpModal
        open={quickHelpOpen}
        onClose={() => setQuickHelpOpen(false)}
        defaultTrack={quickTrack}
        initialLocationPost={stored.inputSnapshot?.locationPost}
        initialPrimaryNeed={stored.inputSnapshot?.primaryNeed}
      />
    </div>
  );
}
