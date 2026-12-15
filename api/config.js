// GET /config.js — tells the app which Supabase project to sync with (see api/_cfg.js).
const { supabaseFor, holidaysFor, featuresFor, isOriginal } = require('./_cfg');
// Where this copy's Windows and Android installers are published (to check for newer versions): its own GitHub repo
const repoFor = () => (process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG ? process.env.VERCEL_GIT_REPO_OWNER + '/' + process.env.VERCEL_GIT_REPO_SLUG : 'kyopo929/tally');
module.exports = (req, res) => {
  const s = supabaseFor(req);
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.end('window.TALLY_CONFIG = ' + JSON.stringify({ supabaseUrl: s.url, supabaseKey: s.key, holidays: holidaysFor(req), features: featuresFor(req), signups: !isOriginal(req), repo: repoFor() }) + ';\n');
};
