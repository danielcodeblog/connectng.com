import { Startup, ChatSession, Message, UserRole, CommunityPost, CommunityComment, Reaction, Meeting, BlogPost } from '../types';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { EncryptionService } from './encryptionService';
import { safeHttpUrl, safeMediaUrl } from '../lib/urlSafety';
import {
  AdminAccessState,
  EMPTY_ADMIN_ACCESS,
  FULL_ADMIN_ACCESS,
  sanitizeAdminPermissions,
} from '../lib/adminPermissions';
import { BlockedUserEntry, ScamReportCategory } from '../lib/scamProtection';

// Helper for UUIDs
const generateUUID = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

export interface StorageInitStatus {
    success: boolean;
    missingTables?: string[];
    isMock?: boolean;
}

let initPromise: Promise<StorageInitStatus> | null = null;
let _isMock = false;
let _meetingsSupportsComplexQuery = true;
let _encryptionKeyColumnAvailable = true;

let _cachedUser: any = null;
let _cachedUserPromise: Promise<any> | null = null;

const getAuthenticatedUser = async () => {
    if (_isMock) return { id: 'mock-user-123', email: 'mock@example.com' };
    if (_cachedUser) return _cachedUser;
    if (_cachedUserPromise) return _cachedUserPromise;
    
    _cachedUserPromise = (async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                _cachedUser = session.user;
                return session.user;
            }
            const { data: { user } } = await supabase.auth.getUser();
            _cachedUser = user || null;
            return _cachedUser;
        } catch {
            return null;
        } finally {
            _cachedUserPromise = null;
        }
    })();
    return _cachedUserPromise;
};

// Set up auth state listener
if (isSupabaseConfigured) {
    supabase.auth.onAuthStateChange((event, session) => {
        _cachedUser = session?.user || null;
    });
}

const handleSupabaseError = (e: any, methodName: string) => {
    const errorMsg = e?.message?.toLowerCase() || '';
    if (errorMsg.includes('fetch') || errorMsg.includes('network') || errorMsg.includes('failed to fetch')) {
        console.warn(`Supabase connectivity issue in ${methodName}. Check your network.`);
        // We don't switch _isMock permanently here anymore to allow transient recoverability
        return true; 
    }
    console.error(`Error in ${methodName}:`, e);
    return false;
};

export const normalizeVideoUrl = (url: string | null): string => {
    if (!url) return '';
    const trimmedUrl = url.trim();
    if (trimmedUrl.startsWith('blob:')) return trimmedUrl;
    
    // Handle Supabase signed URLs
    if (trimmedUrl.includes('/object/sign/')) {
        return trimmedUrl.replace('/object/sign/', '/object/public/').split('?')[0];
    }

    // Handle Google Drive links
    if (trimmedUrl.includes('drive.google.com')) {
        const match = trimmedUrl.match(/\/d\/(.+?)\/(view|edit)?/);
        if (match && match[1]) {
            return `https://drive.google.com/uc?export=download&id=${match[1]}`;
        }
    }

    // Check if it's a common video platform link without protocol
    const videoPlatforms = ['youtube.com', 'youtu.be', 'vimeo.com', 'facebook.com', 'twitch.tv', 'streamable.com'];
    const isPlatform = videoPlatforms.some(p => trimmedUrl.toLowerCase().includes(p));

    if (!trimmedUrl.startsWith('http')) {
        if (isPlatform || trimmedUrl.includes('.') && !trimmedUrl.includes(' ')) {
            return `https://${trimmedUrl}`;
        }
        // If it doesn't look like a URL, assume it's a Supabase storage path
        try {
            return supabase.storage.from('videos').getPublicUrl(trimmedUrl).data.publicUrl;
        } catch (e) {
            return trimmedUrl;
        }
    }
    return trimmedUrl;
};

const extractStorageObjectFromUrl = (
    url?: string | null
): { bucket: 'videos' | 'images' | 'avatars'; path: string } | null => {
    if (!url || typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return null;

    const match = trimmed.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/(videos|images|avatars)\/([^?#]+)/i);
    if (match && match[1] && match[2]) {
        const bucket = match[1].toLowerCase() as 'videos' | 'images' | 'avatars';
        return { bucket, path: decodeURIComponent(match[2]) };
    }

    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
        return { bucket: 'videos', path: trimmed.replace(/^\/+/, '') };
    }

    return null;
};

const deleteStorageVideoByUrl = async (videoUrl?: string | null): Promise<void> => {
    if (!videoUrl) return;
    if (videoUrl.startsWith('blob:') && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try {
            URL.revokeObjectURL(videoUrl);
        } catch {}
        return;
    }

    const storageTarget = extractStorageObjectFromUrl(videoUrl);
    if (!storageTarget) return;

    try {
        const { error } = await supabase.storage.from(storageTarget.bucket).remove([storageTarget.path]);
        if (error) {
            console.warn(`Could not remove video from ${storageTarget.bucket}:`, error.message);
        }
    } catch (e) {
        console.warn("Storage video removal warning:", e);
    }
};

const MOCK_PROFILE = {
    name: '',
    title: '',
    avatarUrl: '',
    bannerUrl: '',
    location: '',
    email: '',
    role: UserRole.INVESTOR,
    plan: 'free'
};

const sanitizePersistentBannerUrl = (raw?: unknown): string => {
    const clean = safeMediaUrl(raw);
    if (!clean) return '';
    // Ephemeral blob: URLs break after page reload and cannot be viewed by other users
    if (clean.toLowerCase().startsWith('blob:')) return '';
    return clean;
};

const clearLegacyCachedBannerUrl = (uid?: string | null) => {
    try {
        if (typeof window === 'undefined' || !uid) return;
        localStorage.removeItem(`connectup_profile_banner_${uid}`);
    } catch {}
};

const resolveBannerFromRow = (rawBanner: unknown, uid: string): string => {
    // Always clear any legacy local-only banner cache so the database is the single source of truth
    clearLegacyCachedBannerUrl(uid);
    const rawStr = typeof rawBanner === 'string' ? rawBanner.trim() : '';
    const persistent = sanitizePersistentBannerUrl(rawStr);
    if (persistent) return persistent;
    if (
        rawStr &&
        !rawStr.toLowerCase().startsWith('blob:') &&
        !rawStr.toLowerCase().startsWith('data:') &&
        !/^[a-z][a-z0-9+.-]*:/i.test(rawStr)
    ) {
        try {
            const { data } = supabase.storage.from('images').getPublicUrl(rawStr);
            const publicUrl = sanitizePersistentBannerUrl(data?.publicUrl);
            if (publicUrl) return publicUrl;
        } catch {}
    }
    return '';
};

const normalizeImageUploadMeta = (file: File): { mime: string; ext: string } | null => {
    const rawExt = (file.name.split('.').pop() || '').toLowerCase();
    const rawType = (file.type || '').toLowerCase();

    if (rawType === 'image/svg+xml' || rawExt === 'svg' || rawExt === 'svgz') {
        return null;
    }

    const mimeByExt: Record<string, string> = {
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        jfif: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp',
        gif: 'image/gif'
    };
    const extByMime: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/pjpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif'
    };

    const mime = extByMime[rawType] ? (rawType === 'image/jpg' || rawType === 'image/pjpeg' ? 'image/jpeg' : rawType) : mimeByExt[rawExt];
    if (!mime) return null;
    const ext = mimeByExt[rawExt] ? (rawExt === 'jfif' ? 'jpg' : rawExt) : extByMime[mime];
    if (!ext) return null;
    return { mime, ext };
};

const compressBannerToDataUrl = async (file: File): Promise<string | null> => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return null;

    // For animated GIFs under 1.2MB, preserve raw base64 directly
    if (file.type === 'image/gif' && file.size <= 1.2 * 1024 * 1024) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
                const res = typeof reader.result === 'string' ? reader.result : '';
                resolve(sanitizePersistentBannerUrl(res) || null);
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
        });
    }

    return new Promise((resolve) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                const maxWidth = 1440;
                const maxHeight = 640;
                const scale = Math.min(1, maxWidth / Math.max(1, img.width), maxHeight / Math.max(1, img.height));
                const width = Math.max(1, Math.round(img.width * scale));
                const height = Math.max(1, Math.round(img.height * scale));
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(null);
                    return;
                }
                ctx.drawImage(img, 0, 0, width, height);
                let dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                if (dataUrl.length > 700_000) {
                    dataUrl = canvas.toDataURL('image/jpeg', 0.62);
                }
                if (dataUrl.length > 900_000) {
                    const smallCanvas = document.createElement('canvas');
                    const smallScale = 0.7;
                    smallCanvas.width = Math.max(1, Math.round(width * smallScale));
                    smallCanvas.height = Math.max(1, Math.round(height * smallScale));
                    const sctx = smallCanvas.getContext('2d');
                    if (sctx) {
                        sctx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
                        dataUrl = smallCanvas.toDataURL('image/jpeg', 0.62);
                    }
                }
                resolve(sanitizePersistentBannerUrl(dataUrl) || null);
            } catch {
                resolve(null);
            } finally {
                URL.revokeObjectURL(objectUrl);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(null);
        };
        img.src = objectUrl;
    });
};

const MOCK_STARTUPS: Startup[] = [];

const MOCK_CHATS: ChatSession[] = [];

const MOCK_MESSAGES: any[] = [];

const getStoredCommunityPosts = (): CommunityPost[] => {
  try {
    const saved = localStorage.getItem('connectup_community_posts_store');
    if (saved) return JSON.parse(saved);
  } catch {}
  return [];
};

const saveStoredCommunityPosts = (posts: CommunityPost[]) => {
  try {
    localStorage.setItem('connectup_community_posts_store', JSON.stringify(posts));
  } catch {}
};

const MOCK_COMMUNITY_POSTS: CommunityPost[] = getStoredCommunityPosts();


export const StorageService = {
  
  isMockMode: () => _isMock,

  sendNotificationEmail: async (payload: {
    type: 'comment' | 'message' | 'meeting_scheduled' | 'meeting_updated';
    recipientId?: string;
    to?: string;
    data?: Record<string, any>;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) return { ok: false, error: 'Missing authentication session' };
      const res = await fetch('/api/send-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const message = body?.error || `Email endpoint returned HTTP ${res.status}`;
        console.warn('Notification email delivery failed:', message);
        return { ok: false, error: message };
      }
      return { ok: true };
    } catch (e: any) {
      console.error("Failed to send notification email:", e);
      return { ok: false, error: e?.message || 'Network error while sending email' };
    }
  },

  init: (): Promise<StorageInitStatus> => {
    if (initPromise) return initPromise;

    initPromise = (async () => {
        if (!isSupabaseConfigured) {
            _isMock = true;
            return { success: false, isMock: true };
        }
        try {
            // Test connection with a simple query
            console.log("Checking Supabase connection...");
            const { error: profileError } = await supabase.from('profiles').select('id').limit(1);
            console.log("Supabase connection check result:", profileError ? profileError.message : "Success");
            
            if (profileError) {
                const errorMsg = profileError.message?.toLowerCase() || '';
                if (errorMsg.includes('fetch') || errorMsg.includes('network') || errorMsg.includes('failed to fetch')) {
                     console.warn("Supabase unreachable (Network Error/Failed to fetch). Switching to Mock Mode.");
                     _isMock = true;
                     return { success: false, isMock: true };
                }
                
                // Handle Refresh Token error during initial check
                if (profileError.message?.includes('Refresh Token Not Found') || profileError.message?.includes('invalid_grant')) {
                    console.warn("Auth session corrupted during init. Clearing...");
                    await supabase.auth.signOut().catch(() => {});
                }

                const isRlsDenied =
                    profileError.code === '42501' ||
                    profileError.code === 'PGRST301' ||
                    errorMsg.includes('permission denied') ||
                    errorMsg.includes('jwt');

                if (profileError.code !== '42P01' && profileError.code !== 'PGRST116' && !isRlsDenied) {
                     console.warn(`Supabase Connection Warning:`, profileError.message);
                     _isMock = true;
                     return { success: false, isMock: true }; 
                }
            }

            // Optimized table check: We only check 'profiles' to establish connectivity.
            // Full schema validation is redundant for end users on every load.
            const tablesToCheck = ['profiles'];
            const missingTables: string[] = [];
            
            for (const table of tablesToCheck) {
                try {
                    const { error } = await supabase.from(table).select('id').limit(1);
                    if (error) {
                        if (error.code === '42P01') {
                            missingTables.push(table);
                        } else if (error.message && (error.message.toLowerCase().includes('fetch') || error.message.toLowerCase().includes('network'))) {
                            console.warn(`Fetch error checking table ${table}. Switching to Mock Mode.`);
                            _isMock = true;
                            return { success: false, isMock: true };
                        }
                    }
                } catch (e) {
                    console.warn(`Exception checking table ${table}:`, e);
                    _isMock = true;
                    return { success: false, isMock: true };
                }
            }

            // Still return success even if other tables might be missing (they will be caught on use)
            if (missingTables.length > 0) {
                console.warn("Database schema incomplete. Initial table missing:", missingTables);
                return { success: true, missingTables };
            }

            // Initialize encryption in the background
            StorageService.ensureEncryptionInitialized().catch(e => console.error(e));

            return { success: true };
        } catch (e: any) {
            console.error("Supabase Connection Exception:", e);
            _isMock = true;
            return { success: false, isMock: true };
        }
    })();

    return initPromise;
  },

  getCurrentUserId: async (): Promise<string | null> => {
      await StorageService.init();
      if (_isMock) return 'mock-user-123';
      try {
          const user = await getAuthenticatedUser();
          return user?.id || null;
      } catch {
          return null;
      }
  },

  checkUserRole: async (userId: string): Promise<UserRole | null> => {
    await StorageService.init();
    if (_isMock) return UserRole.INVESTOR;
    try {
        const { data, error } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle();
        if (error) {
            handleSupabaseError(error, 'checkUserRole');
            return null;
        }
        const rawRole = data?.role as string;
        if (rawRole) return rawRole.toUpperCase() as UserRole;
        return null;
    } catch (e) { 
        handleSupabaseError(e, 'checkUserRole');
        return null; 
    }
  },

  getAdminAccess: async (userId: string): Promise<AdminAccessState> => {
    await StorageService.init();
    if (_isMock || !userId) return EMPTY_ADMIN_ACCESS;
    try {
      const { data, error } = await supabase.rpc('get_my_admin_access');
      if (!error && data && typeof data === 'object') {
        const isAdmin = Boolean((data as any).is_admin);
        if (isAdmin) return FULL_ADMIN_ACCESS;
        const isStaff = Boolean((data as any).is_staff);
        const permissions = sanitizeAdminPermissions((data as any).permissions);
        if (isStaff && permissions.length > 0) {
          return {
            isAdmin: false,
            isStaff: true,
            staffTitle: typeof (data as any).staff_title === 'string' && (data as any).staff_title.trim()
              ? (data as any).staff_title.trim()
              : 'Staff Member',
            permissions,
          };
        }
        return EMPTY_ADMIN_ACCESS;
      }

      // Fallback when admin_staff migration hasn't been run yet: check profiles.role strictly
      const dbRole = await StorageService.checkUserRole(userId);
      if (dbRole === UserRole.ADMIN) {
        return FULL_ADMIN_ACCESS;
      }
      return EMPTY_ADMIN_ACCESS;
    } catch {
      const dbRole = await StorageService.checkUserRole(userId);
      return dbRole === UserRole.ADMIN ? FULL_ADMIN_ACCESS : EMPTY_ADMIN_ACCESS;
    }
  },

  getUserProfile: async (userId: string) => {
    await StorageService.init();
    try {
        const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .maybeSingle();
        if (error) {
            handleSupabaseError(error, 'getUserProfile');
            return null;
        }
        if (!data) return null;
        const uid = data.id || userId;
        let resolvedAge: number | null = data.age !== undefined && data.age !== null ? Number(data.age) : null;
        if (resolvedAge === null || Number.isNaN(resolvedAge)) {
            try {
                const { data: authData } = await supabase.auth.getUser();
                if (authData?.user?.id === uid && authData.user.user_metadata?.age !== undefined && authData.user.user_metadata?.age !== null) {
                    const metaAge = Number(authData.user.user_metadata.age);
                    if (!Number.isNaN(metaAge) && metaAge > 0) {
                        resolvedAge = metaAge;
                    }
                }
            } catch {}
        }
        const isLocalDeactivated = typeof window !== 'undefined' && localStorage.getItem(`connectup_deactivated_${uid}`) === 'true';
        const isDeactivated = data.is_active === false || data.deactivated === true || isLocalDeactivated;
        return {
            id: uid,
            name: data.full_name,
            title: data.title,
            age: resolvedAge,
            avatarUrl: data.avatar_url,
            bannerUrl: resolveBannerFromRow(data.banner_url, uid),
            location: data.location,
            email: data.email,
            role: (data.role as string)?.toUpperCase() as UserRole,
            plan: (data.plan === 'pro' || data.subscription_tier === 'pro' || data.subscription_tier === 'Pro') ? 'pro' : 'free', // Strict check for pro status
            billingCycle: data.billing_cycle,
            subscriptionEndDate: data.subscription_end_date,
            isActive: !isDeactivated,
            isDeactivated: isDeactivated,
            readReceiptsEnabled: data.read_receipts_enabled !== undefined ? data.read_receipts_enabled : true,
            deactivatedAt: data.deactivated_at || (isLocalDeactivated ? localStorage.getItem(`connectup_deactivated_at_${uid}`) : null),
            deactivationReason: data.deactivation_reason || (isLocalDeactivated ? localStorage.getItem(`connectup_deactivation_reason_${uid}`) : null)
        };
    } catch (e) { 
        handleSupabaseError(e, 'getUserProfile');
        return null; 
    }
  },

  updateUserProfile: async (updates: Partial<{ 
    name: string, 
    title: string, 
    location: string, 
    age: number | null,
    avatarUrl: string, 
    bannerUrl: string | null,
    email: string, 
    role: UserRole, 
    plan: string,
    billingCycle: string | null,
    subscriptionEndDate: string | null,
    readReceiptsEnabled: boolean
  }>) => {
    await StorageService.init();
    if (_isMock) {
      const nextUpdates: Record<string, any> = { ...updates };
      if (updates.bannerUrl !== undefined) {
        nextUpdates.bannerUrl = updates.bannerUrl ? sanitizePersistentBannerUrl(updates.bannerUrl) : '';
      }
      Object.assign(MOCK_PROFILE, nextUpdates);
      return;
    }
    try {
        const user = await getAuthenticatedUser();
        if (!user) return;
        const dbUpdates: any = {};
        if (updates.name) dbUpdates.full_name = updates.name;
        if (updates.title) dbUpdates.title = updates.title;
        if (updates.location) dbUpdates.location = updates.location;
        if (updates.age !== undefined) dbUpdates.age = updates.age;
        if (updates.avatarUrl) dbUpdates.avatar_url = updates.avatarUrl;
        if (updates.bannerUrl !== undefined) {
            const cleanBanner = updates.bannerUrl ? sanitizePersistentBannerUrl(updates.bannerUrl) : '';
            clearLegacyCachedBannerUrl(user.id);
            dbUpdates.banner_url = cleanBanner || null;
        }
        if (updates.email) dbUpdates.email = updates.email;
        if (updates.role) dbUpdates.role = updates.role;
        if (updates.readReceiptsEnabled !== undefined) dbUpdates.read_receipts_enabled = updates.readReceiptsEnabled;
        
        if (updates.billingCycle !== undefined) dbUpdates.billing_cycle = updates.billingCycle;
        if (updates.subscriptionEndDate !== undefined) dbUpdates.subscription_end_date = updates.subscriptionEndDate;
        
        if (updates.plan) {
            dbUpdates.plan = updates.plan;
            dbUpdates.subscription_tier = updates.plan === 'pro' ? 'pro' : 'free';
            dbUpdates.subscription_status = updates.plan === 'pro' ? 'active' : 'inactive';
        }

        if (Object.keys(dbUpdates).length === 0) return;

        let error: any = null;
        for (let attempt = 0; attempt < 3; attempt++) {
            const res = await supabase.from('profiles').update(dbUpdates).eq('id', user.id);
            error = res.error;
            if (!error) break;

            const msg = String(error.message || '');
            let stripped = false;
            if (msg.includes('read_receipts_enabled') && 'read_receipts_enabled' in dbUpdates) {
                delete dbUpdates.read_receipts_enabled;
                stripped = true;
            }
            if (!stripped) break;
            if (Object.keys(dbUpdates).length === 0) {
                error = null;
                break;
            }
        }
        if (error) handleSupabaseError(error, 'updateUserProfile');
    } catch (e) { 
        handleSupabaseError(e, 'updateUserProfile'); 
    }
  },

  getTransactions: async () => {
    await StorageService.init();
    let localTxs: any[] = [];
    try {
        const raw = localStorage.getItem('connectup_transactions_history');
        if (raw) localTxs = JSON.parse(raw);
    } catch {}

    if (_isMock) return localTxs;

    try {
        const user = await getAuthenticatedUser();
        if (!user) return localTxs;

        // 1. Try server-side authenticated billing endpoint
        try {
            const session = (await supabase.auth.getSession()).data.session;
            if (session?.access_token) {
                const res = await fetch('/api/user/transactions', {
                    headers: {
                        'Authorization': `Bearer ${session.access_token}`
                    }
                });
                if (res.ok) {
                    const json = await res.json();
                    if (json.success && Array.isArray(json.transactions)) {
                        localStorage.setItem('connectup_transactions_history', JSON.stringify(json.transactions));
                        return json.transactions;
                    }
                }
            }
        } catch (serverErr) {
            console.warn("Could not fetch transactions from server endpoint, attempting direct DB query:", serverErr);
        }

        // 2. Direct Supabase DB query
        const { data, error } = await supabase
            .from('subscription_transactions')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
            try {
                localStorage.setItem('connectup_transactions_history', JSON.stringify(data));
            } catch {}
            return data;
        }

        // 3. Profile Pro plan fallback if no transaction rows exist yet
        const { data: profile } = await supabase
            .from('profiles')
            .select('plan, billing_cycle, updated_at')
            .eq('id', user.id)
            .maybeSingle();

        if (profile?.plan === 'pro' && localTxs.length === 0) {
            const fallbackTx = [{
                id: 'INV-' + String(user.id).slice(0, 8).toUpperCase(),
                user_id: user.id,
                tier: 'pro',
                billing_cycle: profile.billing_cycle || 'monthly',
                amount: profile.billing_cycle === 'yearly' ? 29 : (profile.billing_cycle === 'trial' ? 0 : 5),
                currency: 'USD',
                status: profile.billing_cycle === 'trial' ? 'Trial Active' : 'Completed',
                created_at: profile.updated_at || new Date().toISOString()
            }];
            localStorage.setItem('connectup_transactions_history', JSON.stringify(fallbackTx));
            return fallbackTx;
        }

        return localTxs;
    } catch (e) {
        console.error("getTransactions error:", e);
        return localTxs;
    }
  },

  recordTransaction: async (amount: number, planType: string, cycle: string) => {
    await StorageService.init();
    const newTx = {
        id: 'tx_' + Date.now(),
        amount: amount,
        currency: 'USD',
        status: 'completed',
        tier: planType,
        billing_cycle: cycle,
        created_at: new Date().toISOString()
    };
    try {
        const raw = localStorage.getItem('connectup_transactions_history');
        const list = raw ? JSON.parse(raw) : [];
        list.unshift(newTx);
        localStorage.setItem('connectup_transactions_history', JSON.stringify(list));
    } catch {}

    if (_isMock) return;
    try {
        const user = await getAuthenticatedUser();
        if (!user) return;
        const { error } = await supabase.from('subscription_transactions').insert({
            user_id: user.id,
            amount: amount,
            currency: 'USD',
            status: 'completed',
            tier: planType,
            billing_cycle: cycle
        });
        if (error) console.warn("Supabase recordTransaction notice:", error.message);
    } catch (e) {
        console.warn("recordTransaction exception:", e);
    }
  },

  performDataCheck: async () => {
    await StorageService.init();
    if (_isMock) return 'free';
    try {
        const user = await getAuthenticatedUser();
        if (!user) return 'free';
        
        const { data: profile } = await supabase.from('profiles').select('plan, subscription_end_date, billing_cycle').eq('id', user.id).maybeSingle();
        
        // If plan is null or invalid, set to 'free'
        if (!profile || !profile.plan || (profile.plan !== 'pro' && profile.plan !== 'free')) {
            await supabase.from('profiles').update({ 
                plan: 'free',
                subscription_tier: 'free',
                subscription_status: 'inactive'
            }).eq('id', user.id);
            return 'free';
        }

        // Check for subscription expiry
        if (profile.plan === 'pro') {
            if (profile.subscription_end_date) {
                const expiryDate = new Date(profile.subscription_end_date);
                if (expiryDate < new Date()) {
                    // Subscription expired, demote to Free
                    await supabase.from('profiles').update({ 
                        plan: 'free',
                        subscription_tier: 'free',
                        subscription_status: 'inactive',
                        billing_cycle: null
                    }).eq('id', user.id);
                    return 'free';
                }
                // Subscription is valid and end date is in the future
                return 'pro';
            }

            // If no subscription_end_date, check for at least one completed transaction
            const { data: txs } = await supabase
                .from('subscription_transactions')
                .select('id')
                .eq('user_id', user.id)
                .eq('status', 'completed')
                .limit(1);
            
            if (!txs || txs.length === 0) {
                // No transaction found for Pro user, demote to Free
                await supabase.from('profiles').update({ 
                    plan: 'free',
                    subscription_tier: 'free',
                    subscription_status: 'inactive'
                }).eq('id', user.id);
                return 'free';
            }
        }
        return profile.plan || 'free';
    } catch (e) {
        console.error("Data check failed:", e);
        return 'free';
    }
  },

  uploadVideo: async (file: File): Promise<string | null> => {
    await StorageService.init();
    const allowedVideoMimes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'];
    const allowedVideoExts = ['mp4', 'webm', 'mov', 'm4v'];
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!allowedVideoMimes.includes(file.type) || !allowedVideoExts.includes(ext)) {
        console.warn("Blocked disallowed video upload type:", file.type, ext);
        return null;
    }
    if (file.size > 50 * 1024 * 1024) {
        return null;
    }
    if (_isMock) return URL.createObjectURL(file);
    try {
        const user = await getAuthenticatedUser();
        const uid = user?.id;
        if (!uid) return null;
        const fileName = `${Date.now()}.${ext}`;
        const filePath = `${uid}/${fileName}`;
        
        const { error: uploadError } = await supabase.storage.from('videos').upload(filePath, file, { 
            upsert: true,
            cacheControl: '3600',
            contentType: file.type
        });
        if (uploadError) {
            if (uploadError.message?.toLowerCase().includes('fetch')) {
                console.warn("Supabase upload unreachable (Failed to fetch). Switching to Mock Mode.");
                _isMock = true;
                return URL.createObjectURL(file);
            }

            console.error("Supabase upload error:", uploadError);

            const { error: fallbackError } = await supabase.storage.from('images').upload(filePath, file, { upsert: true, contentType: file.type });
            if (fallbackError) {
                if (fallbackError.message?.toLowerCase().includes('fetch')) {
                    _isMock = true;
                    return URL.createObjectURL(file);
                }
                console.error("Fallback upload error:", fallbackError);
                return null;
            }
            const { data } = supabase.storage.from('images').getPublicUrl(filePath);
            return data.publicUrl;
        }
        const { data } = supabase.storage.from('videos').getPublicUrl(filePath);
        return data.publicUrl;
    } catch (e: any) { 
        console.error("Upload exception:", e);
        if (e.message?.toLowerCase().includes('fetch')) {
            _isMock = true;
            return URL.createObjectURL(file);
        }
        return null; 
    }
  },

  uploadProfilePicture: async (file: File, userId?: string): Promise<string | null> => {
    return StorageService.uploadFile(file, 'avatars');
  },

  uploadProfileBanner: async (file: File): Promise<string | null> => {
    const result = await StorageService.saveProfileBanner(file);
    return result.ok ? (result.bannerUrl || null) : null;
  },

  saveProfileBanner: async (
    file: File
  ): Promise<{ ok: boolean; bannerUrl?: string; storedIn?: 'storage' | 'database'; error?: string }> => {
    const meta = normalizeImageUploadMeta(file);
    if (!meta) {
      return { ok: false, error: 'Unsupported image format. Please choose a PNG, JPG, WEBP, or GIF file.' };
    }
    if (file.size > 10 * 1024 * 1024) {
      return { ok: false, error: 'Banner image must be 10 MB or smaller.' };
    }

    await StorageService.init();
    if (_isMock) {
      return {
        ok: false,
        error: 'Database is not connected. Banner cannot be stored locally.'
      };
    }

    const user = await getAuthenticatedUser();
    if (!user) {
      return { ok: false, error: 'Please sign in to save your profile banner.' };
    }
    clearLegacyCachedBannerUrl(user.id);

    const compressedDataUrl = await compressBannerToDataUrl(file);
    if (!compressedDataUrl) {
      return { ok: false, error: 'Could not process that image file. Try a different PNG or JPG.' };
    }

    // 1. Preferred path: authenticated server route uploads to Storage and persists public.profiles.banner_url
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (accessToken) {
        const res = await fetch('/api/user/banner', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify({ imageDataUrl: compressedDataUrl })
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok && body?.success && body?.bannerUrl) {
          return {
            ok: true,
            bannerUrl: sanitizePersistentBannerUrl(body.bannerUrl),
            storedIn: body.storedIn === 'storage' ? 'storage' : 'database'
          };
        }
        if (res.status !== 404 && res.status !== 502 && res.status !== 503) {
          return { ok: false, error: body?.error || 'Failed to save banner to database.' };
        }
      }
    } catch (apiErr) {
      console.warn('Backend /api/user/banner unavailable, trying direct Supabase save:', apiErr);
    }

    // 2. Fallback: direct Supabase Storage upload + verified profiles.banner_url UPDATE (no localStorage)
    let targetBannerUrl = '';
    const normalizedFile = new File([file], `banner-${Date.now()}.${meta.ext}`, { type: meta.mime });
    const uploadedImageUrl = await StorageService.uploadFile(normalizedFile, 'images');
    if (uploadedImageUrl && sanitizePersistentBannerUrl(uploadedImageUrl)) {
      targetBannerUrl = uploadedImageUrl;
    } else {
      const uploadedAvatarUrl = await StorageService.uploadFile(normalizedFile, 'avatars');
      if (uploadedAvatarUrl && sanitizePersistentBannerUrl(uploadedAvatarUrl)) {
        targetBannerUrl = uploadedAvatarUrl;
      }
    }

    let storedIn: 'storage' | 'database' = 'storage';
    if (!targetBannerUrl) {
      targetBannerUrl = compressedDataUrl;
      storedIn = 'database';
    }

    const { data: updatedRow, error: updateErr } = await supabase
      .from('profiles')
      .update({ banner_url: targetBannerUrl })
      .eq('id', user.id)
      .select('id, banner_url')
      .maybeSingle();

    if (updateErr) {
      const code = String(updateErr.code || '');
      const msg = String(updateErr.message || '');
      if (code === '42703' || code === 'PGRST204' || /banner_url/i.test(msg)) {
        return {
          ok: false,
          error: "Database column 'banner_url' is missing on public.profiles. Run: ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS banner_url TEXT;"
        };
      }
      return { ok: false, error: updateErr.message || 'Failed to save banner to database.' };
    }
    if (!updatedRow) {
      return { ok: false, error: 'Profile record not found in database.' };
    }

    return {
      ok: true,
      bannerUrl: sanitizePersistentBannerUrl(updatedRow.banner_url) || targetBannerUrl,
      storedIn
    };
  },

  removeProfileBanner: async (): Promise<{ ok: boolean; error?: string }> => {
    await StorageService.init();
    if (_isMock) {
      return { ok: false, error: 'Database is not connected. Cannot modify banner.' };
    }
    const user = await getAuthenticatedUser();
    if (!user) {
      return { ok: false, error: 'Please sign in to remove your profile banner.' };
    }
    clearLegacyCachedBannerUrl(user.id);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (accessToken) {
        const res = await fetch('/api/user/banner', {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok && body?.success) {
          return { ok: true };
        }
        if (res.status !== 404 && res.status !== 502 && res.status !== 503) {
          return { ok: false, error: body?.error || 'Failed to remove banner from database.' };
        }
      }
    } catch (apiErr) {
      console.warn('Backend DELETE /api/user/banner unavailable, trying direct Supabase update:', apiErr);
    }

    const { data: updatedRow, error: updateErr } = await supabase
      .from('profiles')
      .update({ banner_url: null })
      .eq('id', user.id)
      .select('id, banner_url')
      .maybeSingle();

    if (updateErr) {
      const code = String(updateErr.code || '');
      const msg = String(updateErr.message || '');
      if (code === '42703' || code === 'PGRST204' || /banner_url/i.test(msg)) {
        return {
          ok: false,
          error: "Database column 'banner_url' is missing on public.profiles. Run: ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS banner_url TEXT;"
        };
      }
      return { ok: false, error: updateErr.message || 'Failed to remove banner from database.' };
    }
    if (!updatedRow) {
      return { ok: false, error: 'Profile record not found in database.' };
    }
    return { ok: true };
  },

  uploadFile: async (file: File, bucket: string = 'images'): Promise<string | null> => {
    await StorageService.init();
    const allowedBuckets = ['images', 'avatars', 'videos'];
    if (!allowedBuckets.includes(bucket)) {
        console.warn("Blocked upload to unsupported bucket:", bucket);
        return null;
    }

    // Enforce safe media MIME types and extensions (explicitly exclude SVG/HTML/JS active content)
    const allowedMimes = [
      'image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/webp', 'image/gif',
      'audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp4', 'audio/wav',
      'application/pdf'
    ];
    const allowedExts = ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif', 'webm', 'ogg', 'mp3', 'm4a', 'wav', 'pdf'];
    const rawExt = (file.name.split('.').pop() || '').toLowerCase();
    const imageMeta = file.type?.startsWith('image/') || ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif'].includes(rawExt)
      ? normalizeImageUploadMeta(file)
      : null;

    if (imageMeta === null && (file.type === 'image/svg+xml' || rawExt === 'svg' || rawExt === 'svgz')) {
        console.warn("Blocked SVG upload:", file.type, rawExt);
        return null;
    }
    if (!imageMeta && (!allowedMimes.includes(file.type) || !allowedExts.includes(rawExt))) {
        console.warn("Blocked disallowed file upload type:", file.type, rawExt);
        return null;
    }
    if (file.size > 10 * 1024 * 1024) {
        console.warn("Blocked oversized upload:", file.size);
        return null;
    }

    if (_isMock) return URL.createObjectURL(file);
    try {
        let fileToUpload: File | Blob = file;
        let finalContentType = imageMeta ? imageMeta.mime : file.type;
        let finalExt = imageMeta ? imageMeta.ext : rawExt;

        if (imageMeta && imageMeta.mime !== 'image/gif') {
            try {
                const imageCompression = (await import('browser-image-compression')).default;
                const options = {
                    maxSizeMB: 1,
                    maxWidthOrHeight: 1920,
                    useWebWorker: true
                };
                const compressed = await imageCompression(file, options);
                fileToUpload = compressed;
                if (compressed.type && ['image/jpeg', 'image/png', 'image/webp'].includes(compressed.type)) {
                    finalContentType = compressed.type;
                    finalExt = compressed.type === 'image/jpeg' ? 'jpg' : compressed.type.split('/')[1];
                }
            } catch (e) {
                console.error("Image compression failed:", e);
            }
        }

        const user = await getAuthenticatedUser();
        if (!user) return null;
        // Store unique path under `${user.id}/...` so INSERT RLS matches without requiring UPDATE policy
        const uniqueSuffix = Math.random().toString(36).slice(2, 8);
        const fileName = `${Date.now()}-${uniqueSuffix}.${finalExt}`;
        const filePath = `${user.id}/${fileName}`;
        const { error: uploadError } = await supabase.storage.from(bucket).upload(filePath, fileToUpload, {
            upsert: false,
            contentType: finalContentType
        });
        if (uploadError) {
            console.error(`Upload error in ${bucket}:`, uploadError);
            return null;
        }
        const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
        return data.publicUrl;
    } catch (e) { 
        console.error("Upload exception:", e);
        return null; 
    }
  },

  completeUserProfile: async (userId: string, email: string, role: UserRole, details: { name: string, title: string, location: string, age?: number, avatarUrl?: string }) => {
    await StorageService.init();
    if (_isMock) return;
    try {
        // Never allow client-side profile completion to assign ADMIN role
        const safeRole = (role === UserRole.FOUNDER || role === UserRole.INVESTOR) ? role : UserRole.FOUNDER;
        const profileData = {
            id: userId,
            email: email,
            full_name: details.name || email.split('@')[0],
            title: details.title,
            role: safeRole, 
            location: details.location,
            age: details.age || null,
            avatar_url: details.avatarUrl || null,
            updated_at: new Date().toISOString()
        };
        await supabase.from('profiles').upsert(profileData, { onConflict: 'id' });
    } catch (e) { console.error(e); }
  },


  deactivateAccount: async (reason?: string): Promise<boolean> => {
    await StorageService.init();
    try {
        const user = await getAuthenticatedUser();
        const uid = user?.id || 'guest';
        const timestamp = new Date().toISOString();
        const finalReason = reason || 'User requested deactivation';

        // 1. Local persistence for instant state reflection
        localStorage.setItem(`connectup_deactivated_${uid}`, 'true');
        localStorage.setItem(`connectup_deactivated_at_${uid}`, timestamp);
        localStorage.setItem(`connectup_deactivation_reason_${uid}`, finalReason);

        // 2. Supabase DB update
        if (!_isMock && user?.id) {
            try {
                await supabase.from('profiles').update({
                    is_active: false,
                    deactivated_at: timestamp,
                    deactivation_reason: finalReason
                }).eq('id', user.id);

                await supabase.from('pitches').update({
                    is_active: false
                }).eq('user_id', user.id);
            } catch (dbErr) {
                console.warn("DB deactivation warning:", dbErr);
            }
        }

        // 3. Optional server API notification for audit logging
        try {
            const session = (await supabase.auth.getSession()).data.session;
            if (session?.access_token) {
                await fetch('/api/user/deactivate', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${session.access_token}`
                    },
                    body: JSON.stringify({ reason: finalReason })
                });
            }
        } catch (apiErr) {
            console.warn("Server API deactivation log skipped:", apiErr);
        }

        return true;
    } catch (e) {
        console.error("deactivateAccount error:", e);
        return false;
    }
  },

  reactivateAccount: async (): Promise<boolean> => {
    await StorageService.init();
    try {
        const user = await getAuthenticatedUser();
        const uid = user?.id || 'guest';

        // 1. Clear local deactivation markers
        localStorage.removeItem(`connectup_deactivated_${uid}`);
        localStorage.removeItem(`connectup_deactivated_at_${uid}`);
        localStorage.removeItem(`connectup_deactivation_reason_${uid}`);

        // 2. Supabase DB restore
        if (!_isMock && user?.id) {
            try {
                await supabase.from('profiles').update({
                    is_active: true,
                    deactivated_at: null,
                    deactivation_reason: null
                }).eq('id', user.id);

                await supabase.from('pitches').update({
                    is_active: true
                }).eq('user_id', user.id);
            } catch (dbErr) {
                console.warn("DB reactivation warning:", dbErr);
            }
        }

        // 3. Server API notification
        try {
            const session = (await supabase.auth.getSession()).data.session;
            if (session?.access_token) {
                await fetch('/api/user/reactivate', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${session.access_token}`
                    }
                });
            }
        } catch (apiErr) {
            console.warn("Server API reactivation log skipped:", apiErr);
        }

        return true;
    } catch (e) {
        console.error("reactivateAccount error:", e);
        return false;
    }
  },

  isAccountDeactivated: (userId?: string): boolean => {
    try {
        const uid = userId || 'guest';
        return localStorage.getItem(`connectup_deactivated_${uid}`) === 'true';
    } catch {
        return false;
    }
  },

  deleteAccount: async (): Promise<boolean> => {
    await StorageService.init();
    try {
        const user = await getAuthenticatedUser();
        const uid = user?.id || 'guest';

        // 1. Clear all local storage data associated with the user
        localStorage.removeItem(`connectup_deactivated_${uid}`);
        localStorage.removeItem(`connectup_deactivated_at_${uid}`);
        localStorage.removeItem(`connectup_deactivation_reason_${uid}`);
        localStorage.removeItem(`connectup_pitches_${uid}`);

        if (_isMock) return true;

        if (user) {
            const userId = user.id;

            // 2. Try server-side cascading deletion endpoint with admin service role
            try {
                const session = (await supabase.auth.getSession()).data.session;
                if (session?.access_token) {
                    await fetch('/api/user/delete-account', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${session.access_token}`
                        }
                    });
                }
            } catch (apiErr) {
                console.warn("Server delete-account API failed, falling back to direct Supabase cleanup:", apiErr);
            }

            // 3. Client-side fallback cleanup
            const cleanupTasks = [
                supabase.from('community_comments').delete().eq('author_id', userId),
                supabase.from('community_posts').delete().or(`author_id.eq.${userId},user_id.eq.${userId},profile_id.eq.${userId}`),
                supabase.from('meetings').delete().eq('user_id', userId),
                supabase.from('swipes').delete().eq('user_id', userId),
                supabase.from('pitches').delete().eq('user_id', userId),
                supabase.from('startup_metrics').delete().eq('startup_id', userId),
                supabase.from('startups').delete().eq('id', userId), 
                supabase.from('messages').delete().eq('sender_id', userId),
                supabase.from('chats').delete().or(`startup_id.eq.${userId},investor_id.eq.${userId}`)
            ];
            await Promise.allSettled(cleanupTasks);

            try {
                await supabase.from('profiles').delete().eq('id', userId);
            } catch {}
        }

        try {
            await supabase.auth.signOut();
        } catch {}

        return true;
    } catch (e) {
        console.error("Delete Account Error:", e);
        try { await supabase.auth.signOut(); } catch {}
        return true;
    }
  },

  updatePresence: async () => {
    await StorageService.init();
    if (_isMock) return;
    try {
        const user = await getAuthenticatedUser();
        if (!user) return;
        
        await supabase
            .from('profiles')
            .update({ last_seen: new Date().toISOString() })
            .eq('id', user.id);
    } catch (e) {
        console.error("Presence update error:", e);
    }
  },

  resetSwipes: async () => {
      await StorageService.init();
      if (_isMock) return;
      try {
          const user = await getAuthenticatedUser();
          if (user) {
              await supabase.from('swipes').delete().eq('user_id', user.id);
          }
      } catch (e) {
          console.error("Reset Swipes Error:", e);
      }
  },

  getStartups: async (): Promise<Startup[]> => {
      await StorageService.init();
      if (_isMock) {
          return [...MOCK_STARTUPS];
      }
      try {
          const user = await getAuthenticatedUser();
          let swipedIds: string[] = [];
          if (user) {
              const { data: swipes } = await supabase.from('swipes').select('startup_id').eq('user_id', user.id);
              if (swipes && swipes.length > 0) swipedIds = swipes.map((s: any) => s.startup_id);
          }
          let query = supabase.from('startups').select('*').order('created_at', { ascending: false }).limit(20);
          if (swipedIds.length > 0) {
              query = query.not('id', 'in', swipedIds);
          }
          const { data: startupData, error: startupError } = await query;
          if (startupError || !startupData) return [];
          const userIds = startupData.map((s: any) => s.id);
          if (userIds.length === 0) return [];
          const [profileResult, metricsResult, pitchesResult] = await Promise.all([
             supabase.from('profiles').select('id, full_name, title, avatar_url, location').in('id', userIds),
             supabase.from('startup_metrics').select('*').in('startup_id', userIds),
             supabase.from('pitches').select('*').in('user_id', userIds).eq('is_active', true)
          ]);
          const profileMap = new Map((profileResult.data || []).map((p: any) => [p.id, p]));
          const metricsMap = new Map((metricsResult.data || []).map((m: any) => [m.startup_id, m]));
          const pitchesByUser = new Map<string, any[]>();
          if (pitchesResult.data) {
              pitchesResult.data.forEach((p: any) => {
                  if (!pitchesByUser.has(p.user_id)) pitchesByUser.set(p.user_id, []);
                  pitchesByUser.get(p.user_id)!.push(p);
              });
          }
          const startups: Startup[] = [];
          
          for (const s of startupData) {
              const founder: any = profileMap.get(s.id) || {};
              const metrics: any = metricsMap.get(s.id) || {};
              let valCap = s.valuation_cap;
              if (!valCap && s.tags) {
                  const vcTag = s.tags.find((t: string) => t.startsWith('vc:'));
                  if (vcTag) valCap = parseInt(vcTag.split(':')[1]);
              }
              const baseStartup = {
                  id: s.id,
                  name: s.name,
                  oneLiner: s.one_liner || '',
                  description: s.description || '',
                  industry: s.industry || 'Tech',
                  fundingStage: s.funding_stage || 'Seed',
                  askAmount: s.ask_amount || 0,
                  valuationCap: valCap,
                  websiteUrl: s.website_url || s.websiteUrl || '',
                  socialMediaUrl: s.social_media_url || s.socialMediaUrl || '',
                  wins: s.wins || [],
                  videoUrl: normalizeVideoUrl(s.video_url),
                  tags: (s.tags || []).filter((t: string) => !t.startsWith('vc:')), 
                  founder: {
                      name: founder.full_name || 'Founder',
                      role: founder.title || 'CEO',
                      avatarUrl: founder.avatar_url || '',
                      location: founder.location
                  },
                  metrics: { views: metrics.views || 0, likes: metrics.likes || 0 }
              } as Startup;
              
              const userPitches = pitchesByUser.get(s.id);
              if (userPitches && userPitches.length > 0) {
                  // We add pitches in reverse order so Pitch 1 is at the end of the array (top of the deck)
                  // Wait, if swipedeck receives [Pitch 2, Pitch 1], it renders Pitch 1 on top.
                  // startupData is fetched ordered by created_at DESC.
                  // So we should map each startup to its pitches.
                  for (let i = userPitches.length - 1; i >= 0; i--) {
                      const p = userPitches[i];
                      startups.push({
                          ...baseStartup,
                          id: i === 0 ? s.id : `${s.id}-pitch${i}`,
                          name: p.name || baseStartup.name,
                          oneLiner: p.one_liner || baseStartup.oneLiner,
                          description: p.description || baseStartup.description,
                          valuationCap: p.valuation_cap !== undefined ? p.valuation_cap : baseStartup.valuationCap,
                          websiteUrl: p.website_url || p.websiteUrl || baseStartup.websiteUrl,
                          socialMediaUrl: p.social_media_url || p.socialMediaUrl || baseStartup.socialMediaUrl,
                          wins: p.wins || baseStartup.wins,
                          videoUrl: normalizeVideoUrl(p.video_url) || baseStartup.videoUrl
                      });
                  }
              } else {
                  startups.push(baseStartup);
              }
          }
          return startups;
      } catch (e) { return []; }
  },

  getMyStartup: async (): Promise<Startup | null> => {
      await StorageService.init();
      if (_isMock) return null;
      try {
          const user = await getAuthenticatedUser();
          if (!user) return null;
          const { data, error } = await supabase.from('startups').select('*').eq('id', user.id).maybeSingle();
          if (error || !data) return null;
          const [profileData, metricsData] = await Promise.all([
             supabase.from('profiles').select('*').eq('id', user.id).single(),
             supabase.from('startup_metrics').select('*').eq('startup_id', user.id).maybeSingle()
          ]);
          const profile = profileData.data as any;
          const metrics = metricsData.data as any;
          return {
              id: data.id,
              name: data.name,
              oneLiner: data.one_liner,
              description: data.description,
              industry: data.industry,
              fundingStage: data.funding_stage,
              askAmount: data.ask_amount,
              valuationCap: data.valuation_cap || 0,
              websiteUrl: data.website_url || data.websiteUrl || '',
              socialMediaUrl: data.social_media_url || data.socialMediaUrl || '',
              wins: data.wins || [],
              videoUrl: normalizeVideoUrl(data.video_url),
              tags: (data.tags || []),
              founder: {
                  name: profile?.full_name || 'Founder',
                  role: profile?.title || 'Founder',
                  avatarUrl: profile?.avatar_url || '',
                  location: profile?.location
              },
              metrics: { views: metrics?.views || 0, likes: metrics?.likes || 0 }
          } as Startup;
      } catch (e) { return null; }
  },

  getMyPitches: async (): Promise<Startup[]> => {
      await StorageService.init();
      try {
          const user = await getAuthenticatedUser();
          const uid = user?.id || 'guest';

          const normalizePitchRow = (row: any, fallback?: Partial<Startup>): Startup => {
              const rawName = (row.name || '').trim();
              const fbName = (fallback?.name || '').trim();
              const resolvedName = (rawName && rawName !== 'Startup Pitch') ? rawName : (fbName || rawName || 'Startup Pitch');
              const rawTags = Array.isArray(row.tags) ? row.tags : [];
              const fbTags = Array.isArray(fallback?.tags) ? fallback.tags : [];
              const rawWins = Array.isArray(row.wins) ? row.wins : [];
              const fbWins = Array.isArray(fallback?.wins) ? fallback.wins : [];
              const askNum = Number(row.askAmount ?? row.ask_amount ?? 0) || 0;
              const valNum = Number(row.valuationCap ?? row.valuation_cap ?? 0) || 0;

              return {
                  ...fallback,
                  ...row,
                  id: row.id || fallback?.id || generateUUID(),
                  name: resolvedName,
                  oneLiner: (row.oneLiner ?? row.one_liner ?? '') || fallback?.oneLiner || '',
                  description: row.description || fallback?.description || '',
                  industry: row.industry || fallback?.industry || '',
                  fundingStage: (row.fundingStage ?? row.funding_stage ?? '') || fallback?.fundingStage || '',
                  askAmount: askNum || fallback?.askAmount || 0,
                  valuationCap: valNum || fallback?.valuationCap || 0,
                  imageUrl: (row.imageUrl ?? row.image_url ?? '') || fallback?.imageUrl || '',
                  videoUrl: normalizeVideoUrl(row.videoUrl ?? row.video_url ?? '') || fallback?.videoUrl || '',
                  tags: rawTags.length > 0 ? rawTags : fbTags,
                  socialMediaUrl: (row.socialMediaUrl ?? row.social_media_url ?? '') || fallback?.socialMediaUrl || '',
                  websiteUrl: (row.websiteUrl ?? row.website_url ?? '') || fallback?.websiteUrl || '',
                  wins: rawWins.length > 0 ? rawWins : fbWins
              } as Startup;
          };

          let cachedList: Startup[] = [];
          const cachedRaw = localStorage.getItem(`connectup_pitches_${uid}`);
          if (cachedRaw !== null) {
              try {
                  const parsed = JSON.parse(cachedRaw);
                  if (Array.isArray(parsed)) {
                      cachedList = parsed.map((row: any) => normalizePitchRow(row));
                  }
              } catch (e) {}
          }

          if (!_isMock && user?.id) {
              try {
                  const { data, error } = await supabase
                      .from('pitches')
                      .select('*')
                      .eq('user_id', user.id)
                      .order('created_at', { ascending: true });

                  if (!error && Array.isArray(data) && data.length > 0) {
                      const [profile, primaryStartup] = await Promise.all([
                          StorageService.getUserProfile(user.id),
                          StorageService.getMyStartup()
                      ]);
                      const pitchesFromDb: Startup[] = data.map((row: any, idx: number) => {
                          const cachedMatch = cachedList.find(c => c.id === row.id) || cachedList[idx];
                          const fallback = idx === 0
                              ? { ...(primaryStartup || {}), ...(cachedMatch || {}) }
                              : cachedMatch;
                          const normalized = normalizePitchRow(row, fallback);
                          return {
                              ...normalized,
                              founder: {
                                  name: profile?.name || normalized.founder?.name || 'Founder',
                                  role: profile?.title || normalized.founder?.role || 'Founder',
                                  avatarUrl: profile?.avatarUrl || normalized.founder?.avatarUrl || '',
                                  location: profile?.location || normalized.founder?.location
                              },
                              metrics: normalized.metrics || { views: 0, likes: 0 }
                          };
                      });
                      localStorage.setItem(`connectup_pitches_${uid}`, JSON.stringify(pitchesFromDb));
                      localStorage.removeItem(`connectup_pitches_deleted_${uid}`);
                      return pitchesFromDb;
                  }
              } catch (e) {
                  console.warn("Error loading pitches from Supabase:", e);
              }
          }

          if (cachedList.length > 0) {
              const primaryStartup = !_isMock ? await StorageService.getMyStartup() : null;
              if (primaryStartup) {
                  cachedList[0] = normalizePitchRow(cachedList[0], primaryStartup);
              }
              return cachedList;
          }

          const explicitlyDeleted = localStorage.getItem(`connectup_pitches_deleted_${uid}`) === 'true';
          if (!explicitlyDeleted) {
              const single = await StorageService.getMyStartup();
              if (single) {
                  const normalizedSingle = normalizePitchRow(single);
                  const arr = [normalizedSingle];
                  localStorage.setItem(`connectup_pitches_${uid}`, JSON.stringify(arr));
                  return arr;
              }
          }
          return [];
      } catch (e) {
          return [];
      }
  },

  savePitch: async (startup: Startup, pitchIndex?: number): Promise<Startup[]> => {
      await StorageService.init();
      try {
          const user = await getAuthenticatedUser();
          const uid = user?.id || 'guest';
          localStorage.removeItem(`connectup_pitches_deleted_${uid}`);
          const pitches = await StorageService.getMyPitches();
          
          let updatedPitches = [...pitches];
          if (pitchIndex !== undefined && pitchIndex >= 0 && pitchIndex < updatedPitches.length) {
              updatedPitches[pitchIndex] = { ...updatedPitches[pitchIndex], ...startup };
          } else {
              const existingIdx = startup.id ? updatedPitches.findIndex(p => p.id === startup.id) : -1;
              if (existingIdx >= 0) {
                  updatedPitches[existingIdx] = { ...updatedPitches[existingIdx], ...startup };
              } else {
                  if (!startup.id) startup.id = generateUUID();
                  updatedPitches.push(startup);
              }
          }
          
          localStorage.setItem(`connectup_pitches_${uid}`, JSON.stringify(updatedPitches));

          if (!_isMock && user?.id) {
              try {
                  const targetPitch = pitchIndex !== undefined && pitchIndex >= 0 && pitchIndex < updatedPitches.length
                      ? updatedPitches[pitchIndex]
                      : updatedPitches[updatedPitches.length - 1];

                  const pitchPayload: any = {
                      user_id: user.id,
                      name: targetPitch.name || 'Startup Pitch',
                      one_liner: targetPitch.oneLiner || '',
                      description: targetPitch.description || '',
                      industry: targetPitch.industry || '',
                      funding_stage: targetPitch.fundingStage || '',
                      ask_amount: targetPitch.askAmount || 0,
                      valuation_cap: targetPitch.valuationCap || 0,
                      image_url: targetPitch.imageUrl || '',
                      video_url: targetPitch.videoUrl || '',
                      tags: targetPitch.tags || [],
                      social_media_url: targetPitch.socialMediaUrl || targetPitch.social_media_url || '',
                      website_url: targetPitch.websiteUrl || '',
                      wins: targetPitch.wins || [],
                      is_active: true
                  };

                  if (targetPitch.id && targetPitch.id.includes('-')) {
                      pitchPayload.id = targetPitch.id;
                  }

                  let { data, error } = await supabase
                      .from('pitches')
                      .upsert(pitchPayload)
                      .select()
                      .single();

                  if (error && (error.message?.includes('column') || error.code === 'PGRST204')) {
                      console.warn("Retrying savePitch with base schema columns...");
                      delete pitchPayload.website_url;
                      delete pitchPayload.social_media_url;
                      delete pitchPayload.wins;
                      const res = await supabase
                          .from('pitches')
                          .upsert(pitchPayload)
                          .select()
                          .single();
                      data = res.data;
                      error = res.error;
                  }

                  if (!error && data) {
                      const finalId = data.id;
                      if (pitchIndex !== undefined && pitchIndex >= 0 && pitchIndex < updatedPitches.length) {
                          updatedPitches[pitchIndex].id = finalId;
                      } else {
                          updatedPitches[updatedPitches.length - 1].id = finalId;
                      }
                      localStorage.setItem(`connectup_pitches_${uid}`, JSON.stringify(updatedPitches));
                  }
              } catch (e) {
                  console.warn("Could not save pitch to DB:", e);
              }
          }
          
          if (updatedPitches.length > 0) {
              try {
                  await StorageService.saveStartup(updatedPitches[0]);
              } catch (e) {
                  console.warn("Could not sync primary pitch to DB:", e);
              }
          }
          return updatedPitches;
      } catch (e) {
          console.error("savePitch error:", e);
          return [];
      }
  },

  deletePitch: async (pitchIdOrIndex: string | number): Promise<Startup[]> => {
      await StorageService.init();
      try {
          const user = await getAuthenticatedUser();
          const uid = user?.id || 'guest';
          let pitches = await StorageService.getMyPitches();
          let deletedPitch: Startup | null = null;
          let deletedPitchId: string | null = null;

          if (typeof pitchIdOrIndex === 'number') {
              if (pitchIdOrIndex >= 0 && pitchIdOrIndex < pitches.length) {
                  deletedPitch = pitches[pitchIdOrIndex];
                  deletedPitchId = deletedPitch.id || null;
              }
              pitches = pitches.filter((_, idx) => idx !== pitchIdOrIndex);
          } else {
              deletedPitch = pitches.find(p => p.id === pitchIdOrIndex) || null;
              deletedPitchId = pitchIdOrIndex;
              pitches = pitches.filter(p => p.id !== pitchIdOrIndex);
          }

          localStorage.setItem(`connectup_pitches_${uid}`, JSON.stringify(pitches));
          if (pitches.length === 0) {
              localStorage.setItem(`connectup_pitches_deleted_${uid}`, 'true');
          } else {
              localStorage.removeItem(`connectup_pitches_deleted_${uid}`);
          }

          const deletedVideoUrl = deletedPitch?.videoUrl || '';
          const videoStillReferenced = Boolean(
              deletedVideoUrl && pitches.some(p => p.videoUrl === deletedVideoUrl)
          );

          if (deletedVideoUrl && !videoStillReferenced) {
              if (deletedVideoUrl.startsWith('blob:') || !_isMock) {
                  await deleteStorageVideoByUrl(deletedVideoUrl);
              }
          }

          if (!_isMock && user?.id) {
              try {
                  if (deletedPitchId && deletedPitchId.includes('-')) {
                      // Fetch DB video_url as well in case local cache lacked it
                      const { data: dbPitch } = await supabase
                          .from('pitches')
                          .select('video_url')
                          .eq('id', deletedPitchId)
                          .eq('user_id', user.id)
                          .maybeSingle();

                      await supabase
                          .from('pitches')
                          .delete()
                          .eq('id', deletedPitchId)
                          .eq('user_id', user.id);

                      if (
                          dbPitch?.video_url &&
                          dbPitch.video_url !== deletedVideoUrl &&
                          !pitches.some(p => p.videoUrl === dbPitch.video_url)
                      ) {
                          await deleteStorageVideoByUrl(dbPitch.video_url);
                      }
                  }

                  // Keep startups table synced so deleted pitch videos do not linger on startups.video_url
                  if (pitches.length > 0) {
                      await StorageService.saveStartup(pitches[0]);
                  } else {
                      await supabase
                          .from('startups')
                          .update({ video_url: '' })
                          .eq('id', user.id);
                  }
              } catch (e) {
                  console.warn("Could not delete pitch from DB:", e);
              }
          }

          return pitches;
      } catch (e) {
          return [];
      }
  },

  getCommunityTopics: async (): Promise<string[]> => {
      await StorageService.init();
      if (!_isMock) {
          try {
              const { data, error } = await supabase.from('community_topics').select('name').order('created_at', { ascending: true });
              if (!error && data) {
                  const dbTopics = data.map((t: any) => t.name);
                  localStorage.setItem('connectup_community_topics', JSON.stringify(dbTopics));
                  return dbTopics;
              }
          } catch (e) {
              console.warn("Could not fetch community topics from DB:", e);
          }
      }
      try {
          const saved = localStorage.getItem('connectup_community_topics');
          if (saved) return JSON.parse(saved);
      } catch (e) {}
      return [];
  },

  addCommunityTopic: async (topicName: string): Promise<string[]> => {
      await StorageService.init();
      const clean = topicName.trim().replace(/^#/, '');
      if (!clean) return await StorageService.getCommunityTopics();

      if (!_isMock) {
          try {
              const user = await getAuthenticatedUser();
              await supabase.from('community_topics').insert({
                  name: clean,
                  created_by: user?.id || null
              });
          } catch (e) {
              console.warn("Could not insert topic to DB:", e);
          }
      }

      const current = await StorageService.getCommunityTopics();
      if (!current.some(t => t.toLowerCase() === clean.toLowerCase())) {
          const updated = [...current, clean];
          localStorage.setItem('connectup_community_topics', JSON.stringify(updated));
          return updated;
      }
      return current;
  },

  deleteCommunityTopic: async (topicName: string): Promise<string[]> => {
      await StorageService.init();
      const clean = topicName.trim().replace(/^#/, '');
      if (!_isMock) {
          try {
              await supabase.from('community_topics').delete().ilike('name', clean);
          } catch (e) {
              console.warn("Could not delete topic from DB:", e);
          }
      }
      const current = await StorageService.getCommunityTopics();
      const updated = current.filter(t => t.toLowerCase() !== clean.toLowerCase());
      localStorage.setItem('connectup_community_topics', JSON.stringify(updated));
      return updated;
  },

  saveStartup: async (startup: Startup) => {
      await StorageService.init();
      if (_isMock) return;
      try {
          const user = await getAuthenticatedUser();
          if (!user) return;
          const payload: any = {
               id: user.id, 
               name: startup.name,
               one_liner: startup.oneLiner,
               description: startup.description,
               industry: startup.industry,
               funding_stage: startup.fundingStage,
               ask_amount: startup.askAmount,
               valuation_cap: startup.valuationCap || 0,
               website_url: startup.websiteUrl || '',
               social_media_url: startup.socialMediaUrl || startup.social_media_url || '',
               wins: startup.wins || [],
               video_url: startup.videoUrl,
               tags: startup.tags, 
          };
          let { error } = await supabase.from('startups').upsert(payload);
          if (error && (error.message?.includes('column') || error.code === 'PGRST204')) {
              console.warn("Retrying saveStartup with base schema columns...");
              const fallbackPayload = {
                  id: user.id,
                  name: startup.name,
                  one_liner: startup.oneLiner,
                  description: startup.description,
                  industry: startup.industry,
                  funding_stage: startup.fundingStage,
                  ask_amount: startup.askAmount,
                  valuation_cap: startup.valuationCap || 0,
                  video_url: startup.videoUrl,
                  tags: startup.tags,
              };
              const res = await supabase.from('startups').upsert(fallbackPayload);
              error = res.error;
          }
          if (error) {
              handleSupabaseError(error, 'saveStartup');
              throw error;
          }
      } catch (e) { 
          if (!handleSupabaseError(e, 'saveStartup')) {
              throw e;
          }
      }
  },

  processSwipe: async (startupId: string, direction: 'left' | 'right') => {
      startupId = startupId.split('-pitch')[0];
      await StorageService.init();
      if (_isMock) {
          const startup = MOCK_STARTUPS.find(s => s.id === startupId);
          if (startup && direction === 'right') {
              if (!startup.metrics) startup.metrics = { views: 0, likes: 1 };
              else startup.metrics.likes = (startup.metrics.likes || 0) + 1;
          }
          return;
      }
      try {
          const user = await getAuthenticatedUser();
          if (!user) return;
          const { error } = await supabase.from('swipes').upsert({
              user_id: user.id,
              startup_id: startupId,
              direction: direction,
              created_at: new Date().toISOString()
          }, { onConflict: 'user_id,startup_id' });
          
          if (error) handleSupabaseError(error, 'processSwipe');
      } catch (e) { 
          handleSupabaseError(e, 'processSwipe'); 
      }
  },

  undoSwipe: async (startupId: string) => {
      startupId = startupId.split('-pitch')[0];
      await StorageService.init();
      if (_isMock) return;
      try {
          const user = await getAuthenticatedUser();
          if (!user) return;
          const { error } = await supabase
              .from('swipes')
              .delete()
              .eq('user_id', user.id)
              .eq('startup_id', startupId);
          if (error) handleSupabaseError(error, 'undoSwipe');
      } catch (e) {
          handleSupabaseError(e, 'undoSwipe');
      }
  },

  getStartupByUserId: async (userId: string): Promise<Startup | null> => {
      await StorageService.init();
      if (_isMock) return MOCK_STARTUPS.find(s => s.id === userId) || null;
      try {
          const { data, error } = await supabase.from('startups').select('*').eq('id', userId).maybeSingle();
          if (error || !data) return null;
          const [profileData, metricsData] = await Promise.all([
             supabase.from('profiles').select('*').eq('id', userId).single(),
             supabase.from('startup_metrics').select('*').eq('startup_id', userId).maybeSingle()
          ]);
          const profile = profileData.data as any;
          const metrics = metricsData.data as any;
          return {
              id: data.id,
              name: data.name,
              oneLiner: data.one_liner,
              description: data.description,
              industry: data.industry,
              fundingStage: data.funding_stage,
              askAmount: data.ask_amount,
              valuationCap: data.valuation_cap || 0,
              websiteUrl: data.website_url || data.websiteUrl || '',
              socialMediaUrl: data.social_media_url || data.socialMediaUrl || '',
              wins: data.wins || [],
              videoUrl: normalizeVideoUrl(data.video_url),
              tags: (data.tags || []),
              founder: {
                  name: profile?.full_name || 'Founder',
                  role: profile?.title || 'Founder',
                  avatarUrl: profile?.avatar_url || '',
                  location: profile?.location
              },
              metrics: { views: metrics?.views || 0, likes: metrics?.likes || 0 }
          } as Startup;
      } catch (e) { return null; }
  },

  getPostsByUserId: async (userId: string): Promise<CommunityPost[]> => {
      await StorageService.init();
      if (_isMock) return MOCK_COMMUNITY_POSTS.filter(p => p.authorId === userId);
      try {
          const user = await getAuthenticatedUser();
          const { data: posts, error } = await supabase
            .from('community_posts')
            .select('*')
            .eq('author_id', userId)
            .order('created_at', { ascending: false });
            
          if (error) throw error;
          if (!posts || posts.length === 0) return [];
          
          const postIds = posts.map((p: any) => p.id);
          const quotedPostIds = posts.map((p: any) => p.quoted_post_id).filter(Boolean);
          const { data: comments } = await supabase
            .from('community_comments')
            .select('id, post_id, author_id, content, created_at')
            .in('post_id', postIds);
            
          const commentAuthorIds = [...new Set(comments?.map((c: any) => c.author_id) || [])];
          const allProfileIds = [...new Set([userId, ...commentAuthorIds])];
          
          const { data: profiles } = await supabase.from('profiles').select('*').in('id', allProfileIds);
          const profileMap = new Map<string, any>(profiles?.map((p: any) => [p.id, p]) || []);

          // Fetch quoted posts if any
          let quotedPostsMap = new Map<string, any>();
          if (quotedPostIds.length > 0) {
              const { data: qpData } = await supabase.from('community_posts').select('*').in('id', quotedPostIds);
              if (qpData) {
                  const qpAuthorIds = qpData.map((qp: any) => qp.author_id || qp.user_id || qp.profile_id);
                  const { data: qpProfiles } = await supabase.from('profiles').select('*').in('id', qpAuthorIds);
                  const qpProfileMap = new Map(qpProfiles?.map((p: any) => [p.id, p]) || []);
                  
                  qpData.forEach((qp: any) => {
                      const qpAuthorId = qp.author_id || qp.user_id || qp.profile_id;
                      const qpProfile = qpProfileMap.get(qpAuthorId);
                      quotedPostsMap.set(qp.id, {
                          id: qp.id,
                          authorId: qpAuthorId,
                          author: qpProfile?.full_name || 'User',
                          role: qpProfile?.title || 'Member',
                          avatar: qpProfile?.avatar_url || '',
                          authorVerified: qpProfile?.plan === 'pro' || qpProfile?.subscription_tier === 'pro' || qpProfile?.subscription_tier === 'Pro',
                          content: qp.content,
                          imageUrl: qp.image_url,
                          tags: qp.tags,
                          likes: qp.likes || 0,
                          time: new Date(qp.created_at).toLocaleDateString(),
                      });
                  });
              }
          }
          
          let userLikes = new Set<string>();
          let userFollows = new Set<string>();
          if (user) {
              const [likesRes, followsRes] = await Promise.all([
                  supabase.from('community_likes').select('post_id').eq('user_id', user.id),
                  supabase.from('follows').select('following_id').eq('follower_id', user.id)
              ]);
              if (likesRes.data) userLikes = new Set(likesRes.data.map((l: any) => l.post_id));
              if (followsRes.data) userFollows = new Set(followsRes.data.map((f: any) => f.following_id));
          }
          
          return posts.map((p: any) => {
              const profile = profileMap.get(userId);
              const postComments = (comments || [])
                .filter((c: any) => c.post_id === p.id)
                .map((c: any) => {
                    const commentProfile = profileMap.get(c.author_id);
                    return {
                        id: c.id,
                        authorId: c.author_id,
                        author: commentProfile?.full_name || 'Member',
                        avatar: commentProfile?.avatar_url || '',
                        content: c.content,
                        time: c.created_at ? new Date(c.created_at).toLocaleDateString() : 'Recently'
                    };
                });

              return {
                  id: p.id,
                  authorId: userId,
                  author: profile?.full_name || 'Member',
                  role: profile?.title,
                  avatar: profile?.avatar_url || '',
                  authorVerified: profile?.plan === 'pro' || profile?.subscription_tier === 'pro' || profile?.subscription_tier === 'Pro',
                  content: p.content,
                  imageUrl: p.image_url,
                  tags: p.tags || [],
                  likes: p.likes || 0,
                  reposts: p.reposts || 0,
                  comments: postComments.length,
                  time: p.created_at ? new Date(p.created_at).toLocaleDateString() : 'Recently',
                  isLiked: userLikes.has(p.id),
                  isReposted: false,
                  isFollowingAuthor: userFollows.has(userId),
                  quotedPostId: p.quoted_post_id,
                  quotedPost: p.quoted_post_id ? quotedPostsMap.get(p.quoted_post_id) : undefined,
                  commentsList: postComments,
                  lastSeen: profile?.last_seen,
                  location: profile?.location
              };
          });
      } catch (e) { return []; }
  },

  getPostById: async (postId: string): Promise<CommunityPost | undefined> => {
      await StorageService.init();
      if (_isMock) {
          return MOCK_COMMUNITY_POSTS.find(p => p.id === postId);
      }
      try {
          const { data, error } = await supabase.from('community_posts').select('*').eq('id', postId).single();
          if (error || !data) return undefined;
          
          const profileId = data.author_id || data.user_id || data.profile_id;
          const { data: profile } = await supabase.from('profiles').select('*').eq('id', profileId).single();
          
          return {
              id: data.id,
              authorId: profileId,
              author: profile?.full_name || 'Member',
              role: profile?.title,
              avatar: profile?.avatar_url || '',
              authorVerified: profile?.plan === 'pro' || profile?.subscription_tier === 'pro' || profile?.subscription_tier === 'Pro',
              content: data.content,
              imageUrl: data.image_url,
              tags: data.tags || [],
              likes: data.likes || 0,
              reposts: data.reposts || 0,
              time: data.created_at ? new Date(data.created_at).toLocaleDateString() : 'Recently',
              isLiked: false,
              isReposted: false,
              isFollowingAuthor: false,
          } as CommunityPost;
      } catch (e) {
          return undefined;
      }
  },

  getCommunityPosts: async (page: number = 0, limit: number = 10, sortBy: 'recent' | 'liked' = 'recent', tag?: string | null): Promise<CommunityPost[]> => {
      await StorageService.init();
      try {
          const user = await getAuthenticatedUser();
          
          const start = page * limit;
          const end = start + limit - 1;

          let query = supabase
            .from('community_posts')
            .select('*');
            
          if (tag) {
              query = query.contains('tags', [tag]);
          }
          
          if (sortBy === 'liked') {
              query = query.order('likes', { ascending: false });
          } else {
              query = query.order('created_at', { ascending: false });
          }
          
          const { data: posts, error } = await query.range(start, end);
            
          if (error) throw error;
          if (!posts || posts.length === 0) return [];
          
          const postIds = posts.map((p: any) => p.id);
          const quotedPostIds = posts.map((p: any) => p.quoted_post_id).filter(Boolean);
          const authorIds = [...new Set(posts.map((p: any) => p.author_id || p.user_id || p.profile_id))];
          
          // Fetch quoted posts if any
          let quotedPostsMap = new Map<string, any>();
          if (quotedPostIds.length > 0) {
              const { data: qpData } = await supabase.from('community_posts').select('*').in('id', quotedPostIds);
              if (qpData) {
                  const qpAuthorIds = qpData.map((qp: any) => qp.author_id || qp.user_id || qp.profile_id);
                  const { data: qpProfiles } = await supabase.from('profiles').select('*').in('id', qpAuthorIds);
                  const qpProfileMap = new Map(qpProfiles?.map((p: any) => [p.id, p]) || []);
                  
                  qpData.forEach((qp: any) => {
                      const qpAuthorId = qp.author_id || qp.user_id || qp.profile_id;
                      const qpProfile = qpProfileMap.get(qpAuthorId);
                      quotedPostsMap.set(qp.id, {
                          id: qp.id,
                          authorId: qpAuthorId,
                          author: qpProfile?.full_name || 'User',
                          role: qpProfile?.title || 'Member',
                          avatar: qpProfile?.avatar_url || '',
                          authorVerified: qpProfile?.plan === 'pro' || qpProfile?.subscription_tier === 'pro' || qpProfile?.subscription_tier === 'Pro',
                          content: qp.content,
                          imageUrl: qp.image_url,
                          tags: qp.tags,
                          likes: qp.likes || 0,
                          time: new Date(qp.created_at).toLocaleDateString(),
                      });
                  });
              }
          }

          // Fetch comments
          const { data: comments } = await supabase
            .from('community_comments')
            .select('id, post_id, author_id, content, created_at')
            .in('post_id', postIds);
            
          const commentAuthorIds = [...new Set(comments?.map((c: any) => c.author_id) || [])];
          const allProfileIds = [...new Set([...authorIds, ...commentAuthorIds])];
          
          const { data: profiles } = await supabase.from('profiles').select('*').in('id', allProfileIds);
          const profileMap = new Map<string, any>(profiles?.map((p: any) => [p.id, p]) || []);
          
          let userLikes = new Set<string>();
          let userFollows = new Set<string>();
          
          if (user) {
              const [likesRes, followsRes] = await Promise.all([
                  supabase.from('community_likes').select('post_id').eq('user_id', user.id),
                  supabase.from('follows').select('following_id').eq('follower_id', user.id)
              ]);
              
              if (likesRes.data) userLikes = new Set(likesRes.data.map((l: any) => l.post_id));
              if (followsRes.data) userFollows = new Set(followsRes.data.map((f: any) => f.following_id));
          }
          
          return posts.map((p: any) => {
              const authorId = p.author_id || p.user_id || p.profile_id;
              const profile = profileMap.get(authorId);
              
              const postComments = (comments || [])
                .filter((c: any) => c.post_id === p.id)
                .map((c: any) => {
                    const commentProfile = profileMap.get(c.author_id);
                    return {
                        id: c.id,
                        authorId: c.author_id,
                        author: commentProfile?.full_name || 'Member',
                        avatar: commentProfile?.avatar_url || '',
                        content: c.content,
                        time: c.created_at ? new Date(c.created_at).toLocaleDateString() : 'Recently'
                    };
                });

              return {
                  id: p.id,
                  authorId: authorId,
                  author: profile?.full_name || 'Member',
                  role: profile?.title,
                  avatar: profile?.avatar_url || '',
                  authorVerified: profile?.plan === 'pro' || profile?.subscription_tier === 'pro' || profile?.subscription_tier === 'Pro',
                  content: p.content,
                  imageUrl: p.image_url,
                  tags: p.tags || [],
                  likes: p.likes || 0,
                  comments: postComments.length,
                  time: p.created_at ? new Date(p.created_at).toLocaleDateString() : 'Recently',
                  isLiked: userLikes.has(p.id),
                  isFollowingAuthor: userFollows.has(authorId),
                  quotedPostId: p.quoted_post_id,
                  quotedPost: p.quoted_post_id ? quotedPostsMap.get(p.quoted_post_id) : undefined,
                  reposts: p.reposts || 0,
                  commentsList: postComments,
                  lastSeen: profile?.last_seen,
                  location: profile?.location
              };
          });
      } catch (e: any) { 
          console.error("Error fetching community posts from database:", e);
          return [];
      }
  },

  getCommunityPulseTags: async (): Promise<string[]> => {
      await StorageService.init();
      if (_isMock) {
          const tags = new Set<string>();
          MOCK_COMMUNITY_POSTS.forEach(p => p.tags?.forEach(t => tags.add(t)));
          return Array.from(tags).slice(0, 10);
      }
      try {
          const { data, error } = await supabase
            .from('community_posts')
            .select('tags')
            .not('tags', 'is', null);
            
          if (error) throw error;
          if (!data) return [];
          
          const tagSet = new Set<string>();
          data.forEach((row: any) => {
              if (row.tags && Array.isArray(row.tags)) {
                  row.tags.forEach((tag: string) => {
                      if (tag && tag.trim()) {
                          tagSet.add(tag);
                      }
                  });
              }
          });
          
          const sortedTags = Array.from(tagSet).sort();
          return sortedTags.length > 0 ? sortedTags.slice(0, 20) : ['Funding', 'AI', 'Growth', 'Hiring', 'Pitch', 'MVP', 'Web3', 'SaaS'];
      } catch (e) {
          console.error("Error fetching tags:", e);
          return ['Funding', 'AI', 'Growth', 'Hiring', 'Pitch', 'MVP', 'Web3', 'SaaS'];
      }
  },

  createCommunityPost: async (content: string, tags: string[], author: any, image?: File, quotedPostId?: string) => {
      await StorageService.init();

      // Extract all hashtags from content and add as topics
      const extractedTags = Array.from(content.matchAll(/#([\w-]+)/g)).map(m => m[1]);
      const allTags = Array.from(new Set([...(tags || []), ...extractedTags]));
      for (const t of allTags) {
          await StorageService.addCommunityTopic(t);
      }
      if (_isMock) {
          const quotedPost = quotedPostId ? MOCK_COMMUNITY_POSTS.find(p => p.id === quotedPostId) : undefined;
          const newPost: CommunityPost = {
              id: `mock_post_${Date.now()}`,
              authorId: 'mock-user-123',
              author: author.name,
              role: author.title,
              avatar: author.avatarUrl,
              content,
              imageUrl: image ? URL.createObjectURL(image) : undefined,
              tags,
              likes: 0,
              comments: 0,
              reposts: 0,
              time: 'Just now',
              isLiked: false,
              authorVerified: false,
              quotedPostId,
              quotedPost,
              commentsList: []
          };
          MOCK_COMMUNITY_POSTS.unshift(newPost);
          if (quotedPostId) {
             const idx = MOCK_COMMUNITY_POSTS.findIndex(p => p.id === quotedPostId);
             if (idx !== -1) {
                 MOCK_COMMUNITY_POSTS[idx].reposts = (MOCK_COMMUNITY_POSTS[idx].reposts || 0) + 1;
             }
          }
          saveStoredCommunityPosts(MOCK_COMMUNITY_POSTS);
          return { success: true, post: newPost };
      }
      try {
          const user = await getAuthenticatedUser();
          if (!user) throw new Error("User not authenticated");

          let imageUrl = null;
          if (image) {
              imageUrl = await StorageService.uploadFile(image, 'images');
          }

          const payload: any = {
              author_id: user.id, 
              content,
              tags,
              image_url: imageUrl,
              likes: 0,
              created_at: new Date().toISOString()
          };

          if (quotedPostId) {
              payload.quoted_post_id = quotedPostId;
              
              // Increment repost count on the original post
              const { data: originalPost } = await supabase
                  .from('community_posts')
                  .select('reposts')
                  .eq('id', quotedPostId)
                  .single();
                  
              if (originalPost) {
                  await supabase
                      .from('community_posts')
                      .update({ reposts: (originalPost.reposts || 0) + 1 })
                      .eq('id', quotedPostId);
              }
          }
          
          const { data, error } = await supabase.from('community_posts').insert(payload).select().single();

          if (error) {
              handleSupabaseError(error, 'createCommunityPost');
              throw error;
          }

          let quotedPost = undefined;
          if (quotedPostId) {
             const res = await StorageService.getPostById(quotedPostId);
             quotedPost = res;
          }

          return { 
              success: true, 
              post: {
                  id: data.id,
                  authorId: user.id,
                  author: author.name,
                  role: author.title,
                  avatar: author.avatarUrl,
                  content: data.content,
                  imageUrl: data.image_url,
                  tags: data.tags,
                  likes: data.likes || 0,
                  comments: 0,
                  reposts: data.reposts || 0,
                  time: 'Just now',
                  isLiked: false,
                  authorVerified: false,
                  quotedPostId: data.quoted_post_id,
                  quotedPost: quotedPost,
                  commentsList: []
              } as CommunityPost 
          };
      } catch (e: any) { 
          return { success: false, error: e.message || e.toString() };
      }
  },

  deleteCommunityPost: async (postId: string): Promise<boolean> => {
      await StorageService.init();
      if (_isMock) {
          const idx = MOCK_COMMUNITY_POSTS.findIndex(p => p.id === postId);
          if (idx !== -1) {
              MOCK_COMMUNITY_POSTS.splice(idx, 1);
              saveStoredCommunityPosts(MOCK_COMMUNITY_POSTS);
          }
          return true;
      }
      try { 
          const { error } = await supabase.from('community_posts').delete().eq('id', postId);
          if (error) {
              handleSupabaseError(error, 'deleteCommunityPost');
              throw error;
          }
          return true;
      } catch(e) { 
          if (!handleSupabaseError(e, 'deleteCommunityPost')) {
              throw e;
          }
          return false; 
      }
  },

  deleteCommunityComment: async (commentId: string): Promise<boolean> => {
      await StorageService.init();
      if (_isMock) {
          MOCK_COMMUNITY_POSTS.forEach(post => {
              if (post.commentsList) {
                  const idx = post.commentsList.findIndex(c => c.id === commentId);
                  if (idx !== -1) {
                      post.commentsList.splice(idx, 1);
                      post.comments = Math.max(0, post.comments - 1);
                  }
              }
          });
          saveStoredCommunityPosts(MOCK_COMMUNITY_POSTS);
          return true;
      }
      try {
          const { error } = await supabase.from('community_comments').delete().eq('id', commentId);
          if (error) {
              handleSupabaseError(error, 'deleteCommunityComment');
              return false;
          }
          return true;
      } catch (e: any) {
          handleSupabaseError(e, 'deleteCommunityComment');
          return false;
      }
  },

  addCommentToPost: async (postId: string, content: string, author: any): Promise<{ success: boolean, comment?: CommunityComment, error?: string }> => {
      await StorageService.init();

      // Extract all hashtags from comment content and add as topics
      const commentTags = Array.from(content.matchAll(/#([\w-]+)/g)).map(m => m[1]);
      for (const t of commentTags) {
          await StorageService.addCommunityTopic(t);
      }
      if (_isMock) {
          const newComment: CommunityComment = {
              id: `mock_comment_${Date.now()}`,
              authorId: 'mock-user-123',
              author: author?.name || 'Anonymous',
              avatar: author?.avatarUrl || '',
              content,
              time: 'Just now'
          };
          const post = MOCK_COMMUNITY_POSTS.find(p => p.id === postId);
          if (post) {
              post.commentsList = post.commentsList || [];
              post.commentsList.push(newComment);
              post.comments++;
              saveStoredCommunityPosts(MOCK_COMMUNITY_POSTS);
          }
          return { success: true, comment: newComment };
      }
      try {
          const user = await getAuthenticatedUser();
          if (!user) throw new Error("User not authenticated");
          
          console.log("Adding comment to DB:", postId, content, user.id);
          const { data, error } = await supabase.from('community_comments').insert({
              post_id: postId,
              author_id: user.id,
              content: content,
              created_at: new Date().toISOString()
          }).select().single();

          if (error) {
              console.error("Supabase error adding comment:", error);
              throw error;
          }

          console.log("Comment added successfully:", data);

          // Send email to post author via server-side recipient lookup & template
          (async () => {
            const { data: post } = await supabase.from('community_posts').select('author_id, user_id, profile_id').eq('id', postId).single();
            const authorId = post?.author_id || post?.user_id || post?.profile_id;
            if (authorId && authorId !== user.id) {
                await StorageService.sendNotificationEmail({
                    type: 'comment',
                    recipientId: authorId,
                    data: { postId, preview: content }
                });
            }
          })();
          return {
              success: true,
              comment: {
                  id: data.id,
                  authorId: user.id,
                  author: author?.name || 'Anonymous',
                  avatar: author?.avatarUrl || '',
                  content: data.content,
                  time: 'Just now'
              }
          };
      } catch (e: any) {
          console.error("Error in addCommentToPost:", e);
          return { success: false, error: e.message || "Unknown error" };
      }
  },

  deleteComment: async (commentId: string): Promise<boolean> => {
      await StorageService.init();
      if (_isMock) {
          for (const post of MOCK_COMMUNITY_POSTS) {
              if (post.commentsList) {
                  const idx = post.commentsList.findIndex(c => c.id === commentId);
                  if (idx !== -1) {
                      post.commentsList.splice(idx, 1);
                      post.comments--;
                      saveStoredCommunityPosts(MOCK_COMMUNITY_POSTS);
                      return true;
                  }
              }
          }
          return false;
      }
      try {
          const { error } = await supabase.from('community_comments').delete().eq('id', commentId);
          if (error) throw error;
          return true;
      } catch (e) {
          console.error("Error in deleteComment:", e);
          return false;
      }
  },

  likePost: async (postId: string, isLiked: boolean): Promise<boolean> => {
      await StorageService.init();
      if (_isMock) {
          const post = MOCK_COMMUNITY_POSTS.find(p => p.id === postId);
          if (post) {
              post.isLiked = isLiked;
              post.likes = Math.max(0, post.likes + (isLiked ? 1 : -1));
              saveStoredCommunityPosts(MOCK_COMMUNITY_POSTS);
          }
          return true;
      }
      try {
          const user = await getAuthenticatedUser();
          if (!user) return false;

          if (isLiked) {
              const { error } = await supabase.from('community_likes').insert({ post_id: postId, user_id: user.id });
              if (error && error.code !== '23505') throw error;
              
              if (!error || error.code === '23505') {
                  const { data: postData } = await supabase.from('community_posts').select('likes').eq('id', postId).single();
                  const currentLikes = postData?.likes || 0;
                  await supabase.from('community_posts').update({ likes: currentLikes + 1 }).eq('id', postId);
              }
          } else {
              const { error } = await supabase.from('community_likes').delete().eq('post_id', postId).eq('user_id', user.id);
              if (error) throw error;
              
              const { data: postData } = await supabase.from('community_posts').select('likes').eq('id', postId).single();
              const currentLikes = postData?.likes || 0;
              await supabase.from('community_posts').update({ likes: Math.max(0, currentLikes - 1) }).eq('id', postId);
          }
          return true;
      } catch (e) {
          console.error("Error in likePost:", e);
          return false;
      }
  },

  getBookmarkedPosts: async (): Promise<CommunityPost[]> => {
      await StorageService.init();
      try {
          const savedStr = localStorage.getItem('connectup_bookmarked_posts');
          const savedMap: Record<string, boolean> = savedStr ? JSON.parse(savedStr) : {};
          const bookmarkedIds = Object.keys(savedMap).filter(id => savedMap[id]);
          if (bookmarkedIds.length === 0) return [];

          const allPosts = await StorageService.getCommunityPosts(0, 100);
          return allPosts.filter(p => savedMap[p.id]);
      } catch (e) {
          console.error("Error in getBookmarkedPosts:", e);
          return [];
      }
  },

  toggleBookmarkPost: async (postId: string, isBookmarked: boolean): Promise<boolean> => {
      await StorageService.init();
      try {
          const savedStr = localStorage.getItem('connectup_bookmarked_posts');
          const savedMap: Record<string, boolean> = savedStr ? JSON.parse(savedStr) : {};
          savedMap[postId] = isBookmarked;
          localStorage.setItem('connectup_bookmarked_posts', JSON.stringify(savedMap));

          // Also attempt to sync with Supabase if table exists
          try {
              const user = await getAuthenticatedUser();
              if (user) {
                  if (isBookmarked) {
                      await supabase.from('community_bookmarks').insert({ post_id: postId, user_id: user.id });
                  } else {
                      await supabase.from('community_bookmarks').delete().eq('post_id', postId).eq('user_id', user.id);
                  }
              }
          } catch {
              // Ignore Supabase bookmark table sync error if not created
          }

          return true;
      } catch (e) {
          console.error("Error in toggleBookmarkPost:", e);
          return false;
      }
  },

  getFollowers: async (userId: string): Promise<any[]> => {
      await StorageService.init();
      if (_isMock) return [];
      try {
          const { data: follows } = await supabase.from('follows').select('follower_id').eq('following_id', userId);
          if (!follows || follows.length === 0) return [];
          const followerIds = follows.map((f: any) => f.follower_id);
          const { data: profiles } = await supabase.from('profiles').select('id, full_name, avatar_url').in('id', followerIds);
          return profiles || [];
      } catch (e) { return []; }
  },

  getFollowing: async (userId: string): Promise<any[]> => {
      await StorageService.init();
      if (_isMock) return [];
      try {
          const { data: follows } = await supabase.from('follows').select('following_id').eq('follower_id', userId);
          if (!follows || follows.length === 0) return [];
          const followingIds = follows.map((f: any) => f.following_id);
          const { data: profiles } = await supabase.from('profiles').select('id, full_name, avatar_url').in('id', followingIds);
          return profiles || [];
      } catch (e) { return []; }
  },

  followUser: async (userId: string): Promise<boolean> => {
      await StorageService.init();
      if (_isMock) return true;
      try {
          const user = await getAuthenticatedUser();
          if (!user) return false;
          const { error } = await supabase.from('follows').insert({ follower_id: user.id, following_id: userId });
          if (error && error.code !== '23505') throw error; // Ignore duplicate follow error
          return true;
      } catch (e) {
          return false;
      }
  },

  unfollowUser: async (userId: string): Promise<boolean> => {
      await StorageService.init();
      if (_isMock) return true;
      try {
          const user = await getAuthenticatedUser();
          if (!user) return false;
          const { error } = await supabase.from('follows').delete().eq('follower_id', user.id).eq('following_id', userId);
          if (error) throw error;
          return true;
      } catch (e) {
          return false;
      }
  },

  checkIsFollowing: async (followingId: string): Promise<boolean> => {
      await StorageService.init();
      if (_isMock) return false;
      try {
          const user = await getAuthenticatedUser();
          if (!user) return false;
          const { data, error } = await supabase
              .from('follows')
              .select('id')
              .eq('follower_id', user.id)
              .eq('following_id', followingId)
              .maybeSingle();
          return !!data;
      } catch (e) {
          return false;
      }
  },

  getMeetings: async (): Promise<Meeting[]> => {
      await StorageService.init();
      if (_isMock) return [];
      try {
          const user = await getAuthenticatedUser();
          if (!user) return [];
          
          let data = null;
          
          if (_meetingsSupportsComplexQuery) {
              const { data: complexData, error } = await supabase
                  .from('meetings')
                  .select('*')
                  .or(`investor_id.eq.${user.id},startup_id.eq.${user.id},user_id.eq.${user.id}`);
              
              if (error) {
                  // If the columns investor_id or startup_id don't exist, turn off complex queries permanently for this session
                  if (error.message?.includes('column') && (error.message?.includes('investor_id') || error.message?.includes('startup_id'))) {
                      _meetingsSupportsComplexQuery = false;
                      console.info("Meetings table does not support multi-role queries (investor_id/startup_id columns are missing). Falling back silently to user_id filter.");
                  } else {
                      console.warn("Meeting complex query failed:", error.message);
                  }
                  
                  // Fallback to basic query if columns are missing
                  const fallback = await supabase.from('meetings').select('*').eq('user_id', user.id);
                  data = fallback.data;
              } else {
                  data = complexData;
              }
          } else {
              const fallback = await supabase.from('meetings').select('*').eq('user_id', user.id);
              data = fallback.data;
          }

          return (data || []).map((m: any) => ({
              id: m.id,
              title: m.title,
              guestName: m.guest_name,
              guestEmail: m.guest_email,
              guestAvatar: m.guest_avatar,
              date: m.start_time,
              duration: m.duration,
              type: m.type,
              status: m.status,
              meetingLink: m.meeting_link
          }));
      } catch (e) { return []; }
  },

  createMeeting: async (meeting: Partial<Meeting>): Promise<{ emailWarning?: string }> => {
      await StorageService.init();
      if (_isMock) return {};
      const user = await getAuthenticatedUser();
      if (!user) throw new Error("You must be signed in to schedule a call.");

      if (!meeting.date) throw new Error("Please select a date and time for this call.");
      const startTime = new Date(meeting.date);
      if (Number.isNaN(startTime.getTime())) {
          throw new Error("Invalid meeting date or time. Please choose a valid slot.");
      }
      const duration = Number(meeting.duration) > 0 ? Number(meeting.duration) : 30;
      const endTime = new Date(startTime.getTime() + duration * 60000);
      const cleanEmail = meeting.guestEmail ? meeting.guestEmail.trim().toLowerCase() : '';
      const rawLink = meeting.meetingLink ? meeting.meetingLink.trim() : '';
      const normalizedLink = rawLink ? safeHttpUrl(rawLink) : null;
      if (rawLink && !normalizedLink) {
          throw new Error("Meeting link must be a valid http or https URL.");
      }

      const { data: myProfile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle();

      const payload: Record<string, any> = {
          user_id: user.id,
          title: (meeting.title || '').trim(),
          guest_name: (meeting.guestName || 'Guest').trim(),
          guest_email: cleanEmail || null,
          guest_avatar: meeting.guestAvatar || null,
          start_time: startTime.toISOString(),
          end_time: endTime.toISOString(),
          duration,
          type: meeting.type || 'Video',
          status: meeting.status || 'confirmed',
          meeting_link: normalizedLink || null
      };

      const targetId = (meeting as any).targetId;
      if (myProfile?.role === 'INVESTOR') {
          payload.investor_id = user.id;
          payload.startup_id = targetId || user.id;
      } else {
          payload.startup_id = user.id;
          payload.investor_id = targetId || user.id;
      }

      const optionalCols = ['investor_id', 'startup_id', 'meeting_link', 'guest_avatar', 'guest_email', 'end_time', 'duration', 'status', 'type'];
      let activePayload = { ...payload };
      let lastError: any = null;

      for (let attempt = 0; attempt < 5; attempt++) {
          const { error } = await supabase.from('meetings').insert(activePayload);
          if (!error) {
              lastError = null;
              break;
          }
          lastError = error;
          const msg = String(error.message || '');
          const missingMatch = optionalCols.find(
              (col) => col in activePayload && msg.toLowerCase().includes(col) && (msg.toLowerCase().includes('column') || msg.toLowerCase().includes('schema cache'))
          );
          if (missingMatch) {
              console.warn(`Retrying meeting insert without missing column: ${missingMatch}`);
              delete activePayload[missingMatch];
              if (missingMatch === 'investor_id') delete activePayload.startup_id;
              if (missingMatch === 'startup_id') delete activePayload.investor_id;
              continue;
          }
          break;
      }

      if (lastError) {
          handleSupabaseError(lastError, 'createMeeting');
          throw new Error(lastError.message || 'Could not save meeting. Please try again.');
      }

      if (cleanEmail) {
          if (!('guest_email' in activePayload)) {
              return { emailWarning: 'Meeting saved, but your database meetings table is missing the guest_email column needed for invites.' };
          }
          const profile = await StorageService.getUserProfile(user.id).catch(() => null);
          const userName = profile?.name || "User";
          const formattedDate = startTime.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZoneName: 'short' });

          const emailRes = await StorageService.sendNotificationEmail({
              type: 'meeting_scheduled',
              to: cleanEmail,
              data: {
                  guestName: meeting.guestName || 'Guest',
                  organizerName: userName,
                  title: payload.title,
                  formattedDate,
                  meetingType: payload.type,
                  meetingLink: normalizedLink || undefined
              }
          });
          if (!emailRes.ok) {
              return { emailWarning: emailRes.error || 'Email invite could not be sent.' };
          }
      }
      return {};
  },

  updateMeeting: async (id: string, meeting: Partial<Meeting>): Promise<{ emailWarning?: string }> => {
      await StorageService.init();
      if (_isMock) return {};
      if (!meeting.date) throw new Error("Please select a date and time for this call.");
      const startTime = new Date(meeting.date);
      if (Number.isNaN(startTime.getTime())) {
          throw new Error("Invalid meeting date or time. Please choose a valid slot.");
      }
      const duration = Number(meeting.duration) > 0 ? Number(meeting.duration) : 30;
      const endTime = new Date(startTime.getTime() + duration * 60000);
      const cleanEmail = meeting.guestEmail ? meeting.guestEmail.trim().toLowerCase() : '';
      const rawLink = meeting.meetingLink ? meeting.meetingLink.trim() : '';
      const normalizedLink = rawLink ? safeHttpUrl(rawLink) : null;
      if (rawLink && !normalizedLink) {
          throw new Error("Meeting link must be a valid http or https URL.");
      }

      const updatePayload: Record<string, any> = {
          title: (meeting.title || '').trim(),
          guest_name: (meeting.guestName || 'Guest').trim(),
          guest_email: cleanEmail || null,
          guest_avatar: meeting.guestAvatar || null,
          start_time: startTime.toISOString(),
          end_time: endTime.toISOString(),
          duration,
          type: meeting.type || 'Video',
          meeting_link: normalizedLink || null
      };

      const optionalCols = ['meeting_link', 'guest_avatar', 'guest_email', 'end_time', 'duration', 'type'];
      let activePayload = { ...updatePayload };
      let lastError: any = null;

      for (let attempt = 0; attempt < 4; attempt++) {
          const { error } = await supabase.from('meetings').update(activePayload).eq('id', id);
          if (!error) {
              lastError = null;
              break;
          }
          lastError = error;
          const msg = String(error.message || '');
          const missingMatch = optionalCols.find(
              (col) => col in activePayload && msg.toLowerCase().includes(col) && (msg.toLowerCase().includes('column') || msg.toLowerCase().includes('schema cache'))
          );
          if (missingMatch) {
              console.warn(`Retrying meeting update without missing column: ${missingMatch}`);
              delete activePayload[missingMatch];
              continue;
          }
          break;
      }

      if (lastError) {
          handleSupabaseError(lastError, 'updateMeeting');
          throw new Error(lastError.message || 'Could not update meeting. Please try again.');
      }

      if (cleanEmail) {
          if (!('guest_email' in activePayload)) {
              return { emailWarning: 'Meeting updated, but your database meetings table is missing the guest_email column needed for invites.' };
          }
          const user = await getAuthenticatedUser();
          const uid = user?.id;
          if (uid) {
              const profile = await StorageService.getUserProfile(uid).catch(() => null);
              const userName = profile?.name || "User";
              const formattedDate = startTime.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZoneName: 'short' });

              const emailRes = await StorageService.sendNotificationEmail({
                  type: 'meeting_updated',
                  to: cleanEmail,
                  data: {
                      guestName: meeting.guestName || 'Guest',
                      organizerName: userName,
                      title: updatePayload.title,
                      formattedDate,
                      meetingType: updatePayload.type,
                      meetingLink: normalizedLink || undefined
                  }
              });
              if (!emailRes.ok) {
                  return { emailWarning: emailRes.error || 'Email update could not be sent.' };
              }
          }
      }
      return {};
  },

  deleteMeeting: async (id: string) => {
      await StorageService.init();
      if (_isMock) return;
      const { error } = await supabase.from('meetings').delete().eq('id', id);
      if (error) {
          handleSupabaseError(error, 'deleteMeeting');
          throw new Error(error.message || 'Could not delete meeting. Please try again.');
      }
  },

  ensureConnection: async (targetId: string): Promise<string | null> => {
      targetId = targetId.split('-pitch')[0];
      await StorageService.init();
      if (_isMock) {
          const startup = MOCK_STARTUPS.find(s => s.id === targetId);
          const newChatId = `c_${targetId}`;
          const existing = MOCK_CHATS.find(c => c.startupId === targetId);
          if (existing) return existing.id;

          if (startup) {
              MOCK_CHATS.push({
                  id: newChatId,
                  startupId: targetId,
                  startupName: startup.name,
                  subtitle: startup.founder?.name || 'Founder',
                  avatarUrl: startup.founder?.avatarUrl || '',
                  lastMessage: 'You are now connected!',
                  timestamp: new Date().toISOString(),
                  unread: 0
              });
              MOCK_MESSAGES.push({
                  id: `mock_msg_${Date.now()}`,
                  chatId: newChatId,
                  senderId: targetId,
                  text: `Hi! We paired up on ConnectUp. I would love to tell you more about ${startup.name} and share our deck!`,
                  type: 'text',
                  timestamp: new Date().toISOString(),
                  isMe: false
              });
              return newChatId;
          }
          return 'c1';
      }
      try {
          const user = await getAuthenticatedUser();
          if (!user || user.id === targetId) return null;
          const { data: myProfile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
          let startupId = user.id, investorId = targetId;
          if (myProfile?.role === 'INVESTOR') { startupId = targetId; investorId = user.id; }
          const { data: existingChat } = await supabase.from('chats').select('id').eq('startup_id', startupId).eq('investor_id', investorId).maybeSingle();
          if (existingChat) return existingChat.id;
          
          const chatId = generateUUID();
          const { data: newChat, error } = await supabase.from('chats').insert({ id: chatId, startup_id: startupId, investor_id: investorId, updated_at: new Date().toISOString() }).select('id');
          if (error) return null;
          
          // Let's add an automatic connection message so it immediately shows up in chats list
          try {
              const senderId = targetId; // the person being connected with (usually the startup founder if investor swiped right)
              const welcomePayload = {
                  id: generateUUID(),
                  chat_id: chatId,
                  sender_id: senderId,
                  content: `Connected! Let's schedule a time to discuss.`,
                  type: 'text',
                  status: 'sent',
                  created_at: new Date().toISOString()
              };
              await supabase.from('messages').insert(welcomePayload);
          } catch (msgErr) {
              console.warn("Could not insert automatic welcome message:", msgErr);
          }
          
          return chatId;
      } catch (e) { return null; }
  },

  ensureEncryptionInitialized: async (): Promise<void> => {
      if (_isMock) return;
      try {
          const user = await getAuthenticatedUser();
          if (user) {
              await EncryptionService.init(user.id);
              const myPublicKey = EncryptionService.getMyPublicKey();
              if (myPublicKey && _encryptionKeyColumnAvailable) {
                  const { data: profile, error: readErr } = await supabase
                      .from('profiles')
                      .select('id, encryption_public_key')
                      .eq('id', user.id)
                      .maybeSingle();
                  if (readErr) {
                      if (readErr.code === '42703' || readErr.code === 'PGRST204' || String(readErr.message || '').includes('encryption_public_key')) {
                          _encryptionKeyColumnAvailable = false;
                      }
                  } else if (profile && !profile.encryption_public_key) {
                      await supabase
                          .from('profiles')
                          .update({ encryption_public_key: myPublicKey })
                          .eq('id', user.id);
                  }
              }
          }
      } catch (e) {
          console.error("Failed to initialize encryption:", e);
      }
  },

  getPeerPublicKeyForChat: async (chatId: string): Promise<string | null> => {
      await StorageService.init();
      return null;
  },

  getChats: async (): Promise<ChatSession[]> => {
      await StorageService.init();
      if (_isMock) return MOCK_CHATS;
      try {
          const user = await getAuthenticatedUser();
          if (!user) return [];
          const { data: rawChats, error } = await supabase.from('chats').select('*').or(`startup_id.eq.${user.id},investor_id.eq.${user.id}`).order('updated_at', { ascending: false });
          if (error || !rawChats || rawChats.length === 0) return [];
          const investorIds = rawChats.map(c => c.investor_id);
          const startupIds = rawChats.map(c => c.startup_id);
          const allProfileIds = [...new Set([...investorIds, ...startupIds])];
          const chatIds = rawChats.map(c => c.id);
          const [profilesResult, startupsResult, initialLastMsgsResult, unreadResult] = await Promise.all([
             supabase.from('profiles').select('id, full_name, avatar_url, title, role, email').in('id', allProfileIds),
             supabase.from('startups').select('id, name').in('id', startupIds),
             supabase.from('messages').select('chat_id, sender_id, content, type, status, read_at, created_at').in('chat_id', chatIds).order('created_at', { ascending: false }),
             supabase.from('messages').select('chat_id').in('chat_id', chatIds).neq('sender_id', user.id).neq('status', 'read')
          ]);

          let lastMsgsResult: { data: any[] | null; error: any } = initialLastMsgsResult;
          if (lastMsgsResult.error && (lastMsgsResult.error.code === '42703' || lastMsgsResult.error.message?.includes('read_at'))) {
              lastMsgsResult = await supabase
                  .from('messages')
                  .select('chat_id, sender_id, content, type, status, created_at')
                  .in('chat_id', chatIds)
                  .order('created_at', { ascending: false });
          }
          
          let profilesData: any[] = profilesResult.data || [];
          if (profilesResult.error) {
              handleSupabaseError(profilesResult.error, 'getChats-profiles');
              profilesData = [];
          }
          
          if (startupsResult.error) handleSupabaseError(startupsResult.error, 'getChats-startups');

          const profileMap = new Map<string, any>(profilesData.map((p: any) => [p.id, p]));
          const startupMap = new Map<string, any>((startupsResult.data || []).map((s: any) => [s.id, s]));
          const lastMsgMap = new Map<string, any>();
          (lastMsgsResult.data || []).forEach((m: any) => { if (!lastMsgMap.has(m.chat_id)) lastMsgMap.set(m.chat_id, m); });
          
          const unreadMap = new Map();
          (unreadResult.data || []).forEach((m: any) => {
              unreadMap.set(m.chat_id, (unreadMap.get(m.chat_id) || 0) + 1);
          });

          const getAvatarUrl = (path: string | null) => {
            if (!path) return '';
            if (path.startsWith('http')) return path;
            if (path.startsWith('blob:')) return path;
            try {
              return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
            } catch (e) {
              return path;
            }
          };

          const getStartupImageUrl = (path: string | null) => {
            if (!path) return '';
            if (path.startsWith('http')) return path;
            try {
              return supabase.storage.from('images').getPublicUrl(path).data.publicUrl;
            } catch (e) {
              return path;
            }
          };

          return await Promise.all(rawChats.map(async (c: any) => {
              const partnerId = c.investor_id === user.id ? c.startup_id : c.investor_id;
              const partnerProfile = profileMap.get(partnerId);
              const partnerStartup = startupMap.get(partnerId);

              // Prioritize Profile info for "Real Details" (Person's name and image)
              const realName = partnerProfile?.full_name || partnerStartup?.name || partnerProfile?.email?.split('@')[0] || 'User';
              const realAvatar = getAvatarUrl(partnerProfile?.avatar_url) || getStartupImageUrl(partnerStartup?.image_url) || '';
              
              // Use realName (full_name) as the primary display name, regardless of entrepreneur status
              let displayName = realName;
              let displaySubtitle = '';

              if (partnerProfile) {
                  if (partnerStartup) {
                      // Partner is a founder
                      displaySubtitle = partnerStartup.name || 'Startup Founder';
                      if (realName === partnerStartup.name) {
                          displaySubtitle = 'Founder';
                      }
                  } else {
                      // Partner is an investor
                      displaySubtitle = partnerProfile.title || (partnerProfile.role === 'INVESTOR' ? 'Investor' : 'Member');
                  }
              } else if (partnerStartup) {
                  // Only have startup info
                  displaySubtitle = 'Startup';
              }
              
              const peerKey = partnerProfile?.encryption_public_key || null;
              const lastMsgRow = lastMsgMap.get(c.id);
              let plainLastMsg = lastMsgRow
                ? (lastMsgRow.content || (lastMsgRow.type === 'image' ? 'Image' : lastMsgRow.type === 'document' ? 'Attachment' : 'Message'))
                : 'Matched! Say hello.';
              if (plainLastMsg.startsWith('E2EE::')) {
                  plainLastMsg = await EncryptionService.decryptMessage(plainLastMsg, peerKey);
              }

              return { 
                  id: c.id, 
                  startupId: partnerId, 
                  startupName: displayName, 
                  investorName: realName,
                  subtitle: displaySubtitle || 'Active now', 
                  avatarUrl: realAvatar, 
                  founderAvatarUrl: getAvatarUrl(partnerProfile?.avatar_url) || realAvatar,
                  lastMessage: plainLastMsg,
                  lastMessageSenderId: lastMsgRow?.sender_id,
                  lastMessageStatus: lastMsgRow?.status || 'sent',
                  lastMessageReadAt: lastMsgRow?.read_at || null,
                  timestamp: lastMsgRow?.created_at || c.updated_at, 
                  unread: unreadMap.get(c.id) || 0,
                  lastSeen: partnerProfile?.last_seen
              };
          }));
      } catch (e) { return []; }
  },

  getMessages: async (chatId: string, peerPublicKey?: string): Promise<Message[]> => {
      await StorageService.init();
      await StorageService.ensureEncryptionInitialized();
      if (_isMock) {
          // Filter mock messages by chatId
          return MOCK_MESSAGES.filter((m: any) => m.chatId === chatId);
      }
      try {
          const user = await getAuthenticatedUser();
          
          let peerKey: string | null = peerPublicKey || null;
          if (!peerKey && user && _encryptionKeyColumnAvailable) {
              const { data: chat } = await supabase.from('chats').select('startup_id, investor_id').eq('id', chatId).maybeSingle();
              if (chat) {
                  const partnerId = chat.investor_id === user.id ? chat.startup_id : chat.investor_id;
                  const { data: partner, error: partnerErr } = await supabase
                      .from('profiles')
                      .select('encryption_public_key')
                      .eq('id', partnerId)
                      .maybeSingle();
                  if (partnerErr && (partnerErr.code === '42703' || partnerErr.code === 'PGRST204' || String(partnerErr.message || '').includes('encryption_public_key'))) {
                      _encryptionKeyColumnAvailable = false;
                  } else {
                      peerKey = partner?.encryption_public_key || null;
                  }
              }
          }

          const { data, error } = await supabase.from('messages').select('*').eq('chat_id', chatId).order('created_at', { ascending: true });
          
          if (error) {
              handleSupabaseError(error, 'getMessages');
              return [];
          }

          return await Promise.all((data || []).map(async (m: any) => {
              let plainText = m.content;
              if (m.type === 'text' && plainText && plainText.startsWith('E2EE::')) {
                  plainText = await EncryptionService.decryptMessage(plainText, peerKey || null);
              }

              return { 
                  id: m.id, 
                  senderId: m.sender_id, 
                  text: plainText, 
                  type: m.type || 'text', 
                  timestamp: m.created_at, 
                  isMe: m.sender_id === user?.id, 
                  reactions: m.reactions || [], 
                  fileName: m.file_name, 
                  fileSize: m.file_size, 
                  duration: m.duration,
                  status: m.status || 'sent',
                  deliveredAt: m.delivered_at || null,
                  readAt: m.read_at || null
              };
          }));
      } catch (e) { return []; }
  },

  subscribeToMessages: (
      chatId: string,
      callback: (payload: any) => void,
      currentUserId?: string | null
  ) => {
      const noopHandle = {
          unsubscribe: () => {},
          sendTyping: (_isTyping: boolean) => {},
          broadcastReadReceipt: (_messageIds: string[], _readAt: string) => {},
          broadcastDeliveredReceipt: (_messageId: string, _deliveredAt: string) => {}
      };
      if (_isMock || !isSupabaseConfigured) return noopHandle;
      try {
          const channelName = `realtime-chat-${chatId}`;
          const channel = supabase.channel(channelName, {
              config: {
                  broadcast: { self: false },
                  presence: { key: currentUserId || `anon-${Math.random().toString(36).substring(2, 7)}` }
              }
          });

          channel
              .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `chat_id=eq.${chatId}` }, (payload) => {
                  try {
                      if (payload.eventType === 'INSERT') callback({ type: 'INSERT', message: payload.new });
                      else if (payload.eventType === 'UPDATE') callback({ type: 'UPDATE', message: payload.new });
                      else if (payload.eventType === 'DELETE') callback({ type: 'DELETE', id: payload.old?.id, chatId: payload.old?.chat_id });
                  } catch (err) {
                      console.warn('Error in message subscription callback:', err);
                  }
              })
              .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'message_read_receipts', filter: `chat_id=eq.${chatId}` }, (payload) => {
                  try {
                      callback({
                          type: 'READ_RECEIPT',
                          messageIds: [payload.new.message_id],
                          readerId: payload.new.reader_id,
                          readAt: payload.new.read_at
                      });
                  } catch (err) {
                      console.warn('Error in read receipt subscription callback:', err);
                  }
              })
              .on('broadcast', { event: 'typing' }, ({ payload }) => {
                  try {
                      if (payload && payload.userId !== currentUserId) {
                          callback({ type: 'TYPING', userId: payload.userId, isTyping: !!payload.isTyping });
                      }
                  } catch (e) {}
              })
              .on('broadcast', { event: 'read_receipt' }, ({ payload }) => {
                  try {
                      if (payload && payload.readerId !== currentUserId) {
                          callback({
                              type: 'READ_RECEIPT',
                              messageIds: payload.messageIds || [],
                              readerId: payload.readerId,
                              readAt: payload.readAt || new Date().toISOString()
                          });
                      }
                  } catch (e) {}
              })
              .on('broadcast', { event: 'delivered_receipt' }, ({ payload }) => {
                  try {
                      if (payload && payload.receiverId !== currentUserId) {
                          callback({
                              type: 'DELIVERED_RECEIPT',
                              messageId: payload.messageId,
                              deliveredAt: payload.deliveredAt || new Date().toISOString()
                          });
                      }
                  } catch (e) {}
              })
              .on('presence', { event: 'sync' }, () => {
                  try {
                      const state = channel.presenceState();
                      const onlineUserIds = Object.keys(state).filter(id => id && !id.startsWith('anon-'));
                      callback({ type: 'PRESENCE', onlineUserIds });
                  } catch (e) {}
              })
              .subscribe(async (status) => {
                  if (status === 'SUBSCRIBED' && currentUserId) {
                      try {
                          await channel.track({ user_id: currentUserId, online_at: new Date().toISOString() });
                      } catch (e) {}
                  }
              });

          return {
              unsubscribe: () => {
                  try {
                      supabase.removeChannel(channel);
                  } catch (e) {}
              },
              sendTyping: (isTyping: boolean) => {
                  if (!currentUserId) return;
                  try {
                      channel.send({
                          type: 'broadcast',
                          event: 'typing',
                          payload: { userId: currentUserId, isTyping }
                      });
                  } catch (e) {}
              },
              broadcastReadReceipt: (messageIds: string[], readAt: string) => {
                  if (!currentUserId || !messageIds.length) return;
                  try {
                      channel.send({
                          type: 'broadcast',
                          event: 'read_receipt',
                          payload: { readerId: currentUserId, messageIds, readAt }
                      });
                  } catch (e) {}
              },
              broadcastDeliveredReceipt: (messageId: string, deliveredAt: string) => {
                  if (!currentUserId || !messageId) return;
                  try {
                      channel.send({
                          type: 'broadcast',
                          event: 'delivered_receipt',
                          payload: { receiverId: currentUserId, messageId, deliveredAt }
                      });
                  } catch (e) {}
              }
          };
      } catch (e) {
          console.warn('Failed to subscribe to chat messages:', e);
          return noopHandle;
      }
  },

  subscribeToGlobalMessages: (callback: (payload: any) => void) => {
      if (_isMock || !isSupabaseConfigured) return { unsubscribe: () => {} };
      try {
          const channelName = `global-messages-${Math.random().toString(36).substring(2, 9)}`;
          const channel = supabase.channel(channelName)
              .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
                  try {
                      callback({ ...payload.new, _eventType: 'INSERT', _table: 'messages' });
                  } catch (err) {
                      console.warn('Error in global message INSERT callback:', err);
                  }
              })
              .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (payload) => {
                  try {
                      callback({ ...payload.new, _eventType: 'UPDATE', _table: 'messages' });
                  } catch (err) {
                      console.warn('Error in global message UPDATE callback:', err);
                  }
              })
              .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, (payload) => {
                  try {
                      callback({ ...(payload.old || {}), _eventType: 'DELETE', _table: 'messages' });
                  } catch (err) {
                      console.warn('Error in global message DELETE callback:', err);
                  }
              })
              .on('postgres_changes', { event: '*', schema: 'public', table: 'chats' }, (payload) => {
                  try {
                      callback({ ...(payload.new || payload.old || {}), _eventType: payload.eventType, _table: 'chats' });
                  } catch (err) {
                      console.warn('Error in global chat callback:', err);
                  }
              })
              .subscribe();

          return {
              unsubscribe: () => {
                  try {
                      supabase.removeChannel(channel);
                  } catch (e) {}
              }
          };
      } catch (e) {
          console.warn('Failed to subscribe to global messages:', e);
          return { unsubscribe: () => {} };
      }
  },

  addMessage: async (message: Message, chatId: string, peerPublicKey?: string): Promise<Message | null> => {
      await StorageService.init();
      await StorageService.ensureEncryptionInitialized();
      if (_isMock) { 
          const newMsg = { ...message, id: `mock_msg_${Date.now()}`, chatId, status: message.status || 'sent' }; 
          MOCK_MESSAGES.push(newMsg); 
          return newMsg; 
      }
      try {
          const user = await getAuthenticatedUser();
          if (!user) {
              console.error("User not authenticated in addMessage");
              return null;
          }
          const userId = user.id;
          
          let peerKey: string | null = peerPublicKey || null;
          if (!peerKey && _encryptionKeyColumnAvailable) {
              const { data: chat } = await supabase.from('chats').select('startup_id, investor_id').eq('id', chatId).maybeSingle();
              if (chat) {
                  const partnerId = chat.investor_id === userId ? chat.startup_id : chat.investor_id;
                  const { data: partner, error: partnerErr } = await supabase
                      .from('profiles')
                      .select('encryption_public_key')
                      .eq('id', partnerId)
                      .maybeSingle();
                  if (partnerErr && (partnerErr.code === '42703' || partnerErr.code === 'PGRST204' || String(partnerErr.message || '').includes('encryption_public_key'))) {
                      _encryptionKeyColumnAvailable = false;
                  } else {
                      peerKey = partner?.encryption_public_key || null;
                  }
              }
          }
          
          let encryptedContent = message.text;
          if (message.type === 'text' && message.text && peerKey) {
              const encrypted = await EncryptionService.encryptForPeer(message.text, peerKey);
              if (encrypted) {
                  encryptedContent = encrypted;
              }
          }

          const isValidUUID = (id?: string) => !!id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
          const messageId = isValidUUID(message.id) ? message.id : generateUUID();
          const payload: any = { 
              id: messageId, 
              chat_id: chatId, 
              sender_id: userId, 
              content: encryptedContent, 
              type: message.type || 'text', 
              file_name: message.fileName || null, 
              file_size: message.fileSize || null, 
              duration: message.duration || null,
              status: 'sent'
          };
          
          let { data, error } = await supabase.from('messages').insert(payload).select();
          
          // Dynamic retry loop if columns are missing from the schema cache (PGRST204 / 42703)
          let safePayload = { ...payload };
          let retryCount = 0;
          while (
              error &&
              (error.code === 'PGRST204' ||
                  error.code === '42703' ||
                  (error.message && error.message.includes('Could not find') && error.message.includes('column')))
          ) {
              const match =
                  error.message.match(/Could not find the '([^']+)' column/) ||
                  error.message.match(/column "([^"]+)" of relation/) ||
                  error.message.match(/column [a-z0-9_]+\.([a-z0-9_]+) does not exist/i);
              if (match && match[1] && safePayload[match[1]] !== undefined && retryCount < 5) {
                  const columnToRemove = match[1];
                  console.warn(`Dynamic retry: Removing missing column [${columnToRemove}] from payload.`);
                  delete safePayload[columnToRemove];
                  retryCount++;
                  const retry = await supabase.from('messages').insert(safePayload).select();
                  data = retry.data;
                  error = retry.error;
              } else {
                  break;
              }
          }

          if (error) {
              console.error("Supabase error in addMessage (insert):", error);
              throw error;
          }
          
          const insertedRow = (data && data.length > 0) ? data[0] : {
              ...payload,
              created_at: new Date().toISOString()
          };
          
          try {
              await supabase.from('chats').update({ updated_at: insertedRow.created_at || new Date().toISOString() }).eq('id', chatId);
          } catch (chatUpdateError) {
              console.warn("Could not update chat timestamp (not critical):", chatUpdateError);
          }

          // Send email notification only when the recipient appears offline.
          // Server (/api/send-email) also enforces this authoritatively.
          (async () => {
              try {
                  const ONLINE_THRESHOLD_MS = 5 * 60 * 1000; // Matches StatusIndicator online window
                  const { data: chat } = await supabase.from('chats').select('startup_id, investor_id').eq('id', chatId).maybeSingle();
                  if (chat) {
                      const recipientId = chat.startup_id === userId ? chat.investor_id : chat.startup_id;
                      if (recipientId && recipientId !== userId) {
                          const { data: recipientProfile } = await supabase
                              .from('profiles')
                              .select('last_seen')
                              .eq('id', recipientId)
                              .maybeSingle();
                          if (recipientProfile?.last_seen) {
                              const lastSeenMs = new Date(recipientProfile.last_seen).getTime();
                              if (Number.isFinite(lastSeenMs) && (Date.now() - lastSeenMs) < ONLINE_THRESHOLD_MS) {
                                  return; // Recipient is online; skip chat email notification
                              }
                          }
                          const preview = message.text?.startsWith('E2EE::') ? '' : (message.text || '');
                          await StorageService.sendNotificationEmail({
                              type: 'message',
                              recipientId,
                              data: { preview }
                          });
                      }
                  }
              } catch (err) {
                  console.warn("Non-blocking notification email error:", err);
              }
          })();

          return { 
              id: insertedRow.id || messageId, 
              senderId: insertedRow.sender_id || userId, 
              text: message.text, 
              type: insertedRow.type || 'text', 
              timestamp: insertedRow.created_at || new Date().toISOString(), 
              isMe: true, 
              reactions: insertedRow.reactions || [], 
              fileName: insertedRow.file_name, 
              fileSize: insertedRow.file_size, 
              duration: insertedRow.duration,
              status: insertedRow.status || 'sent',
              deliveredAt: insertedRow.delivered_at || null,
              readAt: insertedRow.read_at || null
          };
      } catch (e) { 
          console.error("Error adding message to DB:", e);
          return null; 
      }
  },

  deleteUnreadMessage: async (
      messageId: string
  ): Promise<{ ok: boolean; alreadyRead?: boolean; readAt?: string | null; error?: string }> => {
      await StorageService.init();
      const trimmedId = (messageId || '').trim();
      if (!trimmedId) {
          return { ok: false, error: 'Missing message identifier.' };
      }

      if (_isMock) {
          const idx = MOCK_MESSAGES.findIndex((m: any) => m.id === trimmedId);
          if (idx === -1) {
              return { ok: false, error: 'Message not found.' };
          }
          const target = MOCK_MESSAGES[idx];
          if (target.status === 'read' || Boolean(target.readAt)) {
              return {
                  ok: false,
                  alreadyRead: true,
                  readAt: target.readAt || null,
                  error: 'This message has already been read and cannot be deleted.'
              };
          }
          MOCK_MESSAGES.splice(idx, 1);
          return { ok: true };
      }

      try {
          const user = await getAuthenticatedUser();
          if (!user) {
              return { ok: false, error: 'Please sign in to delete messages.' };
          }

          const { data: sessionData } = await supabase.auth.getSession();
          const accessToken = sessionData?.session?.access_token;

          if (accessToken) {
              try {
                  const res = await fetch(`/api/messages/${encodeURIComponent(trimmedId)}`, {
                      method: 'DELETE',
                      headers: {
                          Authorization: `Bearer ${accessToken}`
                      }
                  });
                  const body = await res.json().catch(() => ({}));
                  if (res.ok && body?.success) {
                      return { ok: true };
                  }
                  if (res.status === 409 || body?.code === 'ALREADY_READ') {
                      return {
                          ok: false,
                          alreadyRead: true,
                          readAt: body?.readAt || null,
                          error: body?.error || 'This message has already been read and cannot be deleted.'
                      };
                  }
                  if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404 || res.status === 429) {
                      return {
                          ok: false,
                          error: body?.error || 'Unable to delete this message.'
                      };
                  }
              } catch (apiErr) {
                  console.warn('Backend message delete unavailable, falling back to Supabase:', apiErr);
              }
          }

          // Fallback 1: Atomic Supabase RPC
          const { data: rpcData, error: rpcErr } = await supabase.rpc('delete_unread_message', {
              p_message_id: trimmedId
          });
          if (!rpcErr && rpcData && typeof rpcData === 'object') {
              if ((rpcData as any).deleted) {
                  return { ok: true };
              }
              const reason = (rpcData as any).reason;
              if (reason === 'already_read') {
                  return {
                      ok: false,
                      alreadyRead: true,
                      readAt: (rpcData as any).read_at || null,
                      error: 'This message has already been read and cannot be deleted.'
                  };
              }
              if (reason === 'forbidden') {
                  return { ok: false, error: 'You can only delete your own messages.' };
              }
              if (reason === 'not_found') {
                  return { ok: false, error: 'Message not found.' };
              }
          }

          // Fallback 2: Direct RLS-protected conditional DELETE
          const { data: existing, error: fetchErr } = await supabase
              .from('messages')
              .select('id, sender_id, status, read_at')
              .eq('id', trimmedId)
              .maybeSingle();

          if (fetchErr) {
              return { ok: false, error: 'Failed to verify message read status.' };
          }
          if (!existing) {
              return { ok: false, error: 'Message not found.' };
          }
          if (existing.sender_id !== user.id) {
              return { ok: false, error: 'You can only delete your own messages.' };
          }
          if (existing.status === 'read' || Boolean(existing.read_at)) {
              return {
                  ok: false,
                  alreadyRead: true,
                  readAt: existing.read_at || null,
                  error: 'This message has already been read and cannot be deleted.'
              };
          }

          const { data: deletedRows, error: delErr } = await supabase
              .from('messages')
              .delete()
              .eq('id', trimmedId)
              .eq('sender_id', user.id)
              .is('read_at', null)
              .or('status.neq.read,status.is.null')
              .select('id');

          if (delErr) {
              return { ok: false, error: 'Could not delete this message right now.' };
          }
          if (!deletedRows || deletedRows.length === 0) {
              const { data: recheck } = await supabase
                  .from('messages')
                  .select('status, read_at')
                  .eq('id', trimmedId)
                  .maybeSingle();
              if (recheck && (recheck.status === 'read' || Boolean(recheck.read_at))) {
                  return {
                      ok: false,
                      alreadyRead: true,
                      readAt: recheck.read_at || null,
                      error: 'This message has already been read and cannot be deleted.'
                  };
              }
              return { ok: false, error: 'Delete permission is not enabled for this message yet.' };
          }

          return { ok: true };
      } catch (e: any) {
          console.error('Error deleting unread message:', e);
          return { ok: false, error: e?.message || 'Failed to delete message.' };
      }
  },

  markMessageAsDelivered: async (messageId: string): Promise<boolean> => {
      await StorageService.init();
      if (_isMock) return true;
      try {
          const user = await getAuthenticatedUser();
          if (!user) return false;
          const nowIso = new Date().toISOString();

          const { error: rpcErr } = await supabase.rpc('mark_message_delivered', { p_message_id: messageId });
          if (!rpcErr) return true;

          // Fallback direct update
          let { error } = await supabase
              .from('messages')
              .update({ status: 'delivered', delivered_at: nowIso })
              .eq('id', messageId)
              .neq('sender_id', user.id)
              .eq('status', 'sent');

          if (error && error.message?.includes('delivered_at')) {
              const retry = await supabase
                  .from('messages')
                  .update({ status: 'delivered' })
                  .eq('id', messageId)
                  .neq('sender_id', user.id)
                  .eq('status', 'sent');
              error = retry.error;
          }
          return !error;
      } catch (e) { return false; }
  },

  markMessageAsRead: async (messageId: string, chatId?: string): Promise<string | null> => {
      await StorageService.init();
      const nowIso = new Date().toISOString();
      if (_isMock) return nowIso;
      try {
          const user = await getAuthenticatedUser();
          if (!user) return null;

          let { error } = await supabase
              .from('messages')
              .update({ status: 'read', read_at: nowIso })
              .eq('id', messageId)
              .neq('sender_id', user.id)
              .neq('status', 'read');

          if (error && error.message?.includes('read_at')) {
              const retry = await supabase
                  .from('messages')
                  .update({ status: 'read' })
                  .eq('id', messageId)
                  .neq('sender_id', user.id)
                  .neq('status', 'read');
              error = retry.error;
          }

          if (chatId) {
              try {
                  await supabase.from('message_read_receipts').upsert(
                      { message_id: messageId, chat_id: chatId, reader_id: user.id, read_at: nowIso },
                      { onConflict: 'message_id,reader_id' }
                  );
              } catch (e) {}
          }
          return !error ? nowIso : null;
      } catch (e) { return null; }
  },

  markAllMessagesAsRead: async (chatId: string): Promise<{ messageIds: string[]; readAt: string } | null> => {
      await StorageService.init();
      const nowIso = new Date().toISOString();
      if (_isMock) return { messageIds: [], readAt: nowIso };
      try {
          const user = await getAuthenticatedUser();
          if (!user) return null;

          // 1. Prefer atomic database RPC (updates messages + inserts message_read_receipts)
          const { data: rpcData, error: rpcError } = await supabase.rpc('mark_chat_messages_read', { p_chat_id: chatId });
          if (!rpcError && Array.isArray(rpcData)) {
              const updatedIds = rpcData.map((r: any) => r.message_id).filter(Boolean);
              const readAt = rpcData[0]?.read_at || nowIso;
              return { messageIds: updatedIds, readAt };
          }

          // 2. Fallback to direct table updates if RPC isn't installed yet
          const { data: unreadRows } = await supabase
              .from('messages')
              .select('id')
              .eq('chat_id', chatId)
              .neq('sender_id', user.id)
              .neq('status', 'read');

          const unreadIds = (unreadRows || []).map((r: any) => r.id).filter(Boolean);
          if (unreadIds.length === 0) return { messageIds: [], readAt: nowIso };

          let { error } = await supabase
              .from('messages')
              .update({ status: 'read', read_at: nowIso })
              .in('id', unreadIds);

          if (error && error.message?.includes('read_at')) {
              const retry = await supabase
                  .from('messages')
                  .update({ status: 'read' })
                  .in('id', unreadIds);
              error = retry.error;
          }

          try {
              const receiptRows = unreadIds.map((messageId: string) => ({
                  message_id: messageId,
                  chat_id: chatId,
                  reader_id: user.id,
                  read_at: nowIso
              }));
              await supabase.from('message_read_receipts').upsert(receiptRows, { onConflict: 'message_id,reader_id' });
          } catch (e) {}

          return !error ? { messageIds: unreadIds, readAt: nowIso } : null;
      } catch (e) { return null; }
  },

  submitPostReport: async (target: any, reason: string): Promise<boolean> => {
      const postId = typeof target === 'string' ? target : target?.id;
      const authorId = typeof target === 'object' ? (target?.authorId || target?.user_id || target?.userId) : null;
      const content = typeof target === 'object' ? target?.content : null;
      const videoUrl = typeof target === 'object' ? target?.videoUrl : null;

      await StorageService.init();
      if (_isMock) return true;
      try {
          const user = await getAuthenticatedUser();
          if (!user) {
              console.warn("No authenticated user found for report submission");
              return false;
          }

          const isValidUUID = (id: string) => {
              if (!id || typeof id !== 'string') return false;
              return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
          };
          
          const payload: any = {
              reporter_id: user.id,
              reason: videoUrl ? `${reason} [VIDEO:${videoUrl}]` : reason,
              target_type: 'post',
              target_id: isValidUUID(postId) ? postId : null,
              target_content: content || (videoUrl ? '[Video Post]' : null)
          };
          
          if (authorId && isValidUUID(authorId)) {
              payload.reported_profile_id = authorId;
          } else if (postId && isValidUUID(postId)) {
              payload.reported_profile_id = postId;
          } else {
              payload.reported_profile_id = user.id; // Emergency fallback
          }

          console.log("Submitting report payload (Simplified):", payload);
          const { error } = await supabase.from('reports').insert(payload);
          
          if (error) {
              console.error("Supabase error submitting report:", JSON.stringify(error, null, 2));
              // Final fallback
              if (error.code === '23502') {
                  const minimalPayload = {
                      reporter_id: user.id,
                      reason: payload.reason,
                      reported_profile_id: payload.reported_profile_id
                  };
                  const { error: retryError } = await supabase.from('reports').insert(minimalPayload);
                  return !retryError;
              }
              return false;
          }
          
          return true;
      } catch (e) {
          console.error("Error submitting post report:", e);
          return false;
      }
  },

  submitReport: async (target: any, reason: string): Promise<boolean> => {
      let startupId = typeof target === 'string' ? target : target?.id;
      if (startupId && typeof startupId === 'string') startupId = startupId.split('-pitch')[0];
      
      const authorId = typeof target === 'object' ? (target?.userId || target?.user_id || target?.authorId) : null;
      const startupName = typeof target === 'object' ? target?.name : null;
      const startupOneLiner = typeof target === 'object' ? target?.oneLiner : null;
      const videoUrl = typeof target === 'object' ? target?.videoUrl : null;

      await StorageService.init();
      if (_isMock) return true;
      try {
          const user = await getAuthenticatedUser();
          if (!user) {
              console.warn("No authenticated user found for report submission");
              return false;
          }

          const isValidUUID = (id: string) => {
              if (!id || typeof id !== 'string') return false;
              return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
          };

          const payload: any = {
              reporter_id: user.id,
              reason: videoUrl ? `${reason} [VIDEO:${videoUrl}]` : reason,
              target_type: 'startup',
              target_id: isValidUUID(startupId) ? startupId : null,
              target_content: startupName ? `${startupName}: ${startupOneLiner || ''}` : null
          };
          
          if (authorId && isValidUUID(authorId)) {
              payload.reported_profile_id = authorId;
          } else if (startupId && isValidUUID(startupId)) {
              payload.reported_profile_id = startupId;
          } else {
              payload.reported_profile_id = user.id; // Emergency fallback
          }

          console.log("Submitting startup report payload (Simplified):", payload);
          const { error } = await supabase.from('reports').insert(payload);
          
          if (error) {
              console.error("Supabase error submitting startup report:", JSON.stringify(error, null, 2));
              // Final fallback
              if (error.code === '23502') {
                  const minimalPayload = {
                      reporter_id: user.id,
                      reason: payload.reason,
                      reported_profile_id: payload.reported_profile_id
                  };
                  const { error: retryError } = await supabase.from('reports').insert(minimalPayload);
                  return !retryError;
              }
              return false;
          }
          
          return true;
      } catch (e) {
          console.error("Error submitting report:", e);
          return false;
      }
  },

  getBlockedUsers: (userId?: string | null): BlockedUserEntry[] => {
      try {
          const scope = (userId || _cachedUser?.id || 'default').trim();
          const raw = localStorage.getItem(`connectup_blocked_users_${scope}`);
          if (!raw) return [];
          const parsed = JSON.parse(raw);
          if (!Array.isArray(parsed)) return [];
          return parsed.filter((item: any) => item && typeof item.id === 'string' && typeof item.name === 'string');
      } catch {
          return [];
      }
  },

  isUserBlocked: (targetUserId?: string | null, currentUserId?: string | null): boolean => {
      if (!targetUserId) return false;
      const list = StorageService.getBlockedUsers(currentUserId);
      return list.some((entry) => entry.id === targetUserId);
  },

  blockUser: async (target: { id: string; name: string; reason?: string }, currentUserId?: string | null): Promise<BlockedUserEntry[]> => {
      const uid = currentUserId || (await StorageService.getCurrentUserId()) || 'default';
      const existing = StorageService.getBlockedUsers(uid);
      if (existing.some((item) => item.id === target.id)) {
          return existing;
      }
      const next: BlockedUserEntry[] = [
          {
              id: target.id,
              name: target.name || 'Blocked Member',
              reason: target.reason,
              blockedAt: new Date().toISOString(),
          },
          ...existing,
      ];
      try {
          localStorage.setItem(`connectup_blocked_users_${uid}`, JSON.stringify(next));
      } catch {}
      return next;
  },

  unblockUser: async (targetId: string, currentUserId?: string | null): Promise<BlockedUserEntry[]> => {
      const uid = currentUserId || (await StorageService.getCurrentUserId()) || 'default';
      const existing = StorageService.getBlockedUsers(uid);
      const next = existing.filter((item) => item.id !== targetId);
      try {
          localStorage.setItem(`connectup_blocked_users_${uid}`, JSON.stringify(next));
      } catch {}
      return next;
  },

  submitScamReport: async (params: {
      category: ScamReportCategory;
      targetType?: 'user' | 'chat' | 'startup' | 'post';
      targetUserId?: string | null;
      targetId?: string | null;
      targetLabel?: string;
      details: string;
      evidenceSnippet?: string;
      alsoBlock?: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
      await StorageService.init();
      const user = await getAuthenticatedUser();

      if (params.alsoBlock && params.targetUserId) {
          await StorageService.blockUser(
              {
                  id: params.targetUserId,
                  name: params.targetLabel || 'Reported Account',
                  reason: params.category,
              },
              user?.id
          );
      }

      if (_isMock) {
          return { ok: true };
      }

      try {
          const session = (await supabase.auth.getSession()).data.session;
          if (session?.access_token) {
              const res = await fetch('/api/safety/report-scam', {
                  method: 'POST',
                  headers: {
                      'Content-Type': 'application/json',
                      'Authorization': `Bearer ${session.access_token}`,
                  },
                  body: JSON.stringify({
                      category: params.category,
                      targetType: params.targetType || 'user',
                      targetUserId: params.targetUserId || null,
                      targetId: params.targetId || null,
                      targetLabel: params.targetLabel || '',
                      details: params.details,
                      evidenceSnippet: params.evidenceSnippet || '',
                  }),
              });
              if (res.ok) {
                  return { ok: true };
              }
              const errJson = await res.json().catch(() => ({}));
              if (res.status >= 400 && res.status < 500 && res.status !== 404) {
                  return { ok: false, error: errJson?.error || 'Could not submit scam report.' };
              }
          }

          if (user?.id) {
              const cleanUuid = (val?: string | null) =>
                  typeof val === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim())
                      ? val.trim()
                      : null;
              const targetSummary = [
                  params.targetLabel ? `Target: ${params.targetLabel}` : '',
                  `Details: ${params.details.trim()}`,
                  params.evidenceSnippet ? `Evidence: ${params.evidenceSnippet.trim()}` : '',
              ]
                  .filter(Boolean)
                  .join(' | ')
                  .slice(0, 1800);

              const targetUserUuid = cleanUuid(params.targetUserId);
              const targetEntityUuid = cleanUuid(params.targetId) || targetUserUuid;

              const payload: Record<string, any> = {
                  reporter_id: user.id,
                  reported_profile_id: targetUserUuid,
                  target_type: params.targetType || 'user',
                  target_id: targetEntityUuid,
                  target_content: targetSummary,
                  reason: `scam:${params.category}`,
                  severity: 'high',
                  status: 'pending',
              };

              const optionalCols = ['severity', 'status', 'target_type', 'target_id', 'target_content'];
              let triedNullFk = false;
              let triedSelfReporter = false;
              let lastError: any = null;

              for (let attempt = 0; attempt < 8; attempt++) {
                  const { error } = await supabase.from('reports').insert(payload);
                  if (!error) return { ok: true };

                  lastError = error;
                  const code = String(error.code || '');
                  const msg = String(error.message || '');

                  if (code === 'PGRST204' || code === '42703' || /column .* does not exist|schema cache/i.test(msg)) {
                      const nextOptional = optionalCols.find((col) => col in payload);
                      if (nextOptional) {
                          delete payload[nextOptional];
                          if (nextOptional === 'target_content' && targetSummary) {
                              payload.reason = `scam:${params.category} | ${targetSummary}`.slice(0, 1800);
                          }
                          continue;
                      }
                  }

                  if (code === '23502' && !payload.reported_profile_id) {
                      payload.reported_profile_id = triedNullFk ? user.id : (targetUserUuid || targetEntityUuid || user.id);
                      triedSelfReporter = payload.reported_profile_id === user.id;
                      continue;
                  }

                  if (code === '23503') {
                      if ('target_id' in payload && payload.target_id !== null) {
                          payload.target_id = null;
                      }
                      if (!triedNullFk && payload.reported_profile_id !== null) {
                          payload.reported_profile_id = null;
                          triedNullFk = true;
                          continue;
                      }
                      if (!triedSelfReporter && payload.reported_profile_id !== user.id) {
                          payload.reported_profile_id = user.id;
                          triedSelfReporter = true;
                          continue;
                      }
                  }

                  break;
              }

              return {
                  ok: false,
                  error: lastError?.message || 'Could not record safety report right now. Please try again.',
              };
          }

          return { ok: false, error: 'Please sign in to submit a safety report.' };
      } catch (e: any) {
          console.error('Error submitting scam report:', e);
          return { ok: false, error: e?.message || 'Unable to send safety report.' };
      }
  },

  getAdminSignupDisabled: (): boolean => {
      try {
          return localStorage.getItem('connectup_admin_signup_disabled') === 'true';
      } catch {
          return false;
      }
  },

  setAdminSignupDisabled: (disabled: boolean): void => {
      try {
          localStorage.setItem('connectup_admin_signup_disabled', disabled ? 'true' : 'false');
      } catch (e) {
          console.error("Error setting admin signup lock:", e);
      }
  },

  // ==========================================
  // BLOG MANAGEMENT (ADMIN EXCLUSIVE)
  // ==========================================

  getBlogPosts: async (): Promise<BlogPost[]> => {
      try {
          if (isSupabaseConfigured && !_isMock) {
              const { data, error } = await supabase
                  .from('blogs')
                  .select('*')
                  .order('created_at', { ascending: false });

              if (!error && Array.isArray(data) && data.length > 0) {
                  const mapped: BlogPost[] = data.map((row: any) => ({
                      id: row.id,
                      company: row.company || 'CONNECTUP',
                      title: row.title || '',
                      excerpt: row.excerpt || '',
                      content: row.content || '',
                      category: row.category || 'Ecosystem & Market',
                      badge: row.badge || 'DISPATCH',
                      author: row.author || 'Editorial Team',
                      authorRole: row.author_role || row.authorRole || 'Contributor',
                      authorAvatar: row.author_avatar || row.authorAvatar,
                      date: row.date || new Date(row.created_at || Date.now()).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
                      readTime: row.read_time || row.readTime || '5 min read',
                      image: row.image || 'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=1200&q=80',
                      featured: !!row.featured,
                      published: row.published !== false,
                      takeaways: Array.isArray(row.takeaways) ? row.takeaways : [],
                      views: row.views || `${((row.views_count || 120) / 100).toFixed(1)}k`,
                      views_count: row.views_count || 120,
                      slug: row.slug,
                      created_at: row.created_at,
                      updated_at: row.updated_at
                  }));
                  try {
                      localStorage.setItem('connectup_blogs_list', JSON.stringify(mapped));
                  } catch {}
                  return mapped;
              }
          }
      } catch (err) {
          console.warn('StorageService.getBlogPosts error (falling back to local cache):', err);
      }

      // Local storage fallback
      try {
          const cached = localStorage.getItem('connectup_blogs_list');
          if (cached) {
              const parsed = JSON.parse(cached);
              if (Array.isArray(parsed) && parsed.length > 0) {
                  return parsed;
              }
          }
      } catch {}

      return [];
  },

  createBlogPost: async (postData: Partial<BlogPost>): Promise<BlogPost> => {
      const now = new Date();
      const formattedDate = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const newId = generateUUID();
      
      const newPost: BlogPost = {
          id: newId,
          company: postData.company?.trim() || 'CONNECTUP',
          title: postData.title?.trim() || 'Untitled Dispatch',
          excerpt: postData.excerpt?.trim() || '',
          content: postData.content?.trim() || '',
          category: postData.category?.trim() || 'Ecosystem & Market',
          badge: postData.badge?.trim() || 'DISPATCH',
          author: postData.author?.trim() || 'Editorial Team',
          authorRole: postData.authorRole?.trim() || 'Platform Contributor',
          authorAvatar: postData.authorAvatar,
          date: postData.date?.trim() || formattedDate,
          readTime: postData.readTime?.trim() || '4 min read',
          image: postData.image?.trim() || 'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=1200&q=80',
          featured: !!postData.featured,
          published: postData.published !== false,
          takeaways: postData.takeaways || [],
          views: postData.views || '1.1k',
          views_count: postData.views_count || 110,
          slug: postData.slug || (postData.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
          created_at: now.toISOString(),
          updated_at: now.toISOString()
      };

      // Try database insert
      if (isSupabaseConfigured && !_isMock) {
          try {
              const payload = {
                  id: newPost.id,
                  title: newPost.title,
                  slug: newPost.slug,
                  company: newPost.company,
                  excerpt: newPost.excerpt,
                  content: newPost.content,
                  category: newPost.category,
                  badge: newPost.badge,
                  author: newPost.author,
                  author_role: newPost.authorRole,
                  author_avatar: newPost.authorAvatar,
                  date: newPost.date,
                  read_time: newPost.readTime,
                  image: newPost.image,
                  featured: newPost.featured,
                  published: newPost.published,
                  views: newPost.views,
                  views_count: newPost.views_count,
                  takeaways: newPost.takeaways,
                  created_at: newPost.created_at,
                  updated_at: newPost.updated_at
              };
              const { error } = await supabase.from('blogs').insert(payload);
              if (error) {
                  console.warn('Supabase blogs insert failed (saved locally):', error.message);
              }
          } catch (e) {
              console.warn('Error inserting into supabase blogs:', e);
          }
      }

      // Update local storage
      try {
          const current = await StorageService.getBlogPosts();
          const updated = [newPost, ...current.filter(p => String(p.id) !== String(newPost.id))];
          localStorage.setItem('connectup_blogs_list', JSON.stringify(updated));
      } catch {}

      if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('connectup_blogs_updated', { detail: { id: newPost.id, action: 'create' } }));
      }

      return newPost;
  },

  updateBlogPost: async (id: string | number, updates: Partial<BlogPost>): Promise<BlogPost | null> => {
      const nowIso = new Date().toISOString();
      let updatedPost: BlogPost | null = null;

      try {
          const current = await StorageService.getBlogPosts();
          const existing = current.find(p => String(p.id) === String(id));
          if (existing) {
              updatedPost = {
                  ...existing,
                  ...updates,
                  updated_at: nowIso
              };
              const newPosts = current.map(p => String(p.id) === String(id) ? (updatedPost as BlogPost) : p);
              localStorage.setItem('connectup_blogs_list', JSON.stringify(newPosts));
          }
      } catch {}

      // Try database update
      if (isSupabaseConfigured && !_isMock) {
          try {
              const payload: any = {
                  updated_at: nowIso
              };
              if (updates.title !== undefined) payload.title = updates.title;
              if (updates.company !== undefined) payload.company = updates.company;
              if (updates.excerpt !== undefined) payload.excerpt = updates.excerpt;
              if (updates.content !== undefined) payload.content = updates.content;
              if (updates.category !== undefined) payload.category = updates.category;
              if (updates.badge !== undefined) payload.badge = updates.badge;
              if (updates.author !== undefined) payload.author = updates.author;
              if (updates.authorRole !== undefined) payload.author_role = updates.authorRole;
              if (updates.authorAvatar !== undefined) payload.author_avatar = updates.authorAvatar;
              if (updates.date !== undefined) payload.date = updates.date;
              if (updates.readTime !== undefined) payload.read_time = updates.readTime;
              if (updates.image !== undefined) payload.image = updates.image;
              if (updates.featured !== undefined) payload.featured = updates.featured;
              if (updates.published !== undefined) payload.published = updates.published;
              if (updates.takeaways !== undefined) payload.takeaways = updates.takeaways;
              if (updates.views !== undefined) payload.views = updates.views;
              if (updates.slug !== undefined) payload.slug = updates.slug;

              const { error } = await supabase.from('blogs').update(payload).eq('id', id);
              if (error) {
                  console.warn('Supabase blogs update failed:', error.message);
              }
          } catch (e) {
              console.warn('Error updating supabase blogs:', e);
          }
      }

      if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('connectup_blogs_updated', { detail: { id, action: 'update' } }));
      }

      return updatedPost;
  },

  deleteBlogPost: async (id: string | number): Promise<boolean> => {
      // Local storage removal
      try {
          const current = await StorageService.getBlogPosts();
          const filtered = current.filter(p => String(p.id) !== String(id));
          localStorage.setItem('connectup_blogs_list', JSON.stringify(filtered));
      } catch {}

      // Database delete
      if (isSupabaseConfigured && !_isMock) {
          try {
              const { error } = await supabase.from('blogs').delete().eq('id', id);
              if (error) {
                  console.warn('Supabase blogs delete failed:', error.message);
              }
          } catch (e) {
              console.warn('Error deleting from supabase blogs:', e);
          }
      }

      if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('connectup_blogs_updated', { detail: { id, action: 'delete' } }));
      }

      return true;
  },

  togglePublishBlogPost: async (id: string | number, published: boolean): Promise<boolean> => {
      return (await StorageService.updateBlogPost(id, { published })) !== null;
  }
};