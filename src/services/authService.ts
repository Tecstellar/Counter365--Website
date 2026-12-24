import { supabase } from '../lib/supabase';
import { storage } from '../lib/storage';
import { UserProfile, ShopMember, Shop, UserRole, PermissionKey } from '../types/models';
import { twoFactorService, SendOtpResult } from './twoFactorService';
import { generateUUID } from '../lib/uuid';

export const ROLE_DEFAULT_PERMISSIONS: Record<UserRole, Record<PermissionKey, boolean>> = {
  Owner: { bill: true, total: true, exp: true, pend: true, report: true, menu: true, menu_delete: true, users: true, subscription: true },
  Supervisor: { bill: true, total: true, exp: true, pend: true, report: true, menu: true, menu_delete: true, users: false, subscription: false },
  Biller: { bill: true, total: true, exp: false, pend: false, report: false, menu: false, menu_delete: false, users: false, subscription: false },
};

export const LOCAL_PROFILE_KEY = '@counterpro/user_profile';
export const LOCAL_MEMBER_KEY = '@counterpro/shop_member';
export const LOCAL_SHOP_KEY = '@counterpro/active_shop';

export interface VerifyAuthResult {
  success: boolean;
  profile?: UserProfile;
  isExistingShop?: boolean;
  shop?: Shop;
  member?: ShopMember;
  error?: string;
}

export const authService = {
  async sendOtp(phone: string): Promise<SendOtpResult> {
    return await twoFactorService.sendOtp(phone);
  },

  async verifyOtp(phone: string, token: string): Promise<VerifyAuthResult> {
    const cleanPhone = twoFactorService.sanitizePhone(phone);
    const verifyResult = await twoFactorService.verifyOtp(cleanPhone, token);

    if (!verifyResult.success) {
      return {
        success: false,
        error: verifyResult.error || 'Invalid OTP code entered.',
      };
    }

    if (!verifyResult.session?.access_token || !verifyResult.session?.refresh_token) {
      return {
        success: false,
        error: 'Authentication server did not return a valid session.',
      };
    }

    try {
      const { data: sessionData, error: sessionErr } = await supabase.auth.setSession({
        access_token: verifyResult.session.access_token,
        refresh_token: verifyResult.session.refresh_token,
      });

      if (sessionErr || !sessionData?.session?.user?.id) {
        return {
          success: false,
          error: sessionErr?.message || 'Failed to establish authenticated Supabase session.',
        };
      }

      const authUid = sessionData.session.user.id;
      const profile: UserProfile = verifyResult.profile
        ? {
            id: verifyResult.profile.id || authUid,
            fullName: verifyResult.profile.fullName || 'Shop Owner',
            phone: verifyResult.profile.phone || cleanPhone,
            avatarUrl: verifyResult.profile.avatarUrl,
          }
        : {
            id: authUid,
            fullName: 'Shop Owner',
            phone: cleanPhone,
          };

      await storage.setObject(LOCAL_PROFILE_KEY, profile);

      if (verifyResult.isExistingShop && verifyResult.shop) {
        const shop = verifyResult.shop;
        const member: ShopMember = verifyResult.member || {
          id: generateUUID(),
          shopId: shop.id,
          userId: profile.id,
          fullName: profile.fullName,
          phone: profile.phone,
          role: 'Owner',
          isActive: true,
        };

        await storage.setObject(LOCAL_SHOP_KEY, shop);
        await storage.setObject(LOCAL_MEMBER_KEY, member);

        return {
          success: true,
          profile,
          isExistingShop: true,
          shop,
          member,
        };
      }

      return {
        success: true,
        profile,
        isExistingShop: false,
      };
    } catch (err: any) {
      console.error('verifyOtp critical exception:', err);
      return {
        success: false,
        error: 'Failed to authenticate user profile and shop. Please retry.',
      };
    }
  },

  async getSupabaseSession() {
    try {
      const { data } = await supabase.auth.getSession();
      return data?.session ?? null;
    } catch {
      return null;
    }
  },

  async getStoredSession(): Promise<{ profile: UserProfile | null; shop: Shop | null; member: ShopMember | null }> {
    const profile = await storage.getObject<UserProfile | null>(LOCAL_PROFILE_KEY, null);
    const shop = await storage.getObject<Shop | null>(LOCAL_SHOP_KEY, null);
    const member = await storage.getObject<ShopMember | null>(LOCAL_MEMBER_KEY, null);
    return { profile, shop, member };
  },

  async clearSession(): Promise<void> {
    try {
      await supabase.auth.signOut();
    } catch {}
    await storage.removeItem(LOCAL_PROFILE_KEY);
    await storage.removeItem(LOCAL_SHOP_KEY);
    await storage.removeItem(LOCAL_MEMBER_KEY);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(LOCAL_PROFILE_KEY);
        window.localStorage.removeItem(LOCAL_SHOP_KEY);
        window.localStorage.removeItem(LOCAL_MEMBER_KEY);
      }
    } catch (e) {
      console.warn('clearSession notice:', e);
    }
  },

  canUserPerform(
    role: UserRole,
    permission: PermissionKey,
    overrides?: Partial<Record<PermissionKey, boolean>>
  ): boolean {
    if (role === 'Owner') return true;
    if (overrides && overrides[permission] !== undefined) {
      return !!overrides[permission];
    }
    const roleMap = ROLE_DEFAULT_PERMISSIONS[role];
    return !!(roleMap && roleMap[permission]);
  },
};
