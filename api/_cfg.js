// Which Supabase project this copy of Tally uses.
// A copy of Tally sets SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in Vercel → Settings → Environment Variables.
// The built-in values belong to the original site only, so a copy without its own settings never talks to someone else's data.
const ORIGINAL_HOST = 'tally-ntqo.vercel.app';
const ORIGINAL = { url: 'https://tvygsmhbrjsjgnnvdgns.supabase.co', key: 'sb_publishable_Ni3DpOM242PEEpRIa-Ss9w_tMCjInmR' };

// Public-holiday countries listed in Settings from the start, as two-letter codes: HOLIDAYS="gb,ie" (optional).
// Everyone also gets their own country (from the device's time zone) and can add any other in Settings.
function holidaysFor(req) {
  if (process.env.HOLIDAYS) return process.env.HOLIDAYS.split(',').map(x => x.trim().toLowerCase()).filter(x => /^[a-z]{2}$/.test(x));
  return isOriginal(req) ? ['ae', 'us', 'kr'] : [];
}
// Sections beyond the base sidebar (My Day, Calendar, All tasks, Notes, Journal) belong to the original site only.
// Copies (Byron's and any other) always get none of them: there is no setting that turns them on.
// RULE for anything new that isn't part of the base: give it a feature name here and check it in the app
// (like PAY_ON / SP_ON / KO_ON in src/app.js), so copies never show it.
// 'texts': the Texts page under More. 'nopopups': reminders never pop up inside Tally and computers get no notifications; they're seen in My Day. The Android app still shows them as phone notifications (switch in Settings).
// 'insurance': staff health insurance tracker under More.
// 'invest': Investments under More (Schwab positions read from its CSV export; signed in only).
// 'wishlist': Wishlist under More (prices checked hourly by the Tally Windows app; Supabase tables from supabase/wish.sql; signed in only).
// 'shifts': Shifts under More → Work (crew roster by shift, filled in from each person's rules; signed in only).
// 'vacation': Vacation under More → Work (staff start dates and unused vacation days, shown on the Calendar and in Shifts; signed in only).
// 'staffdocs': Staff documents under More → Work (visa/Emirates ID and passport expiry, a link to each person's scans; WET and DULSCO).
// 'bk': BK Orders under More → Work (spares orders, deliveries, problems; its own page bk.html and tables supabase/bk.sql).
// 'claude': Settings → Connect Claude, and the connector itself (api/mcp.js; tasks and calendar only; supabase/claude.sql).
// 'apptpaste': the Paste button in the add box: an appointment message becomes an event (src/appt.js, on the device).
// 'newsalerts': News alerts under More (api/_watchfeeds.js; the Android app does the alerting, NewsService.java; signed in only).
// 'jot': notes sent from Jot, the sticky-note program (jot-app/), become tasks (window.tallyJot; needs Tally for Windows).
const ORIGINAL_ONLY = ['payments', 'korean', 'spending', 'texts', 'nopopups', 'insurance', 'invest', 'wishlist', 'shifts', 'vacation', 'staffdocs', 'bk', 'claude', 'apptpaste', 'jot', 'newsalerts'];
function featuresFor(req) { return isOriginal(req) ? ORIGINAL_ONLY.slice() : []; }
function isOriginal(req) {
  const host = String((req && req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || '').toLowerCase();
  return host === ORIGINAL_HOST || process.env.VERCEL_PROJECT_PRODUCTION_URL === ORIGINAL_HOST;
}
// Accept the address however it was pasted ("…supabase.co/rest/v1/", spaces): keep just https://<project>.supabase.co
function cleanUrl(u) {
  u = String(u || '').trim();
  try { return new URL(/^https?:\/\//i.test(u) ? u : 'https://' + u).origin; } catch (e) { return u.replace(/\/+$/, ''); }
}
function supabaseFor(req) {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY) return { url: cleanUrl(process.env.SUPABASE_URL), key: process.env.SUPABASE_PUBLISHABLE_KEY.trim() };
  if (isOriginal(req)) return ORIGINAL;
  return { url: '', key: '' };
}
module.exports = { supabaseFor, holidaysFor, featuresFor, isOriginal };
