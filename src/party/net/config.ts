/** Inlined at build time, so both must be written out in full. The key is Supabase's public one, made to ship inside apps. */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';

export const PARTY_SERVER = url && key ? { url: url.replace(/\/+$/, ''), key } : null;
