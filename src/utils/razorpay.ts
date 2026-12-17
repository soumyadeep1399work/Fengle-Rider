import { colors } from '../theme';
import { DepositOrder } from '../api/wallet';

export interface PaidResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

/**
 * Opens Razorpay's own checkout screen for a deposit. Resolves with the signed result, or null when the rider backs out.
 * Throws with a readable message when the payment fails or the screen can't be opened.
 */
export async function openDepositCheckout(order: DepositOrder, contact: string): Promise<PaidResult | null> {
  // Loaded here, not at the top of the file, so a build without the native module can never crash at startup.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const RazorpayCheckout = require('react-native-razorpay').default;
  try {
    const data = await RazorpayCheckout.open({
      key: order.key_id,
      // The amount goes as TEXT: the native bridge turns a JS number into a decimal ("5000.0"), which Razorpay rejects.
      amount: String(Math.round(order.amount)),
      currency: order.currency,
      order_id: order.razorpay_order_id,
      name: 'Fengle',
      description: 'Cash deposit',
      prefill: { contact },
      theme: { color: colors.primary },
    });
    if (!data?.razorpay_payment_id || !data?.razorpay_order_id || !data?.razorpay_signature) {
      throw { description: 'We could not confirm the payment. If money was deducted, it will show in your wallet or be refunded.' };
    }
    return data as PaidResult;
  } catch (e) {
    const err = e as { code?: number; description?: string };
    // Code 0 is the rider backing out of the checkout screen: nothing to report.
    if (err?.code === 0) return null;
    throw new Error(err?.description || 'Payment failed. Please try again.');
  }
}
