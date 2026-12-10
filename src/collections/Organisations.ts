import type { CollectionConfig } from 'payload';
import { isLoggedIn, isPlatformAdmin } from '../access/roles';
import { ORGANISATIONS_SLUG } from '../constants';
import { normaliseOrgCode, validateOrgCode } from '../lib/org-code';

/**
 * Client organisations (the tenants). Only Zylen platform admins create, suspend or delete them.
 * Members see only their own organisations: the multi-tenant plugin narrows read access.
 * Website settings and article-field settings are added in later phases.
 */
export const Organisations: CollectionConfig = {
  slug: ORGANISATIONS_SLUG,
  labels: { singular: 'Organisation', plural: 'Organisations' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'code', 'status'],
    group: 'Platform',
  },
  access: {
    read: ({ req }) => isLoggedIn(req.user),
    create: ({ req }) => isPlatformAdmin(req.user),
    update: ({ req }) => isPlatformAdmin(req.user),
    delete: ({ req }) => isPlatformAdmin(req.user),
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'code',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { description: 'The slug in this organisation\'s sign-in link, e.g. "shree" → /shree/login. Lowercase letters, digits and hyphens.' },
      validate: (value: unknown) => validateOrgCode(value),
      hooks: {
        beforeValidate: [({ value }) => (typeof value === 'string' ? normaliseOrgCode(value) : value)],
      },
    },
    {
      type: 'collapsible',
      label: 'Website',
      fields: [
        {
          name: 'siteUrl',
          type: 'text',
          label: 'Website address',
          admin: { description: 'e.g. https://www.shreeclinic.in — used to build each article\'s link.' },
          validate: (value: unknown) =>
            value == null || value === '' || (typeof value === 'string' && /^https?:\/\/[^\s]+$/.test(value)) || 'Enter a full address starting with https://',
        },
        {
          name: 'articlePath',
          type: 'text',
          label: 'Article route',
          defaultValue: '/blog/{slug}',
          admin: { description: 'Where articles live on the website. Must contain {slug}, e.g. /blog/{slug} or /news/{slug}.' },
          validate: (value: unknown) =>
            value == null || value === '' || (typeof value === 'string' && value.startsWith('/') && value.includes('{slug}')) || 'Start with / and include {slug}.',
        },
      ],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Suspended — sign-in and API refused', value: 'suspended' },
        { label: 'Deleted', value: 'deleted' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
};
