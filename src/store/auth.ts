import { create } from 'zustand';
import type { PublicPlaylistSummary, UserPlaylist, UserProfile } from '../types';
import { isCloudEnabled, sanitizeUrl, supabase } from '../lib/supabase';
import {
  extractLibraryData,
  registerLibrarySyncHook,
  switchLibraryNamespace,
  useLibrary,
  type LibraryData,
} from './library';
import { switchImportsNamespace } from './imports';
import { restore } from './player';
import { uid } from '../lib/util';

export const ADMIN_EMAIL = 'pteyra@gmail.com';
export const CREATOR_USERNAME = 'yaboipolygon';

export function defaultCreatorProfile(): UserProfile {
  return {
    id: 'creator-yaboipolygon',
    username: CREATOR_USERNAME,
    displayName: 'YaBoiPolygon',
    email: ADMIN_EMAIL,
    role: 'admin',
    bio: 'Creator of IBfy — IB HL audio revision playlists, structured question banks, and past papers.',
    contact: ADMIN_EMAIL,
    links: [
      { label: 'GitHub', url: 'https://github.com/LopDaBop/IBfy' },
      { label: 'Email', url: `mailto:${ADMIN_EMAIL}` },
    ],
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  };
}

interface LocalCredential {
  id: string;
  email: string;
  username: string;
  salt: string;
  hash: string;
  role: 'admin' | 'user';
}

const ACCOUNTS_KEY = 'ibfy-local-accounts-v1';
const PROFILES_KEY = 'ibfy-profiles-v1';
const PUBLIC_PL_KEY = 'ibfy-public-playlists-v1';
const SESSION_KEY = 'ibfy-session-v1';
const GUEST_KEY = 'ibfy-guest-mode';

function readGuestMode(): boolean {
  try {
    return sessionStorage.getItem(GUEST_KEY) === '1';
  } catch {
    return false;
  }
}

function writeGuestMode(on: boolean) {
  try {
    if (on) sessionStorage.setItem(GUEST_KEY, '1');
    else sessionStorage.removeItem(GUEST_KEY);
  } catch {
    /* ignore */
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, val: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    /* ignore quota errors */
  }
}

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return arr;
}

async function hashPassword(password: string, saltHex?: string): Promise<{ salt: string; hash: string }> {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' }, key, 256);
  return { salt: toHex(salt), hash: toHex(bits) };
}

function constantTimeEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function loadInitialProfiles(): Record<string, UserProfile> {
  const stored = readJson<Record<string, UserProfile>>(PROFILES_KEY, {});
  if (!stored[CREATOR_USERNAME]) stored[CREATOR_USERNAME] = defaultCreatorProfile();
  return stored;
}

function loadInitialPublicPlaylists(): Record<string, PublicPlaylistSummary> {
  return readJson<Record<string, PublicPlaylistSummary>>(PUBLIC_PL_KEY, {});
}

export interface AuthState {
  ready: boolean;
  cloud: boolean;
  guestMode: boolean;
  user: UserProfile | null;
  profiles: Record<string, UserProfile>; // keyed by lowercase username
  publicPlaylists: Record<string, PublicPlaylistSummary>; // keyed by playlist id
  init: () => Promise<void>;
  enterGuestMode: () => void;
  leaveGuestMode: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (opts: { email: string; username: string; displayName: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (targetUsername: string, patch: Partial<Pick<UserProfile, 'displayName' | 'bio' | 'contact' | 'avatarUrl' | 'bannerUrl' | 'links'>>) => Promise<void>;
  syncPlaylists: (playlists: UserPlaylist[]) => void;
  refreshDirectory: () => Promise<void>;
}

let cloudSaveTimer: number | undefined;

function mapRowProfile(row: Record<string, any>): UserProfile {
  return {
    id: String(row.id),
    username: String(row.username).toLowerCase(),
    displayName: String(row.display_name ?? row.username),
    role: row.role === 'admin' ? 'admin' : 'user',
    bio: String(row.bio ?? ''),
    contact: row.contact ? String(row.contact) : undefined,
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    bannerUrl: row.banner_url ? String(row.banner_url) : undefined,
    links: Array.isArray(row.links) ? row.links : [],
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
  };
}

function mapRowPlaylist(row: Record<string, any>): PublicPlaylistSummary {
  return {
    id: String(row.id),
    ownerId: String(row.user_id),
    ownerUsername: String(row.owner_username).toLowerCase(),
    ownerDisplayName: String(row.owner_display_name ?? row.owner_username),
    name: String(row.name),
    description: row.description ? String(row.description) : undefined,
    trackIds: Array.isArray(row.track_ids) ? row.track_ids : [],
    color: String(row.color ?? '#ff8a1f'),
    coverUrl: row.cover_url ? String(row.cover_url) : undefined,
    isPublic: !!row.is_public,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
  };
}

export const useAuth = create<AuthState>()((set, get) => ({
  ready: false,
  cloud: isCloudEnabled,
  guestMode: readGuestMode(),
  user: null,
  profiles: loadInitialProfiles(),
  publicPlaylists: loadInitialPublicPlaylists(),

  enterGuestMode: () => {
    writeGuestMode(true);
    set({ guestMode: true });
  },

  leaveGuestMode: () => {
    writeGuestMode(false);
    set({ guestMode: false });
  },

  refreshDirectory: async () => {
    if (!supabase) return;
    const [{ data: profs }, { data: pls }] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('playlists').select('*').eq('is_public', true),
    ]);
    const profiles: Record<string, UserProfile> = { [CREATOR_USERNAME]: defaultCreatorProfile() };
    for (const r of profs ?? []) {
      const p = mapRowProfile(r);
      profiles[p.username] = p;
    }
    const publicPlaylists: Record<string, PublicPlaylistSummary> = {};
    for (const r of pls ?? []) {
      const pl = mapRowPlaylist(r);
      publicPlaylists[pl.id] = pl;
    }
    set({ profiles, publicPlaylists });
  },

  init: async () => {
    registerLibrarySyncHook((ns, data) => {
      const u = get().user;
      if (u && ns === `u_${u.id}`) {
        get().syncPlaylists(data.userPlaylists);
        if (supabase) {
          if (cloudSaveTimer) window.clearTimeout(cloudSaveTimer);
          cloudSaveTimer = window.setTimeout(async () => {
            await supabase!.from('user_state').upsert({ user_id: u.id, library: data, updated_at: new Date().toISOString() });
          }, 900);
        }
      }
    });

    if (supabase) {
      await get().refreshDirectory();
      const { data } = await supabase.auth.getSession();
      const sessionUser = data.session?.user;
      if (sessionUser) {
        await hydrateCloudUser(sessionUser.id, sessionUser.email ?? undefined);
      } else {
        switchLibraryNamespace('guest');
        await switchImportsNamespace('guest');
      }
      set({ ready: true });
      supabase.auth.onAuthStateChange(async (_evt, sess) => {
        if (sess?.user) {
          await hydrateCloudUser(sess.user.id, sess.user.email ?? undefined);
        } else {
          set({ user: null });
          switchLibraryNamespace('guest');
          await switchImportsNamespace('guest');
          restore();
        }
      });
      return;
    }

    // Local multi-account fallback
    const sessId = readJson<string | null>(SESSION_KEY, null);
    const profiles = loadInitialProfiles();
    let user: UserProfile | null = null;
    if (sessId) {
      user = Object.values(profiles).find((p) => p.id === sessId) ?? null;
    }
    if (user) {
      switchLibraryNamespace(`u_${user.id}`);
      await switchImportsNamespace(`u_${user.id}`);
    } else {
      switchLibraryNamespace('guest');
      await switchImportsNamespace('guest');
    }
    set({ ready: true, user, profiles, publicPlaylists: loadInitialPublicPlaylists() });
  },

  login: async (emailRaw, password) => {
    const email = emailRaw.trim().toLowerCase();
    if (!email || !password) throw new Error('Enter your email and password');
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      writeGuestMode(false);
      set({ guestMode: false });
      if (data.user) await hydrateCloudUser(data.user.id, data.user.email ?? undefined);
      return;
    }

    const accounts = readJson<Record<string, LocalCredential>>(ACCOUNTS_KEY, {});
    const cred = accounts[email];
    if (!cred) throw new Error('No account found for that email. Create one first!');
    const { hash } = await hashPassword(password, cred.salt);
    if (!constantTimeEq(hash, cred.hash)) throw new Error('Incorrect password');

    const profiles = loadInitialProfiles();
    const prof = profiles[cred.username];
    if (!prof) throw new Error('Profile missing for this account');
    writeJson(SESSION_KEY, prof.id);
    writeGuestMode(false);
    switchLibraryNamespace(`u_${prof.id}`);
    await switchImportsNamespace(`u_${prof.id}`);
    set({ user: prof, profiles, guestMode: false });
    restore();
  },

  register: async ({ email: emailRaw, username: userRaw, displayName: displayRaw, password }) => {
    const email = emailRaw.trim().toLowerCase();
    const isAdminEmail = email === ADMIN_EMAIL;
    let username = userRaw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (isAdminEmail) username = CREATOR_USERNAME;
    if (!email || !email.includes('@')) throw new Error('Please enter a valid email address');
    if (!/^[a-z0-9_-]{3,24}$/.test(username)) throw new Error('Username must be 3–24 characters (letters, numbers, _ or -)');
    if (username === CREATOR_USERNAME && !isAdminEmail) throw new Error('The YaBoiPolygon username is reserved for the site creator');
    if (password.length < 8) throw new Error('Password must be at least 8 characters');
    const displayName = (displayRaw.trim() || (isAdminEmail ? 'YaBoiPolygon' : username)).slice(0, 40);

    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { username, display_name: displayName } },
      });
      if (error) throw new Error(error.message);
      if (!data.session) {
        throw new Error('Account created! Check your email to confirm your address, then sign in.');
      }
      writeGuestMode(false);
      set({ guestMode: false });
      if (data.user) await hydrateCloudUser(data.user.id, data.user.email ?? undefined);
      return;
    }

    const accounts = readJson<Record<string, LocalCredential>>(ACCOUNTS_KEY, {});
    if (accounts[email]) throw new Error('An account with that email already exists');
    const profiles = loadInitialProfiles();
    if (!isAdminEmail && profiles[username]) throw new Error('That username is already taken');

    const existingCreator = isAdminEmail ? profiles[CREATOR_USERNAME] ?? defaultCreatorProfile() : null;
    const id = existingCreator ? existingCreator.id : uid('usr');
    const { salt, hash } = await hashPassword(password);
    const role: 'admin' | 'user' = isAdminEmail ? 'admin' : 'user';
    accounts[email] = { id, email, username, salt, hash, role };
    writeJson(ACCOUNTS_KEY, accounts);

    const profile: UserProfile = existingCreator
      ? { ...existingCreator, displayName: displayRaw.trim() || existingCreator.displayName, email, role: 'admin', updatedAt: Date.now() }
      : {
          id,
          username,
          displayName,
          email,
          role,
          bio: '',
          links: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
    profiles[username] = profile;
    writeJson(PROFILES_KEY, profiles);
    writeJson(SESSION_KEY, profile.id);
    writeGuestMode(false);
    switchLibraryNamespace(`u_${profile.id}`);
    await switchImportsNamespace(`u_${profile.id}`);
    set({ user: profile, profiles, guestMode: false });
    restore();
  },

  logout: async () => {
    if (supabase) await supabase.auth.signOut();
    writeJson(SESSION_KEY, null);
    writeGuestMode(false);
    set({ user: null, guestMode: false });
    switchLibraryNamespace('guest');
    await switchImportsNamespace('guest');
    restore();
  },

  updateProfile: async (targetUsername, patch) => {
    const me = get().user;
    const key = targetUsername.toLowerCase();
    if (!me) throw new Error('Sign in to edit a profile');
    const isSelf = me.username === key;
    const isAdmin = me.role === 'admin';
    if (!isSelf && !(isAdmin && key === CREATOR_USERNAME)) {
      throw new Error('You can only edit your own profile');
    }
    const profiles = { ...get().profiles };
    const prev = profiles[key];
    if (!prev) throw new Error('Profile not found');

    const cleanLinks = patch.links
      ? patch.links
          .map((l) => ({ label: l.label.trim().slice(0, 32), url: sanitizeUrl(l.url) ?? '' }))
          .filter((l) => l.label && l.url)
          .slice(0, 8)
      : prev.links;

    const updated: UserProfile = {
      ...prev,
      displayName: patch.displayName !== undefined ? patch.displayName.trim().slice(0, 40) || prev.displayName : prev.displayName,
      bio: patch.bio !== undefined ? patch.bio.trim().slice(0, 400) : prev.bio,
      contact: patch.contact !== undefined ? patch.contact.trim().slice(0, 120) : prev.contact,
      avatarUrl: patch.avatarUrl !== undefined ? sanitizeUrl(patch.avatarUrl, true) : prev.avatarUrl,
      bannerUrl: patch.bannerUrl !== undefined ? sanitizeUrl(patch.bannerUrl, true) : prev.bannerUrl,
      links: cleanLinks,
      updatedAt: Date.now(),
    };

    if (supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({
          display_name: updated.displayName,
          bio: updated.bio,
          contact: updated.contact ?? '',
          avatar_url: updated.avatarUrl ?? null,
          banner_url: updated.bannerUrl ?? null,
          links: updated.links,
          updated_at: new Date().toISOString(),
        })
        .eq('id', updated.id);
      if (error) throw new Error(error.message);
    }

    profiles[key] = updated;
    if (!supabase) writeJson(PROFILES_KEY, profiles);
    set({
      profiles,
      user: me.username === key ? updated : me,
    });
  },

  syncPlaylists: (playlists) => {
    const me = get().user;
    if (!me) return;
    const next = { ...get().publicPlaylists };
    // Remove my playlists that are no longer present or made private
    for (const [pid, summary] of Object.entries(next)) {
      if (summary.ownerId === me.id) {
        const match = playlists.find((p) => p.id === pid);
        if (!match || !match.isPublic) delete next[pid];
      }
    }
    for (const p of playlists) {
      if (p.isPublic) {
        next[p.id] = {
          id: p.id,
          ownerId: me.id,
          ownerUsername: me.username,
          ownerDisplayName: me.displayName,
          name: p.name,
          description: p.description,
          trackIds: p.trackIds,
          color: p.color,
          coverUrl: p.coverUrl,
          isPublic: true,
          createdAt: p.createdAt,
        };
      }
    }
    set({ publicPlaylists: next });
    if (!supabase) {
      writeJson(PUBLIC_PL_KEY, next);
      return;
    }
    // Sync user's playlists to Supabase
    void (async () => {
      const { data: existing } = await supabase!.from('playlists').select('id').eq('user_id', me.id);
      const keep = new Set(playlists.map((p) => p.id));
      const toDelete = (existing ?? []).map((r) => String(r.id)).filter((id) => !keep.has(id));
      if (toDelete.length) await supabase!.from('playlists').delete().in('id', toDelete);
      if (playlists.length) {
        await supabase!.from('playlists').upsert(
          playlists.map((p) => ({
            id: p.id,
            user_id: me.id,
            owner_username: me.username,
            owner_display_name: me.displayName,
            name: p.name,
            description: p.description ?? '',
            track_ids: p.trackIds,
            color: p.color,
            cover_url: p.coverUrl ?? null,
            is_public: !!p.isPublic,
            created_at: new Date(p.createdAt).toISOString(),
            updated_at: new Date().toISOString(),
          })),
        );
      }
    })();
  },
}));

async function hydrateCloudUser(userId: string, email?: string) {
  if (!supabase) return;
  const [{ data: profRow }, { data: stateRow }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_state').select('library').eq('user_id', userId).maybeSingle(),
  ]);
  const prof = profRow ? mapRowProfile({ ...profRow, email }) : null;
  const remoteLib = stateRow?.library as Partial<LibraryData> | undefined;
  switchLibraryNamespace(`u_${userId}`, remoteLib ? extractLibraryData(remoteLib as LibraryData) : undefined);
  await switchImportsNamespace(`u_${userId}`);
  if (prof) {
    useAuth.setState((s) => ({
      user: prof,
      profiles: { ...s.profiles, [prof.username]: prof },
    }));
    useAuth.getState().syncPlaylists(useLibrary.getState().userPlaylists);
  }
  restore();
}

export function getProfileByHandle(handle: string): UserProfile | undefined {
  const h = handle.trim().toLowerCase();
  const profiles = useAuth.getState().profiles;
  return profiles[h] ?? Object.values(profiles).find((p) => p.id === handle);
}

export function searchUsers(query: string): UserProfile[] {
  const needle = query.trim().toLowerCase();
  const list = Object.values(useAuth.getState().profiles);
  if (!needle) return list;
  return list.filter(
    (p) =>
      p.username.toLowerCase().includes(needle) ||
      p.displayName.toLowerCase().includes(needle) ||
      p.bio.toLowerCase().includes(needle),
  );
}

export function searchPublicPlaylists(query: string): PublicPlaylistSummary[] {
  const needle = query.trim().toLowerCase();
  const list = Object.values(useAuth.getState().publicPlaylists);
  if (!needle) return list;
  return list.filter(
    (p) =>
      p.name.toLowerCase().includes(needle) ||
      (p.description ?? '').toLowerCase().includes(needle) ||
      p.ownerDisplayName.toLowerCase().includes(needle) ||
      p.ownerUsername.toLowerCase().includes(needle),
  );
}
