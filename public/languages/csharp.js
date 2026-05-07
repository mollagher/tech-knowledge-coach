const { useEffect, useRef, useState } = React;

const FALLBACK_THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'high-contrast', label: 'High Contrast' }
];

const THEME_PREFERENCES = window.TechKnowledgeCoachTheme || {
  THEME_CHANGE_EVENT: 'tech-knowledge-coach:themechange',
  THEME_OPTIONS: FALLBACK_THEME_OPTIONS,
  getStoredThemeMode() {
    return 'system';
  },
  setThemeMode() {}
};
const { CustomSelect } = window.TechKnowledgeCoachUI;

const LANGUAGE_PAGE = {
  id: 'csharp',
  label: 'C#',
  summary:
    'C# is a widely used programming language for backend services, desktop apps, games, and automation. This page starts with Hello world, moves into variables and types, expands into arithmetic practice, and then introduces looping before freeform experiments.',
  docsUrl: 'https://learn.microsoft.com/en-us/dotnet/csharp/tour-of-csharp/',
  docsLabel: 'Microsoft Learn C# Tour',
  playgroundId: 'console',
  playgroundStarterCode: '',
  syntaxPoints: [
    'Statements usually end with semicolons, and code blocks are wrapped in curly braces.',
    'Strings are wrapped in double quotes, and `Console.WriteLine(...)` prints output.',
    'Methods can accept parameters, then be called with parentheses like `SayHello()` or `AddNumbers(2, 3)`.',
    'Loops repeat work, which makes them useful when you want to print or process a series of values like 1 through 10.',
    'This exercise area is checked by real local execution, so syntax errors and runtime errors are shown back to you.'
  ]
};

const EXERCISE_VIEWS = [
  {
    id: 'hello-world',
    label: 'Hello world',
    meta: 'Work through the checked method-based exercise.',
    badge: 'Checked exercise',
    prompt: 'Write a C# method that prints "Hello, world!" with `Console.WriteLine`, then call the method.',
    supportingText: 'Use a method body for the `Console.WriteLine`, then call the method so the output actually runs.',
    starterCode: `void SayHello()\n{\n    Console.WriteLine("Hello, world!");\n}\n\nSayHello();`,
    hintTitle: 'Need a nudge?',
    hintIntro: 'A method-based Hello World usually has three parts:',
    hintItems: [
      'Start with a return type like `void`, then give the method a name like `SayHello`.',
      'Put your `Console.WriteLine("Hello, world!");` line inside curly braces.',
      'After the method, call it with parentheses, like `SayHello();`.'
    ],
    editorTestId: 'language-code-editor',
    editorAriaLabel: 'C# hello world editor'
  },
  {
    id: 'variables-and-types',
    label: 'Variables & types',
    meta: 'Practice integer, string, and array basics.',
    badge: 'Checked exercise',
    prompt:
      'Define a C# integer variable set to `7`, a string variable set to `"Ada"`, and an array variable with three scores. Then print the number, the string, and the array length on separate lines.',
    supportingText:
      'Variables let you store different kinds of values. This exercise keeps the values simple so you can focus on how C# represents an integer, a string, and an array.',
    starterCode:
      'int age = 7;\nstring name = "Ada";\nint[] scores = new[] { 3, 5, 8 };\n\nConsole.WriteLine(age);\nConsole.WriteLine(name);\nConsole.WriteLine(scores.Length);',
    hintTitle: 'Need a nudge?',
    hintIntro: 'This variables exercise needs three declarations and three prints:',
    hintItems: [
      'Create an integer variable such as `int age = 7;`.',
      'Create a string variable such as `string name = "Ada";`.',
      'Create an array such as `int[] scores = new[] { 3, 5, 8 };`.',
      'Print `age`, `name`, and `scores.Length` on separate lines.'
    ],
    editorTestId: 'language-variables-editor',
    editorAriaLabel: 'C# variables and types editor'
  }
];

const CALCULATOR_STYLE_VIEWS = [
  {
    id: 'add',
    label: 'Add',
    meta: 'Build a two-number addition method.',
    badge: 'Arithmetic',
    prompt:
      'Write a C# method that accepts two numbers, adds them together, and then print the result of calling it with 2 and 3.',
    supportingText:
      'This is the first calculator-style step because it introduces parameters and return values without adding extra branching or loop logic yet.',
    starterCode:
      'int AddNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber + secondNumber;\n}\n\nConsole.WriteLine(AddNumbers(2, 3));',
    hintTitle: 'Need a nudge?',
    hintIntro: 'A small addition method needs four pieces:',
    hintItems: [
      'Define a method with two parameters, such as `int firstNumber` and `int secondNumber`.',
      'Return the total with `return firstNumber + secondNumber;` inside the method body.',
      'Call the method with `2` and `3`.',
      'Wrap the call in `Console.WriteLine(...)` so the result is printed.'
    ],
    editorTestId: 'language-add-editor',
    editorAriaLabel: 'C# add editor'
  },
  {
    id: 'subtract',
    label: 'Subtract',
    meta: 'Subtract the second number from the first.',
    badge: 'Arithmetic',
    prompt:
      'Write a C# method that accepts two numbers, subtracts the second from the first, and then print the result of calling it with 8 and 3.',
    supportingText: 'Once you have tried Add, this is the next arithmetic variation using the same method shape.',
    starterCode:
      'int SubtractNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber - secondNumber;\n}\n\nConsole.WriteLine(SubtractNumbers(8, 3));',
    hintTitle: 'Need a nudge?',
    hintIntro: 'A subtraction method follows the same pattern as Add:',
    hintItems: [
      'Keep the same two-parameter method shape from Add.',
      'Use the minus operator: `firstNumber - secondNumber`.',
      'Call the method with `8` and `3`.',
      'Use `Console.WriteLine(...)` so the result appears in stdout.'
    ],
    editorTestId: 'language-subtract-editor',
    editorAriaLabel: 'C# subtract editor'
  },
  {
    id: 'multiply',
    label: 'Multiply',
    meta: 'Multiply two numbers together.',
    badge: 'Arithmetic',
    prompt:
      'Write a C# method that accepts two numbers, multiplies them together, and then print the result of calling it with 4 and 3.',
    supportingText: 'This keeps the same structure and swaps in the multiplication operator.',
    starterCode:
      'int MultiplyNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber * secondNumber;\n}\n\nConsole.WriteLine(MultiplyNumbers(4, 3));',
    hintTitle: 'Need a nudge?',
    hintIntro: 'A multiplication method uses the same building blocks:',
    hintItems: [
      'Define a method with two parameters.',
      'Return the product with `return firstNumber * secondNumber;`.',
      'Call the method with `4` and `3`.',
      'Print the result with `Console.WriteLine(...)`.'
    ],
    editorTestId: 'language-multiply-editor',
    editorAriaLabel: 'C# multiply editor'
  },
  {
    id: 'divide',
    label: 'Divide',
    meta: 'Divide the first number by the second.',
    badge: 'Arithmetic',
    prompt:
      'Write a C# method that accepts two numbers, divides the first by the second, and then print the result of calling it with 8 and 2.',
    supportingText: 'This finishes the first four calculator operations while keeping the same method and output pattern.',
    starterCode:
      'int DivideNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber / secondNumber;\n}\n\nConsole.WriteLine(DivideNumbers(8, 2));',
    hintTitle: 'Need a nudge?',
    hintIntro: 'A division method still follows the same shape:',
    hintItems: [
      'Define a method with two parameters.',
      'Return the quotient with `return firstNumber / secondNumber;`.',
      'Call the method with `8` and `2`.',
      'Print the result with `Console.WriteLine(...)`.'
    ],
    editorTestId: 'language-divide-editor',
    editorAriaLabel: 'C# divide editor'
  }
];

const LOOP_STYLE_VIEWS = [
  {
    id: 'loop-for',
    label: 'For loop',
    meta: 'Use a classic counter loop.',
    badge: 'Looping',
    prompt: 'Use a `for` loop to print the numbers 1 through 10 with `Console.WriteLine`, one number per line.',
    supportingText: 'This version is useful when you want the loop setup, condition, and increment all in one line.',
    starterCode: 'for (var number = 1; number <= 10; number += 1)\n{\n    Console.WriteLine(number);\n}',
    hintTitle: 'Need a nudge?',
    hintIntro: 'A `for` loop for 1 through 10 usually needs:',
    hintItems: [
      'A counter that starts at `1`.',
      'A loop condition that keeps going while the counter is less than or equal to `10`.',
      'An increment like `number += 1`.',
      'A `Console.WriteLine(number);` call inside the loop body.'
    ],
    editorTestId: 'language-loop-for-editor',
    editorAriaLabel: 'C# for loop editor'
  },
  {
    id: 'loop-while',
    label: 'While loop',
    meta: 'Use a condition-controlled loop.',
    badge: 'Looping',
    prompt: 'Use a `while` loop to print the numbers 1 through 10 with `Console.WriteLine`, one number per line.',
    supportingText: 'This version helps users see the counter setup before the loop and the increment inside the body.',
    starterCode: 'var number = 1;\n\nwhile (number <= 10)\n{\n    Console.WriteLine(number);\n    number += 1;\n}',
    hintTitle: 'Need a nudge?',
    hintIntro: 'A `while` loop version usually has four steps:',
    hintItems: [
      'Create a counter before the loop, like `var number = 1;`.',
      'Write a `while (number <= 10)` condition.',
      'Print the current number inside the loop.',
      'Increase the counter inside the loop body so it eventually stops.'
    ],
    editorTestId: 'language-loop-while-editor',
    editorAriaLabel: 'C# while loop editor'
  },
  {
    id: 'loop-foreach',
    label: 'foreach',
    meta: 'Iterate over an existing collection of numbers.',
    badge: 'Looping',
    prompt: 'Use a `foreach` loop to print the numbers 1 through 10 with `Console.WriteLine`, one number per line.',
    supportingText: 'This version shows that looping can also mean iterating over an existing collection instead of manually controlling a counter.',
    starterCode: 'foreach (var number in new[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 })\n{\n    Console.WriteLine(number);\n}',
    hintTitle: 'Need a nudge?',
    hintIntro: 'A `foreach` version usually looks like this:',
    hintItems: [
      'Start with a collection that already contains the numbers 1 through 10.',
      'Use `foreach` to iterate through that collection.',
      'Choose a loop variable like `number`.',
      'Print `number` inside the loop body.'
    ],
    editorTestId: 'language-loop-foreach-editor',
    editorAriaLabel: 'C# foreach editor'
  }
];

const EXERCISE_VIEW_BY_ID = new Map(EXERCISE_VIEWS.map((exercise) => [exercise.id, exercise]));
const CALCULATOR_STYLE_BY_ID = new Map(CALCULATOR_STYLE_VIEWS.map((exercise) => [exercise.id, exercise]));
const LOOP_STYLE_BY_ID = new Map(LOOP_STYLE_VIEWS.map((exercise) => [exercise.id, exercise]));
const EDITOR_EXERCISES = [...EXERCISE_VIEWS, ...CALCULATOR_STYLE_VIEWS, ...LOOP_STYLE_VIEWS];

const LANGUAGE_VIEWS = [
  {
    id: 'read-docs',
    label: 'Read docs',
    meta: 'Open the official C# tour and review the basics.'
  },
  ...EXERCISE_VIEWS,
  {
    id: 'calculator',
    label: 'Calculator',
    meta: 'Practice Add, Subtract, Multiply, and Divide with the same method pattern.'
  },
  {
    id: 'loops',
    label: 'Loops',
    meta: 'Print 1 through 10 with beginner-friendly C# loop patterns.'
  },
  {
    id: 'playground',
    label: 'Playground',
    meta: 'Run general C# snippets and inspect the output.'
  }
];

function CSharpPracticePage() {
  const [themeMode, setThemeMode] = useState(() => THEME_PREFERENCES.getStoredThemeMode(window));
  const [selectedViewId, setSelectedViewId] = useState('read-docs');
  const [selectedCalculatorStyleId, setSelectedCalculatorStyleId] = useState('add');
  const [selectedLoopStyleId, setSelectedLoopStyleId] = useState('loop-for');
  const [showHintModal, setShowHintModal] = useState(false);
  const [exerciseAnswers, setExerciseAnswers] = useState(() =>
    Object.fromEntries(EDITOR_EXERCISES.map((exercise) => [exercise.id, '']))
  );
  const [exerciseResults, setExerciseResults] = useState(() =>
    Object.fromEntries(EDITOR_EXERCISES.map((exercise) => [exercise.id, null]))
  );
  const [exerciseErrors, setExerciseErrors] = useState(() =>
    Object.fromEntries(EDITOR_EXERCISES.map((exercise) => [exercise.id, '']))
  );
  const [exerciseLoadingById, setExerciseLoadingById] = useState(() =>
    Object.fromEntries(EDITOR_EXERCISES.map((exercise) => [exercise.id, false]))
  );
  const [exerciseEditorReady, setExerciseEditorReady] = useState(false);
  const [playgroundAnswer, setPlaygroundAnswer] = useState(LANGUAGE_PAGE.playgroundStarterCode);
  const [playgroundLoading, setPlaygroundLoading] = useState(false);
  const [playgroundReady, setPlaygroundReady] = useState(false);
  const [playgroundError, setPlaygroundError] = useState('');
  const [playgroundResult, setPlaygroundResult] = useState(null);
  const [monacoLoaded, setMonacoLoaded] = useState(false);
  const exerciseMountRef = useRef(null);
  const playgroundMountRef = useRef(null);
  const monacoRef = useRef(null);
  const exerciseEditorRef = useRef(null);
  const playgroundEditorRef = useRef(null);
  const selectedExercise = EXERCISE_VIEW_BY_ID.get(selectedViewId) ?? null;
  const selectedCalculatorExercise =
    selectedViewId === 'calculator' ? CALCULATOR_STYLE_BY_ID.get(selectedCalculatorStyleId) ?? null : null;
  const selectedLoopExercise = selectedViewId === 'loops' ? LOOP_STYLE_BY_ID.get(selectedLoopStyleId) ?? null : null;
  const selectedEditorExercise = selectedExercise ?? selectedCalculatorExercise ?? selectedLoopExercise;
  const selectedExerciseAnswer = selectedEditorExercise ? exerciseAnswers[selectedEditorExercise.id] || '' : '';
  const selectedExerciseResult = selectedEditorExercise ? exerciseResults[selectedEditorExercise.id] : null;
  const selectedExerciseError = selectedEditorExercise ? exerciseErrors[selectedEditorExercise.id] : '';
  const selectedExerciseLoading = selectedEditorExercise ? exerciseLoadingById[selectedEditorExercise.id] : false;

  function resolveMonacoTheme() {
    const resolvedTheme = document.documentElement.dataset.theme || themeMode;
    if (resolvedTheme === 'dark') return 'vs-dark';
    if (resolvedTheme === 'high-contrast') return 'hc-black';
    return 'vs';
  }

  function buildEditorOptions(initialValue) {
    return {
      value: initialValue,
      language: 'csharp',
      theme: resolveMonacoTheme(),
      automaticLayout: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      fontSize: 15,
      lineNumbers: 'on',
      padding: { top: 12, bottom: 12 },
      roundedSelection: false,
      autoClosingBrackets: 'always',
      autoClosingQuotes: 'always',
      autoIndent: 'full',
      tabCompletion: 'on',
      guides: {
        bracketPairs: true,
        indentation: true
      }
    };
  }

  function updateExerciseState(setter, exerciseId, nextValue) {
    setter((current) => ({
      ...current,
      [exerciseId]: nextValue
    }));
  }

  useEffect(() => {
    function syncThemeSelection() {
      setThemeMode(THEME_PREFERENCES.getStoredThemeMode(window));
    }

    window.addEventListener(THEME_PREFERENCES.THEME_CHANGE_EVENT, syncThemeSelection);
    return () => window.removeEventListener(THEME_PREFERENCES.THEME_CHANGE_EVENT, syncThemeSelection);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!window.require) return undefined;

    window.require.config({
      paths: {
        vs: '/vendor/monaco-editor/vs'
      }
    });

    window.require(['vs/editor/editor.main'], () => {
      if (cancelled) return;
      monacoRef.current = window.monaco;
      setMonacoLoaded(true);
    });

    return () => {
      cancelled = true;
      if (exerciseEditorRef.current) {
        exerciseEditorRef.current.dispose();
        exerciseEditorRef.current = null;
      }
      if (playgroundEditorRef.current) {
        playgroundEditorRef.current.dispose();
        playgroundEditorRef.current = null;
      }
      monacoRef.current = null;
    };
  }, []);

  useEffect(() => {
    setShowHintModal(false);
  }, [selectedViewId, selectedCalculatorStyleId, selectedLoopStyleId]);

  useEffect(() => {
    if (
      !selectedEditorExercise ||
      !monacoLoaded ||
      !exerciseMountRef.current ||
      exerciseEditorRef.current
    ) {
      return undefined;
    }

    exerciseEditorRef.current = monacoRef.current.editor.create(
      exerciseMountRef.current,
      buildEditorOptions(exerciseAnswers[selectedEditorExercise.id] || '')
    );

    exerciseEditorRef.current.onDidChangeModelContent(() => {
      const nextValue = exerciseEditorRef.current.getValue();
      setExerciseAnswers((current) => ({
        ...current,
        [selectedEditorExercise.id]: nextValue
      }));
    });

    setExerciseAnswers((current) => ({
      ...current,
      [selectedEditorExercise.id]: exerciseEditorRef.current.getValue()
    }));
    setExerciseEditorReady(true);

    return () => {
      if (exerciseEditorRef.current) {
        exerciseEditorRef.current.dispose();
        exerciseEditorRef.current = null;
      }
      setExerciseEditorReady(false);
    };
  }, [monacoLoaded, selectedEditorExercise, selectedViewId]);

  useEffect(() => {
    if (
      selectedViewId !== 'playground' ||
      !monacoLoaded ||
      !playgroundMountRef.current ||
      playgroundEditorRef.current
    ) {
      return undefined;
    }

    playgroundEditorRef.current = monacoRef.current.editor.create(
      playgroundMountRef.current,
      buildEditorOptions(playgroundAnswer)
    );

    playgroundEditorRef.current.onDidChangeModelContent(() => {
      setPlaygroundAnswer(playgroundEditorRef.current.getValue());
    });

    setPlaygroundAnswer(playgroundEditorRef.current.getValue());
    setPlaygroundReady(true);

    return () => {
      if (playgroundEditorRef.current) {
        playgroundEditorRef.current.dispose();
        playgroundEditorRef.current = null;
      }
      setPlaygroundReady(false);
    };
  }, [monacoLoaded, selectedViewId]);

  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(resolveMonacoTheme());
    }
  }, [themeMode]);

  async function submitExercise() {
    if (!selectedEditorExercise) return;

    const currentAnswer = exerciseEditorRef.current
      ? exerciseEditorRef.current.getValue()
      : exerciseAnswers[selectedEditorExercise.id] || '';
    if (!currentAnswer.trim()) return;

    updateExerciseState(setExerciseLoadingById, selectedEditorExercise.id, true);
    updateExerciseState(setExerciseErrors, selectedEditorExercise.id, '');

    try {
      const response = await fetch('/api/language-exercise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          languageId: LANGUAGE_PAGE.id,
          exerciseId: selectedEditorExercise.id,
          answer: currentAnswer
        })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Could not check your snippet.');
      }

      updateExerciseState(setExerciseResults, selectedEditorExercise.id, data.result);
    } catch (err) {
      updateExerciseState(setExerciseResults, selectedEditorExercise.id, null);
      updateExerciseState(
        setExerciseErrors,
        selectedEditorExercise.id,
        err.message || 'Unexpected error while checking your snippet.'
      );
    } finally {
      updateExerciseState(setExerciseLoadingById, selectedEditorExercise.id, false);
    }
  }

  async function runPlayground() {
    const currentAnswer = playgroundEditorRef.current
      ? playgroundEditorRef.current.getValue()
      : playgroundAnswer;
    if (!currentAnswer.trim()) return;

    setPlaygroundLoading(true);
    setPlaygroundError('');

    try {
      const response = await fetch('/api/language-playground', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          languageId: LANGUAGE_PAGE.id,
          playgroundId: LANGUAGE_PAGE.playgroundId,
          answer: currentAnswer
        })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Could not run your code.');
      }

      setPlaygroundResult(data.result);
    } catch (err) {
      setPlaygroundResult(null);
      setPlaygroundError(err.message || 'Unexpected error while running your code.');
    } finally {
      setPlaygroundLoading(false);
    }
  }

  function renderResultPanel(result) {
    if (!result) return null;

    return (
      <div className="feedback terminal-panel">
        <div className="terminal-header">
          <strong>Execution result</strong>
          <span className={result.passed ? 'pill terminal-pill terminal-pill-pass' : 'pill terminal-pill terminal-pill-fail'}>
            {result.passed ? 'Passed' : 'Failed'}
          </span>
        </div>

        <p>{result.summary}</p>

        {Array.isArray(result.checks) && (
          <div className="terminal-output-block">
            <strong>Checks</strong>
            <div className="terminal-check-list">
              {result.checks.map((check) => (
                <div key={check.id} className="terminal-check-row">
                  <span className={check.passed ? 'terminal-check-status pass' : 'terminal-check-status fail'}>
                    {check.passed ? 'PASS' : 'FAIL'}
                  </span>
                  <span>{check.label}</span>
                  <span className="muted">{check.details}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="terminal-output-block">
          <strong>stdout</strong>
          <pre className="language-code-block terminal-code-block">
            <code>{result.stdout.length ? result.stdout.join('\n') : '(no output)'}</code>
          </pre>
        </div>

        {result.error && (
          <div className="terminal-output-block">
            <strong>Error</strong>
            <pre className="language-code-block terminal-code-block terminal-code-block-error">
              <code>{`${result.error.name}: ${result.error.message}`}</code>
            </pre>
          </div>
        )}

        {result.modelAnswer && (
          <details className="model-answer-disclosure">
            <summary className="model-answer-summary">Show model answer</summary>
            <div className="terminal-output-block model-answer-panel">
              <strong>Model answer</strong>
              <pre className="language-code-block"><code>{result.modelAnswer}</code></pre>
            </div>
          </details>
        )}
      </div>
    );
  }

  return (
    <div className="page app-page">
      <section className="hero app-topbar">
        <h1>Tech Knowledge Coach</h1>
        <p>Languages mode: start small, read the official docs, and practice one working snippet at a time.</p>
        <div className="app-topbar-actions">
          <nav className="top-nav hero-nav">
            <a href="/" className="nav-link">Overview</a>
            <a href="/flashcards.html" className="nav-link">Flashcards</a>
            <a href="/teach.html" className="nav-link">Teach Me</a>
            <a href="/languages/index.html" className="nav-link active">Languages</a>
            <a href="/confidence.html" className="nav-link">Off Screen</a>
          </nav>
          <div className="theme-picker">
            <CustomSelect
              id="languages-theme-mode"
              label="View mode"
              value={themeMode}
              options={THEME_PREFERENCES.THEME_OPTIONS.map((option) => ({
                value: option.value,
                label: option.label
              }))}
              onChange={(nextThemeMode) => {
                setThemeMode(nextThemeMode);
                THEME_PREFERENCES.setThemeMode(window, document, nextThemeMode);
              }}
            />
          </div>
        </div>
      </section>

      <div className="flashcard-layout language-layout">
        <aside className="panel selection-sidebar language-sidebar">
          <div className="section-heading sidebar-heading">
            <div>
              <h2>{LANGUAGE_PAGE.label}</h2>
              <p className="muted">Choose one C# activity from the left and work in a single focused view.</p>
            </div>
            <span className="pill">{LANGUAGE_VIEWS.length} views</span>
          </div>

          <div className="language-sidebar-scroll">
            <div className="group-summary">
              <strong>Choose a view</strong>
              <div>{LANGUAGE_PAGE.summary}</div>
            </div>

            <div className="language-jump-list" role="list" aria-label="C# views">
              {LANGUAGE_VIEWS.map((view) => {
                return (
                  <button
                    key={view.id}
                    type="button"
                    className={selectedViewId === view.id ? 'topic-list-item active' : 'topic-list-item'}
                    onClick={() => setSelectedViewId(view.id)}
                  >
                    <span className="topic-list-title">{view.label}</span>
                    <span className="topic-list-meta">{view.meta}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <a href="/languages/index.html" className="overview-button secondary language-sidebar-link">
            Back to language hub
          </a>
        </aside>

        <section className="panel flashcard-panel language-content-panel">
          {selectedViewId === 'read-docs' && (
            <section className="language-section">
              <div className="section-heading">
                <h2>Read docs</h2>
                <span className="pill subtle">Official support</span>
              </div>

              <p className="muted">
                When you want the standard explanation, examples, and broader syntax coverage, the Microsoft Learn tour is the right place to keep going.
              </p>

              <div className="question">
                <div className="question-meta">
                  <strong>What to notice</strong>
                </div>
                <ul className="language-points">
                  {LANGUAGE_PAGE.syntaxPoints.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>

              <div className="language-doc-card">
                <strong>{LANGUAGE_PAGE.docsLabel}</strong>
                <p>Use the official C# tour for the wider language basics after this small exercise.</p>
                <a
                  href={LANGUAGE_PAGE.docsUrl}
                  className="overview-button secondary"
                  target="_blank"
                  rel="noreferrer"
                >
                  Read the docs
                </a>
              </div>
            </section>
          )}

          {selectedEditorExercise && (
            <section className="language-section">
              <div className="section-heading">
                <h2>
                  {selectedViewId === 'loops'
                    ? 'Loops'
                    : selectedViewId === 'calculator'
                      ? 'Calculator'
                      : selectedEditorExercise.label}
                </h2>
                <span className="pill subtle">{selectedEditorExercise.badge}</span>
              </div>
              {selectedViewId === 'calculator' && (
                <div className="question">
                  <div className="question-meta">
                    <strong>Pick an operation</strong>
                  </div>
                  <div>Each option keeps the same method shape and lets the user focus on how the operator changes the result.</div>
                  <div className="language-jump-list" role="list" aria-label="Calculator styles">
                    {CALCULATOR_STYLE_VIEWS.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        className={selectedCalculatorStyleId === style.id ? 'topic-list-item active' : 'topic-list-item'}
                        onClick={() => setSelectedCalculatorStyleId(style.id)}
                      >
                        <span className="topic-list-title">{style.label}</span>
                        <span className="topic-list-meta">{style.meta}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {selectedViewId === 'loops' && (
                <div className="question">
                  <div className="question-meta">
                    <strong>Pick a loop style</strong>
                  </div>
                  <div>Each style logs the same numbers, but the syntax works a little differently. Try the same problem with each approach.</div>
                  <div className="language-jump-list" role="list" aria-label="Loop styles">
                    {LOOP_STYLE_VIEWS.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        className={selectedLoopStyleId === style.id ? 'topic-list-item active' : 'topic-list-item'}
                        onClick={() => setSelectedLoopStyleId(style.id)}
                      >
                        <span className="topic-list-title">{style.label}</span>
                        <span className="topic-list-meta">{style.meta}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="question">
                <div className="question-meta">
                  <strong>{selectedEditorExercise.prompt}</strong>
                </div>
                <div>{selectedEditorExercise.supportingText}</div>
              </div>

              <textarea
                aria-label={`${selectedEditorExercise.label} fallback`}
                className="language-editor-fallback"
                placeholder={selectedEditorExercise.starterCode}
                value={selectedExerciseAnswer}
                onChange={(event) =>
                  setExerciseAnswers((current) => ({
                    ...current,
                    [selectedEditorExercise.id]: event.target.value
                  }))
                }
              />
              <div className="language-editor-shell">
                <div className="language-editor-toolbar">
                  <span className="pill subtle">C#</span>
                  <button type="button" className="secondary hint-button" onClick={() => setShowHintModal(true)}>
                    Need a hint?
                  </button>
                </div>
                <div
                  ref={exerciseMountRef}
                  className="language-editor"
                  data-testid={selectedEditorExercise.editorTestId}
                  aria-label={selectedEditorExercise.editorAriaLabel}
                />
              </div>

              <div className="actions">
                <button
                  type="button"
                  className="primary"
                  onClick={submitExercise}
                  disabled={selectedExerciseLoading || !selectedExerciseAnswer.trim() || !exerciseEditorReady}
                >
                  {selectedExerciseLoading ? 'Checking...' : 'Check my code'}
                </button>
              </div>

              {selectedExerciseError && <p className="muted error-text">{selectedExerciseError}</p>}
              {renderResultPanel(selectedExerciseResult)}
            </section>
          )}

          {selectedViewId === 'playground' && (
            <section className="language-section">
              <div className="section-heading">
                <h2>Playground</h2>
                <span className="pill subtle">General code</span>
              </div>
              <div className="question">
                <div className="question-meta">
                  <strong>Run quick C# experiments</strong>
                </div>
                <div>Use this editor for `Console.WriteLine` experiments and quick snippets. It behaves like a lightweight terminal for output.</div>
              </div>

              <textarea
                aria-label="C# console playground fallback"
                className="language-editor-fallback"
                placeholder={'Console.WriteLine("Try something here");'}
                value={playgroundAnswer}
                onChange={(event) => setPlaygroundAnswer(event.target.value)}
              />
              <div className="language-editor-shell">
                <div className="language-editor-toolbar">
                  <span className="pill subtle">Playground</span>
                </div>
                <div
                  ref={playgroundMountRef}
                  className="language-editor"
                  data-testid="language-console-editor"
                  aria-label="C# playground"
                />
              </div>

              <div className="actions">
                <button
                  type="button"
                  className="primary"
                  onClick={runPlayground}
                  disabled={playgroundLoading || !playgroundAnswer.trim() || !playgroundReady}
                >
                  {playgroundLoading ? 'Running...' : 'Run code'}
                </button>
              </div>

              {playgroundError && <p className="muted error-text">{playgroundError}</p>}

              {playgroundResult && (
                <div className="feedback terminal-panel">
                  <div className="terminal-header">
                    <strong>Console output</strong>
                    <span
                      className={
                        playgroundResult.passed
                          ? 'pill terminal-pill terminal-pill-pass'
                          : 'pill terminal-pill terminal-pill-fail'
                      }
                    >
                      {playgroundResult.passed ? 'Ran' : 'Error'}
                    </span>
                  </div>

                  <p>{playgroundResult.summary}</p>

                  <div className="terminal-output-block">
                    <strong>stdout</strong>
                    <pre className="language-code-block terminal-code-block">
                      <code>{playgroundResult.stdout.length ? playgroundResult.stdout.join('\n') : '(no output)'}</code>
                    </pre>
                  </div>

                  {playgroundResult.error && (
                    <div className="terminal-output-block">
                      <strong>Error</strong>
                      <pre className="language-code-block terminal-code-block terminal-code-block-error">
                        <code>{`${playgroundResult.error.name}: ${playgroundResult.error.message}`}</code>
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </section>
      </div>

      {showHintModal && selectedEditorExercise && (
        <div className="modal-backdrop" role="presentation" onClick={() => setShowHintModal(false)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="csharp-hint-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="section-heading">
              <h2 id="csharp-hint-title">{selectedEditorExercise.hintTitle}</h2>
              <button type="button" className="secondary" onClick={() => setShowHintModal(false)}>
                Close
              </button>
            </div>
            <p className="muted">{selectedEditorExercise.hintIntro}</p>
            <ul className="language-points">
              {selectedEditorExercise.hintItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<CSharpPracticePage />);
