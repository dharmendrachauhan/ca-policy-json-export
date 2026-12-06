// Helpers shared by the content script and the popup.
var CAX = {
  policyIdFromUrl(url) {
    const m = decodeURIComponent(url || '').match(/policyId[\/=~]+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
    return m ? m[1] : null;
  },

  // Strip read-only fields so the JSON can be POSTed straight back to Graph
  // (e.g. to recreate the policy in another tenant).
  cleanPolicy(policy) {
    const p = JSON.parse(JSON.stringify(policy));
    for (const k of ['id', 'createdDateTime', 'modifiedDateTime', 'templateId', '@odata.context']) delete p[k];
    return p;
  },

  safeName(name) {
    return (name || 'policy').replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 150);
  },

  download(text, filename) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1000);
  },

  async copy(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (!ok) throw new Error('Clipboard write was blocked');
    }
  },

  send(message) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, res => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        if (!res) return reject(new Error('No response from extension'));
        res.success ? resolve(res) : reject(new Error(res.error));
      });
    });
  }
};
