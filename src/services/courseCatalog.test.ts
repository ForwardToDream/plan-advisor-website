import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetCourseCatalogCachesForTest,
  getCachedCatalogCourse,
  getCachedCourseCatalogIndex,
  preloadCourseCatalogIndex,
  preloadCourseCatalogRecords,
  readCatalogCourse,
  readCourseCatalogIndex,
} from './courseCatalog';

function gzipResponse(payload: unknown): Response {
  const gz = gzipSync(Buffer.from(JSON.stringify(payload), 'utf8'));
  return {
    ok: true,
    status: 200,
    body: null,
    arrayBuffer: async () => gz.buffer.slice(gz.byteOffset, gz.byteOffset + gz.byteLength),
  } as unknown as Response;
}

describe('courseCatalog', () => {
  beforeEach(() => {
    __resetCourseCatalogCachesForTest();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('caches and deduplicates catalog index and single course reads, and evicts failed fetches', async () => {
    let failNext = true;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('courseCatalogIndex')) {
        if (failNext) {
          failNext = false;
          return { ok: false, status: 503 } as Response;
        }
        return gzipResponse({
          courses: [
            {
              code: '1000305410060',
              name: '数字制造技术',
              aliases: [],
              semesters: ['3-1'],
              level: '本科',
              credits: 3,
              offeringColleges: ['机械工程学院'],
              curriculumColleges: [],
            },
          ],
          unlinkedCount: 0,
          unlinked: [],
        });
      }
      if (url.includes('courseCatalogRecords')) {
        return gzipResponse({
          '1000305410060': {
            code: '1000305410060',
            name: '数字制造技术',
            aliases: [],
            semesters: ['3-1'],
            level: '本科',
            credits: 3,
            offeringColleges: ['机械工程学院'],
            curriculumColleges: [],
            summary: { lecture_hours: 48 },
            sources: [],
          },
        });
      }
      return { ok: false, status: 404 } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    // Failed index fetch does NOT poison cache
    await expect(readCourseCatalogIndex()).rejects.toThrow('Course catalog: 503');
    expect(getCachedCourseCatalogIndex()).toBeUndefined();

    // Retry succeeds and populates synchronous index cache
    const idx = await readCourseCatalogIndex();
    expect(idx.courses).toHaveLength(1);
    expect(getCachedCourseCatalogIndex()).toEqual(idx);

    // Concurrent/subsequent preload is deduplicated (still 2 total index fetch calls)
    await preloadCourseCatalogIndex();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Single course read populates per-course synchronous cache
    expect(getCachedCatalogCourse('1000305410060')).toBeUndefined();
    const [r1, r2] = await Promise.all([
      readCatalogCourse('1000305410060'),
      readCatalogCourse('1000305410060'),
    ]);
    expect(r1.name).toBe('数字制造技术');
    expect(r2).toBe(r1);
    expect(getCachedCatalogCourse('1000305410060')).toBe(r1);

    await preloadCourseCatalogRecords();
    expect(fetchMock).toHaveBeenCalledTimes(3); // records bundle fetched only once
  });
});
