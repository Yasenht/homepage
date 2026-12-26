# API Requirements

The integration contract between the server and the website and admin dashboard of the Executive Board for Drilling and Maintenance of Water Wells (Libya). The frontend is already built against this contract: if the server provides what is described here, the screens work without changes.

**Required stack:** Epic API by Oridune, in TypeScript on Deno, with PostgreSQL as the only database. The system must run without a MongoDB service.

**Language:** the interface is in Arabic. Every `message` and every value inside `errors` must be written in Arabic, because staff and visitors see them as sent. The Arabic strings in the examples below are real responses, not placeholders.

## Contents

1. [Confirmed decisions](#1-confirmed-decisions)
2. [Connecting the frontend](#2-connecting-the-frontend)
3. [General rules](#3-general-rules)
4. [Sign-in and sessions](#4-sign-in-and-sessions)
5. [Permissions](#5-permissions)
6. [Content, review and publishing](#6-content-review-and-publishing)
7. [Homepage and menus](#7-homepage-and-menus)
8. [Media](#8-media)
9. [Messages and complaints](#9-messages-and-complaints)
10. [Taxonomies, users and roles](#10-taxonomies-users-and-roles)
11. [Dashboard, activity, notifications and settings](#11-dashboard-activity-notifications-and-settings)
12. [Public endpoints](#12-public-endpoints)
13. [Security](#13-security)
14. [PostgreSQL notes](#14-postgresql-notes)
15. [Acceptance tests](#15-acceptance-tests)
16. [Appendix A: Default permissions](#appendix-a-default-permissions)
17. [Appendix B: Types](#appendix-b-types)

## 1. Confirmed decisions

We reviewed the published Epic documentation. It states that:

- Routes live under `/api/<controller>/`, and the version is sent in the `X-API-Version` header, not in the URL.
- Responses are built with `Response.status()`, `.message()`, `.data()` and `.statusCode()`.
- The CRUD template accepts `filters, range, search, sort, project, offset, limit, includeTotalCount` and returns `{ totalCount, results }`.
- Routes are not protected by default, so protection must be added explicitly.

The documentation does not settle the points below. The server team confirmed them in `FRONTEND_CHANGES.md`, as the frontend assumed:

| Point | Confirmed value | Where it changes in the frontend |
|---|---|---|
| Response envelope field names | `{ status, message, data, errors, code }`, with `code` optional | `src/cms/http.ts` |
| Field error shape | `errors` is an object: field name to Arabic message | `src/cms/http.ts` |
| Session | `HttpOnly` cookie set by the server | `src/cms/http.ts` |
| CSRF | Readable `csrf` cookie, returned in the `X-CSRF-Token` header | `src/cms/http.ts` |
| Filters | Plain named parameters such as `?status=draft`, not a `filters` object | `src/cms/api.ts` |
| `X-API-Version` | Optional. Without it, the server uses the latest version | `src/cms/http.ts` |
| File upload | One `multipart/form-data` request per file | `src/cms/api.ts` |

Sources: [architecture](https://epic.oridune.com/architecture.md), [controllers](https://epic.oridune.com/overview/controllers.md), [versioning](https://epic.oridune.com/techniques/versioning.md), [blog-api-crud](https://epic.oridune.com/examples/blog-api-crud.md), [authentication](https://epic.oridune.com/examples/authentication.md).

## 2. Connecting the frontend

```bash
# .env.local in the frontend project
VITE_API_URL=https://example.test/api
```

- Every path in this file is appended to `VITE_API_URL`. For example, `GET /public/menus` becomes `https://example.test/api/public/menus`.
- Once the variable is set, the demo data is switched off completely, and `/admin/` and `/pages/` are included in the build.
- **Serving the frontend and the API from the same domain is preferred**, through a reverse proxy. The frontend reads the `csrf` cookie from JavaScript and cannot see it if it is set for another domain.
- If the origins differ (a subdomain, for example), set the cookie's `Domain` to the parent domain and allow one specific origin in CORS, with `Access-Control-Allow-Credentials: true` and the headers `Content-Type` and `X-CSRF-Token`. `*` is not valid with cookies.

### Suggested implementation order

1. Sign-in, `/auth/me` and permissions.
2. Content, with its actions, versions and locks.
3. Media and taxonomies.
4. Public endpoints.
5. Homepage, menus and settings.
6. Messages, users and roles, then activity and notifications.

## 3. General rules

### Envelope

```json
{ "status": true, "message": "", "data": { "id": "…" } }
```

```json
{
  "status": false,
  "message": "أكمل الحقول الناقصة قبل المتابعة.",
  "errors": { "summary": "اكتب ملخصًا يظهر في القوائم ونتائج البحث." }
}
```

- The frontend shows `message` as is, so write it in clear Arabic that says what to do next. Do not send technical details or raw database errors.
- The keys of `errors` are the field names used in this file. Each message appears under its field.
- A request with nothing to return responds with `"data": null` and status 200.

### Status codes

| Code | When | What the frontend does |
|---|---|---|
| 401 | No session, expired session, or wrong credentials | Returns to the sign-in screen |
| 403 | No permission on this record | Shows an access message |
| 404 | Not found, or not published when a visitor asks | Shows a "not found" message |
| 409 | Outdated version, or the current status does not allow the action | Depends on `code`, as described below |
| 413 | File is too large | Shows a message |
| 422 | Missing or invalid fields | Shows `errors` under the fields |
| 429 | Too many attempts | Shows a "please wait" message |

On `PATCH /admin/content/:type/:id`, `code` decides what the editor does with a 409:

| `code` | What the editor does |
|---|---|
| `version_conflict` | Stops saving and lets the user choose a copy |
| `status_conflict` | Stops saving, shows `message`, reloads the item, then offers to keep the unsaved text as a separate draft |
| Missing | Same as `version_conflict` |

Do not use 409 for field errors.

### Lists

Parameters are `offset` (starts at 0) and `limit` (default 20, maximum 100). The response is always:

```json
{ "totalCount": 42, "results": [] }
```

`totalCount` is counted after filters and permission scope are applied, and before paging.

### Dates and empty values

- Moments in time: ISO 8601 in UTC, such as `2026-12-23T08:00:00.000Z`. The frontend displays and accepts them in `Africa/Tripoli` time.
- Calendar days: `YYYY-MM-DD` with no time. These are `startDate, expectedEnd, actualEnd, issuedAt, deadline` and the dates of project stages and updates.
- `expiresAt`, `breakingUntil`, `scheduledAt` and `publishedAt` are moments, not days.
- The `from` and `to` parameters are days in Tripoli time, both inclusive.
- Empty text and empty dates are `""`, not `null`. `null` is used only for optional numbers and `live`, as shown in Appendix B.
- Always return every field, even when it is empty.

### Arabic search

Normalise both the text and the query before comparing: remove diacritics and tatweel, then map `أ إ آ` to `ا`, `ى` to `ي`, and `ة` to `ه`. Matching is partial, so «مياه» matches «المياه».

## 4. Sign-in and sessions

| Request | Body | Response |
|---|---|---|
| `POST /auth/login` | `{ email, password }` | `{ twoFactor: false, session }` or `{ twoFactor: true, challenge, firstLogin }` |
| `POST /auth/verify` | `{ challenge, code }` | `Session`, or `{ setup }` on a first sign-in |
| `POST /auth/resend` | `{ challenge }` | a new `{ challenge }` |
| `POST /auth/activate` | `{ token, password }` | `Session` |
| `POST /auth/forgot` | `{ email }` | `null` |
| `POST /auth/reset` | `{ token, password }` | `null` |
| `POST /auth/logout` | `{}` | `null` |
| `GET /auth/me` | | `Session` or 401 |
| `POST /auth/password` | `{ current, next }` | `null` |
| `POST /auth/two-factor` | `{ enabled }` | `User` |
| `GET /auth/sessions` | | `[{ id, device, lastSeen, current }]` |
| `DELETE /auth/sessions/:id` | | `null` |

```http
POST /auth/login
Content-Type: application/json

{ "email": "editor@example.test", "password": "…" }
```

```json
{
  "status": true,
  "message": "",
  "data": {
    "twoFactor": false,
    "session": {
      "user": {
        "id": "u-12", "name": "محرر أخبار (تجريبي)", "email": "editor@example.test",
        "roleId": "news", "departmentId": "dep-media", "active": true, "twoFactor": false, "pending": false,
        "lastSeen": "2026-12-23T08:00:00.000Z", "overrides": []
      },
      "role": { "id": "news", "name": "محرر أخبار", "description": "…", "system": true, "grants": {} },
      "grants": { "news": { "view": "own", "create": "own", "edit": "own" }, "media": { "view": "all" } }
    }
  }
}
```

- `session.grants` holds the **effective** permissions, after the user's overrides are applied to the role. The frontend uses it to decide which buttons to show.
- Sign-in failure returns the same message whether the email or the password is wrong. A deactivated account returns 403 only after the password is verified.
- `/auth/forgot` returns the same success response even when the email is not registered.
- The recovery link sent by email is `https://<site>/admin/#/?reset=<token>`. The token is single-use and short-lived.
- `code` has 5 digits; an invalid code returns 422 on the `code` field. `challenge` is short-lived and single-use, and stops working after 5 wrong codes.
- `/auth/resend` sends a new code and cancels the previous one. Once a minute at most, otherwise 429.
- **First sign-in with a temporary password:** there is no session until the email is verified. `login` returns `firstLogin: true` and sends the code. `verify` then returns `{ setup }` without cookies. `activate` takes `setup` as `token`, with the new password, and starts the session. Reusing the temporary password returns 422 on `password`; an expired `setup` returns 401.
- An expired temporary password returns 403, and only when it is correct.
- Passwords need at least 12 characters, with errors on `next` or `password`. A wrong current password is reported on `current`.
- Changing or recovering a password, or deactivating an account, ends the user's other sessions.
- Two-factor codes are sent by email. No authenticator app is used.
- When `settings.requireTwoFactor` is on, every account must enter a code.

## 5. Permissions

A permission is a module and an action, mapped to a scope. **A missing permission means access is denied.** Hiding buttons in the frontend is only a convenience. The server must check every request, against the specific record.

| Scope | Allows access when |
|---|---|
| `own` | The user is the `ownerId` or `assigneeId`, or is listed in `assigneeIds` |
| `department` | Any of the above, or the record's `departmentId` equals the user's department and is not empty |
| `all` | Always |

- Scopes apply to news, posts, projects, pages, documents and messages. Records in the other modules have no owner, so holding the permission is enough.
- Lists, counts, the calendar and exports return only the records the user may view.
- `overrides` are exceptions for individual users: `scope: "none"` removes a permission, and any other scope replaces the role's scope. Each override has a `reason`.
- Nobody can grant a permission they do not hold, whether through a role or an override.
- Users cannot deactivate their own account or change their own role, and the `sysadmin` role cannot be edited. Both return 409.
- `export`: CSV files are created in the browser from the same list endpoint, in batches of 100. The frontend has no PDF or Excel export.

The ten initial roles are in [Appendix A](#appendix-a-default-permissions).

## 6. Content, review and publishing

`:type` is one of `news, posts, projects, pages, documents`.

### Core idea

Every item has two copies:

- `fields` is the working copy that staff edit, and `status` is the status of that copy.
- `live` is the approved copy that visitors see, or `null`.

Editing a published item changes `fields` and sets `status` back to `draft`, **while `live` stays unchanged** until the edit is approved. No public endpoint reads from `fields`, except an authorised preview.

### Endpoints

| Request | Permission | Response |
|---|---|---|
| `GET /admin/content/:type` | `view` | `Page<ContentItem>` |
| `POST /admin/content/:type` with partial `{ fields }` | `create` | `ContentItem` |
| `GET /admin/content/:type/:id` | `view` | `{ item, lockedBy }` |
| `PATCH /admin/content/:type/:id` with `{ fields, version, autosave }` | `edit` | `ContentItem` |
| `POST /admin/content/:type/:id/actions` | Depends on the action | `ContentItem` |
| `DELETE /admin/content/:type/:id` | `<type>.purge` | `null`. Only from the trash, otherwise 409 |
| `GET /admin/content/:type/:id/versions` | `view` | `Version[]`, newest first |
| `POST /admin/content/:type/:id/versions/:n/restore` with `{ version }` | `edit` | `ContentItem` |
| `POST /admin/content/:type/:id/lock` | `edit` | `{ lockedBy }` |
| `DELETE /admin/content/:type/:id/lock` | Lock holder | `null` |
| `GET /admin/reviews` | `review` | `Page<ContentItem>` with status `in_review`, across all types |
| `GET /admin/calendar?from&to` | `view` | `ContentItem[]` by `scheduledAt`, or `publishedAt` if not scheduled |

List filters:

| Parameter | Values |
|---|---|
| `view` | `active` (default, excludes archived and trashed), `archived`, `trashed` |
| `search` | Searches the title, summary and body |
| `status` | Any status, or `live` for items that have a published copy |
| `categoryId`, `projectStatus`, `kind` | Exact match; `kind` is the document kind |
| `sort` | `updatedAt`, `title`, `publishedAt`, prefixed with `-` for descending. Default: `-updatedAt` |

### Creating and saving

- On creation, the frontend usually sends only the title in both languages: `{ title, en: { title } }`. The server fills the other fields with empty values, generates `slug` from the title, and sets `ownerId` and `departmentId` from the session.
- When saving, `fields` is complete, not partial. Ignore anything else in the body, and never accept `status`, `live` or `ownerId` from the client.
- `version` is the version the user opened. If it does not match the stored one, return 409 with the name of the person who saved after it. Check and increment it in the same operation.
- Autosave (`autosave: true`) runs 1.5 seconds after typing stops. It creates no version and no activity entry, and does not check required fields. A manual save creates both.
- A `scheduled`, `archived` or `trashed` item cannot be saved, and an `in_review` item can be saved only by someone with `review`. Otherwise return 409 with `status_conflict`.
- `slug` is made from the title and keeps its Arabic letters, such as `حفر-بئر-جديد`. It can contain letters, digits, `-` and `_`. Anything else returns 422.
- `slug` is unique within its type. A duplicate returns 422 on `slug`.

```http
PATCH /admin/content/news/news-41
X-CSRF-Token: …

{ "version": 7, "autosave": true, "fields": { "title": "…", "slug": "…", "blocks": [], "…": "all other Fields" } }
```

```json
{ "status": false, "message": "حفظ رئيس التحرير نسخة أحدث بعد أن فتحت هذا العنصر." }
```

### Actions

The body is `{ action }` plus whatever the action needs.

| `action` | Permission | Allowed from | Result |
|---|---|---|---|
| `submit` | `edit` | `draft, changes_requested, unpublished` | `in_review`, a new version, reviewers notified |
| `withdraw` | `edit` | `in_review` | `draft` |
| `return` + required `note` | `review` | `in_review, scheduled` | `changes_requested`, submitter and assignees notified |
| `publish` | `publish` **and** `approve` | `draft, in_review, changes_requested, scheduled, unpublished` | `live = fields`, `published`, a new version and a notification |
| `schedule` + `at` | `schedule` **and** `approve` | `draft, in_review, changes_requested, unpublished` | `scheduled`, a new version and a notification |
| `unschedule` | `schedule` | `scheduled` | `in_review` |
| `unpublish` | `publish` | Items that have `live` | `live = null`, `unpublished` |
| `archive` | `archive` | Anything not archived | `archived`, keeping `previousStatus` |
| `trash` | `delete` | Items that are not live (otherwise 409) | `trashed`, keeping `previousStatus` |
| `restore` | `restore` | `archived, trashed` | `draft`, or `previousStatus` if the item has `live` |
| `duplicate` | `create` | Any | A new `draft` owned by the person who copied it, with «(نسخة)» added to the title and a new `slug` |
| `pin, unpin, feature, unfeature` | `publish` | Any | Changes `pinned` or `featured` immediately |
| `assign` + `userIds` | `review` | Any | Replaces `assigneeIds` and notifies them |

- A status that does not allow the action returns 409. Missing input returns 422 on `note` or `at`.
- Every action adds to `history`, increments `version` and writes to the activity log, in one transaction.
- Archiving does not remove `live`, so an item that was published stays visible to visitors. To hide it, unpublish it.
- When `settings.separateApprover` is on, nobody can publish or schedule an item they submitted, or one they own if it was never submitted: 403.

Fields required for `submit`, `publish` and `schedule` (but not for saving):

| Field | Applies to |
|---|---|
| `title`, `slug`, `summary` | All types |
| `coverId` | News |
| `breakingUntil` | Breaking news |
| `fileId` | Documents |
| English texts, reported on `en.*` | All types while `language` is `ar-en`. See [The English side](#the-english-side) |

### Scheduling

- `at` is a UTC moment in the future.
- A server job publishes due items at least once a minute, without waiting for a browser request: `live = fields`, status `published`, and an activity entry in the system's name.
- The job must be safe across restarts and multiple instances: no item is published twice, and no time that passed during downtime is missed.
- `publishedAt` is set only on first publication. For a scheduled item it equals the scheduled time.

### Changing the slug after publishing

When an item is published with a `slug` different from `live.slug`, create a permanent redirect from `/:type/<old>` to `/:type/<new>`. `GET /public/content/:type/:slug` also returns the item for its old slug, and the frontend then corrects the address.

### Locks and versions

- A lock lasts 60 seconds and the frontend renews it every 30. `lockedBy` is another user's ID, or `""` when the lock is yours or there is none.
- The lock is only a warning. The actual protection is `version`.
- Restoring a version writes it to `fields`, sets the status to `draft` and creates a new version. It does not touch `live`.
- Keep at least the last 30 versions.

### Content blocks

`blocks` is an ordered array; the block types are in Appendix B. On the server:

- Reject unknown block types, and types that `settings.allowedBlocks` does not allow for that content type.
- Sanitise `paragraph.html`. Allowed tags: `p br strong b em i u a`, with only `href` on links.
- Links may use `http, https, mailto, tel`, or a path starting with `/` or `#`. Reject `javascript:` and `data:`.
- Check that every `mediaId` exists, and store the relationship in the media usage table.

## 7. Homepage and menus

| Request | Permission | Response |
|---|---|---|
| `GET /admin/home` | `home.view` | `HomeState` |
| `PUT /admin/home` with `{ draft, version }` | `home.edit` | `HomeState` |
| `POST /admin/home/publish` with `{ version }` | `home.publish` | `HomeState`, with `live = draft` |
| `POST /admin/home/discard` with `{ version }` | `home.edit` | `HomeState`, with `draft = live` |
| `GET /admin/menus` and `PUT /admin/menus` | `menus.view`, `menus.edit` | `Menus` |

- `dirty` is true when the draft differs from the published copy. An outdated version returns 409.
- The order of `sections` is the display order.
- `mode: "auto"` shows the latest `count` published items. `mode: "manual"` shows `itemIds` in the given order. An ID cannot appear twice in a section.
- If a manually selected item is unpublished or expires, it drops out of the public response without an error, and its ID stays in the configuration.
- Visitors never see hidden or empty sections. The statistics section stays empty until the institution enters its approved figures.

### Mapping the current homepage to data

The initial migration comes from `src/content/ar.ts`. Editing requires `home.edit` unless stated otherwise.

| Current static content | Field | What visitors see when it is missing |
|---|---|---|
| Hero heading | `hero.titleBefore, titleAccent, titleAfter` | Cannot be published empty |
| Intro text | `hero.lead` | The paragraph is hidden |
| Button and link | `hero.primaryLabel/Href`, `secondaryLabel/Href` | The button is hidden |
| Work locations | `hero.places` | The line is hidden |
| Three hero images | `hero.workerId, waterId, rigId` | The current image |
| About, services, work process | `sections[].entries` | The section is hidden |
| Projects | `projects` content (`projects.edit`) | The section is hidden |
| Header and footer links | `Menus` (`menus.edit`) | The current menus |
| Phone, email, address, Facebook, copyright | `Settings` (`settings.edit`) | The line is hidden |

### The English side

The English homepage and menus are stored separately from the Arabic ones and have addresses of their own, with the same bodies, responses, permissions and rules:

- `/admin/home/en`, `/admin/home/en/publish`, `/admin/home/en/discard` and `/admin/menus/en`.
- `/public/home/en` returns 404 until it is first published; visitors then see the built-in text of `src/content/en.ts`. `/public/menus/en` returns empty lists until first saved.
- No seed is needed: while nothing is saved, the server returns empty texts and the dashboard starts from the built-in ones.

Everything else is written in both languages in one place, and published together:

| What | English | Checked |
|---|---|---|
| Content of all five types | `fields.en`, plus `titleEn`, `nameEn`, `textEn` and `captionEn` in project rows | At `submit`, `publish` and `schedule` |
| Categories, tags, regions | `Term.nameEn` | On save |
| Media | `Media.altEn`, `Media.creditEn` | On save |
| Site texts | `Settings.en` | On save, only for the keys sent |

- While `settings.language` is `ar-en`, every filled Arabic text needs its English. Arabic text pasted into an English field (Arabic letters and no Latin letter) counts as missing. With `ar`, nothing is required.
- `en.title` and `en.summary` are always required. `en.blocks` is required when `blocks` has anything besides galleries. `en.author`, `en.organization`, `en.seoTitle` and `en.seoDescription` are optional. Departments need no English name.
- Errors use the field's name: `en.title`, `en.blocks`, `en.place` (for `location.name`), `en.stages`, `nameEn`, `altEn`, `en.address`.
- Always return the English keys, empty for older data. If a save arrives without `en`, keep the stored one. On creation and in `PATCH /admin/settings`, `en` may be partial and is merged.
- `en.blocks` follow the same rules as `blocks`, including media usage.
- Items already published or scheduled are not affected until they are next published.

## 8. Media

| Request | Permission | Response |
|---|---|---|
| `GET /admin/media?search&kind&folder&missingAlt&offset&limit` | `media.view` | `Page<Media>` |
| `GET /admin/media/folders` | `media.view` | `string[]` |
| `POST /admin/media`, a form with `file` and `folder` | `media.create` | `Media` |
| `PATCH /admin/media/:id` | `media.edit` | `Media` |
| `GET /admin/media/:id/usage` | `media.view` | `MediaUse[]` |
| `DELETE /admin/media/:id` | `media.delete` | `null` |

| Kind | Formats | Limit |
|---|---|---|
| `image` | JPG, PNG, WebP | 10 MB |
| `document` | PDF, DOCX, XLSX | 25 MB |

- Detect the file type from its content, not its name or `Content-Type`, and store it under a generated name. Do not accept SVG or HTML.
- `PATCH` accepts only `name, alt, altEn, credit, creditEn, folder, focal`.
- Remove EXIF data, especially location, and create WebP thumbnails. `focal` is the crop centre as percentages; the original file never changes.
- `url` is ready to display. The URL of a file that no published content uses must not be guessable.
- Deletion returns 409 if the file is used in the `live` copy of any content, in the published homepage, or as the site logo. Otherwise the frontend shows `usage` and asks for confirmation.
- Every image has two WebP copies next to the original, `480.webp` and `1200.webp`. The frontend uses the first in lists and cards and the second in articles, and falls back to the original if they are missing.
- Videos can never be uploaded (422 on `file`). The `video` block in the editor holds an external link only.
- For an item the user may not view, leave `href` empty. The label then appears without a link.
- `MediaUse.href` is a path inside the dashboard, such as `/news/news-41`.
- Store the files outside PostgreSQL (on disk or in object storage), and their metadata and relationships inside it.

## 9. Messages and complaints

| Request | Permission | Response |
|---|---|---|
| `GET /admin/messages?search&status&kind&offset&limit` | `messages.view` | `Page<Message>` |
| `GET /admin/messages/:id` | `messages.view` | `Message` |
| `PATCH /admin/messages/:id` | `messages.edit` | `Message` |
| `POST /admin/messages/:id/replies` with `{ text, internal }` | `messages.edit` | `Message` |
| `DELETE /admin/messages/:id` | `messages.delete` | `null` |

- `PATCH` accepts only `status, departmentId, assigneeId`. Assigning a message notifies the assignee.
- A public reply sets the status to `answered`, appears in tracking, and is emailed if there is an address. An internal note (`internal: true`) moves `new` to `open` and is **never shown to the visitor**.
- This is personal data: keep it out of technical logs. The activity log shows only the reference number.

## 10. Taxonomies, users and roles

| Request | Permission | Response |
|---|---|---|
| `GET /admin/taxonomies` | Any signed-in staff member | `Term[]` |
| `POST /admin/taxonomies`, `PATCH /admin/taxonomies/:id` | `taxonomies.create`, `edit` | `Term` |
| `DELETE /admin/taxonomies/:id` | `taxonomies.delete` | `null`, or 409 if in use |
| `GET /admin/users/names` | Any signed-in staff member | `[{ id, name, active }]`. Includes deactivated accounts so their names can be shown. Assigning to one returns 422 |
| `GET /admin/users` | `users.view` | `User[]` |
| `POST /admin/users` | `users.create` | `{ user, temporaryPassword }` |
| `PATCH /admin/users/:id` | `users.edit` | `User` |
| `POST /admin/users/:id/temporary-password` | `users.edit` | `{ temporaryPassword }`, or 409 once the account is active |
| `POST /admin/users/:id/send-reset` | `users.edit` | `null` |
| `DELETE /admin/users/:id` | `users.delete` | `null` |
| `GET /admin/roles` | `roles.view` | `Role[]` |
| `POST /admin/roles`, `PATCH /admin/roles/:id` | `roles.create`, `edit` | `Role` |
| `DELETE /admin/roles/:id` | `roles.delete` | `null` |

- `Term.kind` is `category, tag, region` or `department`. Names are unique within a kind, after Arabic normalisation.
- Creating a user generates a temporary password on the server, valid for 48 hours. The administrator sees it once, in the response. It is stored only as a hash and never logged.
- `User.pending` stays `true` until the owner verifies the email and chooses a password. After that, an administrator can only send a reset link. `send-reset` on a `pending` account returns 409.
- Errors are reported on `name, email, roleId`. Email addresses are unique, ignoring case.
- Deleting an account is final and keeps only its name, so the record of who did what is preserved: it stays in `/admin/users/names` with `active: false`, leaves `/admin/users`, and frees its email. Deleting your own account or the last system administrator returns 409. To block someone temporarily, deactivate the account (`active: false`).
- A built-in role (`system: true`), or a role still assigned to users, cannot be deleted: 409.
- Always keep at least one active system administrator account.

### Branches

Shown on the map of Libya on the homepage. They have no draft: every save reaches visitors at once.

| Request | Permission | Response |
|---|---|---|
| `GET /admin/branches` | `branches.view` | `Branch[]` in order, hidden ones included |
| `POST /admin/branches`, `PATCH /admin/branches/:id` | `branches.create`, `edit` | `Branch` |
| `PUT /admin/branches/order` with `{ ids }` | `branches.edit` | `Branch[]` in the new order, or 409 `version_conflict` if `ids` does not match the existing branches |
| `DELETE /admin/branches/:id` | `branches.delete` | `null` |

- `name`, `city`, `lat` and `lng` are required. The point must lie within latitude 19 to 33.5 and longitude 9 to 25.5. Report errors on `lat`.
- Every entry in `phones` is a complete Libyan number: 8 or 9 digits after removing `+218`, `00218` or the leading zero. Report errors on `phones`.
- `pageHref` is empty, or starts with `https://`, `/` or `#`.
- While `language` is `ar-en`, every filled Arabic text needs its English: `nameEn, cityEn, addressEn, hoursEn`.
- There is always exactly one main branch. The first branch becomes main, and saving a branch with `isMain: true` clears it on the others in the same transaction. Clearing it directly, or deleting the main branch while others exist, returns 409 `status_conflict`.
- The homepage calls them "Our service locations", and each has a page at `/pages/#/branches/:id`. `description`, `descriptionEn` and `mediaIds` fill it; `description` follows the English rule above.
- The page of a service, `/pages/#/services/:id`, reads `details`, `mediaIds` and `branchIds` from the entries of the homepage section `services`.
- The dashboard sends these new keys only after the server returns them.

## 11. Dashboard, activity, notifications and settings

| Request | Permission | Response |
|---|---|---|
| `GET /admin/dashboard` | Any signed-in staff member | `Dashboard` |
| `GET /admin/activity?search&module&userId&offset&limit` | `activity.view` | `Page<Activity>` |
| `GET /admin/notifications` | Session owner | `Notice[]`, latest 30 |
| `POST /admin/notifications/read` | Session owner | `null` |
| `GET /admin/settings` | Any signed-in staff member | `Settings` |
| `PATCH /admin/settings` | `settings.edit` | `Settings` |
| `GET /admin/redirects` | `settings.view` | `Redirect[]` |
| `POST /admin/redirects`, `DELETE /admin/redirects/:id` | `settings.edit` | `Redirect`, `null` |

- `Dashboard`: every count and list is limited to what the user may view. `users` is `null` for anyone without `users.view`. Anyone without `activity.view` sees only their own activity.
- `waiting` is what awaits the user's review, `mine` is their drafts and returned items (6 at most), and `upcoming` is scheduled items, soonest first.
- The activity log is append-only, with no endpoint to edit or delete entries. `Activity.action` is an Arabic past-tense verb such as «نشر», and `href` is a path inside the dashboard.
- The editor needs `allowedBlocks` from the settings, which is why every staff member can read them. Return `mailFrom` and `mailHost` empty to anyone without `settings.view`. Both are read-only: they are set on the server, and changing them returns 422.
- Backups are made by the database host. The frontend does not call `/admin/backups`.
- The mail password and service keys belong in the server environment, not in `Settings`.
- `analyticsConnected` is set by the server and stays `false` until a real source is connected. Do not send estimated traffic figures.
- Redirects: `from` starts with `/` and is unique; `to` is a path or an `https` URL. Prevent loops. Errors are reported on `from` and `to`.
- Backups: if this is not implemented yet, return 501 with an Arabic message and the frontend will display it.

## 12. Public endpoints

These need no session and read only from `live`.

| Request | Response |
|---|---|
| `GET /public/home` | The published `HomeConfig` |
| `GET /public/menus` | `Menus` |
| `GET /public/home/en`, `GET /public/menus/en` | The same for the English page; the homepage is 404 until published |
| `GET /public/settings` | `PublicSettings` |
| `GET /public/taxonomies` | `Term[]` |
| `GET /public/branches` | `Branch[]`, visible ones only, in order |
| `GET /public/media?ids=a,b` | `Media[]` |
| `GET /public/content/:type` | `Page<PublicItem>` |
| `GET /public/content/:type/:slug` | `PublicItem` or 404. Accepts a former `slug` and returns the item with its current one |
| `GET /public/redirects?from=/old-path` | `{ to, permanent }` or 404. Called only before the "not found" screen. `from` is the part after `/pages/#` |
| `GET /public/search?search=&lang=` | `Page<PublicItem>`, up to 50 results |
| `POST /public/messages` | `{ ref }` |
| `POST /public/messages/track` | `{ ref, status, createdAt, subject, replies: [{ at, text }] }` |

Content list filters: `search, categoryId, regionId, projectStatus, kind, from, to, ids, breaking, onHome, exclude, lang, offset, limit`.

- Order: pinned items first, then the most recently published. With `ids`, keep the requested order.
- `breaking=true` returns breaking news whose `breakingUntil` has not passed. `onHome=true` leaves out items an editor has removed from the homepage.
- `lang=en`, here and in `/public/search`, returns only items with an English title, and `search` then matches the English texts.
- Items past `expiresAt` disappear from lists, search and their direct link (404).
- `project.cost` is `null` unless `costPublic` is true, including in the raw response.
- `noindex` hides an item from both the site's own search and search engines. It stays in lists and opens from its link.
- Search: fewer than two characters returns an empty list. Title matches come before body matches.
- `PublicItem.fields.author` is a display name. Do not send `ownerId`, `history`, `status` or any staff ID, including `createdBy` in `/public/media`.
- `/public/media` returns only files used by published content, or what a signed-in user with `media.view` may see during a preview.

### Preview before publishing

Previews use `preview=true` and require a session and `view` permission on the record. Without them, return 401 or 403:

- `GET /public/content/:type/:id?preview=true`. Here the **item ID** takes the place of `slug`, and the response is built from `fields`.
- `GET /public/home?preview=true` returns the draft, and `GET /public/home/en?preview=true` the English one.

Send preview responses with `Cache-Control: no-store`.

### Messages

```http
POST /public/messages

{ "kind": "complaint", "name": "…", "phone": "…", "email": "", "city": "", "subject": "…", "body": "…" }
```

```json
{ "status": true, "message": "", "data": { "ref": "JW-2026-0003" } }
```

- `name, subject, body` are required, along with at least one of `phone` and `email` (the error goes on `phone`).
- Tracking takes `{ ref, contact }`, where `contact` is the phone or email the visitor used. Any mismatch returns 404 with one fixed message. Reference numbers are sequential, so limit attempts strictly per IP address and per reference number.

### Maintenance

While `maintenance` is on, keep `/public/settings` working and include `maintenanceMessage`. The frontend shows a maintenance screen instead of every public page. Previews and the dashboard stay available to staff.

## 13. Security

- **Password storage:** Argon2id or equivalent. Sessions use a random token that is stored hashed, in an `HttpOnly; Secure; SameSite=Lax` cookie, and the token is renewed after sign-in.
- **CSRF:** reject every non-`GET` dashboard or session request whose `X-CSRF-Token` does not match the `csrf` cookie tied to the session. `POST /auth/login` and the `/public` endpoints must work before that cookie exists.
- **Rate limits** (429): sign-in, verification codes, account recovery, sending messages, tracking messages, and public search.
- **SQL:** parameterised queries only, with a database account that has the minimum privileges.
- **Secrets** stay in the server environment and never appear in logs, examples or responses.
- **Input validation** on the server for every field, with length limits, rejecting unknown keys.

## 14. PostgreSQL notes

These are suggestions from the frontend side. The decision belongs to the backend team.

| Table | Notes |
|---|---|
| `users`, `roles`, `role_grants`, `user_overrides`, `sessions` | `role_grants` is unique on (role, module, action) |
| `content` | Columns for status, owner, department, dates and `version`, plus JSONB columns `fields` and `live` |
| `content_versions`, `content_history`, `content_assignees`, `content_locks` | Version number is unique per item |
| `terms`, `content_terms` | Foreign keys instead of IDs inside JSONB |
| `media`, `media_usage` | `media_usage` separates draft use from published use; the deletion rule depends on it |
| `home_state`, `menus`, `settings`, `redirects` | |
| `branches` | A position column, and a partial unique index that allows one main branch |
| `messages`, `message_replies` | `ref` is numbered per year, with no duplicates under concurrency |
| `activity`, `notifications` | Activity is append-only |

- JSONB suits `blocks` because their structure varies. Keep core relationships (owner, category, media) in columns and tables.
- `slug` is unique on (type, `slug`), for both the working and the published copy.
- Use `timestamptz` for moments and `date` for calendar days. Encoding is UTF-8.
- Indexes: (type, status, `updated_at`); (type, `published_at`) for published items; `scheduled_at` for scheduled items; and a trigram or full-text index on the normalised Arabic text.
- An action and the version, activity entry, notifications and redirect that come with it belong in one transaction. Any failure rolls back all of them.

## 15. Acceptance tests

- [ ] The server runs with PostgreSQL while MongoDB is offline, and closes its connection cleanly.
- [ ] A post with an Arabic title, an image, a link and a location is unchanged after a restart.
- [ ] A forced failure in the middle of publishing leaves no partial version, notification or redirect.
- [ ] A news contributor gets 403 when editing someone else's article by direct request, and does not see it in the list.
- [ ] A visitor gets 404 for a draft's link and 401 for it with `preview=true`, and the draft does not appear in search.
- [ ] Editing a published article does not change what visitors see until the edit is approved.
- [ ] Two saves with the same version: the first succeeds and the second gets 409.
- [ ] A 10:00 Tripoli time is stored as 08:00 UTC and published on time with no browser open.
- [ ] Two servers running together do not publish a scheduled item twice.
- [ ] Changing the `slug` of a published article redirects the old link.
- [ ] Deleting an image used in published content returns 409.
- [ ] An HTML file named `.jpg` is rejected.
- [ ] A `<script>` in a paragraph, or a `javascript:` link, never reaches the visitor.
- [ ] An unauthorised project cost does not appear in the raw public response.
- [ ] An internal note does not appear in message tracking.
- [ ] A user with `users.edit` cannot grant a permission they do not hold.
- [ ] Deactivating an account ends its sessions immediately.
- [ ] A temporary password alone never starts a session, and stops working once a new one is chosen.
- [ ] While `language` is `ar-en`, an item without its English texts saves as a draft and returns 422 on `en.*` when published.
- [ ] The frontend, running with `VITE_API_URL`, completes a full cycle: draft, review, return, approve, publish.

## Appendix A: Default permissions

`*` means every action the module has. Anything not listed is denied. Use the Arabic name as the stored role name. The exceptions are `purge`, `messages.delete` and `users.delete`: by default only `sysadmin` has them.

| Role | Arabic name | `id` | Modules | Actions | Scope |
|---|---|---|---|---|---|
| System Administrator | مدير النظام | `sysadmin` | `news` `posts` `projects` `pages` `documents` `home` `menus` `media` `messages` `taxonomies` `branches` `users` `roles` `settings` `activity` | `*` | `all` |
| Site Administrator | مدير الموقع | `siteadmin` | `news` `posts` `projects` `pages` `documents` `home` `menus` `media` `taxonomies` `branches` `messages` `activity` | `*` | `all` |
| Site Administrator | مدير الموقع | `siteadmin` | `settings` | `view` | `all` |
| Editor-in-Chief | رئيس التحرير | `chief` | `news` `posts` `projects` `pages` `documents` | `view` `edit` `review` `approve` `publish` `schedule` `archive` `export` | `all` |
| Editor-in-Chief | رئيس التحرير | `chief` | `home` | `*` | `all` |
| Editor-in-Chief | رئيس التحرير | `chief` | `media` `taxonomies` `branches` | `view` `create` `edit` | `all` |
| Editor-in-Chief | رئيس التحرير | `chief` | `activity` | `view` | `all` |
| News Contributor | محرر أخبار | `news` | `news` | `view` `create` `edit` `delete` `restore` | `own` |
| News Contributor | محرر أخبار | `news` | `media` | `view` `create` | `all` |
| News Contributor | محرر أخبار | `news` | `taxonomies` | `view` | `all` |
| Posts Contributor | محرر منشورات | `posts` | `posts` | `view` | `department` |
| Posts Contributor | محرر منشورات | `posts` | `posts` | `create` `edit` `delete` `restore` | `own` |
| Posts Contributor | محرر منشورات | `posts` | `media` | `view` `create` | `all` |
| Posts Contributor | محرر منشورات | `posts` | `taxonomies` | `view` | `all` |
| Project Officer | مسؤول مشاريع | `projects` | `projects` | `view` `export` | `all` |
| Project Officer | مسؤول مشاريع | `projects` | `projects` | `create` `edit` | `department` |
| Project Officer | مسؤول مشاريع | `projects` | `media` | `view` `create` | `all` |
| Project Officer | مسؤول مشاريع | `projects` | `taxonomies` | `view` | `all` |
| Page Editor | محرر صفحات | `pages` | `pages` `taxonomies` | `view` | `all` |
| Page Editor | محرر صفحات | `pages` | `pages` | `edit` | `own` |
| Page Editor | محرر صفحات | `pages` | `home` | `view` `edit` | `all` |
| Page Editor | محرر صفحات | `pages` | `media` | `view` `create` | `all` |
| Media Manager | مسؤول وسائط | `media` | `media` | `*` | `all` |
| Communications Officer | مسؤول تواصل | `comms` | `messages` | `*` | `department` |
| Viewer | مشاهد | `viewer` | `news` `posts` `projects` `pages` `documents` | `view` `export` | `all` |
| Viewer | مشاهد | `viewer` | `activity` | `view` | `all` |

Actions available in each module:

| Module | Actions |
|---|---|
| `news` | `view` `create` `edit` `delete` `restore` `review` `approve` `publish` `schedule` `archive` `export` `purge` |
| `posts` | `view` `create` `edit` `delete` `restore` `review` `approve` `publish` `schedule` `archive` `export` `purge` |
| `projects` | `view` `create` `edit` `delete` `restore` `review` `approve` `publish` `schedule` `archive` `export` `purge` |
| `pages` | `view` `create` `edit` `delete` `restore` `review` `approve` `publish` `schedule` `archive` `export` `purge` |
| `documents` | `view` `create` `edit` `delete` `restore` `review` `approve` `publish` `schedule` `archive` `export` `purge` |
| `home` | `view` `edit` `publish` |
| `menus` | `view` `edit` |
| `media` | `view` `create` `edit` `delete` |
| `messages` | `view` `edit` `export` `delete` |
| `taxonomies` | `view` `create` `edit` `delete` |
| `branches` | `view` `create` `edit` `delete` |
| `users` | `view` `create` `edit` `delete` |
| `roles` | `view` `create` `edit` `delete` |
| `settings` | `view` `edit` |
| `activity` | `view` `export` |

## Appendix B: Types

Copied from `src/cms/types.ts` in the frontend project. Any change must be made in both places.

```ts
export type ContentType = 'news' | 'posts' | 'pages' | 'projects' | 'documents'

/** Languages of the public site. */
export type Lang = 'ar' | 'en'

export type Status =
  | 'draft'
  | 'in_review'
  | 'changes_requested'
  | 'scheduled'
  | 'published'
  | 'unpublished'
  | 'archived'
  | 'trashed'

export interface Place {
  name: string
  lat: number | null
  lng: number | null
}

export type BlockData =
  | { type: 'paragraph'; html: string }
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'quote'; text: string; cite: string }
  | { type: 'table'; header: boolean; rows: string[][] }
  | { type: 'image'; mediaId: string; caption: string }
  | { type: 'gallery'; mediaIds: string[] }
  | { type: 'video'; url: string; caption: string }
  | { type: 'file'; mediaId: string; label: string }
  | { type: 'button'; label: string; href: string }
  | { type: 'map'; places: Place[] }

export type BlockType = BlockData['type']
export type Block = BlockData & { id: string }

export type ProjectStatus = 'planned' | 'ongoing' | 'completed' | 'stopped'

export interface Stage {
  id: string
  title: string
  titleEn?: string
  date: string
  done: boolean
}

export interface ProjectFields {
  kind: string
  objectives: string
  city: string
  regionId: string
  location: Place
  supervisor: string
  implementer: string
  startDate: string
  expectedEnd: string
  actualEnd: string
  status: ProjectStatus
  progress: number | null
  stages: Stage[]
  sites: { name: string; nameEn?: string; code: string }[]
  updates: { id: string; date: string; text: string; textEn?: string }[]
  beforeAfter: { id: string; beforeId: string; afterId: string; caption: string; captionEn?: string }[]
  reportIds: string[]
  cost: number | null
  costPublic: boolean
}

export type DocumentKind = 'decision' | 'circular' | 'law' | 'tender' | 'report' | 'form'

export interface DocumentFields {
  kind: DocumentKind
  number: string
  issuedAt: string
  deadline: string
  fileId: string
}

export interface NewsFields {
  source: string
  sourceUrl: string
  breaking: boolean
  breakingUntil: string
  onHome: boolean
}

/**
 * English copy of an item. Every Arabic text needs its English before the item goes to review or online;
 * `seoTitle`, `seoDescription`, `author` and `organization` are optional. Unused texts stay empty.
 */
export interface EnglishFields {
  title: string
  subtitle: string
  summary: string
  seoTitle: string
  seoDescription: string
  author: string
  organization: string
  blocks: Block[]
  /** News only. */
  source: string
  /** Projects only, from here on. */
  kind: string
  objectives: string
  city: string
  /** English of `project.location.name`. */
  place: string
  supervisor: string
  implementer: string
}

/** Everything an editor can change, and everything a version stores. */
export interface Fields {
  title: string
  subtitle: string
  summary: string
  slug: string
  coverId: string
  author: string
  organization: string
  categoryId: string
  tags: string[]
  blocks: Block[]
  seoTitle: string
  seoDescription: string
  noindex: boolean
  expiresAt: string
  news?: NewsFields
  project?: ProjectFields
  document?: DocumentFields
  /** Missing while the server does not know it yet. */
  en?: EnglishFields
}

export interface ReviewNote {
  id: string
  by: string
  at: string
  action: string
  text: string
}

export interface ContentItem {
  id: string
  type: ContentType
  /** Working copy. */
  fields: Fields
  /** Status of the working copy. */
  status: Status
  /** What visitors see now; null when nothing is public. */
  live: Fields | null
  publishedAt: string
  scheduledAt: string
  pinned: boolean
  featured: boolean
  ownerId: string
  assigneeIds: string[]
  departmentId: string
  createdAt: string
  updatedAt: string
  updatedBy: string
  /** Optimistic lock; send it back on every write. */
  version: number
  history: ReviewNote[]
  /** Status before trash, so restoring returns the item to it. */
  previousStatus?: Status
}

export interface PublicItem {
  id: string
  type: ContentType
  fields: Fields
  publishedAt: string
  pinned: boolean
  featured: boolean
}

export interface Version {
  n: number
  at: string
  by: string
  note: string
  fields: Fields
}

export type ContentAction =
  | 'submit'
  | 'withdraw'
  | 'return'
  | 'publish'
  | 'schedule'
  | 'unschedule'
  | 'unpublish'
  | 'archive'
  | 'trash'
  | 'restore'
  | 'duplicate'
  | 'pin'
  | 'unpin'
  | 'feature'
  | 'unfeature'
  | 'assign'

export type MediaKind = 'image' | 'document'
export interface Media {
  id: string
  kind: MediaKind
  name: string
  url: string
  alt: string
  altEn?: string
  credit: string
  creditEn?: string
  folder: string
  size: number
  width: number
  height: number
  focal: { x: number; y: number }
  createdAt: string
  createdBy: string
}
export interface MediaUse {
  label: string
  href: string
  live: boolean
}

export type Module =
  | ContentType
  | 'home'
  | 'menus'
  | 'media'
  | 'messages'
  | 'taxonomies'
  | 'branches'
  | 'users'
  | 'roles'
  | 'settings'
  | 'activity'
export type Action =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'restore'
  | 'review'
  | 'approve'
  | 'publish'
  | 'schedule'
  | 'archive'
  | 'export'
  /** Deletes for good what is already in the trash. */
  | 'purge'
export type Scope = 'own' | 'department' | 'all'
export type Grants = Partial<Record<Module, Partial<Record<Action, Scope>>>>

export interface Role {
  id: string
  name: string
  description: string
  system: boolean
  grants: Grants
}
export interface Override {
  module: Module
  action: Action
  scope: Scope | 'none'
  reason: string
}
export interface User {
  id: string
  name: string
  email: string
  roleId: string
  departmentId: string
  active: boolean
  twoFactor: boolean
  /** Has not verified the email and replaced the temporary password yet. */
  pending: boolean
  lastSeen: string
  overrides: Override[]
}
export interface Session {
  user: User
  role: Role
  grants: Grants
}

export type TermKind = 'category' | 'tag' | 'region' | 'department'
export interface Term {
  id: string
  kind: TermKind
  name: string
  /** Departments are not shown to visitors and may leave it empty. */
  nameEn?: string
  /** Content type a category belongs to; empty means all. */
  scope: ContentType | ''
}

/** A place where the institution serves people: a point on the homepage map with a page of its own. */
export interface Branch {
  id: string
  name: string
  city: string
  address: string
  hours: string
  /** English of the four texts above. */
  nameEn: string
  cityEn: string
  addressEn: string
  hoursEn: string
  /** Which heading of the list it stands under. */
  group: 'tripoli' | 'outside'
  /** Exactly one is the main one; it is selected when the page opens. */
  isMain: boolean
  lat: number
  lng: number
  phones: string[]
  /** An extra link on its page; empty when there is none. */
  pageHref: string
  /** What its page tells visitors. These three are missing until the server knows them. */
  description?: string
  descriptionEn?: string
  mediaIds?: string[]
  visible: boolean
}

export type MessageKind = 'message' | 'complaint' | 'suggestion'
export type MessageStatus = 'new' | 'open' | 'answered' | 'closed'
export interface Message {
  id: string
  ref: string
  kind: MessageKind
  status: MessageStatus
  name: string
  phone: string
  email: string
  city: string
  subject: string
  body: string
  createdAt: string
  departmentId: string
  assigneeId: string
  thread: { id: string; at: string; by: string; text: string; internal: boolean }[]
}

export type HomeSectionId =
  | 'about'
  | 'services'
  | 'projects'
  | 'process'
  | 'news'
  | 'quicklinks'
  | 'stats'
  | 'gallery'
  | 'partners'
export interface HomeEntry {
  id: string
  title: string
  body: string
  /** Tags for services, example for process steps, link for quick links and partners. */
  extra: string
  mediaId: string
  /** The page of a service: its explanation, photos and locations. Missing until the server knows them. */
  details?: string
  mediaIds?: string[]
  branchIds?: string[]
}
export interface HomeSection {
  id: HomeSectionId
  visible: boolean
  label: string
  titleBefore: string
  titleAccent: string
  titleAfter: string
  intro: string
  mode: 'auto' | 'manual'
  count: number
  itemIds: string[]
  entries: HomeEntry[]
}
export interface HomeConfig {
  hero: {
    titleBefore: string
    titleAccent: string
    titleAfter: string
    lead: string
    primaryLabel: string
    primaryHref: string
    secondaryLabel: string
    secondaryHref: string
    places: string[]
    workerId: string
    waterId: string
    rigId: string
  }
  sections: HomeSection[]
}
export interface HomeState {
  draft: HomeConfig
  live: HomeConfig
  dirty: boolean
  updatedAt: string
  updatedBy: string
  version: number
}

export interface MenuLink {
  id: string
  label: string
  hint: string
  href: string
  visible: boolean
}
export interface Menus {
  header: MenuLink[]
  footer: MenuLink[]
}

/** Settings that hold sentences or names, and so exist in both languages. */
export interface SettingsText {
  siteName: string
  siteDescription: string
  address: string
  hours: string
  followNote: string
  rights: string
  seoTitle: string
  seoDescription: string
  maintenanceMessage: string
}

export interface Settings {
  siteName: string
  siteDescription: string
  logoId: string
  faviconId: string
  email: string
  phone: string
  address: string
  hours: string
  mapLat: number | null
  mapLng: number | null
  facebook: string
  youtube: string
  x: string
  followNote: string
  rights: string
  seoTitle: string
  seoDescription: string
  indexing: boolean
  notifyReview: boolean
  notifyMessages: boolean
  mailFrom: string
  mailHost: string
  language: 'ar' | 'ar-en'
  maintenance: boolean
  maintenanceMessage: string
  analyticsConnected: boolean
  requireTwoFactor: boolean
  separateApprover: boolean
  allowedBlocks: Record<ContentType, BlockType[]>
  /** Missing while the server does not know it yet. */
  en?: SettingsText
}

/** What visitors may read; the rest of Settings stays inside the dashboard. */
export type PublicSettings = Omit<
  Settings,
  | 'notifyReview'
  | 'notifyMessages'
  | 'mailFrom'
  | 'mailHost'
  | 'analyticsConnected'
  | 'requireTwoFactor'
  | 'separateApprover'
  | 'allowedBlocks'
>

/** Tells the two kinds of 409 apart: someone saved a newer copy, or the item's status forbids the change. */
export type ErrorCode = 'version_conflict' | 'status_conflict'

/** A member of staff in pick lists and next to what they did. Deactivated accounts stay, for their names. */
export interface Person {
  id: string
  name: string
  active: boolean
}

export interface Redirect {
  id: string
  from: string
  to: string
  permanent: boolean
}

export interface Activity {
  id: string
  at: string
  by: string
  action: string
  module: Module
  target: string
  href: string
  detail: string
}
export interface Notice {
  id: string
  at: string
  text: string
  href: string
  read: boolean
}

export interface Page<T> {
  totalCount: number
  results: T[]
}

export interface Dashboard {
  counts: { type: ContentType; total: number; published: number }[]
  pipeline: { draft: number; in_review: number; changes_requested: number; scheduled: number; published: number }
  waiting: ContentItem[]
  mine: ContentItem[]
  upcoming: ContentItem[]
  users: number | null
  messages: Message[]
  newMessages: number
  activity: Activity[]
}
```
