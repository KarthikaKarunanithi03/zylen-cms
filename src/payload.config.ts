import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant';
import {
  BlockquoteFeature,
  BoldFeature,
  FixedToolbarFeature,
  HeadingFeature,
  InlineToolbarFeature,
  ItalicFeature,
  LinkFeature,
  OrderedListFeature,
  ParagraphFeature,
  UnderlineFeature,
  UnorderedListFeature,
  UploadFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical';
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob';
import { buildConfig } from 'payload';
import sharp from 'sharp';
import { ORG_ROLE_OPTIONS, isPlatformAdmin, isPlatformStaff } from './access/roles';
import { ApiKeys } from './collections/ApiKeys';
import { Articles } from './collections/Articles';
import { Media } from './collections/Media';
import { Organisations } from './collections/Organisations';
import { Users } from './collections/Users';
import { MEDIA_SLUG, MEMBERSHIPS_FIELD, ORGANISATIONS_SLUG, TENANT_FIELD } from './constants';
import { migrations } from './migrations';
import type { Config } from './payload-types';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const production = process.env.NODE_ENV === 'production';

/** Signs sessions. Required in production; local development falls back to a fixed value. */
function secret(): string {
  const value = process.env.PAYLOAD_SECRET?.trim();
  if (value) return value;
  if (production) throw new Error('PAYLOAD_SECRET is not set. Add a long random value to the environment.');
  return 'local-development-only-not-a-secret';
}

/**
 * PostgreSQL connection string: DATABASE_URI, or the DATABASE_URL / POSTGRES_URL that Vercel's
 * Neon integration sets. Not needed while generating migrations or types (PAYLOAD_NO_DB=1).
 */
function databaseUri(): string {
  const value = (process.env.DATABASE_URI || process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim();
  if (value) return value;
  if (process.env.PAYLOAD_NO_DB === '1') return 'postgres://unused@localhost:5432/unused';
  throw new Error('DATABASE_URI is not set, e.g. postgres://postgres:<password>@localhost:5432/zylen_cms');
}

export default buildConfig({
  secret: secret(),
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL || undefined,
  admin: {
    user: Users.slug,
    // One light theme, matching the organisation sign-in pages (src/app/(site)/site.css).
    theme: 'light',
    meta: { titleSuffix: ' — Zylen CMS', robots: 'noindex, nofollow' },
    components: {
      graphics: { Logo: '/components/admin/Logo#Logo', Icon: '/components/admin/Icon#Icon' },
      beforeLogin: ['/components/admin/BeforeLogin#BeforeLogin'],
      afterLogin: ['/components/admin/AfterLogin#AfterLogin'],
    },
    importMap: { baseDir: dirname, importMapFile: path.resolve(dirname, 'app/(payload)/admin/importMap.ts') },
  },
  collections: [Articles, Media, ApiKeys, Organisations, Users],
  editor: lexicalEditor({
    // Only what the API's HTML renderer outputs (src/lib/lexical-html.ts).
    features: () => [
      ParagraphFeature(),
      HeadingFeature({ enabledHeadingSizes: ['h2', 'h3'] }),
      BoldFeature(),
      ItalicFeature(),
      UnderlineFeature(),
      UnorderedListFeature(),
      OrderedListFeature(),
      BlockquoteFeature(),
      LinkFeature({ enabledCollections: [] }),
      // Images inside the article body, from the organisation's image library.
      UploadFeature({ enabledCollections: [MEDIA_SLUG] }),
      FixedToolbarFeature(),
      InlineToolbarFeature(),
    ],
  }),
  db: postgresAdapter({
    pool: { connectionString: databaseUri() },
    migrationDir: path.resolve(dirname, 'migrations'),
    // Pending migrations also run on first connect in production.
    prodMigrations: migrations,
    // Schema changes only through reviewed migrations, so every database matches.
    push: false,
  }),
  plugins: [
    multiTenantPlugin<Config>({
      tenantsSlug: ORGANISATIONS_SLUG,
      tenantField: { name: TENANT_FIELD },
      tenantsArrayField: {
        includeDefaultField: true,
        arrayFieldName: MEMBERSHIPS_FIELD,
        arrayTenantFieldName: TENANT_FIELD,
        rowFields: [{ name: 'role', type: 'select', required: true, defaultValue: 'writer', options: ORG_ROLE_OPTIONS }],
        // Platform admins manage memberships until invitations (Phase 1) give org admins scoped access.
        arrayFieldAccess: {
          create: ({ req }) => isPlatformAdmin(req.user),
          update: ({ req }) => isPlatformAdmin(req.user),
        },
      },
      userHasAccessToAllTenants: (user) => isPlatformStaff(user),
      i18n: { translations: { en: { 'nav-tenantSelector-label': 'Organisation' } } },
      collections: {
        articles: {},
        'api-keys': {},
        [MEDIA_SLUG]: {},
      },
    }),
    // Production stores images in Vercel Blob (BLOB_READ_WRITE_TOKEN is set when a Blob store is
    // connected to the project). Without the token, files go to the local ./media folder.
    vercelBlobStorage({
      enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      token: process.env.BLOB_READ_WRITE_TOKEN,
      // Same database columns with or without the token, so one set of migrations fits both.
      alwaysInsertFields: true,
      addRandomSuffix: true,
      collections: {
        // Files are public on Vercel Blob; serve them from there, not through the CMS.
        [MEDIA_SLUG]: { prefix: 'media', disablePayloadAccessControl: true },
      },
      // Browsers upload straight to Blob, past Vercel's 4.5 MB request limit.
      clientUploads: { access: ({ req }) => Boolean(req.user) },
    }),
  ],
  sharp,
  upload: { limits: { fileSize: 10_000_000 } },
  graphQL: { disable: true },
  telemetry: false,
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
});
