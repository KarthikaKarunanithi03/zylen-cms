import type { CollectionConfig, PayloadRequest } from 'payload';
import { isLoggedIn } from '../access/roles';
import { MEDIA_SLUG } from '../constants';

/** Image types accepted for article images. SVG is excluded: it can carry scripts. */
export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];

/**
 * Anyone may fetch an image file (client websites show them to the public), but only signed-in
 * users may list or read image records, and the multi-tenant plugin limits those to their
 * organisations. In production the files are served straight from Vercel Blob, so this rule
 * only matters for local disk storage.
 */
function isFileRequest(req: PayloadRequest): boolean {
  try {
    const url = new URL(req.url ?? '', 'http://localhost');
    return url.pathname.startsWith(`/api/${MEDIA_SLUG}/file/`);
  } catch {
    return false;
  }
}

/**
 * Images for articles (cover images and images inside the body), one library per organisation.
 * Stored on local disk in development and in Vercel Blob in production (see payload.config.ts).
 */
export const Media: CollectionConfig = {
  slug: MEDIA_SLUG,
  labels: { singular: 'Image', plural: 'Images' },
  admin: {
    useAsTitle: 'alt',
    defaultColumns: ['filename', 'alt', 'width', 'height', 'updatedAt'],
    group: 'Content',
    description: 'Images for your articles. Upload JPEG, PNG, WebP, AVIF or GIF, up to 10 MB.',
  },
  access: {
    read: ({ req }) => isLoggedIn(req.user) || isFileRequest(req),
    create: ({ req }) => isLoggedIn(req.user),
    update: ({ req }) => isLoggedIn(req.user),
    delete: ({ req }) => isLoggedIn(req.user),
  },
  upload: {
    staticDir: 'media',
    mimeTypes: IMAGE_MIME_TYPES,
    focalPoint: true,
    crop: true,
    adminThumbnail: 'thumbnail',
    imageSizes: [
      { name: 'thumbnail', width: 400, height: 300, position: 'centre' },
      { name: 'card', width: 800, height: 450, position: 'centre' },
      { name: 'large', width: 1600, withoutEnlargement: true },
    ],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      label: 'Alternative text',
      admin: { description: 'Describe the image for people who cannot see it, e.g. "Doctor checking a patient\'s blood pressure".' },
    },
    {
      name: 'caption',
      type: 'text',
      admin: { description: 'Optional. Shown under the image when it is placed inside an article.' },
    },
  ],
};
