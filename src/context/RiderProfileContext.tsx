import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { BankAccountInput, fetchMyProfile, ProfileUpdate, saveBankAccount, updateMyProfile } from '../api/riders';
import { setVerificationHandler } from '../api/client';
import { RiderProfile } from '../types';
import { errorMessage } from '../utils/actions';

interface RiderProfileContextValue {
  profile: RiderProfile | null;
  loading: boolean;
  /** Why the profile couldn't be read (only meaningful while `profile` is null — a later failed refresh keeps the last good one). */
  loadError: string | null;
  /** Vehicle type is the marker for "has this rider finished onboarding". */
  needsOnboarding: boolean;
  /** False (fails open) until the backend ships `agreementRequired` on GET /riders/me. */
  needsAgreement: boolean;
  /** Selfie submitted, waiting for an admin to approve it. */
  needsReview: boolean;
  refresh: () => Promise<void>;
  update: (patch: ProfileUpdate) => Promise<void>;
  saveBank: (input: BankAccountInput) => Promise<void>;
  /**
   * The agreement upload succeeded: open the next gate straight away from the server's answer instead of waiting
   * on a second request, which on a weak connection left riders staring at a spinner after a successful submit.
   */
  markAgreementSubmitted: (verificationStatus?: 'pending' | 'approved') => void;
}

const RiderProfileContext = createContext<RiderProfileContextValue | undefined>(undefined);

export function RiderProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<RiderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Never rejects: callers (the review screen's poll, the agreement screen's onAccepted) ignore the result,
  // and a failed read must not wipe a profile we already have.
  const refresh = useCallback(async () => {
    try {
      const p = await fetchMyProfile();
      setProfile(p);
      setLoadError(null);
    } catch (e) {
      setLoadError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Any request refused with verification_required (e.g. an admin denies mid-session) re-reads the profile.
  useEffect(() => {
    setVerificationHandler(() => {
      refresh().catch(() => {});
    });
    return () => setVerificationHandler(null);
  }, [refresh]);

  const update = useCallback(async (patch: ProfileUpdate) => {
    const p = await updateMyProfile(patch);
    setProfile(p);
  }, []);

  const saveBank = useCallback(async (input: BankAccountInput) => {
    const p = await saveBankAccount(input);
    setProfile(p);
  }, []);

  const markAgreementSubmitted = useCallback((verificationStatus: 'pending' | 'approved' = 'pending') => {
    setProfile((p) => (p ? { ...p, agreementRequired: false, verificationStatus, verificationDeniedReason: null } : p));
  }, []);

  const value: RiderProfileContextValue = {
    profile, loading, loadError,
    needsOnboarding: !loading && profile != null && !profile.vehicleType,
    // Checked after onboarding, so a rider with no vehicle set never sees this first.
    needsAgreement: !loading && profile != null && !!profile.vehicleType && profile.agreementRequired,
    needsReview: !loading && profile != null && !!profile.vehicleType && !profile.agreementRequired && profile.verificationStatus === 'pending',
    refresh, update, saveBank, markAgreementSubmitted,
  };

  return <RiderProfileContext.Provider value={value}>{children}</RiderProfileContext.Provider>;
}

export function useRiderProfile(): RiderProfileContextValue {
  const ctx = useContext(RiderProfileContext);
  if (!ctx) throw new Error('useRiderProfile must be used within a RiderProfileProvider');
  return ctx;
}
