import { supabase } from '../lib/supabase';
import { storage } from '../lib/storage';
import { Shop, ShopMember, ShopType, UserRole, PermissionKey } from '../types/models';
import { generateUUID } from '../lib/uuid';
import { LOCAL_SHOP_KEY, LOCAL_MEMBER_KEY } from './authService';
import { menuService } from './menuService';

export const DEFAULT_ROLE_PERMS: Record<UserRole, Record<PermissionKey, boolean>> = {
  Owner: {
    bill: true,
    total: true,
    exp: true,
    pend: true,
    report: true,
    menu: true,
    menu_delete: true,
    users: true,
    subscription: true,
  },
  Supervisor: {
    bill: true,
    total: true,
    exp: true,
    pend: true,
    report: true,
    menu: true,
    menu_delete: true,
    users: false,
    subscription: false,
  },
  Biller: {
    bill: true,
    total: true,
    exp: false,
    pend: false,
    report: false,
    menu: false,
    menu_delete: false,
    users: false,
    subscription: false,
  },
};

export const MODULE_PERMISSIONS: Array<{ key: PermissionKey; label: string; desc: string }> = [
  { key: 'bill', label: 'Take bills', desc: 'Create, collect payment, and print customer bills' },
  { key: 'total', label: "See the day's takings", desc: 'View today revenue summary, split, and total bills' },
  { key: 'exp', label: 'Add expenses', desc: 'Record shop daily payouts, wages, and raw materials' },
  { key: 'pend', label: 'Clear pending', desc: 'Settle customer udhar khata balances and dues' },
  { key: 'report', label: 'See day report and analytics', desc: 'Access monthly reports, graphs, and audit ledgers' },
  { key: 'menu', label: 'Edit menu and prices', desc: 'Change prices, portion availability, and food names' },
  { key: 'menu_delete', label: 'Delete menu items and categories', desc: 'Permanently remove dishes or categories' },
  { key: 'users', label: 'Add or remove users', desc: 'Manage staff accounts and operational roles' },
];

export const shopService = {
  async registerShop(params: {
    name: string;
    shopType: ShopType;
    phone: string;
    address: string;
    city: string;
    pincode: string;
    ownerName?: string;
    ownerId?: string;
    state?: string;
    latitude?: number;
    longitude?: number;
    hasLogo?: boolean;
    logoUrl?: string;
    gstEnabled?: boolean;
    gstRate?: number;
    gstNumber?: string;
    tableManagementEnabled?: boolean;
    tableCount?: number;
    invoicePrefix?: string;
  }): Promise<{ shop: Shop; member: ShopMember }> {
    const cleanPhone = params.phone ? params.phone.replace(/\D/g, '') : '';
    let shopId = '';

    // Anti-duplicate protection: check if phone already registered in Supabase
    if (cleanPhone && cleanPhone !== '9999999999') {
      try {
        const { data: existingShops } = await (supabase.from('shops') as any)
          .select('id')
          .eq('phone', cleanPhone)
          .order('created_at', { ascending: false })
          .limit(1);

        if (existingShops && existingShops.length > 0) {
          shopId = existingShops[0].id;
        }
      } catch (checkErr) {
        console.warn('registerShop anti-duplicate notice:', checkErr);
      }
    }

    if (!shopId) {
      shopId = generateUUID();
    }
    const memberId = generateUUID();
    const ownerUserId = params.ownerId || generateUUID();
    const cleanOwnerName = (params.ownerName || 'Shop Owner').trim();

    const shop: Shop = {
      id: shopId,
      name: params.name.trim(),
      shopType: params.shopType,
      phone: cleanPhone || params.phone,
      address: params.address.trim(),
      city: params.city.trim(),
      state: params.state?.trim() || 'Tamil Nadu',
      country: 'India',
      pincode: params.pincode.trim(),
      latitude: params.latitude,
      longitude: params.longitude,
      logoUrl: params.logoUrl,
      currencyCode: 'INR',
      timezone: 'Asia/Kolkata',
      gstEnabled: params.gstEnabled ?? false,
      gstRate: params.gstRate ?? 5,
      gstNumber: params.gstNumber?.trim() || null,
      tableManagementEnabled: params.tableManagementEnabled ?? false,
      tableCount: params.tableCount || 6,
      roundOffEnabled: true,
      dailyBackupEnabled: true,
      printerEnabled: false,
      ownerName: cleanOwnerName,
      invoicePrefix: params.invoicePrefix || params.name.trim().slice(0, 3).toUpperCase(),
      totalBillsCreated: 0,
      createdAt: new Date().toISOString(),
    };

    const member: ShopMember = {
      id: memberId,
      shopId: shop.id,
      userId: ownerUserId,
      fullName: cleanOwnerName,
      phone: shop.phone,
      role: 'Owner',
      isActive: true,
    };

    await storage.setObject(LOCAL_SHOP_KEY, shop);
    await storage.setObject(LOCAL_MEMBER_KEY, member);

    try {
      // 1. Atomic server-side shop + profile + Owner provisioning (passes strict RLS)
      const { data: rpcData, error: rpcError } = await (supabase.rpc as any)('register_shop_with_owner', {
        p_shop_id: shop.id,
        p_name: shop.name,
        p_shop_type: shop.shopType,
        p_phone: shop.phone,
        p_address: shop.address,
        p_city: shop.city,
        p_state: shop.state,
        p_country: shop.country,
        p_pincode: shop.pincode,
        p_latitude: shop.latitude ?? null,
        p_longitude: shop.longitude ?? null,
        p_logo_url: shop.logoUrl ?? null,
        p_currency_code: shop.currencyCode,
        p_timezone: shop.timezone,
        p_gst_enabled: shop.gstEnabled,
        p_gst_rate: shop.gstRate,
        p_gst_number: shop.gstNumber,
        p_round_off_enabled: shop.roundOffEnabled,
        p_daily_backup_enabled: shop.dailyBackupEnabled,
        p_printer_enabled: shop.printerEnabled,
        p_table_management_enabled: shop.tableManagementEnabled,
        p_table_count: shop.tableCount,
        p_owner_name: shop.ownerName,
        p_invoice_prefix: shop.invoicePrefix,
        p_invoice_reset_cycle: 'monthly',
        p_upi_id: null,
      });

      if (rpcError) {
        const msg = String(rpcError.message || '').toLowerCase();
        if (
          msg.includes('unauthorized') ||
          msg.includes('row-level security') ||
          msg.includes('permission') ||
          msg.includes('jwt')
        ) {
          throw new Error(rpcError.message || 'Authentication required to register shop.');
        }

        // Fallback for un-migrated staging environments
        const { error: shopErr } = await (supabase.from('shops') as any).upsert({
          id: shop.id,
          name: shop.name,
          shop_type: shop.shopType,
          phone: shop.phone,
          address: shop.address,
          city: shop.city,
          state: shop.state,
          country: shop.country,
          pincode: shop.pincode,
          latitude: shop.latitude,
          longitude: shop.longitude,
          logo_url: shop.logoUrl,
          currency_code: shop.currencyCode,
          timezone: shop.timezone,
          gst_enabled: shop.gstEnabled,
          gst_rate: shop.gstRate,
          gst_number: shop.gstNumber,
          table_management_enabled: shop.tableManagementEnabled,
          table_count: shop.tableCount,
          owner_name: shop.ownerName,
          round_off_enabled: shop.roundOffEnabled,
          daily_backup_enabled: shop.dailyBackupEnabled,
          is_active: true,
          total_bills_created: 0,
          created_at: shop.createdAt,
        });
        if (shopErr) {
          throw new Error(shopErr.message || 'Failed to register shop on server');
        }

        let resolvedOwnerUid: string | null = params.ownerId || null;
        try {
          const { data: userData } = await supabase.auth.getUser();
          if (userData?.user?.id) resolvedOwnerUid = userData.user.id;
        } catch {}
        if (resolvedOwnerUid) {
          const { error: profileErr } = await (supabase.from('profiles') as any).upsert({
            id: resolvedOwnerUid,
            full_name: cleanOwnerName,
            phone: shop.phone,
          });
          if (profileErr) {
            throw new Error(profileErr.message || 'Failed to save owner profile on server');
          }
        }

        const { error: memberErr } = await (supabase.from('shop_members') as any).upsert({
          id: member.id,
          shop_id: shop.id,
          user_id: resolvedOwnerUid,
          phone: shop.phone,
          full_name: member.fullName,
          role: 'Owner',
          is_active: true,
        });
        if (memberErr) {
          throw new Error(memberErr.message || 'Failed to register shop owner membership on server');
        }
      } else if (rpcData?.owner_user_id) {
        member.userId = String(rpcData.owner_user_id);
        await storage.setObject(LOCAL_MEMBER_KEY, member);
      }

      // Free subscription row is auto-created server-side by shops AFTER INSERT trigger.

      // 5. Bootstrap starter menu items
      await menuService.bootstrapShopCatalog(shop.id, shop.shopType);
    } catch (err: any) {
      await storage.removeItem(LOCAL_SHOP_KEY);
      await storage.removeItem(LOCAL_MEMBER_KEY);
      console.warn('registerShop remote error:', err);
      throw err instanceof Error ? err : new Error(err?.message || 'Failed to register shop on server');
    }

    return { shop, member };
  },

  async getShop(shopId: string): Promise<Shop | null> {
    if (!shopId) return null;
    try {
      const { data, error } = await (supabase.from('shops') as any)
        .select('*')
        .eq('id', shopId)
        .maybeSingle();

      if (!error && data) {
        const shop: Shop = {
          id: data.id,
          name: data.name,
          shopType: (data.shop_type as ShopType) || 'Tea Shop',
          phone: data.phone,
          email: data.email,
          address: data.address || '',
          city: data.city || '',
          state: data.state || 'Tamil Nadu',
          country: data.country || 'India',
          pincode: data.pincode || '',
          latitude: data.latitude,
          longitude: data.longitude,
          logoUrl: data.logo_url,
          currencyCode: data.currency_code || 'INR',
          timezone: data.timezone || 'Asia/Kolkata',
          gstEnabled: data.gst_enabled ?? false,
          gstRate: data.gst_rate ?? 5,
          gstNumber: data.gst_number,
          roundOffEnabled: data.round_off_enabled ?? true,
          dailyBackupEnabled: data.daily_backup_enabled ?? true,
          printerEnabled: data.printer_enabled ?? false,
          printerName: data.printer_name,
          tableManagementEnabled: data.table_management_enabled ?? false,
          tableCount: data.table_count ?? 6,
          ownerName: data.owner_name,
          invoicePrefix: data.invoice_prefix,
          invoiceResetCycle: data.invoice_reset_cycle,
          totalBillsCreated: data.total_bills_created ?? 0,
          upiId: data.upi_id,
          isActive: data.is_active ?? true,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        };
        await storage.setObject(LOCAL_SHOP_KEY, shop);
        return shop;
      }
    } catch (err) {
      console.warn('getShop remote error:', err);
    }
    return null;
  },

  async uploadShopLogo(shopId: string, file: File | Blob): Promise<string> {
    const ext = file instanceof File ? (file.name.split('.').pop() || 'png') : 'png';
    const filePath = `logos/${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${ext}`;

    try {
      const { data, error } = await supabase.storage
        .from('shop-logos')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type || 'image/png',
        });

      if (!error && data) {
        const { data: publicData } = supabase.storage
          .from('shop-logos')
          .getPublicUrl(data.path);

        if (publicData?.publicUrl) {
          return publicData.publicUrl;
        }
      } else if (error) {
        console.warn('Supabase shop-logos upload error:', error.message);
      }
    } catch (err) {
      console.warn('uploadShopLogo exception:', err);
    }

    // Fallback to data URL if storage upload is unavailable
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
  },

  subscribeToShopChanges(shopId: string, onUpdate: (shop: Shop) => void): () => void {
    if (!shopId) return () => {};

    const channelName = `web-shop-sync-${shopId}_${generateUUID().slice(0, 8)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'shops', filter: `id=eq.${shopId}` },
        (payload: any) => {
          if (payload.new) {
            const data = payload.new;
            const updatedShop: Shop = {
              id: data.id,
              name: data.name,
              shopType: (data.shop_type as ShopType) || 'Tea Shop',
              phone: data.phone,
              email: data.email,
              address: data.address || '',
              city: data.city || '',
              state: data.state || 'Tamil Nadu',
              country: data.country || 'India',
              pincode: data.pincode || '',
              latitude: data.latitude,
              longitude: data.longitude,
              logoUrl: data.logo_url,
              currencyCode: data.currency_code || 'INR',
              timezone: data.timezone || 'Asia/Kolkata',
              gstEnabled: data.gst_enabled ?? false,
              gstRate: data.gst_rate ?? 5,
              gstNumber: data.gst_number,
              roundOffEnabled: data.round_off_enabled ?? true,
              dailyBackupEnabled: data.daily_backup_enabled ?? true,
              printerEnabled: data.printer_enabled ?? false,
              printerName: data.printer_name,
              tableManagementEnabled: data.table_management_enabled ?? false,
              tableCount: data.table_count ?? 6,
              ownerName: data.owner_name,
              invoicePrefix: data.invoice_prefix,
              invoiceResetCycle: data.invoice_reset_cycle,
              totalBillsCreated: data.total_bills_created ?? 0,
              upiId: data.upi_id,
              isActive: data.is_active ?? true,
              createdAt: data.created_at,
              updatedAt: data.updated_at,
            };
            storage.setObject(LOCAL_SHOP_KEY, updatedShop);
            onUpdate(updatedShop);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  async updateShop(shop: Shop): Promise<Shop> {
    await storage.setObject(LOCAL_SHOP_KEY, shop);

    try {
      await (supabase.from('shops') as any)
        .update({
          name: shop.name,
          shop_type: shop.shopType,
          address: shop.address,
          city: shop.city,
          pincode: shop.pincode,
          logo_url: shop.logoUrl || null,
          owner_name: shop.ownerName || null,
          gst_enabled: shop.gstEnabled,
          gst_rate: shop.gstRate,
          gst_number: shop.gstNumber,
          round_off_enabled: shop.roundOffEnabled,
          upi_id: shop.upiId,
          printer_enabled: shop.printerEnabled,
          printer_name: shop.printerName,
          table_management_enabled: shop.tableManagementEnabled,
          table_count: shop.tableCount,
          updated_at: new Date().toISOString(),
        })
        .eq('id', shop.id);
    } catch (err) {
      console.warn('updateShop remote error:', err);
    }

    return shop;
  },

  async getShopMembers(shopId: string): Promise<ShopMember[]> {
    const key = `@counterpro/members_${shopId}`;
    const local = await storage.getObject<ShopMember[]>(key, []);

    try {
      const { data, error } = await (supabase.from('shop_members') as any)
        .select('*, profile:profiles!shop_members_user_id_fkey(id, full_name, phone, avatar_url)')
        .eq('shop_id', shopId)
        .order('created_at', { ascending: false });

      if (!error && data) {
        // Also fetch user_permission_overrides to combine
        let upoMap: Record<string, Record<string, boolean>> = {};
        try {
          const { data: upoData } = await (supabase.from('user_permission_overrides') as any)
            .select('*')
            .eq('shop_id', shopId);
          if (upoData && Array.isArray(upoData)) {
            upoData.forEach((u: any) => {
              if (!upoMap[u.member_id]) upoMap[u.member_id] = {};
              upoMap[u.member_id][u.permission_key] = !!u.granted;
            });
          }
        } catch (upoErr) {
          console.warn('user_permission_overrides fetch notice:', upoErr);
        }

        const members: ShopMember[] = data.map((m: any) => {
          const jsonbOverrides = m.permissions_override || {};
          const dbOverrides = upoMap[m.id] || {};
          const mergedOverrides = { ...jsonbOverrides, ...dbOverrides };

          return {
            id: m.id,
            shopId: m.shop_id,
            userId: m.user_id,
            fullName: m.full_name || m.profile?.full_name || 'Staff Member',
            phone: m.phone || m.profile?.phone || '',
            role: m.role as UserRole,
            isActive: m.is_active ?? true,
            overrides: Object.keys(mergedOverrides).length > 0 ? mergedOverrides : undefined,
            deactivatedAt: m.deactivated_at,
            deactivatedBy: m.deactivated_by,
            deactivationReason: m.deactivation_reason,
          };
        });

        await storage.setObject(key, members);
        return members;
      }
    } catch (err) {
      console.warn('getShopMembers remote notice:', err);
    }

    return local;
  },

  subscribeToStaffChanges(shopId: string, onUpdate: () => void): () => void {
    if (!shopId) return () => {};

    const channelName = `web-staff-sync-${shopId}_${generateUUID().slice(0, 8)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shop_members', filter: `shop_id=eq.${shopId}` },
        () => {
          onUpdate();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_permission_overrides', filter: `shop_id=eq.${shopId}` },
        () => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  async addStaffMember(
    shopId: string,
    params: { fullName: string; phone: string; role: UserRole; overrides?: Partial<Record<PermissionKey, boolean>> }
  ): Promise<ShopMember> {
    const key = `@counterpro/members_${shopId}`;
    const members = await storage.getObject<ShopMember[]>(key, []);
    const cleanPhone = params.phone.replace(/[^0-9]/g, '').slice(-10);
    const memberId = generateUUID();
    let resolvedProfileId: string | null = null;

    // Look up existing profile by phone (if not registered yet, otp-auth links auth.uid() on first login)
    try {
      const { data: existingProf } = await (supabase.from('profiles') as any)
        .select('id')
        .eq('phone', cleanPhone)
        .maybeSingle();

      if (existingProf?.id) {
        resolvedProfileId = existingProf.id;
      }
    } catch (profErr) {
      console.warn('Profile lookup in addStaffMember notice:', profErr);
    }

    const newMember: ShopMember = {
      id: memberId,
      shopId,
      userId: resolvedProfileId || generateUUID(),
      fullName: params.fullName.trim(),
      phone: cleanPhone,
      role: params.role,
      isActive: true,
      overrides: params.overrides,
    };

    members.push(newMember);
    await storage.setObject(key, members);

    try {
      await (supabase.from('shop_members') as any).insert({
        id: newMember.id,
        shop_id: shopId,
        user_id: resolvedProfileId,
        full_name: newMember.fullName,
        phone: newMember.phone,
        role: newMember.role,
        is_active: true,
        permissions_override: params.overrides || {},
        joined_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      // Also persist to user_permission_overrides table
      if (params.overrides && Object.keys(params.overrides).length > 0) {
        const upoRows = Object.entries(params.overrides).map(([permKey, granted]) => ({
          shop_id: shopId,
          member_id: memberId,
          permission_key: permKey,
          granted: !!granted,
        }));
        await (supabase.from('user_permission_overrides') as any).upsert(upoRows);
      }
    } catch (err) {
      console.warn('addStaffMember remote error:', err);
    }

    return newMember;
  },

  async updateMemberRole(
    memberId: string,
    shopId: string,
    role: UserRole,
    overrides?: Partial<Record<PermissionKey, boolean>>,
    meta?: { fullName?: string; phone?: string }
  ): Promise<void> {
    const key = `@counterpro/members_${shopId}`;
    const members = await storage.getObject<ShopMember[]>(key, []);
    const match = members.find((m) => m.id === memberId);
    if (match) {
      match.role = role;
      match.overrides = overrides;
      if (meta?.fullName) match.fullName = meta.fullName.trim();
      if (meta?.phone) match.phone = meta.phone.replace(/\D/g, '').slice(-10);
      await storage.setObject(key, members);
    }

    try {
      const updatePayload: any = {
        role,
        permissions_override: overrides || {},
        updated_at: new Date().toISOString(),
      };
      if (meta?.fullName) updatePayload.full_name = meta.fullName.trim();
      if (meta?.phone) updatePayload.phone = meta.phone.replace(/\D/g, '').slice(-10);

      await (supabase.from('shop_members') as any)
        .update(updatePayload)
        .eq('id', memberId);

      // If user profile is linked, sync profile name
      if (match?.userId && meta?.fullName) {
        await (supabase.from('profiles') as any)
          .update({
            full_name: meta.fullName.trim(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', match.userId);
      }

      // Sync user_permission_overrides table
      await (supabase.from('user_permission_overrides') as any)
        .delete()
        .eq('member_id', memberId);

      if (overrides && Object.keys(overrides).length > 0) {
        const upoRows = Object.entries(overrides).map(([permKey, granted]) => ({
          shop_id: shopId,
          member_id: memberId,
          permission_key: permKey,
          granted: !!granted,
        }));
        await (supabase.from('user_permission_overrides') as any).upsert(upoRows);
      }
    } catch (err) {
      console.warn('updateMemberRole remote error:', err);
    }
  },

  async toggleMemberActive(
    memberId: string,
    shopId: string,
    isActive: boolean,
    deactivatedBy?: string
  ): Promise<void> {
    const key = `@counterpro/members_${shopId}`;
    const members = await storage.getObject<ShopMember[]>(key, []);
    const match = members.find((m) => m.id === memberId);
    if (match) {
      match.isActive = isActive;
      if (!isActive) {
        match.deactivatedAt = new Date().toISOString();
        match.deactivatedBy = deactivatedBy;
      } else {
        match.deactivatedAt = undefined;
        match.deactivatedBy = undefined;
      }
      await storage.setObject(key, members);
    }

    try {
      await (supabase.from('shop_members') as any)
        .update({
          is_active: isActive,
          deactivated_at: isActive ? null : new Date().toISOString(),
          deactivated_by: isActive ? null : (deactivatedBy || null),
          updated_at: new Date().toISOString(),
        })
        .eq('id', memberId);
    } catch (err) {
      console.warn('toggleMemberActive remote error:', err);
    }
  },

  async removeStaffMember(memberId: string, shopId: string): Promise<void> {
    const key = `@counterpro/members_${shopId}`;
    const members = await storage.getObject<ShopMember[]>(key, []);
    const filtered = members.filter((m) => m.id !== memberId);
    await storage.setObject(key, filtered);

    try {
      await (supabase.from('user_permission_overrides') as any)
        .delete()
        .eq('member_id', memberId);

      await (supabase.from('shop_members') as any)
        .delete()
        .eq('id', memberId);
    } catch (err) {
      console.warn('removeStaffMember remote error:', err);
    }
  },
};
