const $ = id => document.getElementById(id);
let currentPolicy = null;

function msg(text, type = '') {
  $('msg').textContent = text;
  $('msg').className = type;
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const policyId = CAX.policyIdFromUrl(tab?.url || '');

  try {
    const s = await CAX.send({ action: 'status' });
    if (!s.signedIn) {
      $('status').textContent = 'No Entra session seen yet. Open entra.microsoft.com (or reload it with F5), then try again.';
      $('status').className = 'status bad';
      $('all').disabled = true;
      return;
    }
    $('status').textContent = `Signed in as ${s.upn || 'unknown user'}`;
  } catch (e) {
    $('status').textContent = e.message;
    $('status').className = 'status bad';
    return;
  }

  if (!policyId) return;
  $('policyName').textContent = 'Loading…';
  try {
    currentPolicy = (await CAX.send({ action: 'getPolicy', policyId })).policy;
    $('policyName').textContent = currentPolicy.displayName;
    $('copy').disabled = false;
    $('download').disabled = false;
  } catch (e) {
    $('policyName').textContent = '';
    msg(e.message, 'error');
  }
}

$('copy').onclick = async () => {
  try {
    await CAX.copy(JSON.stringify(currentPolicy, null, 2));
    msg('Copied to clipboard.', 'success');
  } catch (e) {
    msg(e.message, 'error');
  }
};

$('download').onclick = () => {
  CAX.download(JSON.stringify(CAX.cleanPolicy(currentPolicy), null, 2), `${CAX.safeName(currentPolicy.displayName)}.json`);
  msg('Download started.', 'success');
};

$('all').onclick = async () => {
  $('all').disabled = true;
  msg('Fetching all policies…');
  try {
    const { policies } = await CAX.send({ action: 'getAllPolicies' });
    const stamp = new Date().toISOString().slice(0, 10);
    CAX.download(JSON.stringify(policies.map(CAX.cleanPolicy), null, 2), `ConditionalAccessPolicies-${stamp}.json`);
    msg(`Downloaded ${policies.length} policies.`, 'success');
  } catch (e) {
    msg(e.message, 'error');
  } finally {
    $('all').disabled = false;
  }
};

init();
