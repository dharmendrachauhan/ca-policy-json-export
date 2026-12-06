// Adds "Copy JSON" / "Download JSON" to the Conditional Access policy blade toolbar.
// If the portal layout changes and the buttons don't appear, the toolbar icon popup
// still does the same job.

(() => {
  const BTN_ID = 'cax-copy-btn';

  const ICON_COPY = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
  const ICON_DL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0 4-4m-4 4-4-4"/><path d="M5 19h14"/></svg>';

  function injectStyles() {
    if (document.getElementById('cax-styles')) return;
    const s = document.createElement('style');
    s.id = 'cax-styles';
    s.textContent = `
      .cax-item { display:flex; align-items:center; }
      .cax-btn { display:flex; align-items:center; gap:6px; height:36px; padding:0 10px; border:0;
        background:transparent; color:#0078d4; font:inherit; font-size:13px; cursor:pointer; }
      .cax-btn:hover { background:rgba(0,120,212,.08); }
      .cax-btn:disabled { opacity:.5; cursor:progress; }
      .cax-toast { position:fixed; top:56px; right:16px; z-index:2147483647; max-width:420px;
        padding:10px 34px 10px 14px; border-radius:4px; color:#fff; font:13px/1.4 "Segoe UI",sans-serif;
        box-shadow:0 4px 12px rgba(0,0,0,.2); }
      .cax-toast.info { background:#0078d4; } .cax-toast.success { background:#107c10; } .cax-toast.error { background:#c50f1f; }
      .cax-toast button { position:absolute; top:6px; right:8px; border:0; background:none; color:#fff; font-size:16px; cursor:pointer; }
    `;
    document.head.appendChild(s);
  }

  function toast(message, type = 'info') {
    document.getElementById('cax-toast')?.remove();
    const t = document.createElement('div');
    t.id = 'cax-toast';
    t.className = `cax-toast ${type}`;
    t.textContent = message;
    const close = document.createElement('button');
    close.textContent = '×';
    close.onclick = () => t.remove();
    t.appendChild(close);
    document.body.appendChild(t);
    if (type !== 'error') setTimeout(() => t.remove(), 2500);
  }

  // The portal stacks blades; the policy blade is the right-most visible command bar.
  function findToolbar() {
    const bars = [...document.querySelectorAll('ul[role="toolbar"]')].filter(el => el.offsetParent !== null);
    return bars[bars.length - 1] || null;
  }

  function makeButton(id, icon, label, title, handler) {
    const li = document.createElement('li');
    li.className = 'fxs-commandBar-item cax-item';
    const b = document.createElement('button');
    b.id = id;
    b.type = 'button';
    b.className = 'cax-btn';
    b.title = title;
    b.innerHTML = icon;
    b.appendChild(document.createTextNode(label));
    b.addEventListener('click', () => handler(b));
    li.appendChild(b);
    return li;
  }

  async function fetchCurrentPolicy(btn) {
    const policyId = CAX.policyIdFromUrl(location.href);
    if (!policyId) throw new Error('Open a saved policy first (new, unsaved policies have no ID yet).');
    btn.disabled = true;
    try {
      return (await CAX.send({ action: 'getPolicy', policyId })).policy;
    } finally {
      btn.disabled = false;
    }
  }

  async function onCopy(btn) {
    try {
      const policy = await fetchCurrentPolicy(btn);
      await CAX.copy(JSON.stringify(policy, null, 2));
      toast(`Copied "${policy.displayName}" to clipboard`, 'success');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function onDownload(btn) {
    try {
      const policy = await fetchCurrentPolicy(btn);
      CAX.download(JSON.stringify(CAX.cleanPolicy(policy), null, 2), `${CAX.safeName(policy.displayName)}.json`);
      toast(`Downloaded "${policy.displayName}"`, 'success');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  function tryInject() {
    if (!CAX.policyIdFromUrl(location.href)) return;
    const toolbar = findToolbar();
    if (!toolbar) return;
    if (toolbar.querySelector('#' + BTN_ID)) return;
    document.querySelectorAll('.cax-item').forEach(el => el.remove()); // stale ones on another blade
    injectStyles();
    toolbar.appendChild(makeButton(BTN_ID, ICON_COPY, 'Copy JSON', 'Copy the full policy JSON to the clipboard', onCopy));
    toolbar.appendChild(makeButton('cax-dl-btn', ICON_DL, 'Download JSON', 'Download import-ready policy JSON (read-only fields removed)', onDownload));
  }

  // The portal is a single-page app: re-check on DOM changes, throttled.
  let pending = false;
  new MutationObserver(() => {
    if (pending) return;
    pending = true;
    setTimeout(() => { pending = false; tryInject(); }, 500);
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', tryInject);
  tryInject();
})();
