import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createCardIfMissing,
  createDatabase,
  getCardDescription,
  getCardsWithProgress,
  getStudyGroups,
  normalizeStudyGroupId,
  recordAttempt,
  saveCardDescriptionIfMissing
} from '../../src/db.js';

const tempDirs = [];

function createTempDb() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tkc-db-unit-'));
  tempDirs.push(tempDir);
  return createDatabase({ dbPath: path.join(tempDir, 'app.db') });
}

afterEach(() => {
  while (tempDirs.length) {
    fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe('db helpers', () => {
  it('normalizes the all-study-set values to null', () => {
    expect(normalizeStudyGroupId()).toBeNull();
    expect(normalizeStudyGroupId('')).toBeNull();
    expect(normalizeStudyGroupId('all')).toBeNull();
    expect(normalizeStudyGroupId(' delivery-and-testing ')).toBe('delivery-and-testing');
  });

  it('returns seeded study groups including the expanded delivery/testing set', () => {
    const db = createTempDb();

    const groups = getStudyGroups(db);
    const deliveryAndTesting = groups.find((group) => group.id === 'delivery-and-testing');

    expect(deliveryAndTesting).toBeTruthy();
    expect(deliveryAndTesting.count).toBeGreaterThanOrEqual(10);
  });

  it('creates custom cards and tracks attempt counts', () => {
    const db = createTempDb();
    const card = createCardIfMissing(db, {
      term: 'Pipeline Health Check',
      prompt: 'What is a pipeline health check?',
      groupId: 'delivery-and-testing'
    });

    recordAttempt(db, {
      cardId: card.id,
      answer: 'It validates the key deployment path quickly.',
      feedback: 'Nice explanation.',
      usedAi: false
    });

    const cards = getCardsWithProgress(db, 'delivery-and-testing');
    const createdCard = cards.find((entry) => entry.id === card.id);

    expect(createdCard).toMatchObject({
      term: 'Pipeline Health Check',
      attempts: 1
    });
  });

  it('stores card descriptions once and preserves the first cached lesson', () => {
    const db = createTempDb();
    const card = createCardIfMissing(db, {
      term: 'Description Cache Test',
      prompt: 'What is a description cache test?',
      groupId: 'delivery-and-testing'
    });

    saveCardDescriptionIfMissing(db, {
      cardId: card.id,
      lesson: 'First lesson',
      simpleTechExplanation: 'First simple explanation',
      metaphor: 'First metaphor'
    });
    saveCardDescriptionIfMissing(db, {
      cardId: card.id,
      lesson: 'Second lesson',
      simpleTechExplanation: 'Second simple explanation',
      metaphor: 'Second metaphor'
    });

    expect(getCardDescription(db, card.id)).toEqual({
      lesson: 'First lesson',
      simpleTechExplanation: 'First simple explanation',
      metaphor: 'First metaphor'
    });
  });
});
