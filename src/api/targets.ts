import { apiFetch } from './client';
import { RiderTarget } from '../types';

function mapTarget(t: any): RiderTarget {
  return {
    ruleId: Number(t.rule_id),
    name: t.name ?? null,
    period: t.period === 'weekly' ? 'weekly' : 'daily',
    targetOrders: Number(t.target_orders ?? 0),
    bonusAmount: Number(t.bonus_amount ?? 0),
    completedOrders: Number(t.completed_orders ?? 0),
    achieved: Boolean(t.achieved),
    bonusPaid: Number(t.bonus_paid ?? 0),
    periodStart: String(t.period_start ?? ''),
    periodEnd: String(t.period_end ?? ''),
  };
}

/** The target bonuses an admin has switched on, with this rider's progress in the current day or week. Empty when none are live. */
export async function fetchTargets(): Promise<RiderTarget[]> {
  const { targets } = await apiFetch<{ targets: any[] }>('/riders/me/targets');
  return (targets ?? []).map(mapTarget);
}
