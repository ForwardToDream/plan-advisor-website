import {
  CloudSaveResult,
  CloudWorkspacePayload,
  CloudWorkspaceWritePayload,
  getClientId,
} from './cloudTransport';

export interface CloudSubscription {
  isOpen: () => boolean;
  saveOverSocket: (payload: CloudWorkspaceWritePayload) => Promise<CloudSaveResult>;
  reconnect: () => void;
  close: () => void;
}

export interface CloudSocketTimings {
  pingIntervalMs?: number;
  pongTimeoutMs?: number;
  syncTimeoutMs?: number;
}

export function subscribeCloudWorkspace(options: {
  getLatestRevision: () => number | null;
  onState: (data: CloudWorkspacePayload) => void;
  onAck?: (revision: number, updatedAt: string) => void;
  onEmpty?: () => void;
  onStatus?: (connected: boolean) => void;
  timings?: CloudSocketTimings;
}): CloudSubscription {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    return {
      isOpen: () => false,
      saveOverSocket: () => Promise.reject(new Error('WebSocket unavailable')),
      reconnect: () => {},
      close: () => {},
    };
  }

  const pingIntervalMs = options.timings?.pingIntervalMs ?? 20_000;
  const pongTimeoutMs = options.timings?.pongTimeoutMs ?? 6_000;
  const syncTimeoutMs = options.timings?.syncTimeoutMs ?? 3_000;

  const clientId = getClientId();
  let closed = false;
  let ws: WebSocket | null = null;
  let pingTimer: number | null = null;
  let pongTimer: number | null = null;
  let syncTimer: number | null = null;
  let reconnectTimer: number | null = null;
  let attempt = 0;
  let reqSeq = 0;
  let invalidateActiveSocket: (() => void) | null = null;

  const pendingSaves = new Map<
    string,
    {
      resolve: (res: CloudSaveResult) => void;
      reject: (err: Error) => void;
      timer: number;
    }
  >();

  const rejectAllPending = (reason: string) => {
    for (const [id, entry] of pendingSaves.entries()) {
      window.clearTimeout(entry.timer);
      entry.reject(new Error(reason));
      pendingSaves.delete(id);
    }
  };

  const clearWatchdogs = () => {
    if (pongTimer !== null) {
      window.clearTimeout(pongTimer);
      pongTimer = null;
    }
    if (syncTimer !== null) {
      window.clearTimeout(syncTimer);
      syncTimer = null;
    }
  };

  const clearTimers = () => {
    if (pingTimer !== null) {
      window.clearInterval(pingTimer);
      pingTimer = null;
    }
    clearWatchdogs();
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const connect = () => {
    if (closed) return;
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const rev = options.getLatestRevision();
    const revParam = rev !== null && Number.isFinite(rev) ? `&rev=${encodeURIComponent(String(rev))}` : '';
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/api/ws?clientId=${encodeURIComponent(clientId)}${revParam}`;
    const socket = new WebSocket(wsUrl);
    let socketAbandoned = false;
    invalidateActiveSocket = () => {
      socketAbandoned = true;
    };
    ws = socket;

    const resetZombieSocket = (reason: string, immediateReconnect: boolean) => {
      if (socketAbandoned || closed) return;
      socketAbandoned = true;
      if (ws === socket) ws = null;
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      clearWatchdogs();
      rejectAllPending(reason);
      options.onStatus?.(false);
      try {
        socket.close(4000, reason);
      } catch {
        // Ignore close errors
      }
      if (immediateReconnect) {
        attempt = 0;
        connect();
      } else {
        const delay = Math.min(15_000, 1000 * 2 ** attempt);
        attempt += 1;
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, delay);
      }
    };

    socket.addEventListener('open', () => {
      if (socketAbandoned || closed) return;
      attempt = 0;
      options.onStatus?.(true);
      if (pingTimer !== null) window.clearInterval(pingTimer);
      pingTimer = window.setInterval(() => {
        if (socketAbandoned || closed) return;
        if (socket.readyState === WebSocket.OPEN) {
          try {
            socket.send('ping');
          } catch {
            resetZombieSocket('WebSocket ping send failed', true);
            return;
          }
          if (pongTimer !== null) window.clearTimeout(pongTimer);
          pongTimer = window.setTimeout(() => {
            pongTimer = null;
            resetZombieSocket('WebSocket pong timeout', true);
          }, pongTimeoutMs);
        }
      }, pingIntervalMs);
    });

    socket.addEventListener('message', (event) => {
      if (socketAbandoned || closed) return;
      if (pongTimer !== null) {
        window.clearTimeout(pongTimer);
        pongTimer = null;
      }
      if (typeof event.data !== 'string' || event.data === 'pong') return;
      try {
        const msg = JSON.parse(event.data) as {
          type?: string;
          data?: CloudWorkspacePayload;
          senderId?: string | null;
          revision?: number;
          updatedAt?: string;
          requestId?: string;
        };
        if (msg?.type === 'state' || msg?.type === 'ack' || msg?.type === 'empty') {
          if (syncTimer !== null) {
            window.clearTimeout(syncTimer);
            syncTimer = null;
          }
        }
        if (msg?.type === 'state' && msg.data && msg.senderId !== clientId) {
          options.onState(msg.data);
        } else if (
          msg?.type === 'ack' &&
          typeof msg.revision === 'number' &&
          typeof msg.updatedAt === 'string'
        ) {
          options.onAck?.(msg.revision, msg.updatedAt);
        } else if (msg?.type === 'empty') {
          options.onEmpty?.();
        } else if (msg?.type === 'saved' && typeof msg.requestId === 'string') {
          const pending = pendingSaves.get(msg.requestId);
          if (pending) {
            pendingSaves.delete(msg.requestId);
            window.clearTimeout(pending.timer);
            pending.resolve({
              revision: msg.revision ?? 0,
              updatedAt: msg.updatedAt ?? new Date().toISOString(),
            });
          }
        }
      } catch {
        // Ignore malformed payloads
      }
    });

    socket.addEventListener('close', () => {
      if (socketAbandoned) return;
      if (ws === socket) ws = null;
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      clearWatchdogs();
      rejectAllPending('WebSocket closed');
      options.onStatus?.(false);
      if (!closed) {
        const delay = Math.min(15_000, 1000 * 2 ** attempt);
        attempt += 1;
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, delay);
      }
    });

    socket.addEventListener('error', () => {
      // Close event handles cleanup and backoff reconnect
    });
  };

  connect();

  return {
    isOpen: () => Boolean(!closed && ws && ws.readyState === WebSocket.OPEN),
    saveOverSocket: (payload: CloudWorkspaceWritePayload) =>
      new Promise<CloudSaveResult>((resolve, reject) => {
        if (!ws || ws.readyState !== WebSocket.OPEN) {
          reject(new Error('WebSocket not open'));
          return;
        }
        reqSeq += 1;
        const requestId = `${clientId}-${reqSeq}`;
        const timer = window.setTimeout(() => {
          if (pendingSaves.delete(requestId)) {
            reject(new Error('WebSocket save timeout'));
          }
        }, 4000);
        pendingSaves.set(requestId, { resolve, reject, timer });
        try {
          ws.send(
            JSON.stringify({
              type: 'save',
              requestId,
              payload: { ...payload, clientId },
            }),
          );
        } catch (err) {
          pendingSaves.delete(requestId);
          window.clearTimeout(timer);
          reject(err instanceof Error ? err : new Error('WebSocket send failed'));
        }
      }),
    reconnect: () => {
      if (closed) return;
      if (ws && ws.readyState === WebSocket.OPEN) {
        const activeSocket = ws;
        try {
          const rev = options.getLatestRevision();
          activeSocket.send(JSON.stringify({ type: 'sync', sinceRev: rev ?? undefined }));
          if (syncTimer !== null) window.clearTimeout(syncTimer);
          syncTimer = window.setTimeout(() => {
            syncTimer = null;
            if (closed || ws !== activeSocket) return;
            invalidateActiveSocket?.();
            ws = null;
            if (pingTimer !== null) {
              window.clearInterval(pingTimer);
              pingTimer = null;
            }
            clearWatchdogs();
            rejectAllPending('WebSocket sync timeout');
            options.onStatus?.(false);
            try {
              activeSocket.close(4001, 'sync timeout');
            } catch {
              // Ignore
            }
            attempt = 0;
            connect();
          }, syncTimeoutMs);
        } catch {
          invalidateActiveSocket?.();
          ws = null;
          clearTimers();
          attempt = 0;
          connect();
        }
        return;
      }
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      attempt = 0;
      connect();
    },
    close: () => {
      closed = true;
      invalidateActiveSocket?.();
      clearTimers();
      rejectAllPending('Subscription closed');
      if (ws) {
        try {
          ws.close(1000, 'client unmount');
        } catch {
          // Ignore close errors
        }
        ws = null;
      }
    },
  };
}
