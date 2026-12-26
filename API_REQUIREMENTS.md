# متطلبات واجهة API

عقد الربط بين واجهة موقع الجهاز التنفيذي لحفر وصيانة آبار المياه ولوحة إدارته، وبين الخادم. الواجهة مبنية على هذا العقد، فإذا وفّر الخادم ما هنا عملت دون تعديل في الشاشات.

**التقنية المعتمدة:** Epic API من Oridune بلغة TypeScript على Deno، وقاعدة PostgreSQL وحدها. يجب أن يعمل النظام دون خدمة MongoDB.

## المحتويات

1. [القرارات المؤكدة](#1-القرارات-المؤكدة)
2. [طريقة الربط](#2-طريقة-الربط)
3. [القواعد العامة](#3-القواعد-العامة)
4. [الدخول والجلسات](#4-الدخول-والجلسات)
5. [الصلاحيات](#5-الصلاحيات)
6. [المحتوى والمراجعة والنشر](#6-المحتوى-والمراجعة-والنشر)
7. [الصفحة الرئيسية والقوائم](#7-الصفحة-الرئيسية-والقوائم)
8. [الوسائط](#8-الوسائط)
9. [الرسائل والشكاوى](#9-الرسائل-والشكاوى)
10. [التصنيفات والمستخدمون والأدوار](#10-التصنيفات-والمستخدمون-والأدوار)
11. [لوحة البداية والنشاط والإشعارات والإعدادات](#11-لوحة-البداية-والنشاط-والإشعارات-والإعدادات)
12. [الواجهة العامة للزوار](#12-الواجهة-العامة-للزوار)
13. [الأمان](#13-الأمان)
14. [ملاحظات PostgreSQL](#14-ملاحظات-postgresql)
15. [اختبارات القبول](#15-اختبارات-القبول)
16. [ملحق أ: الصلاحيات الافتراضية](#ملحق-أ-الصلاحيات-الافتراضية)
17. [ملحق ب: الأنواع](#ملحق-ب-الأنواع)

## 1. القرارات المؤكدة

راجعنا توثيق Epic المنشور. هذا ما وجدناه فيه:

- المسارات تحت `/api/<controller>/`، والإصدار يُرسل في ترويسة `X-API-Version` وليس في الرابط.
- الردود تُبنى عبر `Response.status()` و`.message()` و`.data()` و`.statusCode()`.
- قالب CRUD يقبل `filters, range, search, sort, project, offset, limit, includeTotalCount` ويعيد `{ totalCount, results }`.
- المسارات غير محمية افتراضيًا، فالحماية تُضاف صراحةً.

وهذه نقاط لم يحسمها التوثيق، وأكدها فريق الخادم في `FRONTEND_CHANGES.md` كما افترضتها الواجهة:

| النقطة | القيمة المؤكدة | مكان التغيير في الواجهة |
|---|---|---|
| أسماء حقول غلاف الرد | `{ status, message, data, errors, code }`، و`code` اختياري | `src/cms/http.ts` |
| شكل أخطاء الحقول | `errors` كائن: اسم الحقل ثم رسالة عربية | `src/cms/http.ts` |
| الجلسة | كوكي `HttpOnly` يضعه الخادم | `src/cms/http.ts` |
| CSRF | كوكي `csrf` مقروء، يعاد في ترويسة `X-CSRF-Token` | `src/cms/http.ts` |
| الفلاتر | معاملات مسماة مباشرة مثل `?status=draft`، لا كائن `filters` | `src/cms/api.ts` |
| `X-API-Version` | اختياري. دونه يستخدم الخادم أحدث إصدار | `src/cms/http.ts` |
| رفع الملفات | طلب `multipart/form-data` واحد لكل ملف | `src/cms/api.ts` |

المصادر: [architecture](https://epic.oridune.com/architecture.md)، [controllers](https://epic.oridune.com/overview/controllers.md)، [versioning](https://epic.oridune.com/techniques/versioning.md)، [blog-api-crud](https://epic.oridune.com/examples/blog-api-crud.md)، [authentication](https://epic.oridune.com/examples/authentication.md).

## 2. طريقة الربط

```bash
# .env.local في مشروع الواجهة
VITE_API_URL=https://example.test/api
```

- كل المسارات في هذا الملف تأتي بعد `VITE_API_URL`. مثال: `GET /public/menus` يصبح `https://example.test/api/public/menus`.
- عند ضبط المتغير تتوقف البيانات التجريبية كليًا، وتدخل `/admin/` و`/pages/` في البناء.
- **المفضل أن تكون الواجهة وAPI على النطاق نفسه** عبر وكيل عكسي. الواجهة تقرأ كوكي `csrf` من JavaScript، ولن تراه إذا وُضع لنطاق آخر.
- إذا اختلف الأصل (نطاق فرعي مثلًا) فاضبط `Domain` للكوكي على النطاق الأب، واسمح في CORS بأصل محدد مع `Access-Control-Allow-Credentials: true` والترويستين `Content-Type` و`X-CSRF-Token`. لا يصح `*` مع الكوكي.

### ترتيب مقترح للتنفيذ

1. الدخول و`/auth/me` والصلاحيات.
2. المحتوى مع الإجراءات والنسخ والأقفال.
3. الوسائط والتصنيفات.
4. مسارات الزوار.
5. الصفحة الرئيسية والقوائم والإعدادات.
6. الرسائل والمستخدمون والأدوار، ثم النشاط والإشعارات.

## 3. القواعد العامة

### الغلاف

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

- تعرض الواجهة `message` للموظف كما هي، فاكتبها بعربية واضحة تذكر ما يفعله. لا ترسل تفاصيل تقنية أو نص خطأ قاعدة البيانات.
- مفاتيح `errors` هي أسماء الحقول المذكورة في هذا الملف، وتظهر تحت الحقل نفسه.
- الطلب الذي لا يعيد بيانات يرد `"data": null` مع 200.

### رموز الحالة

| الرمز | متى | ما تفعله الواجهة |
|---|---|---|
| 401 | لا جلسة أو انتهت، أو بيانات دخول خاطئة | تعود إلى شاشة الدخول |
| 403 | لا صلاحية على هذا السجل | رسالة منع |
| 404 | غير موجود، أو غير منشور لطلب الزائر | «لم نجد هذا العنصر» |
| 409 | إصدار قديم، أو حالة لا تسمح بالإجراء | يتوقف الأمر على `code` كما يلي |
| 413 | ملف أكبر من المسموح | رسالة |
| 422 | حقول ناقصة أو غير صحيحة | تظهر `errors` تحت الحقول |
| 429 | محاولات كثيرة | رسالة انتظار |

في `PATCH /admin/content/:type/:id` يحدد `code` ما يفعله المحرر عند 409:

| `code` | ما يفعله المحرر |
|---|---|
| `version_conflict` | يوقف الحفظ ويختار الموظف إحدى النسختين |
| `status_conflict` | يوقف الحفظ، ويعرض `message`، ويعيد تحميل العنصر، ثم يعرض حفظ ما لم يُحفظ في مسودة مستقلة |
| غير موجود | مثل `version_conflict` |

لا تستخدم 409 لأخطاء الحقول.

### القوائم

المعاملات `offset` (يبدأ من 0) و`limit` (الافتراضي 20، والأقصى 100). الرد دائمًا:

```json
{ "totalCount": 42, "results": [] }
```

`totalCount` بعد الفلترة وتطبيق نطاق الصلاحية، وقبل التقسيم إلى صفحات.

### التواريخ والقيم الفارغة

- اللحظات: ISO 8601 بتوقيت UTC مثل `2026-12-23T08:00:00.000Z`. الواجهة تعرضها وتدخلها بتوقيت `Africa/Tripoli`.
- الأيام: `YYYY-MM-DD` دون وقت، وتشمل `startDate, expectedEnd, actualEnd, issuedAt, deadline` وتواريخ مراحل المشروع وتحديثاته.
- `expiresAt` و`breakingUntil` و`scheduledAt` و`publishedAt` لحظات، لا أيام.
- معاملات `from` و`to` أيام بتوقيت طرابلس، والطرفان مشمولان.
- النص والتاريخ الفارغ `""` وليس `null`. القيم `null` للأرقام الاختيارية و`live` فقط، كما في الملحق ب.
- أعد كل الحقول دائمًا، حتى الفارغة.

### البحث العربي

وحّد النص والاستعلام قبل المقارنة: احذف التشكيل والتطويل، واجعل `أ إ آ` ← `ا`، و`ى` ← `ي`، و`ة` ← `ه`. البحث جزئي، فكلمة «مياه» تطابق «المياه».

## 4. الدخول والجلسات

| الطلب | الجسم | الرد |
|---|---|---|
| `POST /auth/login` | `{ email, password }` | `{ twoFactor: false, session }` أو `{ twoFactor: true, challenge, firstLogin }` |
| `POST /auth/verify` | `{ challenge, code }` | `Session`، أو `{ setup }` عند أول دخول |
| `POST /auth/resend` | `{ challenge }` | `{ challenge }` جديد |
| `POST /auth/activate` | `{ token, password }` | `Session` |
| `POST /auth/forgot` | `{ email }` | `null` |
| `POST /auth/reset` | `{ token, password }` | `null` |
| `POST /auth/logout` | `{}` | `null` |
| `GET /auth/me` | | `Session` أو 401 |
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

- `session.grants` هي الصلاحيات **الفعلية** بعد تطبيق استثناءات المستخدم على الدور. عليها تعتمد الواجهة في إظهار الأزرار.
- رسالة فشل الدخول واحدة سواء أخطأ البريد أم كلمة المرور. الحساب الموقوف يرد 403 بعد صحة كلمة المرور فقط.
- `/auth/forgot` يرد النجاح نفسه وإن لم يكن البريد مسجلًا.
- رابط الاستعادة المرسل بالبريد: `https://<الموقع>/admin/#/?reset=<token>`. الرمز لمرة واحدة، ومدته قصيرة.
- `code` من 5 أرقام، والخطأ فيه 422 على الحقل `code`. `challenge` قصير العمر ولمرة واحدة، ويتوقف بعد 5 محاولات خاطئة.
- `/auth/resend` يرسل رمزًا جديدًا ويبطل السابق. مرة واحدة في الدقيقة، وإلا 429.
- **أول دخول بكلمة مؤقتة:** لا جلسة قبل التحقق من البريد. `login` يرد `firstLogin: true` ويرسل الرمز، ثم `verify` يرد `{ setup }` دون كوكي، ثم `activate` يأخذ `setup` في `token` مع كلمة المرور الجديدة ويفتح الجلسة. كلمة مطابقة للمؤقتة ترد 422 على `password`، و`setup` المنتهي يرد 401.
- الكلمة المؤقتة المنتهية ترد 403 بعد صحتها فقط.
- كلمة المرور 12 حرفًا على الأقل، والخطأ على الحقل `next` أو `password`. الخطأ في الحالية على `current`.
- تغيير كلمة المرور أو استعادتها أو إيقاف الحساب ينهي جلسات المستخدم الأخرى.
- رمز التحقق بخطوتين يصل بالبريد. لا يُستخدم تطبيق مصادقة.
- عند `settings.requireTwoFactor` يُطلب الرمز من كل الحسابات.

## 5. الصلاحيات

الصلاحية = وحدة × إجراء ← نطاق. **غياب الصلاحية يعني المنع.** إخفاء الأزرار في الواجهة للراحة فقط، والفحص الملزم على الخادم في كل طلب وعلى السجل نفسه.

| النطاق | يسمح إذا |
|---|---|
| `own` | المستخدم `ownerId` أو `assigneeId` أو ضمن `assigneeIds` |
| `department` | ما سبق، أو `departmentId` للسجل يساوي إدارة المستخدم وليس فارغًا |
| `all` | دائمًا |

- يُطبق النطاق على الأخبار والمنشورات والمشاريع والصفحات والوثائق والرسائل. باقي الوحدات بلا مالك، فوجود الصلاحية يكفي.
- القوائم والأعداد والتقويم والتصدير تعيد السجلات المسموح بعرضها وحدها.
- `overrides` استثناءات فردية: `scope: "none"` يسحب الصلاحية، وأي نطاق آخر يحل محل نطاق الدور. لكل استثناء `reason`.
- لا يمنح أحد صلاحية لا يملكها، لا عبر دور ولا عبر استثناء.
- لا يوقف المستخدم حسابه ولا يغيّر دوره بنفسه، ودور `sysadmin` لا يُعدّل: كلاهما 409.
- `export`: تصدير CSV يتم في المتصفح من مسار القائمة نفسه، على دفعات من 100. تصدير PDF وExcel غير موجود في الواجهة.

الأدوار العشرة الابتدائية في [الملحق أ](#ملحق-أ-الصلاحيات-الافتراضية).

## 6. المحتوى والمراجعة والنشر

`:type` واحد من `news, posts, projects, pages, documents`.

### الفكرة الأساسية

لكل عنصر نسختان:

- `fields` نسخة العمل التي يعدّلها الموظف، و`status` حالتها.
- `live` النسخة المعتمدة التي يراها الزائر، أو `null`.

تعديل عنصر منشور يغيّر `fields` ويعيد `status` إلى `draft`، **وتبقى `live` كما هي** حتى يُعتمد التعديل. لا يقرأ أي مسار عام من `fields`، إلا المعاينة المصرّح بها.

### المسارات

| الطلب | الصلاحية | الرد |
|---|---|---|
| `GET /admin/content/:type` | `view` | `Page<ContentItem>` |
| `POST /admin/content/:type` جسمه `{ fields }` جزئية | `create` | `ContentItem` |
| `GET /admin/content/:type/:id` | `view` | `{ item, lockedBy }` |
| `PATCH /admin/content/:type/:id` جسمه `{ fields, version, autosave }` | `edit` | `ContentItem` |
| `POST /admin/content/:type/:id/actions` | حسب الإجراء | `ContentItem` |
| `DELETE /admin/content/:type/:id` | `<type>.purge` | `null`. من المحذوفات فقط، وإلا 409 |
| `GET /admin/content/:type/:id/versions` | `view` | `Version[]` الأحدث أولًا |
| `POST /admin/content/:type/:id/versions/:n/restore` جسمه `{ version }` | `edit` | `ContentItem` |
| `POST /admin/content/:type/:id/lock` | `edit` | `{ lockedBy }` |
| `DELETE /admin/content/:type/:id/lock` | صاحب القفل | `null` |
| `GET /admin/reviews` | `review` | `Page<ContentItem>` بحالة `in_review` لكل الأنواع |
| `GET /admin/calendar?from&to` | `view` | `ContentItem[]` حسب `scheduledAt` وإلا `publishedAt` |

فلاتر القائمة:

| المعامل | القيم |
|---|---|
| `view` | `active` (الافتراضي، دون المؤرشف والمحذوف)، `archived`، `trashed` |
| `search` | في العنوان والملخص والنص |
| `status` | أي حالة، أو `live` لما له نسخة منشورة |
| `categoryId`, `projectStatus`, `kind` | مطابقة تامة، و`kind` لنوع الوثيقة |
| `sort` | `updatedAt`, `title`, `publishedAt`، وقبلها `-` للتنازلي. الافتراضي `-updatedAt` |

### الإنشاء والحفظ

- عند الإنشاء ترسل الواجهة العنوان باللغتين غالبًا: `{ title, en: { title } }`. يكمل الخادم باقي الحقول بقيم فارغة، ويولّد `slug` من العنوان، ويضبط `ownerId` و`departmentId` من صاحب الجلسة.
- `fields` في الحفظ كاملة وليست جزئية. تجاهل أي حقل آخر، ولا تقبل `status` أو `live` أو `ownerId` من العميل.
- `version` رقم الإصدار الذي فتحه الموظف. إن لم يطابق المخزن فالرد 409 مع اسم من حفظ بعده. افحصه وارفعه في العملية نفسها.
- الحفظ التلقائي (`autosave: true`) كل 1.5 ثانية من توقف الكتابة. لا ينشئ نسخة ولا سطرًا في سجل النشاط، ولا يتحقق من اكتمال الحقول. الحفظ اليدوي ينشئ الاثنين.
- لا يُحفظ عنصر `scheduled` أو `archived` أو `trashed`، ولا `in_review` إلا ممن يملك `review`. الرد 409 مع `status_conflict`.
- يُكوَّن `slug` من العنوان بحروفه العربية، مثل `حفر-بئر-جديد`. المسموح حروف وأرقام و`-` و`_`، وغيرها 422.
- `slug` فريد داخل النوع. التكرار 422 على `slug`.

```http
PATCH /admin/content/news/news-41
X-CSRF-Token: …

{ "version": 7, "autosave": true, "fields": { "title": "…", "slug": "…", "blocks": [], "…": "كل حقول Fields" } }
```

```json
{ "status": false, "message": "حفظ رئيس التحرير نسخة أحدث بعد أن فتحت هذا العنصر." }
```

### الإجراءات

الجسم `{ action }` مع ما يلزمه.

| `action` | الصلاحية | من الحالات | النتيجة |
|---|---|---|---|
| `submit` | `edit` | `draft, changes_requested, unpublished` | `in_review`، نسخة، وإشعار المراجعين |
| `withdraw` | `edit` | `in_review` | `draft` |
| `return` + `note` إلزامي | `review` | `in_review, scheduled` | `changes_requested`، وإشعار المُرسِل والمسند إليهم |
| `publish` | `publish` **و**`approve` | `draft, in_review, changes_requested, scheduled, unpublished` | `live = fields`، `published`، نسخة وإشعار |
| `schedule` + `at` | `schedule` **و**`approve` | `draft, in_review, changes_requested, unpublished` | `scheduled`، نسخة وإشعار |
| `unschedule` | `schedule` | `scheduled` | `in_review` |
| `unpublish` | `publish` | ما له `live` | `live = null`، `unpublished` |
| `archive` | `archive` | غير المؤرشف | `archived` مع حفظ `previousStatus` |
| `trash` | `delete` | غير المنشور (وإلا 409) | `trashed` مع حفظ `previousStatus` |
| `restore` | `restore` | `archived, trashed` | `draft`، أو `previousStatus` إن كان له `live` |
| `duplicate` | `create` | أي حالة | عنصر جديد `draft` يملكه الناسخ، بعنوان «(نسخة)» و`slug` جديد |
| `pin, unpin, feature, unfeature` | `publish` | أي حالة | تبديل `pinned` أو `featured` فورًا |
| `assign` + `userIds` | `review` | أي حالة | يستبدل `assigneeIds` ويشعرهم |

- حالة لا تسمح بالإجراء: 409. نقص الجسم: 422 على `note` أو `at`.
- كل إجراء يضيف إلى `history` ويرفع `version` ويكتب في سجل النشاط، في معاملة واحدة.
- الأرشفة لا تزيل `live`، فما كان منشورًا يبقى ظاهرًا للزوار. لإخفائه يُلغى نشره.
- إذا كان `settings.separateApprover` مفعّلًا فلا ينشر الشخص ولا يجدول ما أرسله هو، أو ما يملكه إن لم يُرسل: 403.

الحقول المطلوبة عند `submit` و`publish` و`schedule` (وليس عند الحفظ):

| الحقل | لمن |
|---|---|
| `title`, `slug`, `summary` | الكل |
| `coverId` | الأخبار |
| `breakingUntil` | الخبر العاجل |
| `fileId` | الوثائق |
| النصوص الإنجليزية، وأخطاؤها على `en.*` | الكل ما دام `language` هو `ar-en`. انظر [النسخة الإنجليزية](#النسخة-الإنجليزية) |

### الجدولة

- `at` لحظة UTC في المستقبل.
- مهمة على الخادم تنشر المستحق كل دقيقة على الأقل، دون انتظار طلب من متصفح: `live = fields`، و`published`، وكتابة النشاط باسم النظام.
- يجب أن تكون آمنة عند إعادة التشغيل أو تعدد النسخ، فلا يُنشر العنصر مرتين ولا يضيع موعد فات أثناء التوقف.
- `publishedAt` يُضبط عند أول نشر فقط، وفي المجدول يساوي الموعد.

### تغيير الرابط بعد النشر

عند نشر `slug` مختلف عن `live.slug` أنشئ تحويلًا دائمًا من `/:type/<القديم>` إلى `/:type/<الجديد>`. ويعيد `GET /public/content/:type/:slug` العنصر من رابطه القديم أيضًا، فتصحح الواجهة العنوان.

### الأقفال والنسخ

- القفل 60 ثانية، وتجدده الواجهة كل 30 ثانية. `lockedBy` معرّف غيرك، أو `""` إن كان القفل لك أو لا قفل.
- القفل للتنبيه، والحماية الفعلية من `version`.
- استرجاع نسخة يكتبها في `fields` ويجعل الحالة `draft` وينشئ نسخة جديدة، ولا يمس `live`.
- احتفظ بآخر 30 نسخة على الأقل.

### كتل المحتوى

`blocks` مصفوفة مرتبة، وأنواعها في الملحق ب. على الخادم:

- ارفض نوعًا غير معروف، أو نوعًا غير مسموح لهذا المحتوى في `settings.allowedBlocks`.
- نقِّ `paragraph.html`، والمسموح: `p br strong b em i u a` مع `href` فقط على الروابط.
- الروابط: `http, https, mailto, tel` أو مسار يبدأ بـ`/` أو `#`. ارفض `javascript:` و`data:`.
- تأكد أن كل `mediaId` موجود، وخزّن العلاقة في جدول استخدام الوسائط.

## 7. الصفحة الرئيسية والقوائم

| الطلب | الصلاحية | الرد |
|---|---|---|
| `GET /admin/home` | `home.view` | `HomeState` |
| `PUT /admin/home` جسمه `{ draft, version }` | `home.edit` | `HomeState` |
| `POST /admin/home/publish` جسمه `{ version }` | `home.publish` | `HomeState`، و`live = draft` |
| `POST /admin/home/discard` جسمه `{ version }` | `home.edit` | `HomeState`، و`draft = live` |
| `GET /admin/menus` و`PUT /admin/menus` | `menus.view`, `menus.edit` | `Menus` |

- `dirty` صحيح إذا اختلفت المسودة عن المنشور. إصدار قديم يرد 409.
- ترتيب `sections` هو ترتيب العرض.
- `mode: "auto"` يعرض أحدث `count` عنصرًا منشورًا. `mode: "manual"` يعرض `itemIds` بترتيبها. لا يتكرر معرّف داخل القسم.
- العنصر المختار يدويًا إذا أُلغي نشره أو انتهت مدته يسقط من الرد العام دون خطأ، ويبقى معرّفه في الإعداد.
- لا يظهر للزائر قسم مخفي أو فارغ. قسم الإحصاءات يبقى فارغًا حتى يدخل الجهاز أرقامه المعتمدة.

### ربط محتوى الصفحة الحالية بالبيانات

الترحيل الأول من `src/content/ar.ts`. الصلاحية المطلوبة للتعديل `home.edit` ما لم يُذكر غيرها.

| المحتوى الثابت الآن | الحقل | عند غيابه يرى الزائر |
|---|---|---|
| عنوان الواجهة | `hero.titleBefore, titleAccent, titleAfter` | لا يُنشر فارغًا |
| النص التعريفي | `hero.lead` | لا تظهر الفقرة |
| الزر والرابط | `hero.primaryLabel/Href`, `secondaryLabel/Href` | لا يظهر الزر |
| مواقع العمل | `hero.places` | لا يظهر السطر |
| صور الواجهة الثلاث | `hero.workerId, waterId, rigId` | الصورة الحالية |
| من نحن، الخدمات، مسار العمل | `sections[].entries` | يختفي القسم |
| المشاريع | محتوى `projects` (`projects.edit`) | يختفي القسم |
| روابط الرأس والتذييل | `Menus` (`menus.edit`) | القوائم الحالية |
| الهاتف والبريد والعنوان وفيسبوك والحقوق | `Settings` (`settings.edit`) | يختفي السطر |

### النسخة الإنجليزية

تُخزّن الصفحة الرئيسية الإنجليزية وقوائمها منفصلة عن العربية، ولها مسارات خاصة بنفس الأجسام والردود والصلاحيات والقواعد:

- `/admin/home/en` و`/admin/home/en/publish` و`/admin/home/en/discard` و`/admin/menus/en`.
- `/public/home/en` يرد 404 حتى أول نشر، فيرى الزائر النص المكتوب في `src/content/en.ts`. و`/public/menus/en` يعيد قوائم فارغة حتى أول حفظ.
- لا حاجة إلى بيانات أولية: ما دام لم يُحفظ شيء يعيد الخادم نصوصًا فارغة، وتبدأ اللوحة من النصوص المكتوبة.

كل ما عدا ذلك يُكتب باللغتين في مكان واحد ويُنشر معًا:

| ماذا | الإنجليزية | متى يُفحص |
|---|---|---|
| المحتوى بأنواعه الخمسة | `fields.en`، ومعه `titleEn` و`nameEn` و`textEn` و`captionEn` في صفوف المشروع | عند `submit` و`publish` و`schedule` |
| التصنيفات والوسوم والمناطق | `Term.nameEn` | عند الحفظ |
| الوسائط | `Media.altEn` و`Media.creditEn` | عند الحفظ |
| نصوص الموقع | `Settings.en` | عند الحفظ، للمفاتيح المرسلة فقط |

- ما دام `settings.language` هو `ar-en` يلزم لكل نص عربي مملوء مقابله الإنجليزي. النص العربي الملصوق في حقل إنجليزي (فيه حروف عربية وليس فيه حرف لاتيني) يُعد ناقصًا. ومع `ar` لا يلزم شيء.
- `en.title` و`en.summary` مطلوبان دائمًا. و`en.blocks` مطلوب إذا كان في `blocks` غير معارض الصور. و`en.author` و`en.organization` و`en.seoTitle` و`en.seoDescription` اختيارية. ولا تحتاج الإدارات إلى اسم إنجليزي.
- الأخطاء باسم الحقل: `en.title` و`en.blocks` و`en.place` (مقابل `location.name`) و`en.stages` و`nameEn` و`altEn` و`en.address`.
- أعد المفاتيح الإنجليزية دائمًا، وفارغة للبيانات القديمة. وإذا وصل حفظ دون `en` فأبقِ المخزّن. عند الإنشاء وفي `PATCH /admin/settings` قد تصل `en` جزئية فتُدمج.
- تتبع `en.blocks` قواعد `blocks` نفسها، ومنها استخدام الوسائط.
- ما نُشر أو جُدول من قبل لا يتأثر حتى نشره التالي.

## 8. الوسائط

| الطلب | الصلاحية | الرد |
|---|---|---|
| `GET /admin/media?search&kind&folder&missingAlt&offset&limit` | `media.view` | `Page<Media>` |
| `GET /admin/media/folders` | `media.view` | `string[]` |
| `POST /admin/media` نموذج فيه `file` و`folder` | `media.create` | `Media` |
| `PATCH /admin/media/:id` | `media.edit` | `Media` |
| `GET /admin/media/:id/usage` | `media.view` | `MediaUse[]` |
| `DELETE /admin/media/:id` | `media.delete` | `null` |

| النوع | الصيغ | الحد |
|---|---|---|
| `image` | JPG, PNG, WebP | 10 ميجابايت |
| `document` | PDF, DOCX, XLSX | 25 ميجابايت |

- تحقق من نوع الملف من محتواه لا من اسمه أو `Content-Type`، وخزّنه باسم مولّد. لا تقبل SVG أو HTML.
- `PATCH` يقبل `name, alt, altEn, credit, creditEn, folder, focal` فقط.
- احذف بيانات EXIF، خصوصًا الموقع، وأنشئ مصغرات WebP. `focal` نسبة مئوية لمركز القص، والأصل لا يتغير.
- `url` رابط جاهز للعرض. ملف لا يستخدمه محتوى منشور لا يكون رابطه قابلًا للتخمين.
- الحذف يرد 409 إذا كان الملف في `live` لأي محتوى أو في الصفحة الرئيسية المنشورة أو شعار الموقع. في غير ذلك تعرض الواجهة `usage` وتطلب التأكيد.
- لكل صورة نسختان WebP بجانب الأصل، `480.webp` و`1200.webp`. تستخدم الواجهة الأولى في القوائم والبطاقات والثانية في المقالات، وتعود إلى الأصل إن لم تجدهما.
- لا تُرفع ملفات الفيديو إطلاقًا (422 على `file`). مقطع `video` في المحرر يحمل رابطًا خارجيًا فقط.
- إن كان العنصر لا يحق للموظف عرضه فاجعل `href` فارغًا، فيظهر النص دون رابط.
- `MediaUse.href` مسار داخل اللوحة مثل `/news/news-41`.
- خزّن الملفات خارج PostgreSQL (قرص أو تخزين كائنات)، وبياناتها وعلاقاتها داخله.

## 9. الرسائل والشكاوى

| الطلب | الصلاحية | الرد |
|---|---|---|
| `GET /admin/messages?search&status&kind&offset&limit` | `messages.view` | `Page<Message>` |
| `GET /admin/messages/:id` | `messages.view` | `Message` |
| `PATCH /admin/messages/:id` | `messages.edit` | `Message` |
| `POST /admin/messages/:id/replies` جسمه `{ text, internal }` | `messages.edit` | `Message` |
| `DELETE /admin/messages/:id` | `messages.delete` | `null` |

- `PATCH` يقبل `status, departmentId, assigneeId` فقط، والإسناد يشعر الموظف.
- رد عام يجعل الحالة `answered` ويظهر في المتابعة، ويُرسل بالبريد إن وُجد. ملاحظة داخلية (`internal: true`) تحوّل `new` إلى `open`، و**لا تظهر للزائر أبدًا**.
- هذه بيانات شخصية: لا تُكتب في السجلات التقنية، ولا يظهر في سجل النشاط إلا رقم المتابعة.

## 10. التصنيفات والمستخدمون والأدوار

| الطلب | الصلاحية | الرد |
|---|---|---|
| `GET /admin/taxonomies` | أي موظف مسجل | `Term[]` |
| `POST /admin/taxonomies`, `PATCH /admin/taxonomies/:id` | `taxonomies.create`, `edit` | `Term` |
| `DELETE /admin/taxonomies/:id` | `taxonomies.delete` | `null`، أو 409 إن كان مستخدمًا |
| `GET /admin/users/names` | أي موظف مسجل | `[{ id, name, active }]`. تضم الحسابات الموقوفة لعرض أسمائها، والإسناد إليها يرد 422 |
| `GET /admin/users` | `users.view` | `User[]` |
| `POST /admin/users` | `users.create` | `{ user, temporaryPassword }` |
| `PATCH /admin/users/:id` | `users.edit` | `User` |
| `POST /admin/users/:id/temporary-password` | `users.edit` | `{ temporaryPassword }`، أو 409 إن فُعّل الحساب |
| `POST /admin/users/:id/send-reset` | `users.edit` | `null` |
| `DELETE /admin/users/:id` | `users.delete` | `null` |
| `GET /admin/roles` | `roles.view` | `Role[]` |
| `POST /admin/roles`, `PATCH /admin/roles/:id` | `roles.create`, `edit` | `Role` |
| `DELETE /admin/roles/:id` | `roles.delete` | `null` |

- `Term.kind`: `category, tag, region, department`. الاسم فريد داخل النوع بعد التوحيد العربي.
- إنشاء مستخدم يولّد كلمة مرور مؤقتة على الخادم، مدتها 48 ساعة. تظهر للمدير مرة واحدة في الرد، ولا تُخزن إلا مجزأة، ولا تُكتب في أي سجل.
- `User.pending` يبقى `true` حتى يتحقق صاحب الحساب من بريده ويختار كلمة مروره. بعدها لا يستطيع المدير إلا إرسال رابط استعادة، و`send-reset` لحساب `pending` يرد 409.
- الأخطاء على `name, email, roleId`. البريد فريد دون فرق بين الأحرف الكبيرة والصغيرة.
- حذف الحساب نهائي ويبقي الاسم وحده، حتى يبقى سجل من فعل ماذا: يظل في `/admin/users/names` بـ`active: false`، ويختفي من `/admin/users`، ويصبح بريده متاحًا. حذف حسابك أو آخر مدير نظام يرد 409. للمنع المؤقت يُستخدم الإيقاف (`active: false`).
- لا يُحذف دور أساسي (`system: true`) ولا دور مرتبط بمستخدمين: 409.
- أبقِ حساب مدير نظام فعّالًا واحدًا على الأقل.

### الفروع

تظهر على خريطة ليبيا في الصفحة الرئيسية. لا مسودة لها: كل حفظ يصل إلى الزوار فورًا.

| الطلب | الصلاحية | الرد |
|---|---|---|
| `GET /admin/branches` | `branches.view` | `Branch[]` بترتيبها، ومنها المخفية |
| `POST /admin/branches`, `PATCH /admin/branches/:id` | `branches.create`, `edit` | `Branch` |
| `PUT /admin/branches/order` جسمه `{ ids }` | `branches.edit` | `Branch[]` بالترتيب الجديد، أو 409 `version_conflict` إن لم تطابق `ids` الفروع الموجودة |
| `DELETE /admin/branches/:id` | `branches.delete` | `null` |

- `name` و`city` و`lat` و`lng` إلزامية، والنقطة داخل: خط العرض 19 إلى 33.5، وخط الطول 9 إلى 25.5. الخطأ على `lat`.
- كل رقم في `phones` ليبي كامل: 8 أو 9 خانات بعد حذف `+218` أو `00218` أو الصفر الأول. الخطأ على `phones`.
- `pageHref` فارغ، أو يبدأ بـ`https://` أو `/` أو `#`.
- ما دام `language` هو `ar-en`، يحتاج كل نص عربي مكتوب إلى إنجليزيته: `nameEn, cityEn, addressEn, hoursEn`.
- فرع رئيسي واحد دائمًا: أول فرع يصبح رئيسيًا، وحفظ فرع بـ`isMain: true` يلغيه عن غيره في المعاملة نفسها. إلغاؤه مباشرة، أو حذف الرئيسي مع وجود غيره، يرد 409 `status_conflict`.
- اسمها في الصفحة الرئيسية «مواقع خدماتنا»، ولكل منها صفحة `/pages/#/branches/:id` تملؤها `description` و`descriptionEn` و`mediaIds`. ويخضع `description` لقاعدة الإنجليزية نفسها.
- صفحة الخدمة `/pages/#/services/:id` تقرأ `details` و`mediaIds` و`branchIds` من عناصر قسم `services` في الصفحة الرئيسية.
- لا ترسل اللوحة هذه المفاتيح الجديدة إلا بعد أن يعيدها الخادم.

## 11. لوحة البداية والنشاط والإشعارات والإعدادات

| الطلب | الصلاحية | الرد |
|---|---|---|
| `GET /admin/dashboard` | أي موظف مسجل | `Dashboard` |
| `GET /admin/activity?search&module&userId&offset&limit` | `activity.view` | `Page<Activity>` |
| `GET /admin/notifications` | صاحب الجلسة | `Notice[]` آخر 30 |
| `POST /admin/notifications/read` | صاحب الجلسة | `null` |
| `GET /admin/settings` | أي موظف مسجل | `Settings` |
| `PATCH /admin/settings` | `settings.edit` | `Settings` |
| `GET /admin/redirects` | `settings.view` | `Redirect[]` |
| `POST /admin/redirects`, `DELETE /admin/redirects/:id` | `settings.edit` | `Redirect`، `null` |

- `Dashboard`: كل عدد وقائمة ضمن ما يراه المستخدم. `users` يساوي `null` لمن لا يملك `users.view`. من لا يملك `activity.view` يرى نشاطه فقط.
- `waiting` ما ينتظر مراجعة المستخدم، و`mine` مسوداته وما أُعيد إليه (6 كحد أقصى)، و`upcoming` المجدول الأقرب أولًا.
- سجل النشاط للإضافة فقط، ولا مسار لتعديله أو حذفه. `Activity.action` فعل ماضٍ بالعربية مثل «نشر»، و`href` مسار داخل اللوحة.
- المحرر يحتاج `allowedBlocks` من الإعدادات، لذلك يقرؤها كل موظف. أعد `mailFrom` و`mailHost` فارغين لمن لا يملك `settings.view`. وهما للقراءة فقط: يُضبطان على الخادم، وتغييرهما يرد 422.
- النسخ الاحتياطي تتولاه استضافة قاعدة البيانات، ولا تستدعي الواجهة `/admin/backups`.
- كلمة مرور البريد ومفاتيح الخدمات في بيئة الخادم، وليست ضمن `Settings`.
- `analyticsConnected` يضبطه الخادم، وهو `false` حتى يُربط مصدر حقيقي. لا ترسل أرقام زيارات تقديرية.
- التحويلات: `from` يبدأ بـ`/` وفريد، و`to` مسار أو رابط `https`. امنع الحلقات. الأخطاء على `from` و`to`.
- النسخ الاحتياطي: إن لم يُنفذ بعد أعد 501 مع رسالة عربية، وستعرضها الواجهة.

## 12. الواجهة العامة للزوار

لا تحتاج إلى جلسة، وتقرأ من `live` وحدها.

| الطلب | الرد |
|---|---|
| `GET /public/home` | `HomeConfig` المنشورة |
| `GET /public/menus` | `Menus` |
| `GET /public/home/en` و`GET /public/menus/en` | مثلهما للصفحة الإنجليزية، والرئيسية 404 حتى تُنشر |
| `GET /public/settings` | `PublicSettings` |
| `GET /public/taxonomies` | `Term[]` |
| `GET /public/branches` | `Branch[]`، الظاهرة فقط وبترتيبها |
| `GET /public/media?ids=a,b` | `Media[]` |
| `GET /public/content/:type` | `Page<PublicItem>` |
| `GET /public/content/:type/:slug` | `PublicItem` أو 404. يقبل `slug` سابقًا ويعيد العنصر برابطه الحالي |
| `GET /public/redirects?from=/old-path` | `{ to, permanent }` أو 404. يُستدعى فقط قبل شاشة «غير موجودة»، و`from` ما بعد `/pages/#` |
| `GET /public/search?search=&lang=` | `Page<PublicItem>`، حتى 50 نتيجة |
| `POST /public/messages` | `{ ref }` |
| `POST /public/messages/track` | `{ ref, status, createdAt, subject, replies: [{ at, text }] }` |

فلاتر قائمة المحتوى: `search, categoryId, regionId, projectStatus, kind, from, to, ids, breaking, onHome, exclude, lang, offset, limit`.

- الترتيب: المثبت أولًا، ثم الأحدث نشرًا. مع `ids` يكون الترتيب كما في الطلب.
- `breaking=true` يعيد العاجل الذي لم يحن `breakingUntil` له. `onHome=true` يستبعد ما أوقف المحرر ظهوره في الرئيسية.
- `lang=en`، هنا وفي `/public/search`، يعيد ما له عنوان إنجليزي فقط، ويبحث `search` عندها في النصوص الإنجليزية.
- ما تجاوز `expiresAt` يختفي من القوائم والبحث والرابط المباشر (404).
- `project.cost` يساوي `null` ما لم يكن `costPublic` صحيحًا، حتى في الرد الخام.
- `noindex` يخفي العنصر من بحث الموقع ومن محركات البحث معًا. يبقى في القوائم ولمن لديه رابطه.
- البحث: أقل من حرفين يعيد قائمة فارغة. نتائج العنوان قبل نتائج النص.
- `PublicItem.fields.author` اسم للعرض. لا ترسل `ownerId` أو `history` أو `status` أو أي معرّف موظف، ومنها `createdBy` في `/public/media`.
- `/public/media` يعيد ما يستخدمه محتوى منشور فقط، أو ما يراه صاحب جلسة لديه `media.view` في المعاينة.

### المعاينة قبل النشر

بمعامل `preview=true`، وتتطلب جلسة وصلاحية `view` على السجل، وتعيد 401 أو 403 دونها:

- `GET /public/content/:type/:id?preview=true`، ومكان `slug` هنا **معرّف العنصر**، والرد من `fields`.
- `GET /public/home?preview=true` يعيد المسودة، و`GET /public/home/en?preview=true` يعيد مسودة الإنجليزية.

رد المعاينة بترويسة `Cache-Control: no-store`.

### الرسائل

```http
POST /public/messages

{ "kind": "complaint", "name": "…", "phone": "…", "email": "", "city": "", "subject": "…", "body": "…" }
```

```json
{ "status": true, "message": "", "data": { "ref": "JW-2026-0003" } }
```

- `name, subject, body` إلزامية، وواحد على الأقل من `phone` و`email` (الخطأ على `phone`).
- المتابعة `{ ref, contact }`، و`contact` هو الهاتف أو البريد المستخدم. أي عدم تطابق يرد 404 برسالة واحدة. الرقم متسلسل، فحدد المحاولات بشدة لكل عنوان IP ولكل رقم متابعة.

### الصيانة

عند `maintenance` أبقِ `/public/settings` عاملًا مع `maintenanceMessage`. تعرض الواجهة شاشة الصيانة بدل كل صفحات الزوار، وتبقى المعاينات واللوحة متاحة للموظفين.

## 13. الأمان

- **تخزين كلمات المرور:** Argon2id أو ما يعادله. الجلسة برمز عشوائي مخزّن بصيغة مجزأة، والكوكي `HttpOnly; Secure; SameSite=Lax`، ويُجدد الرمز بعد الدخول.
- **CSRF:** ارفض كل طلب غير `GET` من لوحة الإدارة أو الجلسات إذا لم تطابق `X-CSRF-Token` قيمة الكوكي `csrf` المرتبطة بالجلسة. `POST /auth/login` ومسارات `/public` تعمل قبل وجود الكوكي.
- **تحديد المعدل** (429): الدخول، رمز التحقق، الاستعادة، إرسال الرسائل، تتبعها، والبحث العام.
- **SQL:** استعلامات بمعاملات فقط، وحساب قاعدة بيانات بأقل الصلاحيات.
- **الأسرار** في بيئة الخادم، ولا تظهر في السجلات أو الأمثلة أو الردود.
- **التحقق من المدخلات** على الخادم لكل حقل، مع حدود طول، ورفض المفاتيح غير المعروفة.

## 14. ملاحظات PostgreSQL

اقتراح من طرف الواجهة، والقرار لفريق الخادم.

| الجدول | ملاحظات |
|---|---|
| `users`, `roles`, `role_grants`, `user_overrides`, `sessions` | `role_grants` فريد على (الدور، الوحدة، الإجراء) |
| `content` | أعمدة للحالة والمالك والإدارة والمواعيد و`version`، وعمودا `fields` و`live` من نوع JSONB |
| `content_versions`, `content_history`, `content_assignees`, `content_locks` | الإصدار فريد لكل عنصر |
| `terms`, `content_terms` | مفاتيح خارجية بدل المعرّفات داخل JSONB |
| `media`, `media_usage` | `media_usage` يميز استخدام المسودة من المنشور، وعليه يعتمد منع الحذف |
| `home_state`, `menus`, `settings`, `redirects` | |
| `branches` | عمود للترتيب، وفهرس فريد جزئي يضمن فرعًا رئيسيًا واحدًا |
| `messages`, `message_replies` | تسلسل `ref` لكل سنة دون تكرار عند التزامن |
| `activity`, `notifications` | النشاط للإضافة فقط |

- JSONB مناسب لـ`blocks` لأن بنيتها متغيرة. العلاقات الأساسية (المالك، التصنيف، الوسائط) في أعمدة وجداول.
- `slug` فريد على (النوع، `slug`) للنسخة الحالية وللمنشورة.
- المواعيد `timestamptz`، والأيام `date`. الترميز UTF-8.
- فهارس: (النوع، الحالة، `updated_at`)، و(النوع، `published_at`) للمنشور، و`scheduled_at` للمجدول، وفهرس trigram أو نص كامل على النص الموحّد عربيًا.
- الإجراء وما يتبعه من نسخة ونشاط وإشعارات وتحويل في معاملة واحدة، وأي فشل يلغيها كلها.

## 15. اختبارات القبول

- [ ] يعمل الخادم مع PostgreSQL وMongoDB متوقفة، ويغلق الاتصال بسلام.
- [ ] منشور بعنوان عربي وصورة ورابط وموقع يبقى كما هو بعد إعادة التشغيل.
- [ ] فشل متعمد وسط إجراء النشر لا يترك نسخة أو إشعارًا أو تحويلًا جزئيًا.
- [ ] محرر الأخبار يتلقى 403 عند تعديل خبر غيره بطلب مباشر، ولا يراه في القائمة.
- [ ] الزائر يتلقى 404 لمسودة برابطها، و401 لها بـ`preview=true`، ولا تظهر في البحث.
- [ ] تعديل خبر منشور لا يغيّر ما يراه الزائر حتى يُعتمد.
- [ ] حفظان بالإصدار نفسه: ينجح الأول ويتلقى الثاني 409.
- [ ] موعد 10:00 بتوقيت طرابلس يُخزن 08:00 UTC ويُنشر في وقته دون متصفح مفتوح.
- [ ] خادمان يعملان معًا لا ينشران العنصر المجدول مرتين.
- [ ] تغيير `slug` لخبر منشور يحوّل الرابط القديم.
- [ ] حذف صورة مستخدمة في محتوى منشور يرد 409.
- [ ] ملف HTML باسم `.jpg` يُرفض.
- [ ] `<script>` في فقرة أو رابط `javascript:` لا يصل إلى الزائر.
- [ ] التكلفة غير المصرح بها لا تظهر في الرد الخام للزائر.
- [ ] الملاحظة الداخلية لا تظهر في تتبع الرسالة.
- [ ] مستخدم يملك `users.edit` لا يستطيع منح صلاحية لا يملكها.
- [ ] إيقاف حساب ينهي جلساته فورًا.
- [ ] كلمة المرور المؤقتة وحدها لا تفتح جلسة، وتتوقف بعد اختيار كلمة جديدة.
- [ ] ما دام `language` هو `ar-en` يُحفظ العنصر الناقص إنجليزيًا كمسودة، ويرد نشره 422 على `en.*`.
- [ ] تشغيل الواجهة بـ`VITE_API_URL` وإتمام دورة: مسودة، مراجعة، إعادة، اعتماد، نشر.

## ملحق أ: الصلاحيات الافتراضية

`*` تعني كل إجراءات الوحدة. ما لم يُذكر ممنوع. إلا `purge` و`messages.delete` و`users.delete`: لا يملكها افتراضيًا إلا `sysadmin`.

| الدور | `id` | الوحدات | الإجراءات | النطاق |
|---|---|---|---|---|
| مدير النظام | `sysadmin` | `news` `posts` `projects` `pages` `documents` `home` `menus` `media` `messages` `taxonomies` `branches` `users` `roles` `settings` `activity` | `*` | `all` |
| مدير الموقع | `siteadmin` | `news` `posts` `projects` `pages` `documents` `home` `menus` `media` `taxonomies` `branches` `messages` `activity` | `*` | `all` |
| مدير الموقع | `siteadmin` | `settings` | `view` | `all` |
| رئيس التحرير | `chief` | `news` `posts` `projects` `pages` `documents` | `view` `edit` `review` `approve` `publish` `schedule` `archive` `export` | `all` |
| رئيس التحرير | `chief` | `home` | `*` | `all` |
| رئيس التحرير | `chief` | `media` `taxonomies` `branches` | `view` `create` `edit` | `all` |
| رئيس التحرير | `chief` | `activity` | `view` | `all` |
| محرر أخبار | `news` | `news` | `view` `create` `edit` `delete` `restore` | `own` |
| محرر أخبار | `news` | `media` | `view` `create` | `all` |
| محرر أخبار | `news` | `taxonomies` | `view` | `all` |
| محرر منشورات | `posts` | `posts` | `view` | `department` |
| محرر منشورات | `posts` | `posts` | `create` `edit` `delete` `restore` | `own` |
| محرر منشورات | `posts` | `media` | `view` `create` | `all` |
| محرر منشورات | `posts` | `taxonomies` | `view` | `all` |
| مسؤول مشاريع | `projects` | `projects` | `view` `export` | `all` |
| مسؤول مشاريع | `projects` | `projects` | `create` `edit` | `department` |
| مسؤول مشاريع | `projects` | `media` | `view` `create` | `all` |
| مسؤول مشاريع | `projects` | `taxonomies` | `view` | `all` |
| محرر صفحات | `pages` | `pages` `taxonomies` | `view` | `all` |
| محرر صفحات | `pages` | `pages` | `edit` | `own` |
| محرر صفحات | `pages` | `home` | `view` `edit` | `all` |
| محرر صفحات | `pages` | `media` | `view` `create` | `all` |
| مسؤول وسائط | `media` | `media` | `*` | `all` |
| مسؤول تواصل | `comms` | `messages` | `*` | `department` |
| مشاهد | `viewer` | `news` `posts` `projects` `pages` `documents` | `view` `export` | `all` |
| مشاهد | `viewer` | `activity` | `view` | `all` |

الإجراءات الموجودة لكل وحدة:

| الوحدة | الإجراءات |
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

## ملحق ب: الأنواع

منقولة من `src/cms/types.ts` في مشروع الواجهة، وأي تغيير يتم في الملفين معًا.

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
