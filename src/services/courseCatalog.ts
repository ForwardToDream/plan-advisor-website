import indexBundleUrl from '../data/courseCatalogIndex.gz.bin?url';
import recordsBundleUrl from '../data/courseCatalogRecords.gz.bin?url';

export type CourseField = string | number | boolean | string[] | null;

export interface CourseSource {
  kind: string;
  file: string;
  page: number | null;
  fields: Record<string, CourseField>;
}

export interface CourseCatalogIndexEntry {
  code: string;
  name: string;
  aliases: string[];
  semesters: string[];
  level: string | null;
  credits: number | null;
  offeringColleges: string[];
  curriculumColleges: string[];
}

export interface CourseCatalogRecord extends CourseCatalogIndexEntry {
  summary: Record<string, CourseField>;
  sources: CourseSource[];
}

interface CourseCatalogIndexBundle {
  courses: CourseCatalogIndexEntry[];
  unlinkedCount: number;
  unlinked: CourseSource[];
}

export interface CourseCatalogIndex {
  courses: CourseCatalogIndexEntry[];
  unlinkedCount: number;
}

type WorkerRpcMessage =
  | { id: number; ok: true; data: unknown }
  | { id: number; ok: false; error: string };

const bundleCache = new Map<string, Promise<unknown>>();
const courseCache = new Map<string, CourseCatalogRecord>();
const pendingCourseRequests = new Map<string, Promise<CourseCatalogRecord>>();
let cachedIndexData: CourseCatalogIndex | undefined;
let cachedIndexPromise: Promise<CourseCatalogIndex> | null = null;
let cachedUnlinkedPromise: Promise<CourseSource[]> | null = null;
let warmupIndexPromise: Promise<void> | null = null;
let warmupRecordsPromise: Promise<void> | null = null;

let catalogWorker: Worker | null = null;
let workerDisabled = false;
let workerSeq = 0;
const workerPending = new Map<
  number,
  { resolve: (data: unknown) => void; reject: (err: Error) => void }
>();

function toAbsoluteAssetUrl(url: string): string {
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    try {
      return new URL(url, window.location.href).href;
    } catch {
      return url;
    }
  }
  return url;
}

function canUseCatalogWorker(): boolean {
  if (workerDisabled) return false;
  if (typeof Worker === 'undefined' || typeof window === 'undefined') return false;
  // jsdom in Vitest does not execute Vite module Workers natively
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return false;
  return true;
}

function getCatalogWorker(): Worker | null {
  if (!canUseCatalogWorker()) return null;
  if (catalogWorker) return catalogWorker;

  try {
    const worker = new Worker(new URL('./catalogWorker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<WorkerRpcMessage>) => {
      const msg = event.data;
      const pending = workerPending.get(msg.id);
      if (!pending) return;
      workerPending.delete(msg.id);
      if (msg.ok) {
        pending.resolve(msg.data);
      } else {
        pending.reject(new Error(msg.error));
      }
    };
    worker.onerror = () => {
      workerDisabled = true;
      catalogWorker = null;
      for (const [id, pending] of workerPending.entries()) {
        workerPending.delete(id);
        pending.reject(new Error('Catalog worker failed'));
      }
    };
    catalogWorker = worker;
    return worker;
  } catch {
    workerDisabled = true;
    return null;
  }
}

function callCatalogWorker<T>(
  type: 'index' | 'unlinked' | 'course' | 'warm-index' | 'warm-records',
  url: string,
  code?: string,
): Promise<T> {
  const worker = getCatalogWorker();
  if (!worker) {
    return Promise.reject(new Error('Catalog worker unavailable'));
  }
  workerSeq += 1;
  const id = workerSeq;
  return new Promise<T>((resolve, reject) => {
    workerPending.set(id, {
      resolve: (data) => resolve(data as T),
      reject,
    });
    try {
      worker.postMessage({ id, type, url: toAbsoluteAssetUrl(url), code });
    } catch (err) {
      workerPending.delete(id);
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

function readGzipJson<T>(url: string): Promise<T> {
  const cached = bundleCache.get(url);
  if (cached) return cached as Promise<T>;

  const request = (async () => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Course catalog: ${response.status}`);
    }
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Current browser does not support native gzip decompression');
    }
    const compressedStream =
      response.body ??
      new ReadableStream<Uint8Array<ArrayBuffer>>({
        async start(controller) {
          controller.enqueue(new Uint8Array(await response.arrayBuffer()));
          controller.close();
        },
      });
    const decompressedStream = (compressedStream as ReadableStream<BufferSource>).pipeThrough(
      new DecompressionStream('gzip'),
    );
    return (await new Response(decompressedStream).json()) as T;
  })().catch((error: unknown) => {
    bundleCache.delete(url);
    throw error;
  });

  bundleCache.set(url, request);
  return request;
}

export function getCachedCatalogCourse(code: string): CourseCatalogRecord | undefined {
  return courseCache.get(code);
}

export function getCachedCourseCatalogIndex(): CourseCatalogIndex | undefined {
  return cachedIndexData;
}

export async function readCourseCatalogIndex(): Promise<CourseCatalogIndex> {
  if (cachedIndexData) return cachedIndexData;
  if (cachedIndexPromise) return cachedIndexPromise;

  const request = (async () => {
    let result: CourseCatalogIndex;
    if (canUseCatalogWorker()) {
      try {
        result = await callCatalogWorker<CourseCatalogIndex>('index', indexBundleUrl);
      } catch {
        const bundle = await readGzipJson<CourseCatalogIndexBundle>(indexBundleUrl);
        result = {
          courses: bundle.courses,
          unlinkedCount: bundle.unlinkedCount,
        };
      }
    } else {
      const bundle = await readGzipJson<CourseCatalogIndexBundle>(indexBundleUrl);
      result = {
        courses: bundle.courses,
        unlinkedCount: bundle.unlinkedCount,
      };
    }
    cachedIndexData = result;
    return result;
  })().catch((err) => {
    cachedIndexPromise = null;
    throw err;
  });

  cachedIndexPromise = request;
  return request;
}

export async function readCatalogCourse(code: string): Promise<CourseCatalogRecord> {
  if (!/^[0-9]{8,14}[A-Za-z]?$/.test(code)) throw new Error('Invalid course code');
  const cached = courseCache.get(code);
  if (cached) return cached;

  const inflight = pendingCourseRequests.get(code);
  if (inflight) return inflight;

  const request = (async () => {
    let record: CourseCatalogRecord | undefined;
    if (canUseCatalogWorker()) {
      try {
        record = await callCatalogWorker<CourseCatalogRecord>('course', recordsBundleUrl, code);
      } catch (err) {
        // Re-throw genuine not-found errors without redoing full fetch on main thread
        if (err instanceof Error && err.message.startsWith('Course not found:')) {
          throw err;
        }
        const records = await readGzipJson<Record<string, CourseCatalogRecord>>(recordsBundleUrl);
        record = records[code];
      }
    } else {
      const records = await readGzipJson<Record<string, CourseCatalogRecord>>(recordsBundleUrl);
      record = records[code];
    }
    if (!record) throw new Error(`Course not found: ${code}`);
    courseCache.set(code, record);
    return record;
  })().finally(() => {
    pendingCourseRequests.delete(code);
  });

  pendingCourseRequests.set(code, request);
  return request;
}

export async function readUnlinkedCourseSources(): Promise<CourseSource[]> {
  if (cachedUnlinkedPromise) return cachedUnlinkedPromise;

  const request = (async () => {
    if (canUseCatalogWorker()) {
      try {
        return await callCatalogWorker<CourseSource[]>('unlinked', indexBundleUrl);
      } catch {
        const bundle = await readGzipJson<CourseCatalogIndexBundle>(indexBundleUrl);
        return bundle.unlinked;
      }
    }
    const bundle = await readGzipJson<CourseCatalogIndexBundle>(indexBundleUrl);
    return bundle.unlinked;
  })().catch((err) => {
    cachedUnlinkedPromise = null;
    throw err;
  });

  cachedUnlinkedPromise = request;
  return request;
}

export function preloadCourseCatalogIndex(): Promise<void> {
  if (cachedIndexData) return Promise.resolve();
  if (warmupIndexPromise) return warmupIndexPromise;

  warmupIndexPromise = (async () => {
    try {
      await readCourseCatalogIndex();
    } catch {
      /* ignore silent prefetch failures */
    } finally {
      warmupIndexPromise = null;
    }
  })();
  return warmupIndexPromise;
}

export function preloadCourseCatalogRecords(): Promise<void> {
  if (warmupRecordsPromise) return warmupRecordsPromise;

  warmupRecordsPromise = (async () => {
    try {
      if (canUseCatalogWorker()) {
        try {
          await callCatalogWorker('warm-records', recordsBundleUrl);
          return;
        } catch {
          /* fall through to main thread warm only if worker unavailable */
        }
      }
      await readGzipJson<Record<string, CourseCatalogRecord>>(recordsBundleUrl);
    } catch {
      /* ignore silent prefetch failures */
    } finally {
      warmupRecordsPromise = null;
    }
  })();
  return warmupRecordsPromise;
}

/** Reset caches cleanly between isolated Vitest cases. */
export function __resetCourseCatalogCachesForTest(): void {
  bundleCache.clear();
  courseCache.clear();
  pendingCourseRequests.clear();
  cachedIndexData = undefined;
  cachedIndexPromise = null;
  cachedUnlinkedPromise = null;
  warmupIndexPromise = null;
  warmupRecordsPromise = null;
  workerDisabled = false;
  if (catalogWorker) {
    catalogWorker.terminate();
    catalogWorker = null;
  }
  workerPending.clear();
}
