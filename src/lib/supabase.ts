import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const isCloudEnabled = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isCloudEnabled
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

/** Allow only safe web, email, or inline-image URLs for user-provided links and covers. */
export function sanitizeUrl(raw: string | undefined, allowDataImage = false): string | undefined {
  if (!raw) return undefined;
  const s = raw.trim();
  if (!s) return undefined;
  if (allowDataImage && /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s)) return s;
  try {
    const u = new URL(s, 'https://example.com');
    if (u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:') {
      if (!/^(https?:|mailto:)/i.test(s)) return `https://${s}`;
      return s;
    }
  } catch {
    return undefined;
  }
  return undefined;
}
