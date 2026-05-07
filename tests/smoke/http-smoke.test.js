import { afterEach, describe, expect, it } from 'vitest';
import { createTestServer } from '../helpers/test-server.js';

const activeServers = [];

async function startServer() {
  const server = await createTestServer();
  activeServers.push(server);
  return server;
}

afterEach(async () => {
  while (activeServers.length) {
    await activeServers.pop().close();
  }
});

describe('http smoke checks', () => {
  it('serves the main HTML entrypoints and core APIs', async () => {
    const app = await startServer();

    const [
      overview,
      flashcards,
      teach,
      languagesHub,
      javascriptLanguage,
      htmlLanguage,
      cssLanguage,
      pythonLanguage,
      csharpLanguage,
      javaLanguage,
      goLanguage,
      health,
      cardsApi,
      nextQuestionApi
    ] = await Promise.all([
      fetch(`${app.baseUrl}/`),
      fetch(`${app.baseUrl}/flashcards.html`),
      fetch(`${app.baseUrl}/teach.html`),
      fetch(`${app.baseUrl}/languages/index.html`),
      fetch(`${app.baseUrl}/languages/javascript.html`),
      fetch(`${app.baseUrl}/languages/html.html`),
      fetch(`${app.baseUrl}/languages/css.html`),
      fetch(`${app.baseUrl}/languages/python.html`),
      fetch(`${app.baseUrl}/languages/csharp.html`),
      fetch(`${app.baseUrl}/languages/java.html`),
      fetch(`${app.baseUrl}/languages/go.html`),
      fetch(`${app.baseUrl}/health`),
      fetch(`${app.baseUrl}/api/cards`),
      fetch(`${app.baseUrl}/api/next-question`)
    ]);

    expect(overview.status).toBe(200);
    expect(await overview.text()).toContain('Tech Knowledge Coach');
    expect(flashcards.status).toBe(200);
    expect(teach.status).toBe(200);
    expect(languagesHub.status).toBe(200);
    expect(javascriptLanguage.status).toBe(200);
    expect(htmlLanguage.status).toBe(200);
    expect(cssLanguage.status).toBe(200);
    expect(pythonLanguage.status).toBe(200);
    expect(csharpLanguage.status).toBe(200);
    expect(javaLanguage.status).toBe(200);
    expect(goLanguage.status).toBe(200);
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ ok: true });
    expect(cardsApi.status).toBe(200);
    expect(nextQuestionApi.status).toBe(200);
  });
});
