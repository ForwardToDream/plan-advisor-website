import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

interface StoredRecord {
  plan: unknown;
  settings?: unknown;
  preferences?: unknown;
  revision: number;
  updatedAt: string;
}

type MiddlewareContainer = {
  use: (
    fn: (
      req: { url?: string; method?: string; on: (event: string, cb: (chunk: Uint8Array) => void) => void },
      res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (body: string) => void },
      next: () => void,
    ) => void,
  ) => void;
};

function mountCloudApi(
  middlewares: MiddlewareContainer,
  readState: () => StoredRecord | null,
  writeState: (record: StoredRecord) => void,
) {
  const decoder = new TextDecoder();
  const sendJson = (
    res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (body: string) => void },
    status: number,
    body: unknown,
  ) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'no-store, no-cache, must-revalidate');
    res.setHeader('pragma', 'no-cache');
    res.setHeader('expires', '0');
    res.end(JSON.stringify(body));
  };

  middlewares.use((req, res, next) => {
    const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
    const pathname = reqUrl.pathname;
    if (pathname === '/api/health') {
      sendJson(res, 200, { ok: true, storage: true, realtime: false });
      return;
    }
    if (pathname !== '/api/state') {
      next();
      return;
    }

    if (req.method === 'GET') {
      const stored = readState();
      if (!stored) {
        sendJson(res, 200, { exists: false, data: null, realtime: false });
        return;
      }
      const sinceRevRaw = reqUrl.searchParams.get('sinceRev');
      if (sinceRevRaw !== null && sinceRevRaw !== '') {
        const sinceRev = Number(sinceRevRaw);
        if (Number.isFinite(sinceRev) && stored.revision === sinceRev) {
          sendJson(res, 200, {
            exists: true,
            unchanged: true,
            revision: stored.revision,
            updatedAt: stored.updatedAt,
            realtime: false,
          });
          return;
        }
      }
      sendJson(res, 200, { exists: true, data: stored, realtime: false });
      return;
    }

    if (req.method === 'PUT') {
      const chunks: Uint8Array[] = [];
      let total = 0;
      req.on('data', (chunk) => {
        total += chunk.byteLength;
        if (total <= 512 * 1024) chunks.push(chunk);
      });
      req.on('end', () => {
        if (total > 512 * 1024) {
          sendJson(res, 413, { error: 'payload_too_large' });
          return;
        }
        try {
          const merged = new Uint8Array(total);
          let offset = 0;
          for (const part of chunks) {
            merged.set(part, offset);
            offset += part.byteLength;
          }
          const body = JSON.parse(decoder.decode(merged)) as {
            plan?: unknown;
            settings?: unknown;
            preferences?: unknown;
          };
          if (!body?.plan || typeof body.plan !== 'object') {
            sendJson(res, 400, { error: 'invalid_payload' });
            return;
          }
          const prev = readState();
          const nextRecord: StoredRecord = {
            plan: body.plan,
            settings: body.settings,
            preferences: body.preferences,
            revision: (prev?.revision ?? 0) + 1,
            updatedAt: new Date().toISOString(),
          };
          writeState(nextRecord);
          sendJson(res, 200, { ok: true, revision: nextRecord.revision, updatedAt: nextRecord.updatedAt });
        } catch {
          sendJson(res, 400, { error: 'invalid_json' });
        }
      });
      return;
    }

    sendJson(res, 405, { error: 'method_not_allowed' });
  });
}

function localCloudStatePlugin(): Plugin {
  const devFile = new URL('.local-cloud-state.json', import.meta.url);
  let previewMemoryState: StoredRecord | null = null;

  return {
    name: 'local-cloud-state',
    configureServer(server) {
      mountCloudApi(
        server.middlewares as unknown as MiddlewareContainer,
        () => {
          try {
            return JSON.parse(readFileSync(devFile, 'utf8')) as StoredRecord;
          } catch {
            return null;
          }
        },
        (record) => {
          writeFileSync(devFile, JSON.stringify(record, null, 2), 'utf8');
        },
      );
    },
    configurePreviewServer(server) {
      // Preview uses isolated in-memory storage so QA tests never modify dev user state.
      mountCloudApi(
        server.middlewares as unknown as MiddlewareContainer,
        () => previewMemoryState,
        (record) => {
          previewMemoryState = record;
        },
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), localCloudStatePlugin()],
  assetsInclude: ['**/*.bin'],
  server: {
    port: 5174,
    strictPort: true,
    host: true,
  },
  preview: {
    port: 4174,
    strictPort: true,
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) {
              return 'vendor-react';
            }
            if (id.includes('/node_modules/@emotion/')) {
              return 'vendor-emotion';
            }
            if (id.includes('/node_modules/@mui/')) {
              return 'vendor-mui';
            }
          }
          return undefined;
        },
      },
    },
  },
});
