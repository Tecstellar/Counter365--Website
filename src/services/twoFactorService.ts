import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../lib/supabase';
import { UserProfile, Shop, ShopMember } from '../types/models';

export interface SendOtpResult {
  success: boolean;
  sessionId?: string;
  message?: string;
  error?: string;
  cooldownSeconds?: number;
  code?: string;
}

export interface SupabaseAuthTokens {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
  expires_at?: number;
  token_type?: string;
}

export interface VerifyOtpResult {
  success: boolean;
  message?: string;
  error?: string;
  code?: string;
  lockedUntil?: number;
  attemptsRemaining?: number;
  session?: SupabaseAuthTokens;
  user?: {
    id: string;
    phone?: string | null;
    email?: string | null;
  };
  profile?: UserProfile;
  isExistingShop?: boolean;
  shop?: Shop;
  member?: ShopMember;
}

async function callOtpAuthEdge(payload: {
  action: 'send' | 'verify';
  phone: string;
  otp?: string;
}): Promise<{ ok: boolean; status: number; data: any }> {
  const endpoint = `${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/otp-auth`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'x-client-platform': 'web',
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

export const twoFactorService = {
  sanitizePhone(phone: string): string {
    const clean = String(phone || '').replace(/[^0-9]/g, '');
    if (clean.length === 12 && clean.startsWith('91')) {
      return clean.slice(2);
    }
    if (clean.length > 10) {
      return clean.slice(-10);
    }
    return clean;
  },

  async sendOtp(rawPhone: string): Promise<SendOtpResult> {
    const phone = this.sanitizePhone(rawPhone);
    if (phone.length !== 10) {
      return { success: false, error: 'Please enter a valid 10-digit mobile number.' };
    }

    try {
      const { data } = await callOtpAuthEdge({ action: 'send', phone });
      if (data?.success) {
        return {
          success: true,
          sessionId: data.telemetrySessionId,
          message: data.message || 'OTP sent successfully to your mobile number.',
          cooldownSeconds: data.cooldownSeconds,
        };
      }
      return {
        success: false,
        code: data?.code,
        cooldownSeconds: data?.cooldownSeconds,
        error: data?.error || 'Failed to send OTP via SMS gateway. Please try again.',
      };
    } catch (err: any) {
      console.warn('Server sendOtp network error:', err);
      return {
        success: false,
        error: 'Network error connecting to authentication service. Please verify internet connection.',
      };
    }
  },

  async verifyOtp(rawPhone: string, token: string): Promise<VerifyOtpResult> {
    const phone = this.sanitizePhone(rawPhone);
    const cleanToken = String(token || '').trim();

    if (phone.length !== 10) {
      return { success: false, error: 'Invalid phone number format.' };
    }
    if (cleanToken.length !== 6) {
      return { success: false, error: 'Please enter a 6-digit OTP code.' };
    }

    try {
      const { data } = await callOtpAuthEdge({
        action: 'verify',
        phone,
        otp: cleanToken,
      });

      if (data?.success) {
        if (!data?.session?.access_token || !data?.session?.refresh_token) {
          return {
            success: false,
            error: 'Authentication server did not return a valid session.',
          };
        }

        return {
          success: true,
          code: 'verified',
          message: data.message || 'OTP verified successfully.',
          session: data.session,
          user: data.user,
          profile: data.profile,
          isExistingShop: Boolean(data.isExistingShop),
          shop: data.shop,
          member: data.member,
        };
      }

      return {
        success: false,
        code: data?.code,
        lockedUntil: data?.lockedUntil,
        attemptsRemaining: data?.attemptsRemaining,
        error: data?.error || 'Invalid OTP code entered. Please try again.',
      };
    } catch (err: any) {
      console.warn('Server verifyOtp error:', err);
      return {
        success: false,
        error: 'Unable to verify OTP. Please try again.',
      };
    }
  },
};
