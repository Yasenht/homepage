# Build a website and content management dashboard for a Libyan institution using Epic API and PostgreSQL

Act as a full-stack software engineer, systems analyst, and UX designer experienced in building Arabic-language websites for institutions. I have already designed a static homepage. I want to turn it into a dynamic website that staff can manage through an Arabic-language dashboard while preserving the existing design.

**Complete Phase 1 only for now.** Inspect the project and deliver a report and plan in Arabic. Wait for my approval before writing code, editing files, installing packages, or making any database changes. The implementation requirements below define the scope of the plan.

## 1. Analyze the project and document its design system

- Inspect the project structure, configuration files, dependencies, versions, shared components, page routes, and code organization. Support your findings with actual file and component names. Identify anything you could not inspect.
- If a preview is available, review the homepage on mobile, tablet, and desktop. Document exact color values, font families, sizes and weights, spacing, grid layout, responsive breakpoints, buttons, cards, icons, animations, header, and footer.
- Extract reusable design rules. Preserve the public site's typography, colors, and visual identity. Apply them to the dashboard in ways that support staff workflows. Do not rebuild the frontend from scratch or replace it with a generic template.
- Create a table that maps each static element to an editable dashboard field, its database source, the permission required to edit it, and what visitors see when content is missing.
- Identify existing issues and opportunities for improvement. Distinguish essential fixes from proposed design changes. Submit any substantial visual change for approval before implementing it.

## 2. Review the reference website

**Reference website URL** — [(https://noc.ly/)]

Once the link is available, analyze the site's structure, sections, and services. Examine how visitors find news, projects, official decisions, documents, and contact information. Present useful ideas in a table with columns for the visitor's need, the idea, how to adapt it to my site's visual identity, and its priority. Do not copy the design, text, images, or code. If the link is unavailable, continue analyzing the project and list the comparison as a pending task.

## 3. Propose a sitemap

Use the available information to identify the Libyan institution's purpose and audience. Review comparable official websites when useful. Cite sources for any formal requirements you attribute to a Libyan authority. Distinguish documented requirements, common practices, and design recommendations. Do not assume government status, official accreditation, or facts that the available evidence does not establish.

Classify each proposed section as essential, optional, or intended for a future phase. Explain its value to visitors and how it fits the institution's responsibilities.

- About the institution, vision, mission, objectives, a message from the head of the institution, organizational structure, departments, and offices.
- Online services, a guide to procedures, downloadable forms, branch locations, and opening hours.
- News, posts and announcements, achievements, ongoing and completed projects, activities, and events.
- Official decisions and circulars, laws and regulations, tenders and bids, reports, and statistics.
- A media center, photos and videos, a document library, and links to relevant government websites.
- Search, frequently asked questions, contact information, complaints and suggestions, privacy policy, and terms of use.

Suggest additional sections where they serve the institution's audience. Identify which items deserve homepage space and which visitors can readily reach through navigation menus.

## 4. Homepage management

- Make the hero section editable, including its images, headings, text, buttons, and any existing slides.
- Let authorized staff manage breaking and featured news, recent posts and projects, services, quick links, statistics, media galleries, partners and logos, menus, contact details, social links, the header, and the footer.
- Give each section controls for visibility, display order, and item count. Where appropriate, let editors select items manually or display the latest published items automatically. Prevent unintended duplicates.
- Support mobile and desktop previews before approval. Preserve the existing content during migration and retain existing URLs wherever possible.
- Define how the homepage behaves when a section is empty or slow to load, an announcement expires, or an editor unpublishes a pinned item.

## 5. Admin dashboard

Design a responsive Arabic dashboard with a right-to-left (RTL) layout that nontechnical staff can use comfortably. Propose a sidebar structure, table views, data entry forms, action buttons, and clear success, error, and confirmation messages.

Tailor the dashboard to each user's permissions. Show counts for news articles, posts, projects, and users. Summarize drafts, published items, scheduled content, and items awaiting review. Include new messages and complaints, recent edits, notifications, and shortcuts. Display traffic statistics only when a real analytics source is connected.

## 6. Post and page management

Design a flexible editor that lets staff add, reorder, duplicate, and remove content blocks. Use safe components that follow the site's design system. Let administrators choose which blocks are available for each content type.

- Include fields for the title, subtitle, summary, featured image, author or publishing organization, categories, tags, URL slug, and search engine optimization (SEO) settings.
- Support rich text, headings, lists, tables, images, galleries, video, files and attachments, action buttons, internal and external links, and one or more locations on a map.
- Support autosave, drafts, previews, duplication, review, scheduling, publishing, unpublishing, pinning, featuring, display expiration dates, archiving, and recoverable deletion.
- Provide search, sorting, filtering, pagination, and version history with comparison and restoration. Prevent staff from overwriting each other's changes during concurrent editing.

## 7. News

Create a dedicated news section that reuses the shared editing tools. Include the news source, associated organization, category, and options to mark an article as featured or breaking news. Let editors set how long a breaking news item stays visible and select articles for the homepage. Display related articles and provide an archive searchable by date and category.

## 8. Recent work and projects

Define suitable fields for each project, including its name, description, objectives, city, region, geographic location, supervising and implementing organizations, start date, expected and actual completion dates, status, percentage complete, implementation stages, reports, attachments, and latest updates. Show project costs to visitors only when publication is authorized.

Propose project cards and a detail page for each project. Include a before-and-after photo gallery, videos, a progress indicator, and filters by region and status. Explain how recent work will appear on the homepage.

## 9. Sign-in, user accounts, and permissions

Design account management features for activating and deactivating accounts and recovering access. Use role-based access control (RBAC) with customizable roles, the ability to create new roles, and documented exceptions for individual users. Start with the following assignments and explain any improvements you recommend.

| Role | Initial responsibilities |
|---|---|
| System Administrator | Manage accounts, roles, permissions, settings, and all system modules. |
| Site Administrator | Manage site content and homepage sections and oversee publishing. |
| Editor-in-Chief | Review content, return it with feedback, approve it, publish it, and schedule publication. |
| News Contributor | Create news articles, edit assigned articles, and submit them for review. |
| Posts Contributor | Create departmental posts, edit assigned posts, and submit them for review. |
| Project Officer | Update projects, milestones, completion percentages, and attachments. |
| Page Editor | Edit assigned pages and sections and submit them for review. |
| Media Manager | Organize and upload media and manage its metadata. |
| Communications Officer | Handle messages and complaints within the officer's authorized scope. |
| Viewer | Read authorized reports and data without making changes. |

Provide a detailed permission matrix by role, module, and action. Cover viewing, creating, editing, deleting, restoring, reviewing, approving, publishing, scheduling, archiving, and exporting. Distinguish access to a user's own content, departmental content, and all content. On every request, verify on the server that the user can perform the action on the specific record. Hide unavailable actions in the dashboard. Deny access by default when permission is absent.

## 10. Review and approval

Save new content as a draft and allow staff to submit it for review. Reviewers can return it with comments or approve it for immediate or scheduled publication. Record who performed each action, when it happened, and what changed. Notify the people involved.

When someone edits a published item, create a separate revision for review. Keep the current approved version visible until the approved revision is due to go live. Prevent public access to drafts through search results, direct links, and public API endpoints.

## 11. Media library

Support bulk uploads of images, videos, and documents, folder organization, search, filtering, reuse, alternative text, cropping, compression, and thumbnails. Before deletion, show where each file is in use. Protect files linked to published content. Recommend where to store the files and how to manage their metadata, relationships, and access permissions in PostgreSQL.

## 12. Site settings

Provide controls for the site name, description, logo, favicon, contact channels, addresses, opening hours, maps, menus, links, homepage settings, SEO, notifications, email, language, maintenance mode, and backups. Use the `Africa/Tripoli` time zone when scheduling content and displaying dates and times.

## 13. Proposed enhancements

Evaluate site-wide Arabic search, page and form management, complaint tracking by reference number, an editorial calendar, broken link and redirect management, PDF and Excel report exports, future English-language support, accessibility for users with disabilities, dashboard dark mode, and backup and recovery. Explain the expected impact, estimated effort, and priority of each recommendation.

## 14. Required technology and security

### 14.1 Mandatory technical decisions

- Build the backend and API endpoints with [Epic API by Oridune](https://epic.oridune.com/) using TypeScript on Deno. Retain the current frontend technologies and visual identity. If a backend already exists, assess the impact of integration and propose a migration plan that preserves all existing functionality.
- Use **PostgreSQL** as the primary database for users, permissions, content, revisions, reviews, scheduling, settings, and the activity log. The system must run without a MongoDB service.
- Route all database access from the public website and admin dashboard through Epic API. Keep database credentials and secrets in the server environment.
- Do not substitute another framework or database without my approval. If you find an incompatibility, identify its cause, the affected version, and possible fixes within the approved technology stack.

### 14.2 Integration and verification plan for the analysis phase

1. Inspect the project's Epic and Deno versions, dependencies, and lockfiles. If there is no backend yet, propose specific versions. Document what you have verified and what still requires testing.
2. Review the [Epic project structure](https://epic.oridune.com/project-structure) and the [database connection file in the official repository](https://github.com/Oridune/epic-api/blob/master/database.ts). Compare them with the project's version. Identify MongoDB dependencies in connection handling, transactions, models, authentication, plugins, templates, tests, and startup or deployment files. Do not assume that changing the connection string alone will be sufficient.
3. Explain how to adapt the database layer to handle connections, readiness checks, connection pool management and shutdown, transactions, and rollback on failure. Preserve the interface Epic expects during startup and shutdown. Avoid changing the framework core wherever possible.
4. Evaluate the [PostgreSQL client documented by Deno](https://docs.deno.com/examples/postgres/) and consider a compatible object-relational mapper (ORM) if it offers a clear benefit. Recommend one approach based on version compatibility, transaction support, schema migrations, and maintainability. Verify suitability before treating any library as a requirement.
5. Provide an entity-relationship diagram (ERD) and propose tables, keys, constraints, and indexes that support search, publishing, and permission checks. Explain how to store flexible content blocks. Assess whether JSONB suits the parts of each block whose structure varies, while keeping core relationships explicit.
6. Plan schema migrations, initial role and permission data, migration of the static homepage content, and preservation of existing URLs. Include a backup and recovery strategy and a way to test rollbacks. Account for accurate storage of Arabic text and precise publication scheduling.
7. In the report, distinguish findings supported by documentation from those that require runtime testing after approval. Do not run the integration test during the analysis phase.

### 14.3 First integration test after plan approval

Begin implementation with a limited integration test in an isolated PostgreSQL environment. Keep MongoDB offline and leave production data untouched.

- Start Epic and apply an initial migration to an empty test database. Verify that the connection is ready and closes cleanly when the server stops.
- Through the API, create a test post with an Arabic title, an image, a link, and a geographic location. Read and update the post. Restart the server, confirm the data persists, and then test deletion and restoration.
- Trigger a failure during a transaction and verify that the rollback leaves no partial changes.
- Verify that a News Contributor cannot edit a post outside their assigned scope and that a visitor cannot read a draft. After publication, confirm that visitors see only the approved version.
- Record versions, commands, actual results, and any incompatibilities. Resolve integration issues before extending the approach to other modules. Claim successful integration only after running and passing the tests.

### 14.4 Security and quality

- Keep authorization, business logic, and data access separate from page rendering. Follow Epic's conventions for routing, input validation, responses, error handling, pagination, and filtering.
- Use parameterized queries, a database account with the minimum required privileges, and separate environment configurations for development, testing, and production. Keep secrets out of source code, logs, and configuration examples.
- Implement secure password hashing, session management and termination, account recovery, two-factor authentication, and sign-in rate limiting. Address SQL injection and cross-site scripting (XSS). Apply cross-site request forgery (CSRF) protection appropriate to the authentication method. Validate uploaded files, rich text, and links.
- Address performance, accessibility, SEO, RTL support, and loading, error, and empty states. Use real data. Avoid nonfunctional buttons and fabricated metrics.

## 15. Phases and deliverables

**Phase 1 — Analysis and planning, requested now**

Deliver a structured report in Arabic covering the following items.

1. A project and audience summary, verified findings, and the sources and files you consulted.
2. An assessment of the architecture, visual identity, strengths, and weaknesses, plus a table mapping static content to editable CMS fields.
3. A reference site review when available, the proposed sitemap, the order of homepage sections, and the reason for each addition.
4. Proposed dashboard screens and navigation, the permission matrix, and the editorial review and publishing workflow.
5. The PostgreSQL schema and relationships, proposed public and administrative Epic API endpoints, the integration plan, and the acceptance tests described in Section 14.
6. Files you expect to create or modify, implementation phases, priorities, risks, and success criteria for each phase.
7. Only the questions whose answers would affect key decisions, along with any reasonable interim assumptions.

**Phase 2 — Technical foundation, after approval**

Run the limited integration test. Once it passes, complete the architecture, database, authentication, and authorization.

**Phase 3 — Dashboard implementation**

Build the administration, review, and media modules incrementally. Test each module against PostgreSQL.

**Phase 4 — Public website integration**

Connect the public site to approved content, migrate the existing homepage content, and build internal pages that follow the project's design system.

**Phase 5 — Testing and handover**

Test functionality, permissions, scheduling, performance, security, and responsive behavior across devices. Compare the design before and after integration. Test restoration from a backup. Deliver a technical operations guide and an Arabic user manual for staff.

## 16. Working guidelines

Preserve the project's existing functionality and content. Explain your decisions in clear Arabic that the site owner can understand. Do not invent facts about the institution. Explain the benefit and priority of any optional feature before adopting it. If you cannot access a file or link, describe how that limits your assessment and continue with what you can verify.

**Begin with analysis and planning only. Stop after delivering the report and wait for my approval before starting implementation.**
