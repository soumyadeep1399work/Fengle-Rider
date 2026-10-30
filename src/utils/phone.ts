/**
 * The 10-digit mobile number from whatever was typed or pasted ("+91 98765 43210",
 * "09876543210"). The input must not use `maxLength`: Android cuts a longer paste to
 * that length *before* we see it, which turned "+91 98765 43210" into "9198765" and
 * sent the code to a wrong number.
 */
export function normalizePhone(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/** The 6-digit code from a typed or pasted value ("123 456" included). */
export function normalizeOtp(input: string): string {
  return input.replace(/\D/g, '').slice(0, 6);
}
