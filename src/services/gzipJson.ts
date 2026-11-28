export interface GzipJsonReader {
  <T>(url: string): Promise<T>;
  clear: () => void;
}

/** Create a cached, native-DecompressionStream gzipped JSON reader (shared by main thread and Worker). */
export function createGzipJsonReader(): GzipJsonReader {
  const cache = new Map<string, Promise<unknown>>();

  const read = (<T>(url: string): Promise<T> => {
    const cached = cache.get(url);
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
      cache.delete(url);
      throw error;
    });

    cache.set(url, request);
    return request;
  }) as GzipJsonReader;

  read.clear = () => {
    cache.clear();
  };

  return read;
}
