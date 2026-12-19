import { clearUserSessionData } from './supabase';

export interface AppUser {
  uid: string;
  email?: string;
  displayName?: string;
  isAnonymous?: boolean;
  avatarUrl?: string;
  getIdToken?: () => Promise<string>;
}

let activeGetToken: (() => Promise<string | null>) | null = null;
let activeSignOut: (() => Promise<void>) | null = null;
let guestTokenPromise: Promise<string> | null = null;

/**
 * Registers active Clerk auth handles so components can retrieve valid JWT tokens anywhere.
 */
export const registerAuthHandlers = (
  getToken: () => Promise<string | null>,
  signOut: () => Promise<void>
) => {
  activeGetToken = getToken;
  activeSignOut = signOut;
};

/**
 * Obtains the active Bearer token for API authentication.
 * Prioritizes verified Clerk session tokens, then server-signed guest tokens, with safe fallback.
 */
export const getAuthToken = async (): Promise<string> => {
  if (activeGetToken) {
    try {
      const token = await activeGetToken();
      if (token && token.trim() !== '') return token.trim();
    } catch (err) {
      console.warn('[Auth] Failed to acquire Clerk token:', err);
    }
  }

  // Check cached signed guest token or mint one from the server
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const cachedSigned = localStorage.getItem('yatra_guest_token');
      const cachedExp = Number(localStorage.getItem('yatra_guest_token_exp') || '0');
      if (cachedSigned && cachedSigned.startsWith('yatra_gst.') && cachedExp > Date.now() + 60_000) {
        return cachedSigned;
      }

      const guestRaw = localStorage.getItem('yatra_guest_user');
      const parsedGuest = guestRaw ? JSON.parse(guestRaw) : null;
      const legacyUid = localStorage.getItem('guest_uid');

      if (!guestTokenPromise) {
        guestTokenPromise = fetch('/api/auth/guest-token', { method: 'POST' })
          .then(async (res) => {
            if (!res.ok) throw new Error('Guest token mint failed');
            const data = await res.json();
            if (data?.token && data?.uid) {
              localStorage.setItem('yatra_guest_token', data.token);
              localStorage.setItem('yatra_guest_token_exp', String(data.expiresAt || (Date.now() + 86400_000)));
              if (!legacyUid) localStorage.setItem('guest_uid', data.uid);
              return String(data.token);
            }
            throw new Error('Malformed guest token response');
          })
          .finally(() => {
            guestTokenPromise = null;
          });
      }

      try {
        const signed = await guestTokenPromise;
        if (signed) return signed;
      } catch {
        // Fallback for non-browser / offline callers
        if (parsedGuest?.uid && String(parsedGuest.uid).startsWith('guest_')) return String(parsedGuest.uid);
        if (legacyUid && legacyUid.startsWith('guest_')) return legacyUid;
        const generatedGuest = `guest_${Date.now()}_local`;
        localStorage.setItem('guest_uid', generatedGuest);
        return generatedGuest;
      }
    }
  } catch {}

  return '';
};

/**
 * Safely logs out the user, terminating the Clerk session and wiping local storage caches.
 */
export const logoutUser = async (): Promise<void> => {
  if (activeSignOut) {
    try {
      await activeSignOut();
    } catch (err) {
      console.warn('[Auth] Error during Clerk sign-out:', err);
    }
  }

  clearUserSessionData();
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.removeItem('yatra_guest_user');
    localStorage.removeItem('yatra_guest_token');
    localStorage.removeItem('yatra_guest_token_exp');
  }
};
