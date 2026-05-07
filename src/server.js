import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import {
  createCardIfMissing,
  createDatabase,
  getCardById,
  getCardByTerm,
  getCardDescription,
  getCardsWithProgress,
  getKeywordsByTerm,
  getNextCard,
  getStudyGroups,
  normalizeStudyGroupId,
  recordAttempt,
  saveCardDescriptionIfMissing
} from './db.js';
import { evaluateLanguageExercise, evaluateLanguagePlayground } from './languages.js';
import { evaluateAnswer, teachConcept } from './openai.js';

const DEFAULT_PORT = Number(process.env.PORT || 8788);
const DEFAULT_HOST = process.env.HOST || '127.0.0.1';

const contentTypeByExt = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks).toString('utf8');
  return body ? JSON.parse(body) : {};
}

function serveStatic(publicDir, pathname, res) {
  const rawPath = pathname === '/' ? '/index.html' : pathname;
  const safePath = path.normalize(rawPath).replace(/^([.][.][/\\])+/, '');
  const filePath = path.join(publicDir, safePath);

  if (!filePath.startsWith(publicDir)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }

    const ext = path.extname(filePath);
    res.writeHead(200, {
      'Content-Type': contentTypeByExt[ext] || 'application/octet-stream; charset=utf-8'
    });
    res.end(data);
  });
}

function buildPromptFromTerm(term) {
  return `What is ${term}, when should it be used, and what trade-offs should a software engineer understand?`;
}

function buildCardsResponse(db, groupId) {
  return {
    cards: getCardsWithProgress(db, groupId),
    groups: getStudyGroups(db),
    selectedGroupId: groupId ?? 'all'
  };
}

function buildLessonFromFallback(card, fallbackResult, storedLesson) {
  if (storedLesson) {
    return {
      lesson: storedLesson.lesson,
      simpleTechExplanation: storedLesson.simpleTechExplanation,
      metaphor: storedLesson.metaphor
    };
  }

  return {
    lesson: `Quick lesson on ${card.term}: ${fallbackResult.simpleTechExplanation}`,
    simpleTechExplanation: fallbackResult.simpleTechExplanation,
    metaphor: fallbackResult.metaphor
  };
}

export function createRequestHandler({
  db,
  publicDir,
  monacoDir,
  evaluateAnswerFn = evaluateAnswer,
  teachConceptFn = teachConcept
}) {
  return async function requestHandler(req, res) {
    try {
      if (!req.url) {
        sendJson(res, 400, { error: 'Missing URL' });
        return;
      }

      const requestUrl = new URL(req.url, 'http://localhost');
      const pathname = requestUrl.pathname;
      const groupId = normalizeStudyGroupId(requestUrl.searchParams.get('group'));

      if (req.method === 'GET' && pathname === '/health') {
        sendJson(res, 200, { ok: true });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/cards') {
        sendJson(res, 200, buildCardsResponse(db, groupId));
        return;
      }

      if (req.method === 'GET' && pathname === '/api/next-question') {
        const card = getNextCard(db, groupId);
        if (!card) {
          sendJson(res, 404, {
            error: 'No cards available for that study group.',
            selectedGroupId: groupId ?? 'all'
          });
          return;
        }
        sendJson(res, 200, { card, selectedGroupId: groupId ?? 'all' });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/submit-answer') {
        const body = await readJson(req);
        const cardId = Number(body.cardId);
        const answer = String(body.answer || '').trim();
        const selectedGroupId = normalizeStudyGroupId(body.groupId);

        if (!cardId || !answer) {
          sendJson(res, 400, { error: 'cardId and answer are required.' });
          return;
        }

        const card = getCardById(db, cardId);
        if (!card) {
          sendJson(res, 404, { error: 'Card not found.' });
          return;
        }

        const feedbackResult = await evaluateAnswerFn({
          term: card.term,
          question: card.prompt,
          answer,
          keywords: getKeywordsByTerm(card.term)
        });
        const storedLesson = getCardDescription(db, card.id);
        const fallbackLesson =
          feedbackResult.feedbackMode === 'fallback-teach'
            ? buildLessonFromFallback(card, feedbackResult, storedLesson)
            : null;

        recordAttempt(db, {
          cardId,
          answer,
          feedback: feedbackResult.qualitativeFeedback,
          usedAi: feedbackResult.usedAi
        });

        saveCardDescriptionIfMissing(db, {
          cardId,
          lesson:
            fallbackLesson?.lesson ||
            `Quick lesson on ${card.term}: ${feedbackResult.simpleTechExplanation}`,
          simpleTechExplanation:
            fallbackLesson?.simpleTechExplanation || feedbackResult.simpleTechExplanation,
          metaphor: fallbackLesson?.metaphor || feedbackResult.metaphor
        });

        sendJson(res, 200, {
          result: fallbackLesson ? { ...feedbackResult, ...fallbackLesson } : feedbackResult,
          ...buildCardsResponse(db, selectedGroupId)
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/teach-card') {
        const body = await readJson(req);
        const cardId = Number(body.cardId);

        if (!cardId) {
          sendJson(res, 400, { error: 'cardId is required.' });
          return;
        }

        const card = getCardById(db, cardId);
        if (!card) {
          sendJson(res, 404, { error: 'Card not found.' });
          return;
        }

        const cached = getCardDescription(db, cardId);
        if (cached) {
          sendJson(res, 200, {
            lesson: {
              ...cached,
              usedAi: false,
              model: 'cached-local',
              fromCache: true
            }
          });
          return;
        }

        const lesson = await teachConceptFn({
          term: card.term,
          question: card.prompt
        });

        saveCardDescriptionIfMissing(db, {
          cardId,
          lesson: lesson.lesson,
          simpleTechExplanation: lesson.simpleTechExplanation,
          metaphor: lesson.metaphor
        });

        sendJson(res, 200, { lesson });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/add-term') {
        const body = await readJson(req);
        const rawTerm = String(body.term || '').trim();
        const requestedGroupId = normalizeStudyGroupId(body.groupId) ?? 'custom';

        if (!rawTerm) {
          sendJson(res, 400, { error: 'term is required.' });
          return;
        }

        const term = rawTerm.slice(0, 80);
        const existingCard = getCardByTerm(db, term);
        const card =
          existingCard ??
          createCardIfMissing(db, {
            term,
            prompt: buildPromptFromTerm(term),
            groupId: requestedGroupId
          });

        if (!card) {
          sendJson(res, 500, { error: 'Could not create or fetch card.' });
          return;
        }

        const cached = getCardDescription(db, card.id);
        if (cached) {
          sendJson(res, 200, {
            card,
            created: !existingCard,
            lesson: {
              ...cached,
              usedAi: false,
              model: 'cached-local',
              fromCache: true
            }
          });
          return;
        }

        const lesson = await teachConceptFn({
          term: card.term,
          question: card.prompt
        });

        saveCardDescriptionIfMissing(db, {
          cardId: card.id,
          lesson: lesson.lesson,
          simpleTechExplanation: lesson.simpleTechExplanation,
          metaphor: lesson.metaphor
        });

        sendJson(res, 200, {
          card,
          created: !existingCard,
          lesson,
          groups: getStudyGroups(db)
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/language-exercise') {
        const body = await readJson(req);
        const evaluation = evaluateLanguageExercise({
          languageId: body.languageId,
          exerciseId: body.exerciseId,
          answer: body.answer
        });

        if (!evaluation.ok) {
          sendJson(res, evaluation.code, { error: evaluation.error });
          return;
        }

        sendJson(res, evaluation.code, evaluation.payload);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/language-playground') {
        const body = await readJson(req);
        const evaluation = evaluateLanguagePlayground({
          languageId: body.languageId,
          playgroundId: body.playgroundId,
          answer: body.answer
        });

        if (!evaluation.ok) {
          sendJson(res, evaluation.code, { error: evaluation.error });
          return;
        }

        sendJson(res, evaluation.code, evaluation.payload);
        return;
      }

      if (pathname.startsWith('/vendor/monaco-editor/')) {
        const vendorPath = pathname.replace('/vendor/monaco-editor', '') || '/';
        serveStatic(monacoDir, vendorPath, res);
        return;
      }

      serveStatic(publicDir, pathname, res);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected error';
      sendJson(res, 500, { error: message });
    }
  };
}

export function createAppServer(options = {}) {
  const db = options.db ?? createDatabase(options.databaseOptions);
  const publicDir = options.publicDir ?? path.resolve(process.cwd(), 'public');
  const monacoDir = options.monacoDir ?? path.resolve(process.cwd(), 'node_modules/monaco-editor/min');

  const server = createServer(
    createRequestHandler({
      db,
      publicDir,
      monacoDir,
      evaluateAnswerFn: options.evaluateAnswerFn,
      teachConceptFn: options.teachConceptFn
    })
  );

  return { server, db, publicDir, monacoDir };
}

export async function startServer(options = {}) {
  const { server, db, publicDir, monacoDir } = createAppServer(options);
  const requestedPort = options.port ?? DEFAULT_PORT;
  const host = options.host ?? DEFAULT_HOST;

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(requestedPort, host, () => {
      server.off('error', reject);
      resolve();
    });
  });

  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : requestedPort;

  return { server, db, publicDir, monacoDir, port };
}

const currentFilePath = fileURLToPath(import.meta.url);
const entryFilePath = process.argv[1] ? path.resolve(process.argv[1]) : null;

if (entryFilePath === currentFilePath) {
  startServer().then(({ port }) => {
    console.log(`Tech Knowledge Coach running at http://localhost:${port}`);
  });
}
