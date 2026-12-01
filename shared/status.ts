import type {
  CounselorPlanDecisionType,
  DomainTrendDirection,
  DssDecisionAction,
  PlanStatus,
  ReferralStatus,
  ServiceTrack,
  SupervisionStatus,
  SupportRequestStatus,
} from './types.js';

export interface StatusMeta {
  label: string;
  dotColor: string;
  badgeClass: string;
}

export const REQUEST_STATUS_META: Record<SupportRequestStatus, StatusMeta> = {
  baru: {
    label: 'Baru',
    dotColor: '#2563EB',
    badgeClass: 'bg-[#EBF4FF] text-[#1D5FBF] border-[#CFE2FF]',
  },
  dalam_proses: {
    label: 'Dalam Proses',
    dotColor: '#D97706',
    badgeClass: 'bg-[#FFF4E5] text-[#C2610C] border-[#FDE2BA]',
  },
  perlu_supervisi: {
    label: 'Perlu Supervisi',
    dotColor: '#7C3AED',
    badgeClass: 'bg-[#F3E8FF] text-[#6D28D9] border-[#E2CCFF]',
  },
  menunggu_rujukan: {
    label: 'Menunggu Rujukan',
    dotColor: '#0F766E',
    badgeClass: 'bg-[#E6F7F5] text-[#0F766E] border-[#B8EAE4]',
  },
  selesai: {
    label: 'Selesai',
    dotColor: '#15803D',
    badgeClass: 'bg-[#E7F7EE] text-[#157347] border-[#BEEAD2]',
  },
};

export const SUPERVISION_STATUS_META: Record<SupervisionStatus, StatusMeta> = {
  menunggu: {
    label: 'Menunggu Tinjauan',
    dotColor: '#7C3AED',
    badgeClass: 'bg-[#F3E8FF] text-[#6D28D9] border-[#E2CCFF]',
  },
  ditinjau: {
    label: 'Sedang Ditinjau',
    dotColor: '#D97706',
    badgeClass: 'bg-[#FFF4E5] text-[#C2610C] border-[#FDE2BA]',
  },
  arahan_dikirim: {
    label: 'Arahan Dikirim',
    dotColor: '#2563EB',
    badgeClass: 'bg-[#EBF4FF] text-[#1D5FBF] border-[#CFE2FF]',
  },
  selesai: {
    label: 'Supervisi Selesai',
    dotColor: '#15803D',
    badgeClass: 'bg-[#E7F7EE] text-[#157347] border-[#BEEAD2]',
  },
};

export const REFERRAL_STATUS_META: Record<ReferralStatus, StatusMeta> = {
  direncanakan: {
    label: 'Direncanakan',
    dotColor: '#D97706',
    badgeClass: 'bg-[#FFF4E5] text-[#C2610C] border-[#FDE2BA]',
  },
  dikonfirmasi: {
    label: 'Dikonfirmasi',
    dotColor: '#2563EB',
    badgeClass: 'bg-[#EBF4FF] text-[#1D5FBF] border-[#CFE2FF]',
  },
  selesai: {
    label: 'Selesai',
    dotColor: '#15803D',
    badgeClass: 'bg-[#E7F7EE] text-[#157347] border-[#BEEAD2]',
  },
};

export const PLAN_STATUS_META: Record<PlanStatus, StatusMeta> = {
  belum_ditetapkan: {
    label: 'Menunggu Rencana Konselor',
    dotColor: '#64748B',
    badgeClass: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  },
  aktif: {
    label: 'Rencana Aktif Berjalan',
    dotColor: '#15803D',
    badgeClass: 'bg-[#E7F7EE] text-[#157347] border-[#BEEAD2]',
  },
  disesuaikan: {
    label: 'Rencana Disesuaikan',
    dotColor: '#2563EB',
    badgeClass: 'bg-[#EBF4FF] text-[#1D5FBF] border-[#CFE2FF]',
  },
  rujukan: {
    label: 'Rujukan Ditetapkan',
    dotColor: '#0F766E',
    badgeClass: 'bg-[#E6F7F5] text-[#0F766E] border-[#B8EAE4]',
  },
  selesai: {
    label: 'Pendampingan Selesai',
    dotColor: '#15803D',
    badgeClass: 'bg-[#E7F7EE] text-[#157347] border-[#BEEAD2]',
  },
};

export const TREND_DIRECTION_META: Record<DomainTrendDirection, StatusMeta> = {
  membaik: {
    label: 'Laporan Lebih Stabil',
    dotColor: '#15803D',
    badgeClass: 'bg-[#E7F7EE] text-[#157347] border-[#BEEAD2]',
  },
  stabil: {
    label: 'Relatif Konsisten',
    dotColor: '#2563EB',
    badgeClass: 'bg-[#EBF4FF] text-[#1D5FBF] border-[#CFE2FF]',
  },
  perlu_perhatian: {
    label: 'Perlu Peninjauan Konselor',
    dotColor: '#D97706',
    badgeClass: 'bg-[#FFF4E5] text-[#C2610C] border-[#FDE2BA]',
  },
};

export const DECISION_TYPE_LABEL: Record<CounselorPlanDecisionType, string> = {
  initial_plan: 'Tetapkan Rencana Konseling Awal',
  maintain_plan: 'Pertahankan Rencana yang Sedang Berjalan',
  adjust_plan: 'Sesuaikan Rencana Konseling',
  referral: 'Tetapkan Rujukan ke Layanan Lanjutan',
  urgent_followup: 'Tindak Lanjut Sinyal Risiko Tinggi',
};

export const DSS_ACTION_LABEL: Record<DssDecisionAction, string> = {
  accepted: 'Terima Alternatif DSS',
  modified: 'Modifikasi Alternatif DSS',
  rejected: 'Tolak & Gunakan Rencana Konselor',
};

export const SERVICE_TRACK_LABEL: Record<ServiceTrack, string> = {
  edukasi: 'Informasi & Edukasi Psikososial',
  kader: 'Kader Pendamping Komunitas',
  konselor: 'Konselor Profesional',
  bantuan_segera: 'Bantuan Segera / Eskalasi Petugas',
};

export const EDUCATION_CATEGORIES = [
  'Mengenali respons stres setelah bencana',
  'Teknik sederhana untuk menenangkan diri',
  'Mendukung keluarga dan orang terdekat',
  'Dukungan sosial berbasis komunitas',
  'Peran kader pendamping',
  'Kapan perlu meminta bantuan profesional',
  'Cara mengakses CARE BRIDGE',
] as const;

export const SERVICE_LOCATIONS = [
  'Puskesmas Kecamatan Banda Aceh (Kios Layanan Primer)',
  'Lembaga Konseling Masyarakat & Komunitas Aceh',
  'Pusat Konseling Kampus & Remaja',
  'Posko Banda Aceh (Masjid Raya / Baiturrahman)',
  'Posko Meulaboh (Aceh Barat)',
  'Posko Sigli (Pidie)',
  'Puskesmas & Layanan Komunitas Daerah Lainnya',
  'Akses Platform Daring Mandiri',
] as const;

// Preserved alias for backward compatibility across existing imports/tests
export const ACEH_POSKO_LOCATIONS = SERVICE_LOCATIONS;
