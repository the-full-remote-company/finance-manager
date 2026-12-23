# Data Model: Phone Layout

Nothing is stored, and no table, field or answer of the API changes. Only states of the screen:

| State | Values | Changes when | Kept |
|---|---|---|---|
| Menu | closed, open (with the address where it was opened) | Menu button, Escape, choosing a page, any change of address, width from 1024 pixels on | No, closed after loading |
| Name | fits, shortened, shown completely | Width, text size or name changes; tap or key press | No |

## Pages (`lib/pages.ts`)

| Address | Name in navigation and top bar | Group |
|---|---|---|
| `/dashboard` | Dashboard | Main |
| `/plan` | Monatsplan | Main |
| `/commitments` | Verpflichtungen | Main |
| `/transfers` | Überweisungen | Main |
| `/settings/accounts` | Konten | Einstellungen |
| `/settings/categories` | Kategorien | Einstellungen |
| `/settings/data` | Datenverwaltung | Einstellungen |
| `/commitments/new` | Neue Verpflichtung (top bar only) | Part of Verpflichtungen |
| `/commitments/[id]` | Verpflichtung bearbeiten (top bar only) | Part of Verpflichtungen |

The last two mark "Verpflichtungen" in the navigation, as today. The texts exist already.
