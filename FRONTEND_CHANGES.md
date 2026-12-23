# Frontend Changes

Companion to `API_REQUIREMENTS.md`. It answers the points in section 1, lists the changes the frontend needs, and asks for what the server team is missing.

**Status:** the project owner has confirmed every decision below.

| Part of the API | State |
|---|---|
| Sign-in, `/auth/*`, permissions | Ready on the development server, not online yet |
| `/admin/content/*`, `/admin/reviews`, `/admin/calendar`, scheduled publishing, and `code` in 409 responses | Ready on the development server, not online yet |
| `/admin/media/*`, `/admin/taxonomies/*` | Ready on the development server, not online yet |
| `/public/content/*`, `/public/search`, `/public/media`, `/public/taxonomies`, `/public/redirects`, `/public/messages`, `/public/messages/track`, and content previews | Ready on the development server, not online yet |
| `/admin/home`, `/admin/menus`, `/admin/settings`, `/admin/redirects`, `/public/home`, `/public/menus`, `/public/settings` | Ready on the development server, not online yet |
| `/admin/backups` | The list is always empty, and creating a backup returns 501 |
| `/admin/dashboard`, `/admin/messages`, `/admin/users`, `/admin/roles`, `/admin/activity`, `/admin/notifications` | Ready on the development server, not online yet |

We ran the current frontend against this server. Every dashboard screen loaded, and these worked without changes: sign-in, the homepage, menus, settings, image upload, accounts, roles, messages, and a full cycle with three accounts (draft, review, return, approve, publish).

## 1. Answers to "Decisions to confirm"

| Point | Answer | Frontend change |
|---|---|---|
| Response envelope | `{ status, message, data, errors }`, as you assume. Epic's default is different (`messages[]`), so the server converts it. Ignore extra keys such as `metrics` | None |
| Field errors | Object of field name to Arabic message, with status 422 | None |
| Session | `HttpOnly` cookie set by the server | None |
| CSRF | Readable `csrf` cookie, returned in `X-CSRF-Token` | None |
| Filters | Plain named parameters | None |
| `X-API-Version` | Optional. Without it, the server uses the latest version | None |
| File upload | One `multipart/form-data` request per file | None |

`/auth/verify`, `/auth/forgot` and `/auth/reset` are also used before a session exists, so they do not need the CSRF header either. Sending it does no harm.

## 2. Required changes

### 2.1 Old links and redirects

The contract creates redirects, but no public endpoint tells the frontend about them. Paths below are the part after `/pages/#`.

**Old slug of a published item.** `GET /public/content/:type/:slug` also accepts a former slug and returns the item with its current one. Compare them and correct the address:

```ts
const item = await getPublicContent(type, slug)
if (item.fields.slug !== slug) {
  // Replace the address without adding a history entry
  navigate(`/${type}/${encodeURIComponent(item.fields.slug)}`, { replace: true })
}
```

Skip this check when `preview=true`, because an item ID takes the place of the slug there. Adapt the path to your router.

**Redirects added by staff.** New endpoint, called only before showing the "not found" screen:

| Request | Response |
|---|---|
| `GET /public/redirects?from=/old-path` | `{ to, permanent }` or 404 |

`to` is a path or an `https` URL. Use the router for a path and `location.replace(to)` for a URL.

### 2.2 Tell the two kinds of 409 apart

A 409 on `PATCH /admin/content/:type/:id` currently always offers a choice between two copies. That is wrong when the item is only locked by its status, for example `scheduled`. The server adds an optional `code` to error responses:

```ts
export type ErrorCode = 'version_conflict' | 'status_conflict'

export interface ErrorResponse {
  status: false
  message: string
  errors?: Record<string, string>
  code?: ErrorCode
}
```

| `code` | What the editor should do |
|---|---|
| `version_conflict` | As now: stop saving and let the user choose a copy |
| `status_conflict` | Stop saving, show `message`, then reload the item |

If `code` is missing, keep the current behaviour. `ApiError` in `src/cms/http.ts` drops this value today, so add it there first: `json?.code`.

### 2.3 Remove video uploads

Videos can never be uploaded. This replaces the `video` row in the file table of `API_REQUIREMENTS.md`, section 8. The server rejects a video file with 422 on `file`, whatever its name.

| File | Change |
|---|---|
| `src/admin/Media.tsx`, lines 10 to 12 | Remove `video` from `MAX`, and the video types from `ACCEPT` and `OK_TYPE` |
| `src/admin/screens/MediaLibrary.tsx`, line 163 | Remove the `فيديو` option from the type filter |
| `src/cms/types.ts`, line 176 | Remove `'video'` from `MediaKind`, so the compiler points out anything left over |

The `video` content block stays, because it only holds the `url` of a video hosted elsewhere, such as YouTube. It must not offer an upload or open the media library.

### 2.4 Name changes made by the scheduler

For scheduled publishing, `updatedBy`, `Version.by` and `ReviewNote.by` hold `"النظام"` instead of a user ID. `nameOf` in `src/admin/Admin.tsx`, line 180, returns an empty text for it:

```ts
nameOf: (id) => people?.find((p) => p.id === id)?.name ?? (id === 'النظام' ? id : ''),
```

### 2.5 Mail server fields are read-only

`mailFrom` and `mailHost` are set on the server. If staff could change the host, the mail password could be sent to another server. Show both as plain text in `src/admin/screens/Settings.tsx`, lines 283 and 284. A changed value returns 422.

### 2.6 Settings the website does not use yet

The server stores and returns these, but the pages ignore them, so changing them in the dashboard has no visible effect:

| Setting | Expected on the website |
|---|---|
| `siteName`, `siteDescription`, `logoId`, `faviconId` | Header, page title and icon |
| `seoTitle`, `seoDescription` | `<title>` and the description meta tag |
| `indexing` | `robots` meta tag with `noindex` when off |
| `maintenance`, `maintenanceMessage` | A maintenance screen instead of the pages. The server keeps answering, so staff can still work |
| `language` | Hide the English link when the value is `ar` |
| `mapLat`, `mapLng`, `youtube`, `x` | Contact page and footer |

An item's own `noindex` also needs a `robots` meta tag on its page.

### 2.7 Hide backups

Hide the backup button in the settings, or show the message of the 501 response. Backups will be made by the database host.

### 2.8 Leave deactivated accounts out of pick lists

`/admin/users/names` includes deactivated accounts, because their names still appear on what they did. Each entry now also has `active`. Offer only active people when assigning content (`src/admin/Assign.tsx`) or a message (`src/admin/screens/Messages.tsx`):

```ts
names: () => get<{ id: string; name: string; active: boolean }[]>('/admin/users/names'),
```

The server refuses the others with 422.

### 2.9 Correct the two-factor label

`src/admin/screens/Profile.tsx` says that the code comes from an authenticator app. It is sent by email, so the label should be «طلب رمز يصل إلى بريدك عند الدخول».

### 2.10 Use the smaller copies of images

Every image also has two WebP copies, at most 480 and 1200 pixels wide. They are stored next to the original, so the `Media` type does not change:

```ts
/** Use 480 for lists and cards, 1200 for articles */
export const thumbnail = (media: Media, width: 480 | 1200) =>
  media.kind === 'image' ? media.url.replace(/[^/]+$/, `${width}.webp`) : media.url
```

This is optional, but pages load much faster than with originals of up to 10 MB.

## 3. Recommended for local development

Serve the API through the Vite proxy so that cookies work as they do in production:

```ts
// vite.config.ts: merge into the existing config
server: {
  proxy: { '/api': 'http://localhost:3742' },
}
```

```bash
# .env.local
VITE_API_URL=/api
```

If `http.ts` builds addresses with `new URL(...)`, a relative value needs a base such as `location.origin`.

## 4. Behaviour to know about (no change expected)

- **Actions and `version`**: `pin`, `unpin`, `feature`, `unfeature` and `assign` do not increase `version`. Otherwise, pinning an article would stop the autosave of whoever is editing it.
- **Public media:** `createdBy` is always `""` in `/public/media`, so the `Media` type stays valid.
- **Unknown keys:** extra keys next to `fields` are ignored. Unknown keys inside `fields` return 422.
- **Rejected files:** a wrong file type returns 422 on `file`, and a file that is too large returns 413.
- **Archived and trashed items:** they cannot be saved until restored (409, `status_conflict`).
- **Restoring from the archive:** an item that was `scheduled` returns as `draft`, so an old date cannot publish it without review.
- **Two-factor authentication**: codes are sent by email, so the current screens are enough.
- **Too many attempts:** sign-in, code and reset requests can return 429 with a `Retry-After` header in seconds. Show `message`.
- **Session length:** a session ends after 12 hours without activity, and after 7 days in any case. The next request then returns 401.

- **Nested field errors:** errors inside `news`, `project` and `document` use the inner field name, such as `breakingUntil` or `fileId`. Any error inside a block is reported on `blocks`.
- **History:** `ReviewNote.action` is a code, such as `submit` or `return`, as your screens expect. An earlier version of this file wrongly said it was an Arabic verb. `history` is ordered from oldest to newest.
- **Autosave without changes** returns the item as it is, with the same `version`, so opening a published item does not turn it into a draft.
- **Slugs** can contain letters, digits, `-` and `_`. Anything else returns 422 on `slug`, including spaces.
- **Restoring a version** clears files and categories that were deleted since. If another item has taken the old slug, a number is added to it.

- **Uploaded images** are written anew without location or other metadata, so `size` can differ from the file on the user's computer. Animated WebP images keep their first frame only.
- **Image dimensions:** images over 50 megapixels return 422 on `file`.
- **Office files** that contain macros or a video return 422 on `file`.
- **Deleting media** also returns 409 when a scheduled item uses the file. Otherwise, the file is cleared from every draft that uses it, without changing `version`.
- **Deleted files** can stay visible for about an hour to anyone who opened them before, because browsers keep a copy.
- **Media usage:** for an item the user may not view, `label` is a general text and `href` is `""`. Do not make it a link.
- **Taxonomies:** `kind` cannot change after creation, and only categories can have a `scope`. Errors are reported on `kind`, `name` and `scope`.

- **Homepage:** `/public/home` always contains all nine sections. A hidden or empty one has `visible: false` and no content. `?preview=true` needs a session that may view the homepage.
- **Homepage images:** the three hero images are empty until staff upload them, so keep the current fallback images.
- **Homepage and menu errors:** `message` holds the first field error, because those screens show nothing else.
- **Menus:** `/public/menus` contains visible links only.
- **Requiring two-factor sign-in:** the server first sends a test email to whoever turns it on. If that fails, it returns 422 on `requireTwoFactor`, so nobody is locked out.
- **Redirects:** an old path that already has a redirect returns 422 on `from`, and a redirect that leads back to itself returns 422 on `to`.

- **Overview:** items in `/admin/dashboard` have empty `blocks` and `history`, because it loads on every page. `waiting` holds at most 100 items, and `upcoming` at most 10.
- **Assigning a message:** the person needs permission to view messages. Otherwise, the server returns 422 on `assigneeId`, and `message` says why.
- **Closed messages** take no replies or notes until their status changes (409, `status_conflict`).
- **Replies** are also emailed when the sender left an address. Tracking shows them even if that email fails.
- **New accounts:** the link to choose a password works for 48 hours. If the email cannot be sent, no account is created (503).
- **Editing accounts:** `id`, `twoFactor` and `lastSeen` are ignored. Nobody can edit an account, or a role, with more permissions than their own (403). System administrators cannot have exceptions (422).
- **Changing an email address** cancels links already sent, and tells the owner at the old address.
- **Permission scopes** other than `all` have no meaning outside content and messages, so the server stores `all` there.
- **Role errors:** role names are unique. `message` holds the first field error.

- **Public search** returns at most 50 results and ignores `offset`. `totalCount` can be higher.
- **`search` on a content list** follows the same rules as public search: at least two characters, and no items with `noindex`.
- **`ids`** accepts up to 100 IDs and skips the ones visitors may not see, so the result can be shorter than the request.
- **Previews** show the item as visitors would see it, so `project.cost` is `null` there too unless `costPublic` is on.
- **Messages:** `kind`, `name`, `subject`, `body`, and `phone` or `email` are required. Phone numbers can use Arabic digits, and are stored with Latin ones.
- **Tracking** accepts a phone number with or without the country code, and a reference number in lower case.
- **Limits per visitor:** 10 messages and 20 tracking attempts an hour, and 60 searches a minute. Each reference number also allows 10 tracking attempts an hour. If you search while typing, wait about 300 ms after the last key.

## 5. What we need from you

1. The slug format you expect from an Arabic title: Arabic letters (`حفر-بئر-جديد`) or Latin ones. The server now creates Arabic letters.
2. Whether `noindex` should hide an item from the site's own search, from search engines, or both. We assume both.
