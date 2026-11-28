import { DurableObject } from 'cloudflare:workers';
import {
  jsonResponse,
  MAX_BODY_BYTES,
  parseClientWsMessage,
  SaveWorkspacePayload,
  validateSaveBody,
  withHtmlCacheHeaders,
} from './protocol';

interface StoredWorkspace {
  plan: unknown;
  settings?: unknown;
  preferences?: unknown;
  revision: number;
  updatedAt: string;
}

interface WorkspaceStateRow {
  [key: string]: SqlStorageValue;
  payload: string;
  revision: number;
  updated_at: string;
}

interface SocketAttachment {
  clientId?: string;
}

const LEGACY_KV_KEY = 'workspace:v1';
const LEGACY_DO_NAME = 'default';
const ACTIVE_DO_NAME = 'workspace-apac-v1';
const ROOM_ROW_ID = 'default';

export class WorkspaceRoom extends DurableObject<Env> {
  private cachedRecord: StoredWorkspace | null | undefined = undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS workspace_state (
          id TEXT PRIMARY KEY,
          payload TEXT NOT NULL,
          revision INTEGER NOT NULL,
          updated_at TEXT NOT NULL
        )
      `);
    });
  }

  private writeRecord(record: StoredWorkspace): void {
    this.cachedRecord = record;
    this.ctx.storage.sql.exec(
      'INSERT OR REPLACE INTO workspace_state (id, payload, revision, updated_at) VALUES (?, ?, ?, ?)',
      ROOM_ROW_ID,
      JSON.stringify(record),
      record.revision,
      record.updatedAt,
    );
  }

  private async loadRecord(): Promise<StoredWorkspace | null> {
    if (this.cachedRecord !== undefined) {
      return this.cachedRecord;
    }

    const rows = this.ctx.storage.sql
      .exec<WorkspaceStateRow>(
        'SELECT payload, revision, updated_at FROM workspace_state WHERE id = ?',
        ROOM_ROW_ID,
      )
      .toArray();

    if (rows.length > 0) {
      const row = rows[0];
      const parsed = JSON.parse(row.payload) as Partial<StoredWorkspace>;
      const loaded: StoredWorkspace = {
        plan: parsed.plan,
        settings: parsed.settings,
        preferences: parsed.preferences,
        revision: row.revision,
        updatedAt: row.updated_at,
      };
      this.cachedRecord = loaded;
      return loaded;
    }

    // One-time migration from legacy DO ('default') when running in APAC instance
    const legacyDoId = this.env.WORKSPACE_ROOM.idFromName(LEGACY_DO_NAME);
    if (this.ctx.id.toString() !== legacyDoId.toString()) {
      try {
        const legacyRes = await this.env.WORKSPACE_ROOM.get(legacyDoId).fetch(
          new Request('https://internal/api/state?raw=1'),
        );
        if (legacyRes.ok) {
          const body = (await legacyRes.json()) as { exists?: boolean; data?: StoredWorkspace | null };
          if (body?.exists && body.data?.plan && typeof body.data.plan === 'object') {
            const migrated: StoredWorkspace = {
              plan: body.data.plan,
              settings: body.data.settings,
              preferences: body.data.preferences,
              revision: typeof body.data.revision === 'number' ? body.data.revision : 1,
              updatedAt:
                typeof body.data.updatedAt === 'string'
                  ? body.data.updatedAt
                  : new Date().toISOString(),
            };
            this.writeRecord(migrated);
            console.log(
              JSON.stringify({ message: 'migrated workspace from legacy DO to APAC DO', revision: migrated.revision }),
            );
            return migrated;
          }
        }
      } catch (err) {
        console.error(JSON.stringify({ message: 'legacy DO migration check failed', error: String(err) }));
      }
    }

    // Fallback one-time migration from legacy Workers KV ('workspace:v1')
    if (this.env.ADVISOR_STORAGE) {
      const legacy = await this.env.ADVISOR_STORAGE.get<StoredWorkspace>(LEGACY_KV_KEY, 'json');
      if (legacy && typeof legacy === 'object' && legacy.plan && typeof legacy.plan === 'object') {
        const migrated: StoredWorkspace = {
          plan: legacy.plan,
          settings: legacy.settings,
          preferences: legacy.preferences,
          revision: typeof legacy.revision === 'number' ? legacy.revision : 1,
          updatedAt:
            typeof legacy.updatedAt === 'string' ? legacy.updatedAt : new Date().toISOString(),
        };
        this.writeRecord(migrated);
        console.log(JSON.stringify({ message: 'migrated workspace from KV to DO SQLite', revision: migrated.revision }));
        return migrated;
      }
    }

    this.cachedRecord = null;
    return null;
  }

  private broadcastState(record: StoredWorkspace, senderId: string | null): void {
    const message = JSON.stringify({
      type: 'state',
      data: record,
      senderId,
    });
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as SocketAttachment | null;
      if (senderId && attachment?.clientId === senderId) {
        continue;
      }
      try {
        ws.send(message);
      } catch {
        // Broken sockets will be cleaned up by webSocketClose/webSocketError
      }
    }
  }

  private async saveAndBroadcast(payload: SaveWorkspacePayload): Promise<StoredWorkspace> {
    const prev = await this.loadRecord();
    const nextRevision = (prev?.revision ?? 0) + 1;
    const updatedAt = new Date().toISOString();
    const nextRecord: StoredWorkspace = {
      plan: payload.plan,
      settings: payload.settings,
      preferences: payload.preferences,
      revision: nextRevision,
      updatedAt,
    };

    this.writeRecord(nextRecord);
    this.broadcastState(nextRecord, payload.clientId ?? null);
    console.log(JSON.stringify({ message: 'workspace saved', revision: nextRevision, updatedAt }));
    return nextRecord;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/ws') {
      const upgradeHeader = request.headers.get('Upgrade');
      if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
        return new Response('Worker expected Upgrade: websocket', { status: 426 });
      }
      if (request.method !== 'GET') {
        return new Response('Worker expected GET method', { status: 400 });
      }

      const clientId = url.searchParams.get('clientId')?.trim() || undefined;
      const revRaw = url.searchParams.get('rev');
      const clientRev = revRaw !== null && revRaw !== '' ? Number(revRaw) : null;

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ clientId } satisfies SocketAttachment);

      const current = await this.loadRecord();
      try {
        if (current) {
          if (clientRev !== null && Number.isFinite(clientRev) && clientRev === current.revision) {
            server.send(JSON.stringify({ type: 'ack', revision: current.revision, updatedAt: current.updatedAt }));
          } else {
            server.send(JSON.stringify({ type: 'state', data: current, senderId: null }));
          }
        } else {
          server.send(JSON.stringify({ type: 'empty' }));
        }
      } catch {
        // Ignore send failure on newly opened socket
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname === '/api/state') {
      if (request.method === 'GET') {
        const stored = await this.loadRecord();
        if (!stored) {
          return jsonResponse({ exists: false, data: null, realtime: true });
        }

        const sinceRevRaw = url.searchParams.get('sinceRev');
        const rawMode = url.searchParams.get('raw') === '1';
        if (!rawMode && sinceRevRaw !== null && sinceRevRaw !== '') {
          const sinceRev = Number(sinceRevRaw);
          if (Number.isFinite(sinceRev) && stored.revision === sinceRev) {
            return jsonResponse({
              exists: true,
              unchanged: true,
              revision: stored.revision,
              updatedAt: stored.updatedAt,
              realtime: true,
            });
          }
        }

        return jsonResponse({
          exists: true,
          data: stored,
          realtime: true,
        });
      }

      if (request.method === 'PUT') {
        const contentLength = Number(request.headers.get('content-length') ?? '0');
        if (contentLength > MAX_BODY_BYTES) {
          return jsonResponse({ error: 'payload_too_large' }, 413);
        }

        const validated = validateSaveBody(await request.text());
        if (!validated.ok) {
          return jsonResponse({ error: validated.error }, validated.status);
        }

        const saved = await this.saveAndBroadcast(validated.payload);
        return jsonResponse({ ok: true, revision: saved.revision, updatedAt: saved.updatedAt });
      }

      return jsonResponse({ error: 'method_not_allowed' }, 405);
    }

    return jsonResponse({ error: 'not_found' }, 404);
  }

  async webSocketMessage(ws: WebSocket, message: ArrayBuffer | string): Promise<void> {
    if (typeof message !== 'string') return;
    const parsed = parseClientWsMessage(message);
    if (!parsed) return;

    if (parsed.type === 'sync') {
      const current = await this.loadRecord();
      if (!current) {
        ws.send(JSON.stringify({ type: 'empty' }));
        return;
      }
      if (parsed.sinceRev !== undefined && parsed.sinceRev === current.revision) {
        ws.send(JSON.stringify({ type: 'ack', revision: current.revision, updatedAt: current.updatedAt }));
      } else {
        ws.send(JSON.stringify({ type: 'state', data: current, senderId: null }));
      }
      return;
    }

    if (parsed.type === 'save') {
      const attachment = ws.deserializeAttachment() as SocketAttachment | null;
      const saved = await this.saveAndBroadcast({
        ...parsed.payload,
        clientId: parsed.payload.clientId ?? attachment?.clientId,
      });
      ws.send(
        JSON.stringify({
          type: 'saved',
          requestId: parsed.requestId,
          revision: saved.revision,
          updatedAt: saved.updatedAt,
        }),
      );
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    try {
      ws.close(code, reason);
    } catch {
      // Runtime already auto-replied or closed
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close(1011, 'WebSocket error');
    } catch {
      // Ignore already closed socket
    }
  }
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return jsonResponse({
        ok: true,
        storage: Boolean(env.WORKSPACE_ROOM),
        realtime: Boolean(env.WORKSPACE_ROOM),
      });
    }

    if (url.pathname === '/api/state' || url.pathname === '/api/ws') {
      if (!env.WORKSPACE_ROOM) {
        console.error(JSON.stringify({ message: 'WORKSPACE_ROOM binding missing' }));
        return jsonResponse({ error: 'storage_unconfigured' }, 503);
      }
      const id = env.WORKSPACE_ROOM.idFromName(ACTIVE_DO_NAME);
      const stub = env.WORKSPACE_ROOM.get(id, { locationHint: 'apac' });
      return stub.fetch(request);
    }

    const assetResponse = await env.ASSETS.fetch(request);
    return withHtmlCacheHeaders(assetResponse);
  },
};
