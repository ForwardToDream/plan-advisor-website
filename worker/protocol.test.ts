import { describe, expect, it } from 'vitest';
import {
  jsonResponse,
  MAX_BODY_BYTES,
  parseClientWsMessage,
  validateSaveBody,
  withHtmlCacheHeaders,
} from './protocol';

describe('worker protocol', () => {
  it('validates PUT/WS save bodies and enforces size/shape limits', () => {
    const valid = validateSaveBody(
      JSON.stringify({
        plan: { selectedCoreIds: ['im_core_ctrl'], thesisCredits: 10 },
        settings: { autoBalanceSchoolOnPriorityChange: true },
        preferences: {},
        clientId: '  iphone-1  ',
      }),
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.payload.clientId).toBe('iphone-1');
    }

    expect(validateSaveBody('{bad json')).toEqual({
      ok: false,
      status: 400,
      error: 'invalid_json',
    });

    expect(validateSaveBody(JSON.stringify({ settings: {} }))).toEqual({
      ok: false,
      status: 400,
      error: 'invalid_payload',
    });

    const oversized = 'x'.repeat(MAX_BODY_BYTES + 1);
    expect(validateSaveBody(oversized)).toEqual({
      ok: false,
      status: 413,
      error: 'payload_too_large',
    });
  });

  it('parses client WebSocket sync and save commands cleanly', () => {
    expect(parseClientWsMessage(JSON.stringify({ type: 'sync', sinceRev: 7 }))).toEqual({
      type: 'sync',
      sinceRev: 7,
    });

    const saveMsg = parseClientWsMessage(
      JSON.stringify({
        type: 'save',
        requestId: 'req-42',
        payload: {
          plan: { thesisCredits: 13 },
          clientId: 'tab-abc',
        },
      }),
    );
    expect(saveMsg).toEqual({
      type: 'save',
      requestId: 'req-42',
      payload: {
        plan: { thesisCredits: 13 },
        settings: undefined,
        preferences: undefined,
        clientId: 'tab-abc',
      },
    });

    expect(parseClientWsMessage(JSON.stringify({ type: 'save', payload: {} }))).toBeNull();
    expect(parseClientWsMessage('not-json')).toBeNull();
  });

  it('sets strict anti-cache headers on JSON and HTML responses without touching binary assets', async () => {
    const apiRes = jsonResponse({ ok: true });
    expect(apiRes.headers.get('cache-control')).toBe('no-store, no-cache, must-revalidate');
    expect(apiRes.headers.get('pragma')).toBe('no-cache');
    expect(apiRes.headers.get('expires')).toBe('0');

    const htmlRes = withHtmlCacheHeaders(
      new Response('<!doctype html>', {
        headers: { 'content-type': 'text/html; charset=utf-8' },
      }),
    );
    expect(htmlRes.headers.get('cache-control')).toBe('no-cache, must-revalidate');

    const jsRes = new Response('console.log(1)', {
      headers: {
        'content-type': 'application/javascript',
        'cache-control': 'public, max-age=31536000, immutable',
      },
    });
    expect(withHtmlCacheHeaders(jsRes)).toBe(jsRes);
  });
});
