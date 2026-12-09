import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';

test('personal Gemini keys stay isolated through request handlers and streams', async () => {
  process.env.VERCEL = '1';
  process.env.NODE_ENV = 'production';
  process.env.GEMINI_API_KEY = 'dummy-import-sentinel-12345678901234567890';
  const credentials = await import('../server/geminiCredentials.ts');
  const { streamBengaliTtsPcm } = await import('../server/gemini.ts');
  const { default: app } = await import('../server.ts');
  delete process.env.GEMINI_API_KEY;
  const originalFetch = globalThis.fetch;
  const keyA = 'dummy-key-A-12345678901234567890';
  const keyB = 'dummy-key-B-12345678901234567890';
  const hostedKey = 'dummy-hosted-12345678901234567890';
  const allowed = ['gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts'];
  const observed = [];
  const clients = [];
  let upstreamFailure;

  function fakeResponse() {
    return {
      statusCode: 200, headers: {}, body: undefined,
      setHeader(name, value) { this.headers[name.toLowerCase()] = value; return this; },
      status(status) { this.statusCode = status; return this; },
      json(body) { this.body = body; return this; },
    };
  }
  function runWithCredentials(header, work) {
    return new Promise((resolve, reject) => {
      const res = fakeResponse();
      let called = false;
      credentials.requireGeminiCredentials(
        { headers: header === undefined ? {} : { 'x-gemini-api-key': header } },
        res,
        () => {
          called = true;
          Promise.resolve().then(work).then(resolve, reject);
        },
      );
      if (!called) resolve(res);
    });
  }

  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.hostname === '127.0.0.1') return originalFetch(input, init);
    assert.equal(url.hostname, 'generativelanguage.googleapis.com');
    assert.equal(url.searchParams.has('key'), false);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    const key = headers.get('x-goog-api-key');
    assert.ok([keyA, keyB, hostedKey].includes(key), 'Only dummy credentials may reach mocked SDK fetch.');
    assert.equal(url.href.includes(key), false);
    observed.push({ key, path: url.pathname, page: url.searchParams.get('pageToken') });
    await delay(key === keyA ? 4 : 1);
    if (upstreamFailure) return Response.json({ error: { code: upstreamFailure, message: `Sensitive upstream detail ${key}`, status: 'PERMISSION_DENIED' } }, { status: upstreamFailure });
    if (url.pathname.endsWith(':streamGenerateContent')) {
      return new Response('data: ' + JSON.stringify({
        candidates: [{ content: { parts: [{ inlineData: { data: 'AAE=', mimeType: 'audio/L16;rate=24000' } }] } }],
      }) + '\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
    }
    if (url.pathname.endsWith(':generateContent')) {
      return Response.json({ candidates: [{ content: { parts: url.pathname.includes('gemini-4-hydrogen') ?
        [{ text: 'বাংলা গল্প' }] : [{ inlineData: { data: 'AAECAwQF', mimeType: 'audio/L16;rate=24000' } }],
      } }] });
    }
    assert.ok(url.pathname.endsWith('/models'));
    return Response.json(url.searchParams.has('pageToken') ? {
      models: [{ name: `models/${allowed[1]}` }],
    } : {
      models: [{ name: `models/${allowed[0]}` }, { name: 'models/unrelated-model' }],
      nextPageToken: 'page-two',
    });
  };

  try {
    assert.equal(credentials.hostedGeminiKeyAvailable(), false);
    const noKey = await runWithCredentials(undefined, () => assert.fail('Missing key accepted'));
    assert.equal(noKey.statusCode, 503);
    assert.equal(noKey.body.code, 'GEMINI_API_KEY_REQUIRED');
    process.env.GEMINI_API_KEY = hostedKey;
    assert.equal(credentials.hostedGeminiKeyAvailable(), true);
    for (const invalid of ['', 'short', 'x'.repeat(513), 'a'.repeat(20) + ' ', 'a'.repeat(20) + '\u007f', 'a'.repeat(20) + '\u200b', [keyA, keyB]]) {
      const result = await runWithCredentials(invalid, () => assert.fail('Invalid personal key fell back to hosted key'));
      assert.equal(result.statusCode, 400);
      assert.equal(result.body.code, 'INVALID_GEMINI_API_KEY');
      assert.match(result.headers['cache-control'], /no-store/);
      assert.equal(JSON.stringify(result.body).includes(hostedKey), false);
    }

    const scopedResults = await Promise.all([keyA, keyB].map(key => runWithCredentials(key, async () => {
      await delay(key === keyA ? 1 : 4);
      const client = credentials.getGeminiClient(true);
      clients.push(client);
      assert.equal(client, credentials.getGeminiClient(true));
      const pager = await client.models.list({ config: { pageSize: 1000 } });
      const names = [];
      for await (const model of pager) { await delay(1); names.push(model.name); }
      const chunks = [];
      for await (const chunk of streamBengaliTtsPcm({
        mode: 'single', model: allowed[0], scriptText: 'বাংলা গল্প', voiceName: 'Kore', stylePrompt: '',
      })) { await delay(1); chunks.push(chunk); }
      assert.deepEqual(chunks, ['AAE=']);
      return names;
    })));
    assert.notEqual(clients[0], clients[1]);
    assert.equal(scopedResults[0].length, 3);
    assert.equal(scopedResults[1].length, 3);
    for (const key of [keyA, keyB]) assert.equal(observed.filter(call => call.key === key).length, 3);
    assert.throws(() => credentials.getGeminiClient(), /credentials are unavailable/);

    const checkHandler = app._router.stack.find(layer => layer.route?.path === '/api/gemini/check').route.stack.at(-1).handle;
    const checkResponse = fakeResponse();
    await runWithCredentials(keyA, () => checkHandler({}, checkResponse));
    assert.equal(checkResponse.statusCode, 200);
    assert.deepEqual(checkResponse.body, { ok: true, models: allowed });
    assert.equal(JSON.stringify(checkResponse.body).includes(keyA), false);

    await runWithCredentials(undefined, async () => {
      await credentials.getGeminiClient().models.list();
    });
    assert.equal(observed.at(-1).key, hostedKey);

    for (const status of [400, 401, 403, 404, 429, 504, 500]) {
      const formatted = credentials.formatGeminiError({ status, message: `Upstream detail including ${keyA}` });
      assert.equal(formatted.status, status === 500 ? 502 : status);
      assert.equal(JSON.stringify(formatted).includes(keyA), false);
    }

    const server = createServer(app).listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      const base = `http://127.0.0.1:${server.address().port}`;
      delete process.env.GEMINI_API_KEY;
      const config = await fetch(`${base}/api/config`);
      assert.equal(config.status, 200);
      assert.match(config.headers.get('cache-control'), /no-store/);
      assert.deepEqual(await config.json(), { hostedKeyAvailable: false, personalKeysSupported: true });
      const protectedPaths = ['/api/gemini/check', '/api/tts/plan-chapters', '/api/tts/chapter', '/api/tts/generate', '/api/tts/generate-video', '/api/tts/stream', '/api/story/assist'];
      for (const path of protectedPaths) {
        const response = await fetch(`${base}${path}`, { method: 'POST', headers: { 'X-Gemini-API-Key': keyA } });
        assert.equal(response.status, 401);
        assert.match(response.headers.get('cache-control'), /no-store/);
      }
      // Test request wiring with a local signed-in-user fixture only after proving all routes require auth.
      const authLayers = app._router.stack.filter(layer => protectedPaths.includes(layer.route?.path)).map(layer => layer.route.stack[0]);
      const originalAuthHandlers = authLayers.map(layer => layer.handle);
      try {
        for (const layer of authLayers) layer.handle = (req, _res, next) => { req.user = { uid: 'fixture-user', email: 'fixture@example.invalid' }; next(); };
        const audioBody = { mode: 'single', model: allowed[0], scriptText: 'বাংলা গল্প', voiceName: 'Kore', stylePrompt: '', studioMastering: false };
        const generationPaths = protectedPaths.filter(path => path !== '/api/tts/plan-chapters');
        for (const path of generationPaths) {
          const missing = await fetch(`${base}${path}`, { method: 'POST' });
          assert.equal(missing.status, 503);
          assert.equal((await missing.json()).code, 'GEMINI_API_KEY_REQUIRED');
          process.env.GEMINI_API_KEY = hostedKey;
          const invalid = await fetch(`${base}${path}`, { method: 'POST', headers: { 'X-Gemini-API-Key': 'short' } });
          assert.equal(invalid.status, 400);
          assert.equal((await invalid.json()).code, 'INVALID_GEMINI_API_KEY');
          delete process.env.GEMINI_API_KEY;
          const body = path === '/api/story/assist' ? { action: 'write', promptOrDraft: 'বাংলা গল্প' } : audioBody;
          const response = await fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Gemini-API-Key': keyA }, body: JSON.stringify(body) });
          assert.equal(response.status, 200, path);
          assert.match(response.headers.get('cache-control'), /no-store/);
          if (path === '/api/tts/chapter') {
            assert.match(response.headers.get('content-type'), /audio\/wav/);
            assert.ok((await response.arrayBuffer()).byteLength >= 44);
          } else if (path === '/api/tts/stream' || path === '/api/tts/generate-video') {
            assert.match(response.headers.get('content-type'), /text\/event-stream/);
            const result = await response.text();
            assert.match(result, path === '/api/tts/stream' ? /"type":"done"/ : /"type":"complete"/);
            assert.equal(result.includes(keyA), false);
          } else {
            const result = await response.json();
            assert.equal(JSON.stringify(result).includes(keyA), false);
            if (path === '/api/gemini/check') assert.deepEqual(result, { ok: true, models: allowed });
            if (path === '/api/story/assist') assert.deepEqual(result, { scriptText: 'বাংলা গল্প' });
            if (path === '/api/tts/generate') assert.equal(typeof result.audioBase64, 'string');
          }
        }
        const planned = await fetch(`${base}/api/tts/plan-chapters`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scriptText: 'বাংলা গল্প' }) });
        assert.equal(planned.status, 200);
        assert.equal((await planned.json()).totalChapters, 1);
        upstreamFailure = 403;
        process.env.GEMINI_API_KEY = hostedKey;
        const denied = await fetch(`${base}/api/gemini/check`, { method: 'POST', headers: { 'X-Gemini-API-Key': keyB } });
        assert.equal(denied.status, 403);
        assert.equal(JSON.stringify(await denied.json()).includes(keyB), false);
        assert.equal(observed.at(-1).key, keyB);
        upstreamFailure = undefined;
      } finally {
        authLayers.forEach((layer, index) => { layer.handle = originalAuthHandlers[index]; });
      }
    } finally {
      server.closeAllConnections();
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }

  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.GEMINI_API_KEY;
  }

});
