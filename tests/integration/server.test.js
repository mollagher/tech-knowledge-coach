import { spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTestServer } from '../helpers/test-server.js';

const activeServers = [];

function hasJavaCompiler() {
  const command = spawnSync('javac', ['-version'], { encoding: 'utf8' });
  return !command.error && command.status === 0;
}

const itIfJavaCompiler = hasJavaCompiler() ? it : it.skip;

async function startServer(options = {}) {
  const server = await createTestServer(options);
  activeServers.push(server);
  return server;
}

afterEach(async () => {
  while (activeServers.length) {
    await activeServers.pop().close();
  }
});

describe('server routes', () => {
  it('returns cards and groups for a requested study set', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/cards?group=delivery-and-testing`);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.selectedGroupId).toBe('delivery-and-testing');
    expect(payload.cards.some((card) => card.term === 'Unit Testing')).toBe(true);
  });

  it('returns the next question from the requested study set', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/next-question?group=delivery-and-testing`);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.card.groupId).toBe('delivery-and-testing');
  });

  it('validates missing answer submissions', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/submit-answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cardId: 1, answer: '' })
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'cardId and answer are required.' });
  });

  it('persists attempts and refreshed card state after an answer submission', async () => {
    const app = await startServer({
      evaluateAnswerFn: vi.fn().mockResolvedValue({
        qualitativeFeedback: 'Helpful answer.',
        strengths: ['You mentioned the critical path.'],
        nextSteps: ['Add one deployment risk.'],
        simpleTechExplanation: 'A fast release confidence check.',
        metaphor: 'Like checking the engine warning lights before driving.',
        usedAi: false,
        model: 'test-double',
        feedbackMode: 'ai'
      })
    });

    const cardsResponse = await fetch(`${app.baseUrl}/api/cards?group=delivery-and-testing`);
    const cardsPayload = await cardsResponse.json();
    const targetCard = cardsPayload.cards.find((card) => card.term === 'Smoke Testing');

    const response = await fetch(`${app.baseUrl}/api/submit-answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cardId: targetCard.id,
        answer: 'Smoke tests are fast sanity checks over the critical path.',
        groupId: 'delivery-and-testing'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.qualitativeFeedback).toBe('Helpful answer.');
    expect(payload.cards.find((card) => card.id === targetCard.id)?.attempts).toBe(1);
  });

  it('returns teach-mode fallback content when answer feedback falls back', async () => {
    const app = await startServer({
      evaluateAnswerFn: vi.fn().mockResolvedValue({
        qualitativeFeedback: 'AI Feedback not available at this time',
        strengths: ['Local strength that should stay hidden.'],
        nextSteps: ['Local next step that should stay hidden.'],
        simpleTechExplanation: 'Fallback explanation.',
        metaphor: 'Fallback metaphor.',
        usedAi: false,
        model: 'local-heuristic',
        feedbackMode: 'fallback-teach',
        fallbackMessage: 'AI Feedback not available at this time'
      })
    });

    const cardsResponse = await fetch(`${app.baseUrl}/api/cards?group=general-coding`);
    const cardsPayload = await cardsResponse.json();
    const targetCard = cardsPayload.cards.find((card) => card.term === 'Public Method');

    const response = await fetch(`${app.baseUrl}/api/submit-answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cardId: targetCard.id,
        answer: 'A method other objects can call.',
        groupId: 'general-coding'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.feedbackMode).toBe('fallback-teach');
    expect(payload.result.fallbackMessage).toBe('AI Feedback not available at this time');
    expect(payload.result.lesson).toContain('public method');
    expect(payload.result.simpleTechExplanation).toContain('outside');
    expect(payload.cards.find((card) => card.id === targetCard.id)?.attempts).toBe(1);
  });

  it('serves cached teach-card lessons without calling the teacher function', async () => {
    const teachConceptFn = vi.fn();
    const app = await startServer({ teachConceptFn });

    const cardsResponse = await fetch(`${app.baseUrl}/api/cards?group=general-coding`);
    const cardsPayload = await cardsResponse.json();
    const card = cardsPayload.cards.find((entry) => entry.term === 'Public Method');

    const response = await fetch(`${app.baseUrl}/api/teach-card`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cardId: card.id })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.lesson.fromCache).toBe(true);
    expect(teachConceptFn).not.toHaveBeenCalled();
  });

  it('creates a new term with a generated lesson in the requested group', async () => {
    const app = await startServer({
      teachConceptFn: vi.fn().mockResolvedValue({
        lesson: 'A deployment checkpoint after rollout.',
        simpleTechExplanation: 'It validates release health after shipping.',
        metaphor: 'Like walking the shop floor after opening.',
        usedAi: false,
        model: 'test-double'
      })
    });

    const response = await fetch(`${app.baseUrl}/api/add-term`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        term: 'Post-Deploy Verification',
        groupId: 'delivery-and-testing'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.created).toBe(true);
    expect(payload.card.groupId).toBe('delivery-and-testing');
    expect(payload.lesson.simpleTechExplanation).toContain('release health');
  });

  it('accepts a correct JavaScript hello world snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'hello-world',
        answer: 'function sayHello() { console.log("Hello, world!"); } sayHello();'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.languageId).toBe('javascript');
    expect(payload.exerciseId).toBe('hello-world');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['Hello, world!']);
  });

  it('accepts a correct Python hello world snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'python',
        exerciseId: 'hello-world',
        answer: 'def say_hello():\n    print("Hello, world!")\n\nsay_hello()'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.languageId).toBe('python');
    expect(payload.exerciseId).toBe('hello-world');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['Hello, world!']);
  });

  it('accepts a correct C# hello world snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'csharp',
        exerciseId: 'hello-world',
        answer: 'void SayHello() { Console.WriteLine("Hello, world!"); } SayHello();'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.languageId).toBe('csharp');
    expect(payload.exerciseId).toBe('hello-world');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['Hello, world!']);
  });

  itIfJavaCompiler('accepts a correct Java hello world snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'java',
        exerciseId: 'hello-world',
        answer: 'void sayHello() { System.out.println("Hello, world!"); } sayHello();'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.languageId).toBe('java');
    expect(payload.exerciseId).toBe('hello-world');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['Hello, world!']);
  });

  it('accepts a correct HTML intro snippet exercise', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'html',
        exerciseId: 'intro-snippet',
        answer: '<h1>Hello</h1><p>Trying HTML</p><a href="https://developer.mozilla.org/">MDN</a>'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.languageId).toBe('html');
    expect(payload.exerciseId).toBe('intro-snippet');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual([]);
  });

  it('accepts a correct CSS flex layout exercise', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'css',
        exerciseId: 'flex-layout',
        answer: 'main { display: flex; gap: 1rem; flex-wrap: wrap; } section { flex: 1 1 220px; }'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.languageId).toBe('css');
    expect(payload.exerciseId).toBe('flex-layout');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual([]);
  });

  it('accepts a correct JavaScript add snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'add',
        answer: 'function addNumbers(firstNumber, secondNumber) { return firstNumber + secondNumber; } console.log(addNumbers(2, 3));'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.languageId).toBe('javascript');
    expect(payload.exerciseId).toBe('add');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['5']);
  });

  it('accepts a correct JavaScript subtract snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'subtract',
        answer: 'function subtractNumbers(firstNumber, secondNumber) { return firstNumber - secondNumber; } console.log(subtractNumbers(8, 3));'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('subtract');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['5']);
  });

  it('accepts a correct JavaScript multiply snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'multiply',
        answer: 'function multiplyNumbers(firstNumber, secondNumber) { return firstNumber * secondNumber; } console.log(multiplyNumbers(4, 3));'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('multiply');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['12']);
  });

  it('accepts a correct JavaScript divide snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'divide',
        answer: 'function divideNumbers(firstNumber, secondNumber) { return firstNumber / secondNumber; } console.log(divideNumbers(8, 2));'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('divide');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['4']);
  });

  itIfJavaCompiler('accepts a correct Java add snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'java',
        exerciseId: 'add',
        answer: 'int addNumbers(int firstNumber, int secondNumber) { return firstNumber + secondNumber; } System.out.println(addNumbers(2, 3));'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('add');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['5']);
  });

  it('accepts a correct JavaScript for-loop snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'loop-for',
        answer: 'for (let number = 1; number <= 10; number += 1) { console.log(number); }'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('loop-for');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  it('accepts a correct JavaScript while-loop snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'loop-while',
        answer: 'let number = 1; while (number <= 10) { console.log(number); number += 1; }'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('loop-while');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  it('accepts a correct JavaScript forEach snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'loop-foreach',
        answer: '[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach((number) => { console.log(number); });'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('loop-foreach');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  it('accepts a correct C# add snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'csharp',
        exerciseId: 'add',
        answer: 'int AddNumbers(int firstNumber, int secondNumber) { return firstNumber + secondNumber; } Console.WriteLine(AddNumbers(2, 3));'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('add');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['5']);
  });

  it('accepts a correct C# for-loop snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'csharp',
        exerciseId: 'loop-for',
        answer: 'for (var number = 1; number <= 10; number += 1) { Console.WriteLine(number); }'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('loop-for');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  it('accepts a correct C# while-loop snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'csharp',
        exerciseId: 'loop-while',
        answer: 'var number = 1; while (number <= 10) { Console.WriteLine(number); number += 1; }'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('loop-while');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  it('accepts a correct C# foreach snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'csharp',
        exerciseId: 'loop-foreach',
        answer: 'foreach (var number in new[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 }) { Console.WriteLine(number); }'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('loop-foreach');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  itIfJavaCompiler('accepts a correct Java enhanced-for snippet', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'java',
        exerciseId: 'loop-enhanced-for',
        answer: 'for (int number : new int[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 }) { System.out.println(number); }'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.exerciseId).toBe('loop-enhanced-for');
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  it('validates missing language exercise submissions', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'hello-world',
        answer: ''
      })
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'languageId, exerciseId, and answer are required.'
    });
  });

  it('returns a real syntax error for invalid JavaScript', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'hello-world',
        answer: 'function sayHello( { console.log("Hello, world!"); } sayHello();'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.error.name).toBe('SyntaxError');
  });

  it('returns a real syntax error for invalid Python', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'python',
        exerciseId: 'hello-world',
        answer: 'def say_hello(\n    print("Hello, world!")\n\nsay_hello()'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.error.name).toBe('SyntaxError');
  });

  it('returns a real compiler error for invalid C#', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'csharp',
        exerciseId: 'hello-world',
        answer: 'void SayHello( { Console.WriteLine("Hello, world!"); } SayHello();'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.error.name).toMatch(/^CS\d+$/);
  });

  it('returns a real runtime error when execution throws', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'hello-world',
        answer: 'function sayHello() { missingThing(); } sayHello();'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.error.name).toBe('ReferenceError');
  });

  it('returns a real runtime error when C# execution throws', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'csharp',
        exerciseId: 'hello-world',
        answer: 'void SayHello() { throw new System.Exception("Boom"); } SayHello();'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.error.name).toBe('System.Exception');
  });

  it('fails when the output is correct but not wrapped in a function call', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'hello-world',
        answer: 'console.log("Hello, world!");'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.stdout).toEqual(['Hello, world!']);
    expect(payload.result.checks.find((check) => check.id === 'defines-function')?.passed).toBe(false);
  });

  it('fails when the function is defined but never called', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'hello-world',
        answer: 'function sayHello() { console.log("Hello, world!"); }'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.stdout).toEqual([]);
    expect(payload.result.checks.find((check) => check.id === 'calls-function')?.passed).toBe(false);
  });

  it('fails the add exercise when the function does not take two parameters', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'add',
        answer: 'function addNumbers(firstNumber) { return firstNumber + 3; } console.log(addNumbers(2));'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.stdout).toEqual(['5']);
    expect(payload.result.checks.find((check) => check.id === 'accepts-two-parameters')?.passed).toBe(false);
  });

  it('fails the while-loop exercise when a different loop style is used', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        exerciseId: 'loop-while',
        answer: 'for (let number = 1; number <= 10; number += 1) { console.log(number); }'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(payload.result.checks.find((check) => check.id === 'uses-loop-style')?.passed).toBe(false);
  });

  it('runs playground code and returns stdout', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-playground`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        playgroundId: 'console',
        answer: 'console.log("Playground output");'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['Playground output']);
  });

  it('runs Python playground code and returns stdout', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-playground`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'python',
        playgroundId: 'console',
        answer: 'print("Playground output")'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['Playground output']);
  });

  it('runs C# playground code and returns stdout', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-playground`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'csharp',
        playgroundId: 'console',
        answer: 'Console.WriteLine("Playground output");'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['Playground output']);
  });

  itIfJavaCompiler('runs Java playground code and returns stdout', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-playground`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'java',
        playgroundId: 'console',
        answer: 'System.out.println("Playground output");'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(true);
    expect(payload.result.stdout).toEqual(['Playground output']);
  });

  it('returns playground runtime errors', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-playground`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        playgroundId: 'console',
        answer: 'console.log(missingValue);'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.error.name).toBe('ReferenceError');
  });

  it('returns C# playground runtime errors', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-playground`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'csharp',
        playgroundId: 'console',
        answer: 'throw new System.Exception("Boom");'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.error.name).toBe('System.Exception');
  });

  itIfJavaCompiler('returns Java playground runtime errors', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-playground`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'java',
        playgroundId: 'console',
        answer: 'throw new RuntimeException("Boom");'
      })
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result.passed).toBe(false);
    expect(payload.result.error.name).toBe('java.lang.RuntimeException');
  });

  it('validates missing playground submissions', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-playground`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'javascript',
        playgroundId: 'console',
        answer: ''
      })
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'languageId, playgroundId, and answer are required.'
    });
  });

  it('rejects unknown language exercise requests', async () => {
    const app = await startServer();

    const response = await fetch(`${app.baseUrl}/api/language-exercise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageId: 'ruby',
        exerciseId: 'hello-world',
        answer: 'puts "Hello, world!"'
      })
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Language not found.' });
  });
});
