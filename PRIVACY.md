# Privacy Policy – CA Policy JSON Export

Last updated: 2026-12-06

CA Policy JSON Export is a browser extension that lets Microsoft Entra administrators copy or
download their own Conditional Access policies as JSON.

**What it accesses.** While you use the Microsoft Entra admin center (entra.microsoft.com) or the Azure
portal, the extension reads the Microsoft Graph access token that the portal already sends with its own
requests. It uses that token for one purpose only: to read Conditional Access policies from
Microsoft Graph (graph.microsoft.com) when you click Copy or Download.

**Where data goes.** Nowhere except Microsoft Graph and your own device. Policy JSON goes to your
clipboard or a file you download. The extension has no servers, analytics, telemetry, or third-party
services.

**Storage.** The token is kept only in the browser's in-memory session storage
(`chrome.storage.session`). It is never written to disk, is not readable by web pages, and is cleared
when the browser closes or the token expires (about 1 hour).

**Sharing.** No data is sold, shared, or sent to the developer or any third party.

**Contact.** support@m365pro.io

The canonical version of this policy is at https://m365pro.io/extensions/ca-policy-json-export/privacy
