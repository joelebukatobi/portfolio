import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';

const { ensureDatabaseUrl } = await import('../../env.js');
ensureDatabaseUrl({ scriptName: 'bulk-actions.test' });

const { default: app } = await import('../../src/app.js');
const { db, tags } = await import('../../src/db/index.js');
const { inArray } = await import('drizzle-orm');
const { getOrCreateTestAdmin, createTestSession } = await import('../helpers/admin-session.js');

// Every admin list that offers bulk selection must render, and its bulk
// endpoint must reject an empty id list instead of 404ing or crashing.
const LISTS = [
  ['/admin/posts', '/admin/posts/bulk-delete'],
  ['/admin/categories', '/admin/categories/bulk-delete'],
  ['/admin/tags', '/admin/tags/bulk-delete'],
  ['/admin/subscribers', '/admin/subscribers/bulk-delete'],
  ['/admin/users', '/admin/users/bulk-delete'],
  ['/admin/media/albums', '/admin/media/albums/bulk-delete'],
  ['/admin/media/images?view=table', '/admin/media/images/bulk-delete'],
  ['/admin/media/videos?view=table', '/admin/media/videos/bulk-delete'],
];

describe('bulk actions', () => {
  let server;
  let token;
  let cleanupAdmin;

  beforeAll(async () => {
    server = Fastify({ logger: false });
    await server.register(app);
    await server.ready();
    const { user, cleanup } = await getOrCreateTestAdmin();
    cleanupAdmin = cleanup;
    token = await createTestSession(user);
  });

  afterAll(async () => {
    await server.close();
    await cleanupAdmin();
  });

  it.each(LISTS)('%s renders with the bulk form', async (url) => {
    const res = await server.inject({ method: 'GET', url, cookies: { token } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('data-bulk-form');
  });

  it.each(LISTS)('%s rejects an empty bulk request', async (_url, action) => {
    const res = await server.inject({
      method: 'POST',
      url: action,
      cookies: { token },
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload: '',
    });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    expect(res.statusCode).toBeLessThan(500);
  });

  it('bulk-deletes the selected tags and nothing else', async () => {
    const stamp = Date.now();
    const slugs = [`bulk-a-${stamp}`, `bulk-b-${stamp}`, `bulk-keep-${stamp}`];
    await db.insert(tags).values(slugs.map((slug) => ({ name: slug, slug })));
    const rows = await db.select().from(tags).where(inArray(tags.slug, slugs));
    const [a, b, keep] = slugs.map((slug) => rows.find((r) => r.slug === slug));

    const res = await server.inject({
      method: 'POST',
      url: '/admin/tags/bulk-delete',
      cookies: { token },
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload: `ids=${a.id}&ids=${b.id}`,
    });
    expect(res.statusCode).toBeLessThan(400);

    const left = await db.select().from(tags).where(inArray(tags.slug, slugs));
    expect(left.map((r) => r.slug)).toEqual([keep.slug]);
    await db.delete(tags).where(inArray(tags.slug, slugs));
  });
});
