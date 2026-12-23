# Reply to `FRONTEND_CHANGES.md`, section 5

Both of your current behaviours are what we need, so no server change is required.

## 1. Slug format

**Use Arabic letters**, as the server does now: `حفر بئر جديد` becomes `حفر-بئر-جديد`.

When staff edit a slug or generate it from the title, the editor applies these rules:

- Diacritics and tatweel (`ـ`) are removed.
- Latin letters become lowercase.
- Anything other than a letter or a digit becomes a single `-`, with none at the start or end. This includes `_`, which the server also accepts.
- The slug is cut at 80 characters.

If a new item is created with only a title, the server still generates the slug.

## 2. Meaning of `noindex`

**Both.** An item with `noindex` is hidden from the site's own search and from search engines.

| Place | Behaviour | Handled by |
|---|---|---|
| `/public/search`, and `search` on a content list | Left out | Server, as now |
| Search engines | `<meta name="robots" content="noindex, nofollow">` on the item's page | Frontend, done |
| Content lists without `search` | Still shown | Server, as now |
| Direct link | Still opens | Server, as now |

The switch in the editor now says that it covers both kinds of search.
