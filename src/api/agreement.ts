import { ApiError, apiFetch } from './client';

/**
 * Bump this whenever the client supplies new agreement text. The backend
 * rejects a submission whose version doesn't match its own current one
 * (409), so a stale app build can't silently accept outdated terms.
 */
export const AGREEMENT_VERSION = 1;

export interface AgreementResult {
  agreementAcceptedAt: string;
  /** 'pending' until an admin approves the photo; 'approved' for a rider who was already approved. */
  verificationStatus?: 'pending' | 'approved';
}

/**
 * POST /riders/me/accept-agreement — multipart, field `selfie` (a live
 * camera photo, see utils/photo.takeSelfie) plus `agreement_version`. The
 * server records its own clock as the acceptance time — that's the
 * evidentiary timestamp, not anything the client sends.
 *
 * A dropped connection (status 0: offline or timed out) is retried once, because riders are often on a weak
 * signal and the upload is safe to repeat: the server just replaces the photo.
 */
export async function submitAgreement(selfieUri: string): Promise<AgreementResult> {
  const send = () => {
    const form = new FormData();
    form.append('selfie', { uri: selfieUri, name: 'agreement-selfie.jpg', type: 'image/jpeg' } as unknown as Blob);
    form.append('agreement_version', String(AGREEMENT_VERSION));
    return apiFetch<AgreementResult>('/riders/me/accept-agreement', { method: 'POST', body: form, timeoutMs: 60000 });
  };
  try {
    return await send();
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) return send();
    throw e;
  }
}
