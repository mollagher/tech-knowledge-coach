function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      const maybeJson = text.slice(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(maybeJson);
      } catch {
        return null;
      }
    }
    return null;
  }
}

function heuristicFeedback({ term, answer, keywords }) {
  const normalized = answer.toLowerCase();
  const hits = keywords.filter((keyword) => normalized.includes(keyword.toLowerCase())).length;

  const strengths = [];
  const nextSteps = [];

  if (answer.trim().length > 120) {
    strengths.push('You gave a reasonably detailed explanation.');
  } else {
    nextSteps.push('Add more detail: definition, practical example, and trade-off.');
  }

  if (hits > 0) {
    strengths.push(`You touched on ${hits} key concept(s) for ${term}.`);
  } else {
    nextSteps.push(`Include core terms related to ${term}: ${keywords.slice(0, 4).join(', ')}.`);
  }

  if (!strengths.length) strengths.push('You attempted the concept clearly.');
  if (!nextSteps.length) nextSteps.push('Add one real-world scenario to strengthen your answer.');

  const feedback = `${strengths.join(' ')} ${nextSteps.join(' ')}`.trim();

  return {
    qualitativeFeedback: feedback,
    strengths,
    nextSteps,
    simpleTechExplanation: `${term} in simple terms: focus on the core mechanism, where it helps, and one trade-off to watch.`,
    metaphor:
      `${term} is like organizing a home kitchen so everyday cooking is easier: the right setup saves time, but poor organization causes confusion.`,
    usedAi: false,
    model: 'local-heuristic'
  };
}

function buildFallbackFeedback({ term, answer, keywords }) {
  const local = heuristicFeedback({ term, answer, keywords });

  return {
    ...local,
    qualitativeFeedback: 'AI Feedback not available at this time',
    feedbackMode: 'fallback-teach',
    fallbackMessage: 'AI Feedback not available at this time'
  };
}

export async function evaluateAnswer({ term, question, answer, keywords }) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || 'gpt-4.1-mini';

  if (!apiKey) {
    return buildFallbackFeedback({ term, answer, keywords });
  }

  try {
    const prompt = [
      'You are a technical tutor coaching a student based on a short free-text answer.',
      'Do not output numeric scoring.',
      'Return strict JSON with keys: qualitativeFeedback (string), strengths (array of strings), nextSteps (array of strings), simpleTechExplanation (string), metaphor (string).',
      'simpleTechExplanation must be easy, concrete, and technically accurate.',
      'metaphor must be an everyday-world example that maps clearly to the concept.',
      'Be concise, accurate, and encouraging. Correct misconceptions if present.',
      `Topic: ${term}`,
      `Question: ${question}`,
      `Student answer: ${answer}`
    ].join('\n');

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content:
              'You are a senior software engineering tutor. Always output valid JSON only with qualitativeFeedback, strengths, nextSteps, simpleTechExplanation, metaphor. Never include scores.'
          },
          { role: 'user', content: prompt }
        ]
      })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenAI request failed (${response.status}): ${body}`);
    }

    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content ?? '{}';
    const parsed = safeJsonParse(content);

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Could not parse OpenAI JSON feedback.');
    }

    return {
      qualitativeFeedback:
        typeof parsed.qualitativeFeedback === 'string'
          ? parsed.qualitativeFeedback
          : 'Solid attempt. Clarify your explanation with one concrete example.',
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 4) : [],
      nextSteps: Array.isArray(parsed.nextSteps) ? parsed.nextSteps.slice(0, 4) : [],
      simpleTechExplanation:
        typeof parsed.simpleTechExplanation === 'string'
          ? parsed.simpleTechExplanation
          : `Simple tech view: ${term} is most useful when applied intentionally with clear trade-offs.`,
      metaphor:
        typeof parsed.metaphor === 'string'
          ? parsed.metaphor
          : `${term} is like organizing a busy desk: structure helps speed, but clutter can make everything harder.`,
      usedAi: true,
      model,
      feedbackMode: 'ai'
    };
  } catch {
    return buildFallbackFeedback({ term, answer, keywords });
  }
}

export async function teachConcept({ term, question }) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || 'gpt-4.1-mini';

  if (!apiKey) {
    return {
      lesson: `Simple tech explanation: ${term} is best understood by what problem it solves, how it works, and when to avoid overusing it.`,
      simpleTechExplanation: `${term} helps engineers solve real system problems by applying a focused design approach with trade-offs.`,
      metaphor: `${term} is like choosing the right tool in a household toolbox: the right one makes the job easy, the wrong one creates extra work.`,
      usedAi: false,
      model: 'local-heuristic'
    };
  }

  const prompt = [
    'Teach this concept to a learner in a clear, friendly way.',
    'Return strict JSON with keys: lesson (string), simpleTechExplanation (string), metaphor (string).',
    'simpleTechExplanation must be practical and easy.',
    'metaphor must use an everyday real-world scenario.',
    `Topic: ${term}`,
    `Question context: ${question}`
  ].join('\n');

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      temperature: 0.4,
      messages: [
        {
          role: 'system',
          content:
            'You are a senior engineering mentor. Always output valid JSON with lesson, simpleTechExplanation, metaphor.'
        },
        { role: 'user', content: prompt }
      ]
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI request failed (${response.status}): ${body}`);
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content ?? '{}';
  const parsed = safeJsonParse(content);

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Could not parse OpenAI JSON teaching response.');
  }

  return {
    lesson:
      typeof parsed.lesson === 'string'
        ? parsed.lesson
        : `Lesson: ${term} is valuable when you understand where it helps and the trade-offs involved.`,
    simpleTechExplanation:
      typeof parsed.simpleTechExplanation === 'string'
        ? parsed.simpleTechExplanation
        : `${term} in simple technical terms: apply it to solve a specific performance or reliability problem.`,
    metaphor:
      typeof parsed.metaphor === 'string'
        ? parsed.metaphor
        : `${term} is like packing for a trip: bringing the right essentials makes the journey smoother.`,
    usedAi: true,
    model
  };
}
