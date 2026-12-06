// CA Policy JSON Export - service worker
//
// Why this exists (the original extension's bug): it kept the captured request for
// one specific policy URL in a plain JS variable. MV3 service workers are killed after
// ~30 s idle, which wipes that variable, and the Entra portal now loads the policy from
// a different origin/URL shape, so the exact request it waited for was often never seen.
// Result: "No recent request found for this policy. Please refresh the page."
//
// Fix: watch ANY Microsoft Graph request the portal makes, keep the newest valid Graph
// bearer token in chrome.storage.session (memory-only, survives worker restarts, cleared
// when the browser closes, not readable by content scripts), and call Graph ourselves.

const GRAPH = 'https://graph.microsoft.com';
const TOKEN_KEY = 'graphTokens';
const POLICY_SCOPES = ['Policy.Read.All', 'Policy.ReadWrite.ConditionalAccess', 'Policy.ReadWrite.All'];

function decodeJwt(token) {
  try {
    const part = token.split('.')[1];
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function isGraphAudience(aud) {
  return aud === GRAPH || aud === GRAPH + '/' || aud === '00000003-0000-0000-c000-000000000000';
}

function hasPolicyScope(claims) {
  const scopes = `${claims.scp || ''} ${(claims.roles || []).join(' ')}`.split(/\s+/);
  return POLICY_SCOPES.some(s => scopes.includes(s));
}

let lastSeenToken = null; // cheap de-dup so we don't hit storage on every request

chrome.webRequest.onBeforeSendHeaders.addListener(
  details => {
    const auth = (details.requestHeaders || []).find(h => h.name.toLowerCase() === 'authorization');
    if (!auth || !/^bearer /i.test(auth.value)) return;
    const token = auth.value.slice(7).trim();
    if (token === lastSeenToken) return;
    lastSeenToken = token;

    const claims = decodeJwt(token);
    if (!claims || !isGraphAudience(claims.aud) || !claims.exp) return;
    saveToken(token, claims);
  },
  { urls: [`${GRAPH}/*`] },
  ['requestHeaders']
);

async function saveToken(token, claims) {
  const { [TOKEN_KEY]: stored = {} } = await chrome.storage.session.get(TOKEN_KEY);
  const now = Math.floor(Date.now() / 1000);
  const tid = claims.tid || 'unknown';
  const entry = {
    token,
    exp: claims.exp,
    tid,
    upn: claims.upn || claims.unique_name || claims.preferred_username || '',
    policyScope: hasPolicyScope(claims),
    seen: Date.now()
  };
  const current = stored[tid];
  // Keep a token with policy scope over one without; otherwise keep the newest.
  if (!current || current.exp <= now || entry.policyScope || !current.policyScope) {
    stored[tid] = entry;
  }
  for (const k of Object.keys(stored)) if (stored[k].exp <= now) delete stored[k];
  await chrome.storage.session.set({ [TOKEN_KEY]: stored });
}

async function getToken() {
  const { [TOKEN_KEY]: stored = {} } = await chrome.storage.session.get(TOKEN_KEY);
  const now = Math.floor(Date.now() / 1000) + 60; // 1 min safety margin
  const valid = Object.values(stored).filter(e => e.exp > now);
  if (!valid.length) return null;
  valid.sort((a, b) => (b.policyScope - a.policyScope) || (b.seen - a.seen));
  return valid[0];
}

async function graphGet(path) {
  const entry = await getToken();
  if (!entry) {
    throw new Error('No Microsoft Graph sign-in seen yet. Reload the Entra page (F5) and try again.');
  }
  const res = await fetch(`${GRAPH}${path}`, {
    headers: { Authorization: `Bearer ${entry.token}`, Accept: 'application/json' }
  });
  if (res.status === 401) {
    throw new Error('Portal session token expired. Reload the Entra page (F5) and try again.');
  }
  if (res.status === 403) {
    throw new Error('Access denied. Your account needs at least Security Reader / Conditional Access read rights.');
  }
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json()).error?.message || ''; } catch {}
    throw new Error(`Graph request failed (${res.status}) ${detail}`.trim());
  }
  return res.json();
}

async function getPolicy(policyId) {
  if (!/^[0-9a-f-]{36}$/i.test(policyId)) throw new Error('That does not look like a policy ID.');
  return graphGet(`/beta/identity/conditionalAccess/policies/${policyId}`);
}

async function getAllPolicies() {
  let url = '/beta/identity/conditionalAccess/policies';
  const all = [];
  while (url) {
    const page = await graphGet(url);
    all.push(...(page.value || []));
    url = page['@odata.nextLink'] ? page['@odata.nextLink'].replace(GRAPH, '') : null;
  }
  return all;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Only accept messages from this extension (popup or our own content script).
  if (sender.id !== chrome.runtime.id) return;

  const run = async () => {
    switch (msg.action) {
      case 'getPolicy':
        return { policy: await getPolicy(msg.policyId) };
      case 'getAllPolicies':
        return { policies: await getAllPolicies() };
      case 'status': {
        const e = await getToken();
        return { signedIn: !!e, upn: e?.upn || '', tid: e?.tid || '', policyScope: !!e?.policyScope };
      }
      default:
        throw new Error('Unknown action');
    }
  };
  run()
    .then(data => sendResponse({ success: true, ...data }))
    .catch(err => sendResponse({ success: false, error: err.message }));
  return true;
});
