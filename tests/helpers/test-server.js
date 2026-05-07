import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { startServer } from '../../src/server.js';

export async function createTestServer(options = {}) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tech-knowledge-coach-'));
  const dbPath = path.join(tempDir, 'app.db');

  const started = await startServer({
    port: 0,
    databaseOptions: { dbPath },
    publicDir: path.resolve(process.cwd(), 'public'),
    evaluateAnswerFn: options.evaluateAnswerFn,
    teachConceptFn: options.teachConceptFn
  });

  return {
    ...started,
    dbPath,
    tempDir,
    baseUrl: `http://127.0.0.1:${started.port}`,
    async close() {
      await new Promise((resolve, reject) => {
        started.server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
      if (typeof started.db?.close === 'function') {
        started.db.close();
      }
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  };
}
