import { Delivery } from '../types';
import { formatFullDate } from './time';

// Day / week (Monday to Sunday) / month windows on the phone's own clock, for the earnings screens.

export type Period = 'day' | 'week' | 'month';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface Range {
  from: number;
  /** Exclusive. */
  to: number;
  label: string;
}

/** The window `offset` periods back from the current one (0 = today / this week / this month). */
export function periodRange(period: Period, offset: number): Range {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (period === 'day') {
    start.setDate(start.getDate() - offset);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const label = `${offset === 0 ? 'Today' : WEEKDAYS[start.getDay()]}, ${formatFullDate(start)}`;
    return { from: start.getTime(), to: end.getTime(), label };
  }
  if (period === 'week') {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - offset * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const last = new Date(end);
    last.setDate(last.getDate() - 1);
    return { from: start.getTime(), to: end.getTime(), label: offset === 0 ? 'This week' : `${formatFullDate(start)} – ${formatFullDate(last)}` };
  }
  start.setDate(1);
  start.setMonth(start.getMonth() - offset);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  return { from: start.getTime(), to: end.getTime(), label: `${MONTHS[start.getMonth()]} ${start.getFullYear()}` };
}

/** Delivered orders whose delivery time falls in the window, newest first. */
export function deliveredIn(deliveries: Delivery[], range?: { from: number; to: number }): Delivery[] {
  return deliveries
    .filter((d) => d.status === 'delivered' && d.deliveredAt)
    .filter((d) => {
      if (!range) return true;
      const t = Date.parse(d.deliveredAt as string);
      return t >= range.from && t < range.to;
    })
    .sort((a, b) => Date.parse(b.deliveredAt as string) - Date.parse(a.deliveredAt as string));
}
