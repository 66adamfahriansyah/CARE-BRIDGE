import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  ClipboardCheck,
  Database,
  GitBranch,
  Headphones,
  Info,
  LineChart,
  MessageCircleHeart,
  Monitor,
  Play,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UserCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BotanicalCorners } from '@/components/BrandLogo';
import { PrototypeBanner } from '@/components/PrototypeBanner';
import { PublicFooter } from '@/components/PublicFooter';
import { PublicHeader } from '@/components/PublicHeader';
import { QuickHelpModal } from '@/components/QuickHelpModal';
import { RevealOnScroll } from '@/components/RevealOnScroll';
import { useLightParallax } from '@/hooks/useMotion';

const FOUR_COMPONENTS = [
  {
    badge: 'Komponen 1',
    title: 'Kios Skrining & Platform Daring',
    desc: 'Dua lapis akses: kios sentuh dengan privasi tanpa penyimpanan lokal di lembaga masyarakat serta platform daring untuk asesmen lanjutan berkala.',
    icon: Monitor,
    accent: 'bg-[#EBF4FF] text-[#1D65C1]',
  },
  {
    badge: 'Komponen 2',
    title: 'Basis Data Longitudinal',
    desc: 'Menghubungkan skrining awal dan gelombang asesmen lanjutan pada identitas konseli yang sama tanpa menimpa catatan sebelumnya.',
    icon: Database,
    accent: 'bg-[#E7F7EE] text-[#135D43]',
  },
  {
    badge: 'Komponen 3',
    title: 'Analisis Pola AI (Pendukung)',
    desc: 'Mengenali pola kebutuhan dan kecenderungan perubahan antarwaktu sebagai draf pendukung yang transparan — bukan menetapkan diagnosis.',
    icon: BrainCircuit,
    accent: 'bg-[#F3E8FF] text-[#6D28D9]',
  },
  {
    badge: 'Komponen 4',
    title: 'Decision Support System (DSS)',
    desc: 'Menyajikan alternatif tindak lanjut terstruktur yang bersifat tidak preskriptif agar konselor dapat menerima, memodifikasi, atau menolaknya.',
    icon: GitBranch,
    accent: 'bg-[#E6F7F5] text-[#0F766E]',
  },
];

const CYCLE_STEPS = [
  {
    step: 'Tahap 1–3',
    title: 'Akses, Persetujuan & Skrining Awal',
    desc: 'Konseli mengakses kios atau platform daring, menyetujui penggunaan data (UU PDP), dan mengisi skrining awal.',
    icon: ClipboardCheck,
  },
  {
    step: 'Tahap 4–6',
    title: 'Analisis Pola AI & Alternatif DSS',
    desc: 'Hasil disimpan aman; mesin analisis memetakan pola kebutuhan (non-diagnosis) dan DSS menyusun alternatif tindak lanjut.',
    icon: BrainCircuit,
  },
  {
    step: 'Tahap 7',
    title: 'Keputusan Rencana Konselor',
    desc: 'Konselor meninjau analisis & konteks konseli lalu menetapkan rencana pendampingan serta dukungan komunitas/kader.',
    icon: UserCheck,
  },
  {
    step: 'Tahap 8–9',
    title: 'Asesmen Lanjutan & Tren Antarwaktu',
    desc: 'Konseli mengisi asesmen berkala; sistem membandingkan hasil antargelombang dan memberi sinyal bila ada risiko tinggi.',
    icon: LineChart,
  },
  {
    step: 'Tahap 10 (Siklus)',
    title: 'Pertahankan, Sesuaikan, atau Rujuk',
    desc: 'Konselor mengevaluasi respons terhadap rencana: mempertahankan rencana berjalan, menyesuaikan rencana, atau menetapkan rujukan.',
    icon: RefreshCw,
  },
];

export function LandingPage() {
  const [quickHelpOpen, setQuickHelpOpen] = useState(false);
  const heroParallaxY = useLightParallax(12);

  return (
    <div className="flex min-h-screen flex-col bg-[#F5FBF8]">
      <PrototypeBanner />
      <PublicHeader />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#F4FBF7] via-[#FAFDFB] to-[#E6F5EC]">
          <BotanicalCorners />

          <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-8 sm:px-6 lg:pb-12 lg:pt-12">
            <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Left Hero Content */}
              <div className="space-y-5 lg:col-span-6">
                <div className="space-y-3">
                  <div className="cb-hero-enter inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#CBE5D7] bg-white/90 px-3 py-1 text-[11px] font-bold text-[#135D43] shadow-2xs">
                    <span>Skrining Awal</span>
                    <span aria-hidden="true">→</span>
                    <span>Analisis &amp; DSS</span>
                    <span aria-hidden="true">→</span>
                    <span>Rencana Konselor</span>
                    <span aria-hidden="true">→</span>
                    <span>Pemantauan Berkala</span>
                  </div>

                  <h1 className="cb-hero-enter text-4xl font-extrabold tracking-tight text-[#0E2D24] sm:text-5xl">
                    CARE BRIDGE
                  </h1>
                  <p className="cb-hero-enter cb-hero-delay-1 text-xl font-bold leading-snug text-[#135D43] sm:text-2xl">
                    Menghubungkan Kepedulian,
                    <br />
                    Menguatkan Pemulihan Berkelanjutan.
                  </p>
                  <p className="cb-hero-enter cb-hero-delay-2 max-w-xl text-sm leading-relaxed text-[#425F54] sm:text-base">
                    Sistem skrining psikososial adaptif berbasis analisis pola &amp; Decision Support
                    System (DSS) dengan pemantauan berkala (<em>longitudinal monitoring</em>) untuk
                    mendukung personalisasi konseling di lembaga masyarakat, puskesmas, kampus, dan
                    layanan komunitas.
                  </p>
                </div>

                {/* Primary & Secondary Action Stack */}
                <div className="cb-hero-enter cb-hero-delay-3 grid max-w-lg gap-2.5 pt-1 sm:grid-cols-2">
                  <Link
                    to="/skrining"
                    className="cb-kiosk-target cb-btn-lift group inline-flex items-center justify-between rounded-xl bg-[#135D43] px-5 py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#0E4834] sm:col-span-2"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </span>
                      Mulai Skrining Psikososial Awal
                    </span>
                    <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>

                  <Link
                    to="/pemantauan"
                    className="cb-kiosk-target cb-btn-lift inline-flex items-center justify-center gap-2 rounded-xl border border-[#135D43]/30 bg-[#EBF7F0] px-4 py-3 text-xs font-extrabold text-[#135D43] shadow-xs hover:bg-[#DCF1E5] sm:text-sm"
                  >
                    <CalendarClock className="h-4 w-4 shrink-0 text-[#135D43]" />
                    Isi Asesmen Lanjutan
                  </Link>

                  <button
                    type="button"
                    onClick={() => setQuickHelpOpen(true)}
                    className="cb-kiosk-target cb-btn-lift inline-flex items-center justify-center gap-2 rounded-xl border border-[#CFE3D8] bg-white px-4 py-3 text-xs font-bold text-[#135D43] shadow-xs hover:bg-[#EFF8F3] sm:text-sm"
                  >
                    <Users className="h-4 w-4 shrink-0 text-[#1B8A5A]" />
                    Minta Pendamping Langsung
                  </button>

                  <Link
                    to="/informasi"
                    className="cb-kiosk-target cb-btn-lift inline-flex items-center justify-center gap-2 rounded-xl border border-[#CFE3D8] bg-white px-4 py-2.5 text-xs font-bold text-[#135D43] shadow-xs hover:bg-[#EFF8F3] sm:col-span-2"
                  >
                    <Info className="h-4 w-4 text-[#1B8A5A]" />
                    Informasi &amp; Edukasi Dukungan Psikososial
                  </Link>
                </div>
              </div>

              {/* Right Hero Illustration */}
              <div className="cb-hero-enter cb-hero-delay-2 relative lg:col-span-6">
                <div
                  style={{ transform: `translate3d(0, ${heroParallaxY}px, 0)` }}
                  className="relative overflow-hidden rounded-3xl border border-[#D4E8DC] bg-[#EAF6F0] shadow-lg transition-transform duration-75"
                >
                  <img
                    src="/images/hero-aceh-community.jpg"
                    alt="Ilustrasi pendampingan psikososial berbasis komunitas CARE BRIDGE"
                    className="h-auto w-full object-cover"
                  />
                  <div className="cb-soft-float pointer-events-none absolute right-5 top-4 rounded-2xl bg-white/85 px-3.5 py-1.5 backdrop-blur-xs sm:right-7 sm:top-6">
                    <span className="font-script-aceh text-2xl font-bold leading-none text-[#135D43] sm:text-3xl">
                      Bersama, Kita Pulih
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Dual Access Layer + Privacy Trust Bar */}
            <div className="mt-8 grid gap-3 rounded-2xl border border-[#CFE3D8] bg-white/95 px-5 py-4 shadow-xs backdrop-blur-xs md:grid-cols-3 md:divide-x md:divide-[#DCEAE3]">
              <div className="flex items-center gap-3 text-xs font-semibold text-[#184838] sm:text-sm">
                <Monitor className="h-5 w-5 shrink-0 text-[#135D43]" />
                <span>
                  <strong>Lapis 1 — Kios Digital:</strong> pintu masuk ramah privasi di lembaga
                  tanpa penyimpanan lokal permanen.
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold text-[#184838] sm:text-sm md:pl-4">
                <Smartphone className="h-5 w-5 shrink-0 text-[#1B8A5A]" />
                <span>
                  <strong>Lapis 2 — Platform Daring:</strong> pengisian asesmen lanjutan berkala &amp;
                  dasbor konselor.
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold text-[#184838] sm:text-sm md:pl-4">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[#1D65C1]" />
                <span>
                  <strong>UU PDP &amp; Pengawasan Manusia:</strong> persetujuan eksplisit, bukan
                  diagnosis otomatis.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* FOUR ARCHITECTURAL COMPONENTS */}
        <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:pt-14">
          <RevealOnScroll>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-[#0E2D24] sm:text-2xl">
                  Empat Komponen Arsitektur CARE BRIDGE
                </h2>
                <p className="mt-1 max-w-3xl text-sm text-[#47655B]">
                  Teknologi ditempatkan sebagai lapisan pendukung yang transparan, sementara
                  konselor memegang keputusan akhir berdasarkan konteks dan relasi konseling.
                </p>
              </div>
            </div>
          </RevealOnScroll>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FOUR_COMPONENTS.map((comp, idx) => {
              const Icon = comp.icon;
              return (
                <RevealOnScroll key={comp.title} delayMs={idx * 70}>
                  <div className="cb-card cb-card-interactive flex h-full flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#EFF8F3] px-3 py-1 text-[11px] font-bold text-[#135D43]">
                          {comp.badge}
                        </span>
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl ${comp.accent}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                      </div>
                      <h3 className="mt-4 text-base font-extrabold text-[#0E2D24]">{comp.title}</h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#47655B]">{comp.desc}</p>
                    </div>
                  </div>
                </RevealOnScroll>
              );
            })}
          </div>
        </section>

        {/* CLOSED-LOOP SERVICE FLOW ALIGNED WITH LAMPIRAN 1 */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
          <RevealOnScroll>
            <div className="cb-card overflow-hidden p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAF2EE] pb-5">
                <div>
                  <h2 className="text-xl font-extrabold text-[#0E2D24] sm:text-2xl">
                    Siklus Alur Layanan &amp; Pemantauan Berkala CARE BRIDGE
                  </h2>
                  <p className="mt-1 max-w-3xl text-sm text-[#47655B]">
                    Mengubah asesmen dari peristiwa tunggal menjadi siklus pemantauan berkelanjutan:
                    hasil awal menjadi pembanding bagi asesmen berikutnya agar rencana konseling
                    dapat dipertahankan, disesuaikan, atau dirujuk.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#135D43] px-4 py-1.5 text-xs font-bold text-white">
                  <Activity className="h-3.5 w-3.5" />
                  Siklus Longitudinal
                </span>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {CYCLE_STEPS.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <RevealOnScroll key={item.title} delayMs={idx * 65}>
                      <div className="cb-card-interactive relative flex h-full flex-col rounded-2xl border border-[#E2EFE8] bg-[#F8FCFA] p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-[#E3F4EA] px-2 py-0.5 text-[11px] font-extrabold text-[#135D43]">
                            {item.step}
                          </span>
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#135D43] shadow-2xs">
                            <Icon className="h-5 w-5" />
                          </div>
                        </div>
                        <h3 className="mt-3 text-sm font-extrabold text-[#0E2D24]">{item.title}</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#4F6E63]">
                          {item.desc}
                        </p>
                      </div>
                    </RevealOnScroll>
                  );
                })}
              </div>

              {/* Supporting pathways: Monitoring Demo, CARE Assistant, Urgent Help */}
              <div className="mt-6 grid gap-4 lg:grid-cols-3">
                <div className="cb-card-interactive flex flex-col justify-between gap-3 rounded-2xl border border-[#C5DDF8] bg-[#EEF6FD] p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1D65C1] text-white">
                      <Headphones className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#0E2D24]">
                        Sudah Pernah Mengisi Skrining?
                      </h3>
                      <p className="mt-0.5 text-xs text-[#38557A]">
                        Gunakan Kode Pemantauan &amp; PIN untuk mengisi asesmen lanjutan berkala dan
                        melihat tren perkembangan Anda.
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/pemantauan"
                    className="cb-btn-lift rounded-xl bg-[#1D65C1] px-4 py-2 text-center text-xs font-bold text-white hover:bg-[#174E96]"
                  >
                    Buka Pemantauan Berkala
                  </Link>
                </div>

                <div className="cb-card-interactive flex flex-col justify-between gap-3 rounded-2xl border border-[#CFE3D8] bg-[#EFF8F3] p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#135D43] text-white">
                      <MessageCircleHeart className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#0E2D24]">
                        CARE Assistant (Informasi Umum)
                      </h3>
                      <p className="mt-0.5 text-xs text-[#47655B]">
                        Pencarian informasi terkurasi dari koleksi lokal; terpisah dari analisis pola
                        dan keputusan konselor.
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/assistant"
                    className="cb-btn-lift rounded-xl bg-[#135D43] px-4 py-2 text-center text-xs font-bold text-white hover:bg-[#0E4834]"
                  >
                    Buka CARE Assistant
                  </Link>
                </div>

                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FFF4F4] p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D92D20] text-white">
                      <AlertCircle className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#7A1818]">
                        Butuh Bantuan Segera atau Kondisi Krisis?
                      </h3>
                      <p className="mt-0.5 text-xs text-[#6E1717]">
                        Eskalasi manusia tidak menunggu antrean. Akses kontak darurat dan petugas
                        berwenang secara langsung.
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/bantuan"
                    className="cb-btn-lift rounded-xl bg-[#D92D20] px-4 py-2 text-center text-xs font-bold text-white hover:bg-[#B42318]"
                  >
                    Tombol Bantuan &amp; Eskalasi
                  </Link>
                </div>
              </div>
            </div>
          </RevealOnScroll>
        </section>
      </main>

      <PublicFooter />

      <QuickHelpModal open={quickHelpOpen} onClose={() => setQuickHelpOpen(false)} />
    </div>
  );
}
