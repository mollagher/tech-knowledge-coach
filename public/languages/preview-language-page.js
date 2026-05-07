const { useEffect, useState } = React;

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

const PREVIEW_BASE_CSS = `
  :root {
    color-scheme: light;
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    line-height: 1.5;
  }

  * {
    box-sizing: border-box;
  }

  html, body {
    margin: 0;
    padding: 0;
    min-height: 100%;
    background: #f7f4ec;
    color: #1b1a17;
  }

  body {
    padding: 1.25rem;
  }

  img {
    max-width: 100%;
    height: auto;
    display: block;
  }

  button, input, textarea, select {
    font: inherit;
  }

  a {
    color: #0f4c81;
  }
`;

function sanitizePreviewHtml(markup) {
  return String(markup || '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(href|src)\s*=\s*(['"])\s*javascript:[\s\S]*?\2/gi, ' $1="#"');
}

function sanitizePreviewCss(css) {
  return String(css || '').replace(/<\/style/gi, '<\\/style');
}

function buildPreviewDocument({ html, css }) {
  const safeHtml = sanitizePreviewHtml(html);
  const safeCss = sanitizePreviewCss(css);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      ${PREVIEW_BASE_CSS}
      ${safeCss}
    </style>
  </head>
  <body>
    ${safeHtml || '<p>Start typing to see a preview.</p>'}
  </body>
</html>`;
}

function renderResultPanel(result) {
  if (!result) return null;

  return (
    <div className="feedback terminal-panel">
      <div className="terminal-header">
        <strong>Exercise feedback</strong>
        <span
          className={
            result.passed
              ? 'pill terminal-pill terminal-pill-pass'
              : 'pill terminal-pill terminal-pill-fail'
          }
        >
          {result.passed ? 'Passed' : 'Keep going'}
        </span>
      </div>

      <p>{result.summary}</p>

      {Array.isArray(result.checks) && result.checks.length > 0 && (
        <div className="terminal-check-list">
          {result.checks.map((check) => (
            <div key={check.id} className="terminal-check-row">
              <strong>{check.label}</strong>
              <span className={check.passed ? 'terminal-check-status pass' : 'terminal-check-status fail'}>
                {check.passed ? 'Pass' : 'Needs work'}
              </span>
              <span>{check.details}</span>
            </div>
          ))}
        </div>
      )}

      {result.modelAnswer && (
        <details className="model-answer-disclosure">
          <summary className="model-answer-summary">Show example answer</summary>
          <div className="terminal-output-block model-answer-panel">
            <strong>Example answer</strong>
            <pre className="language-code-block">
              <code>{result.modelAnswer}</code>
            </pre>
          </div>
        </details>
      )}
    </div>
  );
}

function getExerciseDefaultHtml(config, exercise) {
  if (config.previewMode === 'html') {
    return exercise.starterCode || '';
  }

  return exercise.previewHtml || '';
}

function getExerciseDefaultCss(config, exercise) {
  if (config.previewMode === 'css') {
    return exercise.starterCode || '';
  }

  return exercise.previewCss || '';
}

function getExerciseSubmitAnswer(config, exerciseId, exerciseHtmlById, exerciseCssById) {
  if (config.previewMode === 'html') {
    return exerciseHtmlById[exerciseId] || '';
  }

  return exerciseCssById[exerciseId] || '';
}

function PreviewLanguagePage({ config }) {
  const [themeMode, setThemeMode] = useState(() => THEME_PREFERENCES.getStoredThemeMode(window));
  const [selectedViewId, setSelectedViewId] = useState('read-docs');
  const [selectedExerciseId, setSelectedExerciseId] = useState(config.exercises[0]?.id ?? '');
  const [activeExerciseTab, setActiveExerciseTab] = useState(config.previewMode === 'css' ? 'css' : 'html');
  const [activePlaygroundTab, setActivePlaygroundTab] = useState(config.previewMode === 'css' ? 'css' : 'html');
  const [exerciseHtmlById, setExerciseHtmlById] = useState(() =>
    Object.fromEntries(config.exercises.map((exercise) => [exercise.id, getExerciseDefaultHtml(config, exercise)]))
  );
  const [exerciseCssById, setExerciseCssById] = useState(() =>
    Object.fromEntries(config.exercises.map((exercise) => [exercise.id, getExerciseDefaultCss(config, exercise)]))
  );
  const [exerciseResults, setExerciseResults] = useState(() =>
    Object.fromEntries(config.exercises.map((exercise) => [exercise.id, null]))
  );
  const [exerciseErrors, setExerciseErrors] = useState(() =>
    Object.fromEntries(config.exercises.map((exercise) => [exercise.id, '']))
  );
  const [exerciseLoadingById, setExerciseLoadingById] = useState(() =>
    Object.fromEntries(config.exercises.map((exercise) => [exercise.id, false]))
  );
  const [exercisePreviewDocument, setExercisePreviewDocument] = useState('');
  const [playgroundHtml, setPlaygroundHtml] = useState(config.playground.starterHtml || '');
  const [playgroundCss, setPlaygroundCss] = useState(config.playground.starterCss || '');
  const [playgroundPreviewDocument, setPlaygroundPreviewDocument] = useState('');

  const selectedExercise = config.exercises.find((exercise) => exercise.id === selectedExerciseId) ?? null;
  const selectedExerciseHtml = selectedExercise ? exerciseHtmlById[selectedExercise.id] || '' : '';
  const selectedExerciseCss = selectedExercise ? exerciseCssById[selectedExercise.id] || '' : '';
  const selectedExerciseAnswer =
    activeExerciseTab === 'css'
      ? selectedExerciseCss
      : selectedExerciseHtml;
  const selectedExerciseResult = selectedExercise ? exerciseResults[selectedExercise.id] : null;
  const selectedExerciseError = selectedExercise ? exerciseErrors[selectedExercise.id] : '';
  const selectedExerciseLoading = selectedExercise ? exerciseLoadingById[selectedExercise.id] : false;

  useEffect(() => {
    function syncThemeSelection() {
      setThemeMode(THEME_PREFERENCES.getStoredThemeMode(window));
    }

    window.addEventListener(THEME_PREFERENCES.THEME_CHANGE_EVENT, syncThemeSelection);
    return () => window.removeEventListener(THEME_PREFERENCES.THEME_CHANGE_EVENT, syncThemeSelection);
  }, []);

  useEffect(() => {
    if (!selectedExercise) return undefined;

    const timeoutId = window.setTimeout(() => {
      setExercisePreviewDocument(
        buildPreviewDocument({
          html: selectedExerciseHtml,
          css: selectedExerciseCss
        })
      );
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [selectedExercise, selectedExerciseCss, selectedExerciseHtml]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setPlaygroundPreviewDocument(
        buildPreviewDocument({
          html: playgroundHtml,
          css: playgroundCss
        })
      );
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [playgroundCss, playgroundHtml]);

  async function submitExercise() {
    if (!selectedExercise) return;

    const currentAnswer = getExerciseSubmitAnswer(
      config,
      selectedExercise.id,
      exerciseHtmlById,
      exerciseCssById
    );

    setExerciseErrors((current) => ({
      ...current,
      [selectedExercise.id]: ''
    }));
    setExerciseLoadingById((current) => ({
      ...current,
      [selectedExercise.id]: true
    }));

    try {
      const response = await fetch('/api/language-exercise', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          languageId: config.id,
          exerciseId: selectedExercise.id,
          answer: currentAnswer
        })
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || 'Unable to check this exercise right now.');
      }

      setExerciseResults((current) => ({
        ...current,
        [selectedExercise.id]: payload.result
      }));
    } catch (error) {
      setExerciseErrors((current) => ({
        ...current,
        [selectedExercise.id]: error instanceof Error ? error.message : 'Unable to check this exercise right now.'
      }));
    } finally {
      setExerciseLoadingById((current) => ({
        ...current,
        [selectedExercise.id]: false
      }));
    }
  }

  function resetExercise() {
    if (!selectedExercise) return;

    setExerciseHtmlById((current) => ({
      ...current,
      [selectedExercise.id]: getExerciseDefaultHtml(config, selectedExercise)
    }));
    setExerciseCssById((current) => ({
      ...current,
      [selectedExercise.id]: getExerciseDefaultCss(config, selectedExercise)
    }));
    setExerciseResults((current) => ({
      ...current,
      [selectedExercise.id]: null
    }));
    setExerciseErrors((current) => ({
      ...current,
      [selectedExercise.id]: ''
    }));
  }

  function resetPlayground() {
    setPlaygroundHtml(config.playground.starterHtml || '');
    setPlaygroundCss(config.playground.starterCss || '');
  }

  return (
    <div className="page app-page">
      <section className="hero app-topbar">
        <h1>Tech Knowledge Coach</h1>
        <p>{config.heroSummary}</p>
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
              id={`${config.id}-theme-mode`}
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
              <h2>{config.label}</h2>
              <p className="muted">{config.sidebarSummary}</p>
            </div>
            <span className="pill">3 views</span>
          </div>

          <div className="language-sidebar-scroll">
            <div className="group-summary">
              <strong>Choose a view</strong>
              <div>{config.summary}</div>
            </div>

            <div className="language-jump-list" role="list" aria-label={`${config.label} views`}>
              {[
                { id: 'read-docs', label: 'Read docs', meta: config.docsMeta },
                { id: 'exercises', label: 'Exercises', meta: config.exercisesMeta },
                { id: 'playground', label: 'Playground', meta: config.playground.meta }
              ].map((view) => (
                <button
                  key={view.id}
                  type="button"
                  className={selectedViewId === view.id ? 'topic-list-item active' : 'topic-list-item'}
                  onClick={() => setSelectedViewId(view.id)}
                >
                  <span className="topic-list-title">{view.label}</span>
                  <span className="topic-list-meta">{view.meta}</span>
                </button>
              ))}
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

              <p className="muted">{config.docsIntro}</p>

              <div className="question">
                <div className="question-meta">
                  <strong>What to notice</strong>
                </div>
                <ul className="language-points">
                  {config.syntaxPoints.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>

              <div className="language-doc-card">
                <strong>{config.docsLabel}</strong>
                <p>{config.docsCardText}</p>
                <a
                  href={config.docsUrl}
                  className="overview-button secondary"
                  target="_blank"
                  rel="noreferrer"
                >
                  Read the docs
                </a>
              </div>
            </section>
          )}

          {selectedViewId === 'exercises' && selectedExercise && (
            <section className="language-section">
              <div className="section-heading">
                <h2>Exercises</h2>
                <span className="pill subtle">Checked practice</span>
              </div>

              <div className="question">
                <div className="question-meta">
                  <strong>Pick an exercise</strong>
                </div>
                <div>{config.exerciseChooserText}</div>
                <div className="language-jump-list" role="list" aria-label={`${config.label} exercises`}>
                  {config.exercises.map((exercise) => (
                    <button
                      key={exercise.id}
                      type="button"
                      className={selectedExerciseId === exercise.id ? 'topic-list-item active' : 'topic-list-item'}
                      onClick={() => setSelectedExerciseId(exercise.id)}
                    >
                      <span className="topic-list-title">{exercise.label}</span>
                      <span className="topic-list-meta">{exercise.meta}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="question">
                <div className="question-meta">
                  <strong>{selectedExercise.prompt}</strong>
                </div>
                <div>{selectedExercise.supportingText}</div>
              </div>

              <div className="question">
                <div className="question-meta">
                  <strong>Things to try</strong>
                </div>
                <ul className="language-points">
                  {selectedExercise.hintItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              {selectedExercise.previewHtml && (
                <div className="preview-readonly-block" data-testid="language-exercise-scaffold">
                  <strong>Reference HTML</strong>
                  <pre className="language-code-block">
                    <code>{selectedExercise.previewHtml}</code>
                  </pre>
                </div>
              )}

              <div className="preview-workbench">
                <div className="preview-editor-panel">
                  <div className="language-editor-toolbar">
                    <div className="preview-editor-tabs" role="tablist" aria-label={`${config.label} exercise editors`}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeExerciseTab === 'html'}
                        className={activeExerciseTab === 'html' ? 'preview-editor-tab active' : 'preview-editor-tab'}
                        onClick={() => setActiveExerciseTab('html')}
                      >
                        HTML
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeExerciseTab === 'css'}
                        className={activeExerciseTab === 'css' ? 'preview-editor-tab active' : 'preview-editor-tab'}
                        onClick={() => setActiveExerciseTab('css')}
                      >
                        CSS
                      </button>
                    </div>
                  </div>
                  <p className="muted preview-editor-helper">Preview updates automatically after a short pause.</p>
                  <textarea
                    className="preview-code-textarea"
                    aria-label={`${config.label} ${activeExerciseTab.toUpperCase()} exercise editor`}
                    data-testid="language-preview-exercise-editor"
                    value={selectedExerciseAnswer}
                    onChange={(event) => {
                      if (activeExerciseTab === 'css') {
                        setExerciseCssById((current) => ({
                          ...current,
                          [selectedExercise.id]: event.target.value
                        }));
                        return;
                      }

                      setExerciseHtmlById((current) => ({
                        ...current,
                        [selectedExercise.id]: event.target.value
                      }));
                    }}
                  />
                </div>

                <div className="preview-frame-panel">
                  <div className="language-editor-toolbar">
                    <span className="pill subtle">Preview</span>
                    <span className="muted">Scripts are removed and blocked.</span>
                  </div>
                  <iframe
                    title={`${config.label} exercise preview`}
                    className="preview-frame"
                    data-testid="language-exercise-preview"
                    sandbox=""
                    srcDoc={exercisePreviewDocument}
                  />
                </div>
              </div>

              <div className="actions">
                <button type="button" className="secondary" onClick={resetExercise}>
                  Reset code
                </button>
                <button
                  type="button"
                  className="primary"
                  onClick={submitExercise}
                  disabled={
                    selectedExerciseLoading ||
                    !getExerciseSubmitAnswer(config, selectedExercise.id, exerciseHtmlById, exerciseCssById).trim()
                  }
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
                <span className="pill subtle">Live preview</span>
              </div>

              <div className="question">
                <div className="question-meta">
                  <strong>{config.playground.heading}</strong>
                </div>
                <div>{config.playground.description}</div>
              </div>

              <div className="preview-workbench">
                <div className="preview-editor-panel">
                  <div className="language-editor-toolbar">
                    <div className="preview-editor-tabs" role="tablist" aria-label={`${config.label} playground editors`}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activePlaygroundTab === 'html'}
                        className={activePlaygroundTab === 'html' ? 'preview-editor-tab active' : 'preview-editor-tab'}
                        onClick={() => setActivePlaygroundTab('html')}
                      >
                        HTML
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activePlaygroundTab === 'css'}
                        className={activePlaygroundTab === 'css' ? 'preview-editor-tab active' : 'preview-editor-tab'}
                        onClick={() => setActivePlaygroundTab('css')}
                      >
                        CSS
                      </button>
                    </div>
                  </div>
                  <p className="muted preview-editor-helper">
                    {activePlaygroundTab === 'css'
                      ? (config.playground.cssHelper || 'Write CSS here to style the preview.')
                      : config.playground.htmlHelper}
                  </p>
                  <textarea
                    className="preview-code-textarea"
                    aria-label={`${config.label} playground ${activePlaygroundTab.toUpperCase()} editor`}
                    data-testid={
                      activePlaygroundTab === 'css'
                        ? 'language-playground-css-editor'
                        : 'language-playground-html-editor'
                    }
                    value={activePlaygroundTab === 'css' ? playgroundCss : playgroundHtml}
                    onChange={(event) => {
                      if (activePlaygroundTab === 'css') {
                        setPlaygroundCss(event.target.value);
                        return;
                      }

                      setPlaygroundHtml(event.target.value);
                    }}
                  />
                </div>

                <div className="preview-frame-panel">
                  <div className="language-editor-toolbar">
                    <span className="pill subtle">Preview</span>
                    <span className="muted">Live after a short typing pause.</span>
                  </div>
                  <iframe
                    title={`${config.label} playground preview`}
                    className="preview-frame"
                    data-testid="language-playground-preview"
                    sandbox=""
                    srcDoc={playgroundPreviewDocument}
                  />
                </div>
              </div>

              <div className="actions">
                <button type="button" className="secondary" onClick={resetPlayground}>
                  Reset playground
                </button>
              </div>
            </section>
          )}
        </section>
      </div>
    </div>
  );
}

window.TechKnowledgeCoachPreviewLanguagePage = {
  render(config) {
    ReactDOM.createRoot(document.getElementById('root')).render(<PreviewLanguagePage config={config} />);
  }
};
