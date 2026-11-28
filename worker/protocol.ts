export const MAX_BODY_BYTES = 512 * 1024;

export const NO_STORE_HEADERS = {
  'cache-control': 'no-store, no-cache, must-revalidate',
  pragma: 'no-cache',
  expires: '0',
} as const;

export interface SaveWorkspacePayload {
  plan: Record<string, unknown>;
  settings?: unknown;
  preferences?: unknown;
  clientId?: string;
}

export type ValidateSaveResult =
  | { ok: true; payload: SaveWorkspacePayload }
  | { ok: false; status: number; error: string };

export type ClientWsMessage =
  | { type: 'sync'; sinceRev?: number }
  | { type: 'save'; requestId: string; payload: SaveWorkspacePayload }
  | null;

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...NO_STORE_HEADERS,
    },
  });
}

export function validateSaveBody(raw: string): ValidateSaveResult {
  if (raw.length > MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: 'payload_too_large' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, status: 400, error: 'invalid_json' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, status: 400, error: 'invalid_payload' };
  }

  const obj = parsed as Record<string, unknown>;
  if (!obj.plan || typeof obj.plan !== 'object' || Array.isArray(obj.plan)) {
    return { ok: false, status: 400, error: 'invalid_payload' };
  }

  const clientId =
    typeof obj.clientId === 'string' && obj.clientId.trim().length > 0
      ? obj.clientId.trim()
      : undefined;

  return {
    ok: true,
    payload: {
      plan: obj.plan as Record<string, unknown>,
      settings: obj.settings,
      preferences: obj.preferences,
      clientId,
    },
  };
}

export function parseClientWsMessage(raw: string): ClientWsMessage {
  if (raw.length > MAX_BODY_BYTES) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;

  const msg = parsed as Record<string, unknown>;
  if (msg.type === 'sync') {
    return {
      type: 'sync',
      sinceRev: typeof msg.sinceRev === 'number' && Number.isFinite(msg.sinceRev) ? msg.sinceRev : undefined,
    };
  }

  if (
    msg.type === 'save' &&
    typeof msg.requestId === 'string' &&
    msg.requestId.trim().length > 0 &&
    msg.payload &&
    typeof msg.payload === 'object'
  ) {
    const validated = validateSaveBody(JSON.stringify(msg.payload));
    if (!validated.ok) return null;
    return {
      type: 'save',
      requestId: msg.requestId.trim(),
      payload: validated.payload,
    };
  }

  return null;
}

export function withHtmlCacheHeaders(assetResponse: Response): Response {
  const contentType = assetResponse.headers.get('content-type') ?? '';
  if (!contentType.includes('text/html')) {
    return assetResponse;
  }
  const headers = new Headers(assetResponse.headers);
  headers.set('cache-control', 'no-cache, must-revalidate');
  headers.set('pragma', 'no-cache');
  return new Response(assetResponse.body, {
    status: assetResponse.status,
    statusText: assetResponse.statusText,
    headers,
  });
}
