import {
  PLAN_STATUS_META,
  REFERRAL_STATUS_META,
  REQUEST_STATUS_META,
  SUPERVISION_STATUS_META,
  TREND_DIRECTION_META,
  type StatusMeta,
} from '@shared/status';
import type {
  DomainTrendDirection,
  PlanStatus,
  ReferralStatus,
  SupervisionStatus,
  SupportRequestStatus,
} from '@shared/types';

function DotBadge({ meta }: { meta: StatusMeta }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${meta.badgeClass}`}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: meta.dotColor }}
        aria-hidden="true"
      />
      {meta.label}
    </span>
  );
}

export function StatusBadge({ status }: { status: SupportRequestStatus }) {
  return <DotBadge meta={REQUEST_STATUS_META[status] ?? REQUEST_STATUS_META.baru} />;
}

export function SupervisionStatusBadge({ status }: { status: SupervisionStatus }) {
  return <DotBadge meta={SUPERVISION_STATUS_META[status] ?? SUPERVISION_STATUS_META.menunggu} />;
}

export function ReferralStatusBadge({ status }: { status: ReferralStatus }) {
  return <DotBadge meta={REFERRAL_STATUS_META[status] ?? REFERRAL_STATUS_META.direncanakan} />;
}

export function PlanStatusBadge({ status }: { status: PlanStatus }) {
  return <DotBadge meta={PLAN_STATUS_META[status] ?? PLAN_STATUS_META.belum_ditetapkan} />;
}

export function TrendDirectionBadge({ direction }: { direction: DomainTrendDirection }) {
  return <DotBadge meta={TREND_DIRECTION_META[direction] ?? TREND_DIRECTION_META.stabil} />;
}
