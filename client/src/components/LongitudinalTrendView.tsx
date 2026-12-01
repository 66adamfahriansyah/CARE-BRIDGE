import type { LongitudinalComparison, ScreeningSession } from '@shared/types';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  GitBranch,
  LineChart as LineChartIcon,
  ShieldAlert,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendDirectionBadge } from './StatusBadge';
import { formatDateTime } from '@/utils/formatTime';

export function LongitudinalTrendView({
  comparison,
  waves,
  isCounselorView = false,
}: {
  comparison: LongitudinalComparison;
  waves: ScreeningSession[];
  isCounselorView?: boolean;
}) {
  return (
    <div className="space-y-5">
      {/* High-Risk Signal Banner (Lampiran 1 Decision 1: Ya) */}
      {comparison.highRiskSignal && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-[#E66767] bg-[#FFF2F2] p-4 text-[#7A1818] sm:p-5"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D92D20] text-white">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#D92D20] px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
                  Sinyal Risiko Tinggi
                </span>
                <h3 className="text-sm font-extrabold sm:text-base">
                  {isCounselorView
                    ? 'Memerlukan Peninjauan Segera Konselor / Petugas Berwenang'
                    : 'Indikasi Kondisi Memerlukan Perhatian Segera Petugas'}
                </h3>
              </div>
              <ul className="list-disc space-y-0.5 pl-4 text-xs leading-relaxed">
                {comparison.highRiskReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
              <p className="text-[11px] font-semibold text-[#9E1F1F]">
                Sistem hanya memberikan sinyal. Keputusan penilaian kondisi, tindak lanjut, atau
                rujukan tetap berada pada konselor/petugas berwenang (hubungi 119/112 bila darurat).
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Overall Longitudinal Interpretation */}
      <div className="rounded-2xl border border-[#CBE5D7] bg-[#F4FBF7] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#135D43]">
            <LineChartIcon className="h-4 w-4" />
            Pemantauan Berkala (Longitudinal Monitoring • {comparison.totalWaves} Gelombang)
          </div>
          {comparison.suggestPlanReview && !comparison.highRiskSignal && (
            <span className="rounded-full border border-[#FDE2BA] bg-[#FFF4E5] px-3 py-0.5 text-xs font-bold text-[#C2610C]">
              Disarankan Tinjau Rencana
            </span>
          )}
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[#1E3F33]">{comparison.overallNarrative}</p>
        {comparison.planReviewReasons.length > 0 && (
          <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-[#47655B]">
            {comparison.planReviewReasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Multi-wave Recharts Line Chart */}
      <div className="cb-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#0E2D24] sm:text-base">
              Grafik Tren Kenyamanan Laporan Diri Antarwaktu
            </h3>
            <p className="text-xs text-[#5B7A6F]">
              Nilai lebih tinggi menggambarkan rasa aman/kenyamanan lebih stabil pada laporan diri
              (skala 1–4, bukan skor diagnosis klinis).
            </p>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={comparison.timelineSeries} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6F1EB" />
              <XAxis dataKey="waveLabel" tick={{ fontSize: 12, fill: '#47655B' }} />
              <YAxis domain={[1, 4]} ticks={[1, 2, 3, 4]} tick={{ fontSize: 12, fill: '#47655B' }} />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  borderColor: '#CFE3D8',
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="rasaAman"
                name="Rasa Aman (1-3)"
                stroke="#135D43"
                strokeWidth={2.5}
                dot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="kondisiEmosi"
                name="Kondisi Emosi (1-3)"
                stroke="#1D65C1"
                strokeWidth={2}
                dot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="kualitasTidur"
                name="Kualitas Tidur (1-3)"
                stroke="#7C3AED"
                strokeWidth={2}
                dot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="fungsiAktivitas"
                name="Aktivitas Harian (1-4)"
                stroke="#D97706"
                strokeWidth={2}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Domain Comparison Table */}
      <div className="cb-card overflow-hidden">
        <div className="border-b border-[#EAF2EE] bg-[#F8FCFA] px-5 py-3.5">
          <h3 className="text-sm font-extrabold text-[#0E2D24]">
            Perbandingan Antarwaktu per Domain Asesmen
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs sm:text-sm">
            <thead className="border-b border-[#EAF2EE] text-xs font-bold text-[#47655B]">
              <tr>
                <th className="px-5 py-3">Domain</th>
                <th className="px-5 py-3">Asesmen Awal</th>
                {comparison.totalWaves >= 3 && <th className="px-5 py-3">Gelombang Sebelumnya</th>}
                <th className="px-5 py-3">Gelombang Terbaru</th>
                <th className="px-5 py-3">Arah Perubahan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFF6F2]">
              {comparison.domainComparisons.map((item) => (
                <tr key={item.domain} className="hover:bg-[#F9FDFB]">
                  <td className="px-5 py-3 font-bold text-[#0E2D24]">{item.domainLabel}</td>
                  <td className="px-5 py-3 text-[#47655B]">{item.firstValueLabel}</td>
                  {comparison.totalWaves >= 3 && (
                    <td className="px-5 py-3 text-[#47655B]">{item.previousValueLabel}</td>
                  )}
                  <td className="px-5 py-3 font-semibold text-[#0E2D24]">{item.latestValueLabel}</td>
                  <td className="px-5 py-3">
                    <TrendDirectionBadge direction={item.direction} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Chronological Wave History Cards */}
      <div className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0E2D24]">
          <CalendarClock className="h-4 w-4 text-[#135D43]" />
          Riwayat Gelombang Skrining &amp; Asesmen ({waves.length})
        </h3>

        <div className="space-y-3">
          {[...waves]
            .sort((a, b) => b.waveNumber - a.waveNumber)
            .map((wave) => (
              <div key={wave.id} className="cb-card p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAF2EE] pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-[#135D43] px-2.5 py-0.5 text-xs font-bold text-white">
                      Gelombang {wave.waveNumber}
                    </span>
                    <span className="rounded-full bg-[#EFF8F3] px-2.5 py-0.5 text-xs font-semibold text-[#135D43]">
                      {wave.assessmentType === 'awal' ? 'Skrining Awal' : 'Asesmen Lanjutan'}
                    </span>
                    {wave.aiAnalysis?.highRiskSignal && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FDECEC] px-2.5 py-0.5 text-xs font-bold text-[#B42318]">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Sinyal Risiko Tinggi
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[#5B7A6F]">{formatDateTime(wave.createdAt)}</span>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1 text-xs">
                    <p className="font-bold text-[#0E2D24]">Fokus Kebutuhan: {wave.primaryNeed}</p>
                    <p className="text-[#47655B]">Lokasi: {wave.locationPost}</p>
                    {wave.additionalNotes && (
                      <p className="rounded-lg bg-[#F8FCFA] p-2 text-[#28473D]">
                        Catatan: &ldquo;{wave.additionalNotes}&rdquo;
                      </p>
                    )}
                  </div>

                  {wave.aiAnalysis && (
                    <div className="rounded-xl border border-[#DCEAE3] bg-[#F8FCFA] p-3 text-xs">
                      <p className="flex items-center gap-1.5 font-bold text-[#135D43]">
                        <GitBranch className="h-3.5 w-3.5" />
                        Ringkasan Analisis Pola (Draf)
                      </p>
                      <p className="mt-1 leading-relaxed text-[#28473D]">
                        {wave.aiAnalysis.summary}
                      </p>
                    </div>
                  )}
                </div>

                {wave.aiAnalysis?.domainSnapshot && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {wave.aiAnalysis.domainSnapshot.map((d) => (
                      <span
                        key={d.domain}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DCEAE3] bg-white px-2.5 py-1 text-[11px] text-[#28473D]"
                      >
                        <strong>{d.label}:</strong> {d.levelLabel}
                        <ArrowRight className="hidden h-3 w-3" />
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
