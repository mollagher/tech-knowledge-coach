import {
  createDatabase,
  getCardsWithProgress,
  getCardById,
  getCardDescription,
  saveCardDescriptionIfMissing
} from '../src/db.js';
import { teachConcept } from '../src/openai.js';

async function main() {
  const db = createDatabase();
  const cards = getCardsWithProgress(db);

  let created = 0;
  let skipped = 0;
  let failed = 0;

  console.log(`Found ${cards.length} cards.`);

  for (let i = 0; i < cards.length; i += 1) {
    const card = cards[i];
    const existing = getCardDescription(db, card.id);
    if (existing) {
      skipped += 1;
      console.log(`[${i + 1}/${cards.length}] SKIP ${card.term} (already cached)`);
      continue;
    }

    try {
      const fullCard = getCardById(db, card.id);
      const lesson = await teachConcept({
        term: fullCard.term,
        question: fullCard.prompt
      });

      saveCardDescriptionIfMissing(db, {
        cardId: card.id,
        lesson: lesson.lesson,
        simpleTechExplanation: lesson.simpleTechExplanation,
        metaphor: lesson.metaphor
      });

      created += 1;
      console.log(`[${i + 1}/${cards.length}] OK   ${card.term}`);
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[${i + 1}/${cards.length}] FAIL ${card.term}: ${message}`);
    }
  }

  console.log('---');
  console.log(`Created: ${created}`);
  console.log(`Skipped: ${skipped}`);
  console.log(`Failed:  ${failed}`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main();
