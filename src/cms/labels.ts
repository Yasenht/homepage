import type {
  Action,
  BlockType,
  ContentType,
  DocumentKind,
  HomeSectionId,
  MessageKind,
  MessageStatus,
  Module,
  ProjectStatus,
  Scope,
  Status,
  TermKind,
} from './types'

export const CONTENT_TYPES: ContentType[] = ['news', 'posts', 'projects', 'pages', 'documents']

export const TYPE: Record<ContentType, { many: string; one: string; add: string; empty: string }> = {
  news: { many: 'الأخبار', one: 'خبر', add: 'خبر جديد', empty: 'اكتب أول خبر وأرسله إلى المراجعة.' },
  posts: { many: 'المنشورات', one: 'منشور', add: 'منشور جديد', empty: 'أضف إعلانًا أو منشورًا باسم إدارتك.' },
  projects: { many: 'المشاريع', one: 'مشروع', add: 'مشروع جديد', empty: 'أضف مشروعًا مع موقعه ومراحله ونسبة إنجازه.' },
  pages: { many: 'الصفحات', one: 'صفحة', add: 'صفحة جديدة', empty: 'أنشئ صفحة ثابتة مثل «الهيكل التنظيمي».' },
  documents: {
    many: 'القرارات والوثائق',
    one: 'وثيقة',
    add: 'وثيقة جديدة',
    empty: 'أضف قرارًا أو عطاءً أو نموذجًا مع ملفه المعتمد.',
  },
}

export const STATUS: Record<Status, string> = {
  draft: 'مسودة',
  in_review: 'بانتظار المراجعة',
  changes_requested: 'أُعيد للتعديل',
  scheduled: 'مجدول',
  published: 'منشور',
  unpublished: 'أُلغي نشره',
  archived: 'مؤرشف',
  trashed: 'محذوف',
}

export const PROJECT_STATUS: Record<ProjectStatus, string> = {
  planned: 'مخطط له',
  ongoing: 'قيد التنفيذ',
  completed: 'مكتمل',
  stopped: 'متوقف',
}

export const DOC_KIND: Record<DocumentKind, string> = {
  decision: 'قرار',
  circular: 'تعميم',
  law: 'قانون أو لائحة',
  tender: 'عطاء أو مناقصة',
  report: 'تقرير',
  form: 'نموذج',
}

export const BLOCK: Record<BlockType, string> = {
  paragraph: 'فقرة',
  heading: 'عنوان',
  list: 'قائمة',
  quote: 'اقتباس',
  table: 'جدول',
  image: 'صورة',
  gallery: 'معرض صور',
  video: 'فيديو',
  file: 'ملف مرفق',
  button: 'زر',
  map: 'مواقع على الخريطة',
}
export const BLOCK_TYPES = Object.keys(BLOCK) as BlockType[]

export const MESSAGE_KIND: Record<MessageKind, string> = { message: 'استفسار', complaint: 'شكوى', suggestion: 'مقترح' }
export const MESSAGE_STATUS: Record<MessageStatus, string> = {
  new: 'جديدة',
  open: 'قيد المعالجة',
  answered: 'تم الرد',
  closed: 'مغلقة',
}

export const TERM_KIND: Record<TermKind, string> = {
  category: 'التصنيفات',
  tag: 'الوسوم',
  region: 'المناطق',
  department: 'الإدارات والمكاتب',
}

export const HOME_SECTION: Record<HomeSectionId, string> = {
  about: 'من نحن',
  services: 'الخدمات',
  projects: 'المشاريع',
  process: 'مسار العمل',
  news: 'آخر الأخبار',
  quicklinks: 'روابط سريعة',
  stats: 'أرقام وإحصاءات',
  gallery: 'معرض الصور',
  partners: 'الشركاء',
}

export const MODULE: Record<Module, string> = {
  news: 'الأخبار',
  posts: 'المنشورات',
  projects: 'المشاريع',
  pages: 'الصفحات',
  documents: 'القرارات والوثائق',
  home: 'الصفحة الرئيسية',
  menus: 'القوائم',
  media: 'مكتبة الوسائط',
  messages: 'الرسائل والشكاوى',
  taxonomies: 'التصنيفات',
  branches: 'مواقع الخدمات',
  users: 'المستخدمون',
  roles: 'الأدوار',
  settings: 'الإعدادات',
  activity: 'سجل النشاط',
}

export const ACTION: Record<Action, string> = {
  view: 'عرض',
  create: 'إنشاء',
  edit: 'تعديل',
  delete: 'حذف',
  restore: 'استرجاع',
  review: 'مراجعة',
  approve: 'اعتماد',
  publish: 'نشر',
  schedule: 'جدولة',
  archive: 'أرشفة',
  export: 'تصدير',
  purge: 'حذف نهائي',
}

export const SCOPE: Record<Scope, string> = { own: 'ما يخصه', department: 'إدارته', all: 'الكل' }

/** What English visitors read; the dashboard is Arabic only. */
export const TYPE_EN: Record<ContentType, string> = { news: 'News', posts: 'Posts', projects: 'Projects', pages: 'Pages', documents: 'Decisions and documents' }
export const PROJECT_STATUS_EN: Record<ProjectStatus, string> = { planned: 'Planned', ongoing: 'Under way', completed: 'Completed', stopped: 'Stopped' }
export const DOC_KIND_EN: Record<DocumentKind, string> = {
  decision: 'Decision',
  circular: 'Circular',
  law: 'Law or regulation',
  tender: 'Tender',
  report: 'Report',
  form: 'Form',
}
export const MESSAGE_KIND_EN: Record<MessageKind, string> = { message: 'Question', complaint: 'Complaint', suggestion: 'Suggestion' }
export const MESSAGE_STATUS_EN: Record<MessageStatus, string> = { new: 'New', open: 'In progress', answered: 'Answered', closed: 'Closed' }
