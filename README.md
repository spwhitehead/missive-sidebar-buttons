# Missive conversation labels

Open the 👀 or ✅ integration, check the subject, then press **Mark this one**. Each panel has one large button. It sends the label command and asks Missive to close the sidebar about 1.5 seconds later. Switching conversations cancels the pending close and requires another click.

**The rail icon alone cannot safely apply a label.** Missive's [JavaScript API](https://missiveapp.com/docs/developers/ui-iframe-integrations/javascript-api) documents no event that identifies a rail click. Loading a page or receiving a selection update never writes a label. See [research and checks](result.md).

## Install after publishing

In **Settings → Integrations**, add two custom iFrame integrations. For each, enter its name and HTTPS iFrame URL, then use **Avatar → Upload image** with the matching PNG as shown in the [Missive FAQ](https://missiveapp.com/docs/advanced-features/integrations/faq). Save each integration.

| Name | iFrame URL | Avatar |
| --- | --- | --- |
| 👀 Look into it | https://spwhitehead.github.io/missive-sidebar-buttons/look.html | [icon-look.png](icon-look.png) |
| ✅ Done | https://spwhitehead.github.io/missive-sidebar-buttons/done.html | [icon-done.png](icon-done.png) |

The existing two-button panel remains available at the site root. It stays open after a click.

## Behavior

Select exactly one conversation. The button enables once its subject loads. Both actions only add labels. Done leaves Look into it in place. Ensure users have access to the shared labels configured in `app.js`.

| Action | Shared label ID |
| --- | --- |
| 👀 Look into it | `26509ba7-95df-40d4-819a-28f2474bc52c` |
| ✅ Done | `508a15c7-fd60-4a20-8133-16a338eb7409` |

Confirmation indicates dispatch. Missive targets the current conversation and provides no documented persistence receipt. A separate agent handles pickup. The one-minute estimate depends on that service.

## Local checks

No build, secrets, tracking or storage. The only third-party resource is Missive's [official script](https://missiveapp.com/docs/developers/ui-iframe-integrations). Keep `.nojekyll` when publishing.

Run `node --check app.js`, `node --check app.test.cjs` and `node --test app.test.cjs`. Serve with `python3 -m http.server 8000 --bind 127.0.0.1` and check with `curl -f http://127.0.0.1:8000/look.html` and the corresponding done URL. Outside Missive, each page shows “Open this inside Missive” with disabled controls.
