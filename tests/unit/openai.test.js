import { afterEach, describe, expect, it, vi } from 'vitest';
import { evaluateAnswer, teachConcept } from '../../src/openai.js';

const originalApiKey = process.env.OPENAI_API_KEY;
const originalModel = process.env.OPENAI_MODEL;
const originalFetch = globalThis.fetch;

afterEach(() => {
  process.env.OPENAI_API_KEY = originalApiKey;
  process.env.OPENAI_MODEL = originalModel;
  vi.restoreAllMocks();
  globalThis.fetch = originalFetch;
});

describe('openai helpers', () => {
  it('falls back to heuristic feedback when no OpenAI key is configured', async () => {
    delete process.env.OPENAI_API_KEY;

    const result = await evaluateAnswer({
      term: 'Smoke Testing',
      question: 'What is smoke testing?',
      answer: 'It is a quick sanity check over a critical path.',
      keywords: ['sanity check', 'critical path']
    });

    expect(result.usedAi).toBe(false);
    expect(result.model).toBe('local-heuristic');
    expect(result.feedbackMode).toBe('fallback-teach');
    expect(result.fallbackMessage).toBe('AI Feedback not available at this time');
    expect(result.qualitativeFeedback).toBe('AI Feedback not available at this time');
    expect(result.qualitativeFeedback).not.toContain('Set OPENAI_API_KEY');
  });

  it('parses JSON payloads even when the model wraps the response in extra text', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.OPENAI_MODEL = 'test-model';
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content:
                'Here you go:\n{"qualitativeFeedback":"Clear answer.","strengths":["Explained the goal."],"nextSteps":["Add one trade-off."],"simpleTechExplanation":"A quick confidence check.","metaphor":"Like checking the lights before takeoff."}\nThanks.'
            }
          }
        ]
      })
    });

    const result = await evaluateAnswer({
      term: 'Smoke Testing',
      question: 'What is smoke testing?',
      answer: 'It validates a critical path quickly.',
      keywords: ['critical path']
    });

    expect(result.usedAi).toBe(true);
    expect(result.model).toBe('test-model');
    expect(result.qualitativeFeedback).toBe('Clear answer.');
    expect(result.strengths).toEqual(['Explained the goal.']);
    expect(result.feedbackMode).toBe('ai');
  });

  it('falls back to teach-mode messaging when the OpenAI request fails', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.OPENAI_MODEL = 'test-model';
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'unauthorized'
    });

    const result = await evaluateAnswer({
      term: 'Smoke Testing',
      question: 'What is smoke testing?',
      answer: 'It validates a critical path quickly.',
      keywords: ['critical path']
    });

    expect(result.usedAi).toBe(false);
    expect(result.model).toBe('local-heuristic');
    expect(result.feedbackMode).toBe('fallback-teach');
    expect(result.fallbackMessage).toBe('AI Feedback not available at this time');
  });

  it('returns local teaching content when no OpenAI key is present', async () => {
    delete process.env.OPENAI_API_KEY;

    const lesson = await teachConcept({
      term: 'Canary Release',
      question: 'What is a canary release?'
    });

    expect(lesson.usedAi).toBe(false);
    expect(lesson.lesson).toContain('Canary Release');
  });
});
