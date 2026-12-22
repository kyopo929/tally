// POST /mcp  — the Claude connector: lets Claude read and change your tasks and calendar (tools in api/_mcp.js).
// The private key comes in the Authorization header, made in Settings → Connect Claude. Original site only.
// (Vercel's free plan allows 12 functions per deployment; this is the 12th file in api/ without a leading _.)
'use strict';
const { answer } = require('./_mcp');
const { supabaseFor, featuresFor } = require('./_cfg');

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Cache-Control', 'no-store');
  if (obj === undefined) return res.end();
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  try { const b = req.body; if (b !== undefined && b !== null) return Promise.resolve(typeof b === 'object' && !Buffer.isBuffer(b) ? b : JSON.parse(String(b))); } catch (e) { return Promise.resolve(null); }
  return new Promise(resolve => {
    const parts = []; let n = 0;
    req.on('data', c => { n += c.length; if (n <= 256 * 1024) parts.push(c); });
    req.on('end', () => { try { resolve(n > 256 * 1024 ? null : JSON.parse(Buffer.concat(parts).toString('utf8'))); } catch (e) { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}

module.exports = async function handler(req, res) {
  const { url, key } = supabaseFor(req);
  if (!featuresFor(req).includes('claude') || !url || !key) return send(res, 404, { error: 'Not found' });
  const m = /^Bearer\s+([A-Za-z0-9]{32,64})$/i.exec(String(req.headers.authorization || '').trim());
  const no = () => { res.setHeader('WWW-Authenticate', 'Bearer'); return send(res, 401, { error: 'Wrong or missing key. Make one in Tally: Settings → Connect Claude.' }); };
  if (!m) return no();
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, { error: 'Use POST' }); }
  const rpc = async (fn, body) => {
    const r = await fetch(url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ p_key: m[1] }, body)), signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(fn + ' ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return r.json();
  };
  const body = await readBody(req);
  if (body === null) return send(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Couldn’t read that' } });
  let first; // the key is checked before anything is answered; a tool then uses what was just read
  try { first = await rpc('claude_read', {}); } catch (e) { console.error(e.message); return send(res, 502, { error: 'Couldn’t reach Tally’s database' }); }
  if (!first) return no();
  const db = {
    read: () => { const f = first; first = null; return f ? Promise.resolve(f) : rpc('claude_read', {}); },
    save: (id, v, set, unset) => rpc('claude_save', { p_id: id, p_v: v, p_set: set, p_unset: unset })
  };
  const out = await answer(body, db, Date.now());
  return out ? send(res, 200, out) : send(res, 202);
};
