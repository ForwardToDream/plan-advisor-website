type WorkerRequest = {
  id: number;
  type: 'index' | 'unlinked' | 'course' | 'warm-index' | 'warm-records';
  url: string;
  code?: string;
};

type WorkerResponse =
  | { id: number; ok: true; data: unknown }
  | { id: number; ok: false; error: string };

const workerScope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse) => void;
};

const decodedCache = new Map<string, Promise<unknown>>();

function readGzipJsonInWorker<T>(url: string): Promise<T> {
  const cached = decodedCache.get(url);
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
    decodedCache.delete(url);
    throw error;
  });

  decodedCache.set(url, request);
  return request;
}

workerScope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, type, url, code } = event.data;
  try {
    if (type === 'warm-index' || type === 'warm-records') {
      await readGzipJsonInWorker(url);
      workerScope.postMessage({ id, ok: true, data: true });
      return;
    }

    if (type === 'index') {
      const bundle = await readGzipJsonInWorker<{
        courses: unknown[];
        unlinkedCount: number;
      }>(url);
      workerScope.postMessage({
        id,
        ok: true,
        data: { courses: bundle.courses, unlinkedCount: bundle.unlinkedCount },
      });
      return;
    }

    if (type === 'unlinked') {
      const bundle = await readGzipJsonInWorker<{ unlinked: unknown[] }>(url);
      workerScope.postMessage({ id, ok: true, data: bundle.unlinked });
      return;
    }

    if (type === 'course') {
      const records = await readGzipJsonInWorker<Record<string, unknown>>(url);
      const record = code ? records[code] : undefined;
      if (!record) {
        throw new Error(`Course not found: ${code ?? ''}`);
      }
      workerScope.postMessage({ id, ok: true, data: record });
      return;
    }

    throw new Error(`Unknown worker request: ${String(type)}`);
  } catch (error) {
    workerScope.postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
