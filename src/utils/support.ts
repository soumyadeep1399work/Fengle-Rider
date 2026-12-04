import { colors, status } from '../theme';
import { SupportCategory, SupportStatus } from '../types';
import { formatClock, formatFullDate } from './time';

/** The four issue types a rider can raise from the Support hub, in the order they're shown. */
export const SUPPORT_CATEGORIES: { key: SupportCategory; label: string; title: string; hint: string }[] = [
  { key: 'order_issue', label: 'Problem with an order', title: 'Order-related issue', hint: 'Wrong address, customer not reachable, kitchen delay, order problem…' },
  { key: 'payment_settlement', label: 'Payment issue', title: 'Payment issue', hint: 'A delivery’s payment is missing or wrong in your earnings.' },
  { key: 'technical', label: 'App or technical problem', title: 'Technical issue', hint: 'Can’t log in, the app crashes, GPS or location problems.' },
  { key: 'complaint', label: 'Complaint', title: 'Raise a complaint', hint: 'Anything else you want to tell Fengle about.' },
];

/** Every category the server can send back, for labelling a ticket in the list. */
const LABELS: Record<SupportCategory, string> = {
  order_issue: 'Order issue',
  payment_settlement: 'Payment issue',
  technical: 'Technical issue',
  login_problem: 'Login problem',
  complaint: 'Complaint',
  other: 'Other',
};

export const categoryLabel = (c: SupportCategory) => LABELS[c] ?? 'Other';

export const statusLabel = (s: SupportStatus) => (s === 'open' ? 'Pending' : s === 'in_progress' ? 'In progress' : 'Resolved');

export function statusColors(s: SupportStatus): { bg: string; fg: string } {
  if (s === 'resolved') return { bg: status.doneBg, fg: status.doneText };
  if (s === 'in_progress') return { bg: colors.primaryTint, fg: colors.primaryMid };
  return { bg: colors.goldChipBg, fg: colors.goldChipText };
}

/** "8 Nov 2026 · 4:12 PM" */
export function stamp(input: string | null | undefined): string {
  const day = formatFullDate(input);
  const clock = formatClock(input);
  return [day, clock].filter(Boolean).join(' · ');
}

export const MAX_ATTACHMENTS = 3;
