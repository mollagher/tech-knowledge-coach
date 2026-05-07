const { useEffect, useMemo, useRef, useState } = React;

const ALL_GROUP_ID = 'all';
const LANGUAGE_FRAMEWORKS_GROUP_ID = 'languages-frameworks';
const LANGUAGE_GROUP_IDS = [
  'csharp-dotnet',
  'javascript-typescript',
  'python',
  'java',
  'go'
];
const STUDY_SET_STORAGE_KEY = 'tech-knowledge-coach:selected-group';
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
const AI_FALLBACK_MESSAGE = 'AI Feedback not available at this time';

function buildGroupQuery(groupId) {
  return groupId && groupId !== ALL_GROUP_ID ? `?group=${encodeURIComponent(groupId)}` : '';
}

function getStoredGroupId() {
  try {
    return window.localStorage.getItem(STUDY_SET_STORAGE_KEY) || ALL_GROUP_ID;
  } catch {
    return ALL_GROUP_ID;
  }
}

function persistGroupId(groupId) {
  try {
    window.localStorage.setItem(STUDY_SET_STORAGE_KEY, groupId || ALL_GROUP_ID);
  } catch {
    // Ignore storage issues so the app still works normally.
  }
}

function isLanguageFrameworkGroup(groupId) {
  return LANGUAGE_GROUP_IDS.includes(groupId);
}

function deriveSelectionState(groupId) {
  if (isLanguageFrameworkGroup(groupId)) {
    return {
      selectedStudySetId: LANGUAGE_FRAMEWORKS_GROUP_ID,
      selectedLanguageGroupId: groupId
    };
  }

  return {
    selectedStudySetId: groupId || ALL_GROUP_ID,
    selectedLanguageGroupId: LANGUAGE_GROUP_IDS[0]
  };
}

function resetStudyState({ stopDictation, setAnswer, setResult, setLesson, setError }) {
  stopDictation();
  setAnswer('');
  setResult(null);
  setLesson(null);
  setError('');
}

function App() {
  const initialSelection = deriveSelectionState(getStoredGroupId());
  const [themeMode, setThemeMode] = useState(() => THEME_PREFERENCES.getStoredThemeMode(window));
  const [cards, setCards] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedStudySetId, setSelectedStudySetId] = useState(initialSelection.selectedStudySetId);
  const [selectedLanguageGroupId, setSelectedLanguageGroupId] = useState(
    initialSelection.selectedLanguageGroupId
  );
  const [current, setCurrent] = useState(null);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState(null);
  const [lesson, setLesson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [teaching, setTeaching] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [error, setError] = useState('');
  const recognitionRef = useRef(null);

  const dictationSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const activeGroupId =
    selectedStudySetId === LANGUAGE_FRAMEWORKS_GROUP_ID
      ? selectedLanguageGroupId
      : selectedStudySetId;

  function stopDictation() {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
  }

  function toggleDictation() {
    if (isDictating) {
      stopDictation();
      return;
    }

    if (!dictationSupported) {
      setError('Dictation is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    setError('');
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    const baseText = answer.trim();
    let finalTranscript = '';

    recognition.lang = 'en-GB';
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcriptResult = event.results[i];
        if (transcriptResult.isFinal) {
          finalTranscript += `${transcriptResult[0].transcript.trim()} `;
        }
      }

      const combined = [baseText, finalTranscript.trim()].filter(Boolean).join(' ');
      setAnswer(combined);
    };

    recognition.onerror = (event) => {
      if (event.error !== 'aborted') {
        setError(`Dictation error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsDictating(false);
    };

    recognitionRef.current = recognition;
    setIsDictating(true);
    recognition.start();
  }

  async function loadGroupData(groupId) {
    setLoading(true);
    setError('');

    try {
      const query = buildGroupQuery(groupId);
      const [cardsResp, nextResp] = await Promise.all([
        fetch(`/api/cards${query}`),
        fetch(`/api/next-question${query}`)
      ]);

      const cardsData = await cardsResp.json();
      const nextData = await nextResp.json().catch(() => ({}));

      if (!cardsResp.ok) {
        throw new Error(cardsData.error || 'Failed to load cards');
      }

      setCards(cardsData.cards);
      setGroups(cardsData.groups || []);

      if (nextResp.ok) {
        setCurrent(nextData.card);
      } else if (nextResp.status === 404) {
        setCurrent(null);
      } else {
        throw new Error(nextData.error || 'Failed to load question');
      }
    } catch (err) {
      setCurrent(null);
      setCards([]);
      setError(err.message || 'Unexpected error loading app');
    } finally {
      setLoading(false);
    }
  }

  async function nextQuestion() {
    resetStudyState({ stopDictation, setAnswer, setResult, setLesson, setError });

    try {
      const resp = await fetch(`/api/next-question${buildGroupQuery(activeGroupId)}`);
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not fetch next question');
      setCurrent(data.card);
    } catch (err) {
      setCurrent(null);
      setError(err.message || 'Unexpected error');
    }
  }

  async function submitAnswer() {
    if (!current || !answer.trim()) return;

    setSubmitting(true);
    setError('');

    try {
      const resp = await fetch('/api/submit-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cardId: current.id,
          answer,
          groupId: activeGroupId
        })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to submit answer');

      setResult(data.result);
      setLesson(null);
      const updatedCards = data.cards || [];
      setCards(updatedCards);
      setGroups(data.groups || []);
      setCurrent((previous) => {
        if (!previous) return previous;
        return updatedCards.find((card) => card.id === previous.id) ?? previous;
      });
    } catch (err) {
      setError(err.message || 'Unexpected error while submitting');
    } finally {
      setSubmitting(false);
    }
  }

  async function teachMe() {
    if (!current) return;
    setTeaching(true);
    setError('');
    try {
      const resp = await fetch('/api/teach-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: current.id })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not load lesson');
      setLesson(data.lesson);
    } catch (err) {
      setError(err.message || 'Unexpected error while teaching');
    } finally {
      setTeaching(false);
    }
  }

  useEffect(() => {
    loadGroupData(activeGroupId);
    return () => stopDictation();
  }, [activeGroupId]);

  useEffect(() => {
    persistGroupId(activeGroupId);
  }, [activeGroupId]);

  useEffect(() => {
    function syncSelectedGroup(event) {
      if (event.key !== STUDY_SET_STORAGE_KEY) return;
      const nextSelection = deriveSelectionState(event.newValue || ALL_GROUP_ID);
      setSelectedStudySetId(nextSelection.selectedStudySetId);
      setSelectedLanguageGroupId(nextSelection.selectedLanguageGroupId);
    }

    window.addEventListener('storage', syncSelectedGroup);
    return () => window.removeEventListener('storage', syncSelectedGroup);
  }, []);

  useEffect(() => {
    function syncThemeSelection() {
      setThemeMode(THEME_PREFERENCES.getStoredThemeMode(window));
    }

    window.addEventListener(THEME_PREFERENCES.THEME_CHANGE_EVENT, syncThemeSelection);
    return () => window.removeEventListener(THEME_PREFERENCES.THEME_CHANGE_EVENT, syncThemeSelection);
  }, []);

  function selectCard(card) {
    resetStudyState({ stopDictation, setAnswer, setResult, setLesson, setError });
    setCurrent(card);
  }

  const groupOptions = useMemo(() => {
    const totalCount = groups.reduce((sum, group) => sum + group.count, 0);
    const languageGroups = groups.filter((group) => isLanguageFrameworkGroup(group.id));
    const nonLanguageGroups = groups.filter((group) => !isLanguageFrameworkGroup(group.id));
    const languageCount = languageGroups.reduce((sum, group) => sum + group.count, 0);

    return [
      {
        id: ALL_GROUP_ID,
        label: 'All Study Sets',
        description: 'Mix every topic together.',
        count: totalCount
      },
      {
        id: LANGUAGE_FRAMEWORKS_GROUP_ID,
        label: 'Languages & Frameworks',
        description: 'Choose a language ecosystem, then browse its framework and runtime terms.',
        count: languageCount
      },
      ...nonLanguageGroups
    ];
  }, [groups]);

  const languageGroupOptions = useMemo(
    () => groups.filter((group) => isLanguageFrameworkGroup(group.id)),
    [groups]
  );

  const selectedStudySet = useMemo(
    () =>
      groupOptions.find((group) => group.id === selectedStudySetId) ?? groupOptions[0] ?? null,
    [groupOptions, selectedStudySetId]
  );

  const selectedLanguageGroup = useMemo(
    () =>
      languageGroupOptions.find((group) => group.id === selectedLanguageGroupId) ??
      languageGroupOptions[0] ??
      null,
    [languageGroupOptions, selectedLanguageGroupId]
  );

  const selectedContentGroup = useMemo(
    () => groups.find((group) => group.id === activeGroupId) ?? selectedStudySet ?? null,
    [activeGroupId, groups, selectedStudySet]
  );

  return (
    <div className="page app-page">
      <section className="hero app-topbar">
        <h1>Tech Knowledge Coach</h1>
        <p>Tech flashcards with qualitative AI coaching and focused study sets.</p>
        <div className="app-topbar-actions">
          <nav className="top-nav hero-nav">
            <a href="/" className="nav-link">Overview</a>
            <a href="/flashcards.html" className="nav-link active">Flashcards</a>
            <a href="/teach.html" className="nav-link">Teach Me</a>
            <a href="/languages/index.html" className="nav-link">Languages</a>
            <a href="/confidence.html" className="nav-link">Off Screen</a>
          </nav>
          <div className="theme-picker">
            <CustomSelect
              id="flashcards-theme-mode"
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

      <div className="flashcard-layout">
        <aside className="panel selection-sidebar">
          <div className="section-heading sidebar-heading">
            <div>
              <h2>Question Picker</h2>
              <p className="muted">Choose a study set, browse the topics, or jump to a random card.</p>
            </div>
            <span className="pill">{cards.length} topics</span>
          </div>

          <div className="group-picker">
            <CustomSelect
              id="flashcard-group-select"
              label="Study set"
              value={selectedStudySetId}
              options={groupOptions.map((group) => ({
                value: group.id,
                label: `${group.label} (${group.count})`
              }))}
              onChange={(nextStudySetId) => {
                resetStudyState({ stopDictation, setAnswer, setResult, setLesson, setError });
                setSelectedStudySetId(nextStudySetId);
              }}
              disabled={loading || submitting || teaching}
              fullWidth
            />
          </div>

          {selectedStudySetId === LANGUAGE_FRAMEWORKS_GROUP_ID && languageGroupOptions.length > 0 && (
            <div className="group-picker sub-picker">
              <CustomSelect
                id="flashcard-language-select"
                label="Language / framework"
                value={selectedLanguageGroupId}
                options={languageGroupOptions.map((group) => ({
                  value: group.id,
                  label: `${group.label} (${group.count})`
                }))}
                onChange={(nextLanguageGroupId) => {
                  resetStudyState({ stopDictation, setAnswer, setResult, setLesson, setError });
                  setSelectedLanguageGroupId(nextLanguageGroupId);
                }}
                disabled={loading || submitting || teaching}
                fullWidth
              />
            </div>
          )}

          {selectedStudySet && (
            <div className="group-summary">
              <strong>{selectedStudySet.label}</strong>
              <div>{selectedStudySet.description}</div>
              {selectedStudySetId === LANGUAGE_FRAMEWORKS_GROUP_ID && selectedLanguageGroup && (
                <div className="sub-group-summary">
                  <strong>{selectedLanguageGroup.label}</strong>
                  <div>{selectedLanguageGroup.description}</div>
                </div>
              )}
            </div>
          )}

          <button
            className="secondary sidebar-random"
            onClick={nextQuestion}
            disabled={loading || submitting || teaching || isDictating || cards.length === 0}
          >
            Pick Random Question
          </button>

          <div className="topic-list-wrap">
            <div className="sidebar-subheading">
              <strong>Topics</strong>
              <span className="pill subtle">Click to load</span>
            </div>

            {loading && <p className="muted">Loading your topics...</p>}

            {!loading && cards.length > 0 && (
              <div className="topic-list" role="list">
                {cards.map((card) => {
                  const isActive = current?.id === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      className={isActive ? 'topic-list-item active' : 'topic-list-item'}
                      onClick={() => selectCard(card)}
                      disabled={submitting || teaching || isDictating}
                    >
                      <span className="topic-list-title">{card.term}</span>
                      {card.attempts > 0 && (
                        <span className="topic-list-meta">
                          {card.attempts} attempt{card.attempts === 1 ? '' : 's'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {!loading && cards.length === 0 && (
              <div className="empty-state">
                <strong>No cards found in this study set.</strong>
                <div>Pick a different group or add a custom term from the Teach Me page.</div>
              </div>
            )}
          </div>
        </aside>

        <section className="panel flashcard-panel">
          <div className="section-heading">
            <h2>Flashcard Challenge</h2>
            <span className="pill subtle">{selectedContentGroup?.label || 'Study Set'}</span>
          </div>

          {loading && <p>Loading your next question...</p>}

          {!loading && current && (
            <>
              <div className="question">
                <div className="question-meta">
                  <strong>{current.term}</strong>
                  <span className="pill subtle">
                    {current.attempts > 0
                      ? `${current.attempts} prior attempt${current.attempts === 1 ? '' : 's'}`
                      : 'Fresh card'}
                  </span>
                </div>
                <div>{current.prompt}</div>
              </div>

              <textarea
                placeholder="Type your explanation here..."
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
              />
              <p className="muted">
                {dictationSupported
                  ? 'Tip: use Dictate to speak your answer into the text box.'
                  : 'Dictation unavailable in this browser. Typing still works normally.'}
              </p>

              <div className="actions">
                <button
                  className="primary"
                  onClick={submitAnswer}
                  disabled={submitting || teaching || isDictating || !answer.trim()}
                >
                  {submitting ? 'Reviewing...' : 'Get Qualitative Feedback'}
                </button>
                <button
                  className={isDictating ? 'secondary recording' : 'secondary'}
                  onClick={toggleDictation}
                  disabled={submitting || teaching || !dictationSupported}
                >
                  {isDictating ? 'Stop Dictation' : 'Dictate Answer'}
                </button>
                <button
                  className="secondary"
                  onClick={teachMe}
                  disabled={submitting || teaching || isDictating}
                >
                  {teaching ? 'Teaching...' : 'Teach Me This'}
                </button>
              </div>
            </>
          )}

          {!loading && !current && (
            <div className="empty-state">
              <strong>No active question selected.</strong>
              <div>Choose a topic from the side panel to start studying.</div>
            </div>
          )}

          {error && <p className="muted error-text">{error}</p>}

          {result && (
            <div className="feedback">
              {result.feedbackMode === 'fallback-teach' ? (
                <>
                  <p><strong>{result.fallbackMessage || AI_FALLBACK_MESSAGE}</strong></p>
                  <p>{result.lesson}</p>
                  <p><strong>Simple tech explanation</strong></p>
                  <p>{result.simpleTechExplanation}</p>
                  <p><strong>Everyday metaphor</strong></p>
                  <p>{result.metaphor}</p>
                </>
              ) : (
                <>
                  <p><strong>Qualitative feedback</strong></p>
                  <p>{result.qualitativeFeedback}</p>

                  {result.strengths?.length > 0 && (
                    <>
                      <strong>What you did well</strong>
                      <ul>
                        {result.strengths.map((item, idx) => <li key={`s-${idx}`}>{item}</li>)}
                      </ul>
                    </>
                  )}

                  {result.nextSteps?.length > 0 && (
                    <>
                      <strong>Next steps</strong>
                      <ul>
                        {result.nextSteps.map((item, idx) => <li key={`i-${idx}`}>{item}</li>)}
                      </ul>
                    </>
                  )}

                  <p><strong>Simple tech explanation</strong></p>
                  <p>{result.simpleTechExplanation}</p>
                  <p><strong>Everyday metaphor</strong></p>
                  <p>{result.metaphor}</p>
                </>
              )}
            </div>
          )}

          {lesson && (
            <div className="feedback">
              <p><strong>Teaching mode</strong></p>
              {lesson.fromCache && <p className="muted">Using stored lesson for offline-friendly learning.</p>}
              <p>{lesson.lesson}</p>
              <p><strong>Simple tech explanation</strong></p>
              <p>{lesson.simpleTechExplanation}</p>
              <p><strong>Everyday metaphor</strong></p>
              <p>{lesson.metaphor}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
