# CA Policy JSON Export

Chrome/Edge extension (Manifest V3) that adds **Copy JSON** and **Download JSON** to Conditional Access
policy pages in the Microsoft Entra admin center, plus a toolbar popup that can also export **all**
policies into one file.

A rewrite of the idea in [DanielBradley1/CAPolicyCopier](https://github.com/DanielBradley1/CAPolicyCopier),
fixing the "No recent request found for this policy. Please refresh the page." error.

## Why the original broke
1. It kept the captured Graph request in a plain service-worker variable. MV3 service workers are
   killed after ~30 s idle, so that variable was usually gone by the time you clicked.
2. It waited for one exact `.../conditionalAccess/policies/<id>` request. The portal now loads policies
   from other origins (portal iframes) and in other URL shapes, which the extension often never saw.

## What this version does
- Watches any Graph request and keeps the newest Graph token in `chrome.storage.session` (survives
  worker restarts, memory-only, hidden from page scripts).
- Calls `GET /beta/identity/conditionalAccess/policies/{id}` itself, so it doesn't depend on which call
  the portal made.
- Toolbar popup works even if Microsoft changes the blade layout and the in-page buttons don't appear.
- Download strips `id`, `createdDateTime`, `modifiedDateTime`, `templateId` and `@odata.context`, so the
  file can be POSTed to another tenant as is.

## Install (developer mode)
`chrome://extensions` → Developer mode → **Load unpacked** → select the `extension/` folder.
Then reload your Entra tab once (F5).

## Publish
Upload `dist/ca-policy-json-export-<version>.zip` in the Chrome Web Store developer dashboard.
Privacy policy: https://m365pro.io/extensions/ca-policy-json-export/privacy (source: `PRIVACY.md`).

## License
MIT – see `LICENSE`.
