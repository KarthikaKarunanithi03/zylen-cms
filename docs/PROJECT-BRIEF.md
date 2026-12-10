# Zylen CMS — project brief and build plan

Hand-off brief for building **zylen-cms**: a multi-client (multi-tenant) content admin that Zylen hosts for its clients. It collects every decision, requirement and lesson from the earlier Shree Family Health Care Clinic build, so work can start without that conversation.

- Repository: https://github.com/KarthikaKarunanithi03/zylen-cms (empty when this was written; local clone at `D:\SHFC Website\zylen-cms`)
- Reference project (read-only source of reusable code): `D:\SHFC Website\sfhc_website`, branch `feat/payload-cms`
- Plan shared with the lead: https://claude.ai/artifact/Gn1rHnXTjVkbYjnPwn5a6G
- Date of this brief: 10 Dec 2026

---

## 1. Goal

One CMS, hosted by Zylen, used by many client organisations:

1. A client's staff open **their organisation's sign-in link** (e.g. `cms.zylensolutions.com/shree/login`) and enter **email + password**.
2. They write articles in the admin, which shows only their organisation's data.
3. When an article is published, it appears on **that organisation's own website, at that website's own route** (e.g. `/blog/{slug}` for one client, `/news/{yyyy}/{slug}` for another).

The CMS never hosts client websites. Websites read published content through an API and are notified on publish.

The first client is Shree Family Health Care Clinic (code `shree`; the name is spelled **Shree**, never Sri/Sree/Shri). The Shree site currently embeds its own Payload admin; in the last phase it moves onto this platform.

## 2. Decisions already made

| Topic | Decision |
|---|---|
| Login | Each organisation has its own sign-in link, a path on the one CMS domain: `/{code}/login` (e.g. `/shree/login`), with email + password. Nobody types an organisation code. The plain `/admin/login` is for Zylen staff only. No list of organisations anywhere public. (Changed 10 Dec 2026 from "code + email + password on one page"; path links chosen over subdomains and over random-token links.) |
| Hosting and access | Zylen hosts one deployment. Zylen platform admins create organisations and invite each client's first admin. No public sign-up. |
| Client websites | Any technology (Next.js, PHP, WordPress, static HTML), so delivery is plain HTTP + JSON with HTML bodies. Next.js helpers are optional extras. |
| Article fields | Configurable per organisation (switchable core fields + per-org taxonomies + custom fields). |
| Stack | Payload CMS 3 + PostgreSQL + S3-compatible storage + an email service. |

## 3. Open decisions (ask the user before the phase that needs them)

- [ ] Shree timing: stay on its built-in admin until phase 7 (assumed), or pause Shree blog work.
- [ ] Platform domain (e.g. `cms.zylensolutions.com`).
- [ ] Who integrates client websites: Zylen devs only, or clients' devs too (affects API docs/SDK polish).
- [ ] Email provider (Resend or Amazon SES) and storage (Amazon S3 or Cloudflare R2). In development use console email and local-disk or MinIO storage.

## 4. Architecture

```
Client staff ──(/{code}/login: email + password)──► Zylen CMS (one deployment)
                                                 ├─ Login + admin (Payload, tenant-scoped)
                                                 ├─ Public API v1 (published only; API key → organisation)
                                                 ├─ Publish notifier (refresh webhook | build hook), signed, logged, retried
                                                 ├─ PostgreSQL (content, users, audit)
                                                 ├─ S3 storage (orgs/<code>/…)
                                                 └─ Email (invites, password resets)
Client websites ──(API key)──► Public API      CMS ──(on publish)──► client website refresh / rebuild
```

Website update modes, chosen per organisation:

| Mode | For | On publish |
|---|---|---|
| Refresh webhook | Sites that can revalidate on request (Next.js, Nuxt, Laravel) | Signed POST listing the exact paths to refresh |
| Build hook | Static hosts (Netlify, Vercel, Cloudflare Pages) | POST to the host's build hook URL |
| Cache lifetime | Simple/PHP sites | Nothing sent; site re-reads the API every N minutes (send proper Cache-Control/ETag) |
| Embed widget | Sites the client can't change much | `<script>` + `<div>` renders lists and articles client-side using a publishable key |

## 5. Roles

| Level | Role | Can |
|---|---|---|
| Platform | Platform admin (Zylen) | Create/suspend/delete organisations; set code, languages, website settings, fields; invite org admins; open any organisation for support (audited) |
| Platform | Support (optional) | Read-only across organisations |
| Organisation | Org admin | Manage the org's users and roles, website settings, API keys, webhooks |
| Organisation | Reviewer | Publish (marks approved, records who/when), request changes with a note, unpublish, delete, featured picks |
| Organisation | Writer | Write, save drafts, set "Ready for review"; cannot publish, unpublish, delete, approve, write reviewer notes or change a live article directly |

A user can belong to several organisations with a different role in each (memberships array).

## 6. Data model (Payload collections and globals)

| Collection | Key fields |
|---|---|
| `organisations` | name, `code` (unique, lowercase slug), logo, status (`active` / `suspended` / `deleted`), languages + default language, workflow mode (`review` / `direct`), **website settings**: site URL, route pattern per language (e.g. `en: /blog/{slug}`, `ta: /ta/blog/{slug}`), extra paths to refresh (`/`, `/blog`, `/sitemap.xml`…), update mode, webhook or build-hook URL, webhook secret (encrypted), preview URL, cache lifetime; **field settings**: core-field toggles and custom-field definitions |
| `users` | name, email, password (Payload auth), `platformRole` (`none` / `platform-admin` / `support`), `memberships[]` = {organisation, role}; lockout 5 attempts / 15 min; session 8 h |
| `articles` | organisation (tenant field), title, slug (unique **per organisation**), summary, body (Lexical rich text), cover (upload), author (→ authors), categories, tags, publishedAt, featured, review status (`draft` / `in_review` / `changes` / `approved`), reviewer notes, submittedBy/At, reviewedBy/At, `custom` (jsonb validated against the org's definitions); localized per the org's languages; `versions.drafts` on |
| `media` | organisation, file in S3 under `orgs/<code>/`, alt text (localized, required in default language), focal point; sizes `card` (1200 wide) and `og` (1200×630) |
| `categories`, `authors`, `tags` | organisation, name (localized), slug; authors also photo and bio |
| `featured` (per organisation) | up to N picked articles for a site's home page |
| `api-keys` | organisation, label, type (`secret` / `publishable`), hashed key, prefix for display, allowed origins (publishable), lastUsedAt, revokedAt |
| `webhook-deliveries` | organisation, article, target URL, payload paths, status code, attempt count, next retry, error |
| `audit-log` | actor, organisation, action, target, details, timestamp, IP |
| `invitations` | organisation, email, role, token hash, expiresAt (48 h), acceptedAt |

Use Payload's official multi-tenant plugin (`@payloadcms/plugin-multi-tenant`) for the tenant field, tenant-scoped access and the tenant selector, **after reading its current documentation** (do not rely on memory). Keep the organisation in the session after login and pass it to the plugin's selector.

## 7. Login flow requirements

- **Per-organisation sign-in link** `/{code}/login`: shows the organisation's name and logo, fields email + password only. The code comes from the URL, never from a form field. Codes are reserved so they cannot clash with CMS routes (`admin`, `api`, `login`, `invite`, …; see `src/lib/org-code.ts`).
- An unknown, suspended or deleted code shows the same neutral "sign-in link not recognised" page, so links cannot be used to discover which organisations exist.
- **`/admin/login`** (Payload's own login) is for Zylen platform admins and support only. A client user who signs in there is told to use their organisation's link; no organisation list is shown.
- Server: authenticate, then verify membership of the link's organisation (or platform staff). On any failure return one generic message: "The details you entered are incorrect."
- After sign-in, set the multi-tenant plugin's `payload-tenant` cookie to that organisation and open `/admin`. Invitation and password-reset emails link to the organisation's `/{code}/login`.
- Rate-limit per IP and per organisation code; respect Payload's lockout.
- Suspended organisation → login refused, API keys rejected.
- "Switch organisation" menu for users with several memberships (only their own).
- No public sign-up anywhere: block Payload's create-first-user page and `POST /api/users/first-register` (see lessons, §12). First platform admin via a CLI command.

## 8. Public API v1 (framework-neutral)

- `GET /api/v1/articles?lang=&category=&tag=&author=&featured=&q=&page=&limit=` → paginated list of **published and approved** articles of the key's organisation.
- `GET /api/v1/articles/{slug}?lang=` → one article.
- `GET /api/v1/featured`, `/api/v1/categories`, `/api/v1/authors`, `/api/v1/tags`.
- `GET /api/v1/feed.rss`, `/api/v1/feed.json`.
- Auth: `Authorization: Bearer <secret key>` (server) or publishable key + allowed `Origin` (browser). The key determines the organisation; never accept an organisation id from the request.
- Body returned as `bodyHtml` (sanitised: links only http, https, mailto, tel; external links `rel="noopener noreferrer"`; no scripts, iframes or raw HTML) and `bodyJson` (Lexical).
- Each article includes `url` per language, built from the organisation's route patterns, and `custom` values.
- ETag + Cache-Control; rate limits per key; OpenAPI 3 spec served at `/api/v1/openapi.json`.
- Preview: `GET /api/v1/preview/{token}` returns a draft for a short-lived signed token; the admin's Preview button opens the org's preview URL with that token (or a built-in preview page if the org has none).

Webhook payload (refresh mode): `POST` JSON `{event: "publish"|"unpublish"|"delete", organisation, slug, paths: [...]}` with headers `X-Zylen-Timestamp` and `X-Zylen-Signature` = HMAC-SHA256(secret, timestamp + "." + body). Receivers reject timestamps older than 5 minutes. Retries with exponential backoff; every attempt logged in `webhook-deliveries`.

## 9. Per-organisation fields

1. **Core fields** on every article: title, slug, body, languages, status. Toggleable per org (on/off, required/optional): summary, cover, author, date, featured.
2. **Taxonomies** per org: categories, authors, tags (e.g. Shree: departments = categories, doctors = authors).
3. **Custom fields** defined per org in Organisation → Article fields: key, label per language, type (short text, long text, number, date, yes/no, single choice, multiple choice, link, image, article reference), required, help text, options. Stored in `articles.custom` (jsonb), validated server-side in a hook against the org's definitions, rendered by a custom admin field component, returned in the API under `custom`.

Limits: simple filters only on custom fields; deleting a definition hides values (does not erase); type changes need confirmation. Other content types (events, FAQs) are out of scope for v1.

## 10. Security requirements (all enforced server-side, all tested)

- Tenant isolation on every collection and every API route; tests that try to read/write another organisation's data via changed ids, changed tenant values, and API keys of another org.
- No public sign-up; invitations single-use, 48 h, token stored hashed.
- Generic login errors; rate limits; lockout.
- API keys hashed (show only a prefix after creation), revocable, rotatable.
- Webhook secrets encrypted at rest; HMAC-signed with timestamp; HTTPS targets only.
- Sanitised HTML output; upload type and size limits (JPEG/PNG/WebP/AVIF, 10 MB).
- Audit log for publish, unpublish, delete, role changes, key changes, support access.
- Admin and API excluded from search engines (`noindex`, robots).
- Secrets only in environment variables; `PAYLOAD_SECRET` and `DATABASE_URI` required in production.

## 11. Phases (one developer, about 8–10 weeks)

Work in order; each phase ends with typecheck, lint and tests passing.

**Phase 1 — Foundation (1.5 weeks)**
- [ ] Scaffold Next.js + Payload 3 (latest stable), TypeScript strict, ESLint, Vitest, Playwright; `"type": "module"` in package.json (see §12).
- [ ] PostgreSQL adapter, `push: false`, migrations in `src/migrations`, `prodMigrations`; npm scripts `cms:migrate`, `cms:migrate:status`, `cms:migrate:down`, `cms:migrate:create`; `prebuild` runs migrations.
- [ ] Collections: organisations, users (platformRole + memberships), invitations, audit-log; multi-tenant plugin.
- [ ] Per-organisation sign-in link `/{code}/login`; `/admin/login` for Zylen staff only; membership check; generic errors; rate limit; switch organisation.
- [ ] Block public sign-up; `npm run cms:create-platform-admin` CLI.
- [ ] Email adapter (console in dev); invitation flow.
- [ ] Organisation suspend/resume.
- [ ] CI (GitHub Actions) with a Postgres service.

**Phase 2 — Content (1.5 weeks)**
- [ ] Articles with localisation per org, drafts/versions, review workflow (port from Shree, §13), workflow mode per org.
- [ ] Categories, authors, tags; media on S3 (local/MinIO in dev); featured picks.
- [ ] Core-field toggles per organisation.
- [ ] Slug unique per organisation; slug auto from title.

**Phase 3 — Field builder (1–1.5 weeks)**
- [ ] Field definitions UI in organisations; dynamic custom-field admin component; server validation hook; API output.

**Phase 4 — Delivery (1.5 weeks)**
- [ ] API v1 endpoints, keys (secret/publishable + origins), sanitised HTML + JSON, ETag/caching, rate limits, OpenAPI spec.
- [ ] Publish notifier: refresh webhook, build hook; delivery log; retries; preview tokens; feeds.
- [ ] "View on site" link from route patterns.

**Phase 5 — Helpers and widget (1 week)**
- [ ] `packages/cms-client` (TypeScript): typed fetchers, signature verifier, renderer.
- [ ] Next.js helper: revalidate route + preview route.
- [ ] Embed widget; example sites (Next.js and plain HTML).

**Phase 6 — Hardening (1 week)**
- [ ] Cross-tenant test suite, rate limits, backups, monitoring (Sentry), uptime, operations guide, onboarding guide, client export (JSON + photos zip).

**Phase 7 — Shree as first client (3–5 days)**
- [ ] Create organisation `shree` (en + ta; departments gyn/ped/ger/dia as categories; doctors as authors; routes `/blog/{slug}`, `/ta/blog/{slug}`; refresh webhook).
- [ ] Export Shree articles + photos from its database and import.
- [ ] Switch the Shree site to `cms-client`; restore a revalidate route there; remove Payload from the Shree repo.

## 12. Lessons from the Shree build (avoid these traps)

1. **Module type:** the Shree repo was CommonJS (a local hook required it), which broke the Payload CLI (tsx loaded undici twice: "Illegal constructor"; `--use-swc` asked for a missing `@swc-node/register/esm`). The workaround was Node's built-in TypeScript plus a custom resolve hook (`scripts/ts-resolve.mjs`). **In zylen-cms set `"type": "module"`** and use the Payload CLI normally; fall back to the Shree scripts only if the CLI fails.
2. **Migrations:** with `push: false` the dev database changes only through migrations. Run migrations once before `next build` (`prebuild`); parallel build workers otherwise race ("table already exists"). `prodMigrations` also runs pending migrations on first connect when `NODE_ENV=production`.
3. **`migrate:create` with `forceAcceptWarning`** writes an empty migration when nothing changed, and silently accepts data-loss warnings: a field rename becomes DROP + ADD. Review every generated file; hand-write renames (`ALTER TABLE … RENAME COLUMN`, also on the `_<collection>_v` versions table).
4. **Column clashes:** group `title` with field `en` becomes column `title_en`; a top-level field `titleEn` also maps to `title_en` → Postgres error "column specified more than once" on save. Use distinct snake_case names (the fix was renaming it to `listTitle`).
5. **Drafts:** in hooks, `originalDoc`/`previousDoc` are the newest draft version, not the live document. To know whether an article is live, read it with `findByID({ draft: false, overrideAccess: true })`. Detect "Save draft" via `req.query.draft === 'true'`. Unpublish is a PATCH with `_status: 'draft'` and no draft flag.
6. **Public sign-up bypass:** Payload's `registerFirstUser` calls create with `overrideAccess: true`, so access rules do not stop it. Block it in a `beforeOperation` hook on create (allow only a signed-in admin or a CLI context flag) and override `/admin/create-first-user` with a "Sign-up is closed" page.
7. **Workflow enforcement:** server-side `beforeChange` + `throw new APIError(msg, 403, undefined, true)`.
8. **Refresh on publish:** call revalidation on any non-draft save (publish and unpublish), and on delete.
9. **Plain Node scripts don't load `.env`:** call `loadEnvConfig` from `@next/env` before importing the Payload config (it is CommonJS: use the default export when dynamically imported).
10. **CLI tasks without a database:** `getPayload({ config, disableDBConnect: true, disableOnInit: true })` for migration creation.
11. **Rollback semantics:** `migrateDown` undoes the whole last batch; on a fresh database that is every migration.
12. **Postgres on Windows:** PostgreSQL 18 installed at `C:\Program Files\PostgreSQL\18`; Docker Desktop installed but not usually running; DBeaver used to browse data.
13. **Playwright:** its bundled browsers are not downloaded on this machine; `chromium.launch({ channel: 'chrome' })` works with installed Chrome.
14. **Rich text:** render Lexical with an allow-list renderer (paragraph, h2/h3, bold/italic/underline, lists, quote, links with safe protocols); unknown nodes render nothing.

## 13. Code to reuse from `D:\SHFC Website\sfhc_website` (branch `feat/payload-cms`)

Copy and generalise; remove anything Shree-specific.

| Source | Reuse for |
|---|---|
| `cms/workflow.ts` | Review rules (`applyReviewRules`, statuses, messages) |
| `cms/collections/Posts.ts` | Article hooks: live-status lookup, workflow, slug, revalidate on publish |
| `cms/collections/Users.ts` | Closed sign-up (`mayCreateUser`, `beforeOperation` guard, CLI context flag) |
| `cms/roles.ts`, `cms/text.ts` | Role helpers; slug helpers (brand-spelling check becomes a per-org setting) |
| `app/(payload)/admin/create-first-user/page.tsx` | "Sign-up is closed" page |
| `scripts/payload-create-admin.ts` | Create/reset admin CLI (hidden password prompt, env-variable mode) |
| `scripts/payload-migrate.ts`, `scripts/payload-migrate-create.ts`, `scripts/load-env.ts` | Migrate up/status/down; create with empty-migration cleanup; env loading |
| `components/blog/ArticleBody.tsx`, `lib/lexical.ts` | Safe Lexical renderer (becomes the HTML serializer + `cms-client` renderer) |
| `cms/revalidate.ts` | Path list for refresh (becomes route-pattern based) |
| `docs/BLOG-CMS-GUIDE.md` | Operations guide: migrations on production, rollback, backups, troubleshooting |
| `tests/unit/cms/cms-rules.test.ts` | Workflow and role tests |

## 14. Working conventions

- Windows 11, Git Bash for shell commands; Node 24.
- The user manages env files and secrets; never read or print `.env` contents; reference keys by name only.
- Commit or push only when the user asks; branch first, never commit straight to `main`.
- Local database: create `zylen_cms` in Postgres 18; `DATABASE_URI=postgres://postgres:<password>@localhost:5432/zylen_cms` in `.env` (user fills it in).
- UI work (login page, admin customisations, widget) follows the design pipeline in the Shree repo's `CLAUDE.md` (research, design tokens, layout, motion polish, `impeccable` + `break-ui` QA) — copy that file into this repo if the user wants the same process.
- Verify behaviour end to end (real database, real requests) before calling a phase done.
