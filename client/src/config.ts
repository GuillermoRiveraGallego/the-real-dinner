/**
 * ============================================================================
 *  ⚙️  Conexión con Supabase (comentarios y valoraciones del grupo)
 * ============================================================================
 *
 * Supabase → tu proyecto → Project Settings → API (o "Connect"):
 *   - SUPABASE_URL: "Project URL", p. ej. https://abcdefghijklm.supabase.co
 *   - SUPABASE_KEY: la clave PÚBLICA: "Publishable key" (sb_publishable_…) o la antigua "anon public".
 *
 * Esta clave está pensada para ir en el navegador: es pública y solo permite lo que dejan
 * las reglas de supabase/schema.sql (leer y añadir comentarios). NUNCA pongas aquí la
 * "secret" / "service_role" key.
 *
 * Si se dejan vacías, la app funciona igual pero sin comentarios ni valoraciones.
 */
export const SUPABASE_URL = 'https://nywlympnaibqqphnqaaj.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_vixuTej4PNOsllI6gtpImw_00KIlVdb';
