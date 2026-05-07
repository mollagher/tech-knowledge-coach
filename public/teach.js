const { useEffect, useMemo, useState } = React;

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

function resetTeachSelection({ setLesson, setError, setNotice }) {
  setLesson(null);
  setError('');
  setNotice('');
}

function TeachPage() {
  const initialSelection = deriveSelectionState(getStoredGroupId());
  const [themeMode, setThemeMode] = useState(() => THEME_PREFERENCES.getStoredThemeMode(window));
  const [cards, setCards] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedStudySetId, setSelectedStudySetId] = useState(initialSelection.selectedStudySetId);
  const [selectedLanguageGroupId, setSelectedLanguageGroupId] = useState(
    initialSelection.selectedLanguageGroupId
  );
  const [selectedId, setSelectedId] = useState('');
  const [lesson, setLesson] = useState(null);
  const [newTerm, setNewTerm] = useState('');
  const [loadingCards, setLoadingCards] = useState(true);
  const [teaching, setTeaching] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const activeGroupId =
    selectedStudySetId === LANGUAGE_FRAMEWORKS_GROUP_ID
      ? selectedLanguageGroupId
      : selectedStudySetId;

  useEffect(() => {
    async function loadCards() {
      setLoadingCards(true);
      setError('');

      try {
        const resp = await fetch(`/api/cards${buildGroupQuery(activeGroupId)}`);
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to load terms');

        const sorted = [...data.cards].sort((a, b) => a.term.localeCompare(b.term));
        setCards(sorted);
        setGroups(data.groups || []);
        setSelectedId((currentId) => {
          if (sorted.some((card) => String(card.id) === currentId)) {
            return currentId;
          }
          return sorted[0] ? String(sorted[0].id) : '';
        });
      } catch (err) {
        setCards([]);
        setSelectedId('');
        setError(err.message || 'Unexpected error loading terms');
      } finally {
        setLoadingCards(false);
      }
    }

    setLesson(null);
    setNotice('');
    loadCards();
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

  function selectCard(cardId) {
    resetTeachSelection({ setLesson, setError, setNotice });
    setSelectedId(String(cardId));
  }

  async function teachSelected() {
    if (!selectedId) return;
    setTeaching(true);
    setError('');
    try {
      const resp = await fetch('/api/teach-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: Number(selectedId) })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to teach term');
      setLesson(data.lesson);
      setNotice('');
    } catch (err) {
      setError(err.message || 'Unexpected error in teach mode');
    } finally {
      setTeaching(false);
    }
  }

  async function addTerm() {
    const term = newTerm.trim();
    if (!term) return;

    setAdding(true);
    setError('');
    setNotice('');

    try {
      const targetGroupId = activeGroupId === ALL_GROUP_ID ? 'custom' : activeGroupId;
      const resp = await fetch('/api/add-term', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ term, groupId: targetGroupId })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to add term');

      setGroups(data.groups || groups);

      if (activeGroupId === ALL_GROUP_ID || data.card.groupId === activeGroupId) {
        setCards((prev) => {
          const exists = prev.some((card) => card.id === data.card.id);
          const next = exists
            ? prev.map((card) => (card.id === data.card.id ? { ...card, ...data.card } : card))
            : [...prev, { ...data.card, attempts: 0 }];
          return next.sort((a, b) => a.term.localeCompare(b.term));
        });
        setSelectedId(String(data.card.id));
      }

      setLesson(data.lesson);
      setNewTerm('');

      const savedGroupLabel =
        groups.find((group) => group.id === data.card.groupId)?.label ||
        (data.card.groupId === 'custom' ? 'Custom Terms' : data.card.groupId);

      setNotice(
        data.created
          ? `Added "${data.card.term}" to ${savedGroupLabel} and generated a lesson.`
          : `Loaded existing term "${data.card.term}".`
      );
    } catch (err) {
      setError(err.message || 'Unexpected error while adding term');
    } finally {
      setAdding(false);
    }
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
        description: 'See every term together.',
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

  const selectedCard = useMemo(
    () => cards.find((card) => String(card.id) === selectedId) ?? null,
    [cards, selectedId]
  );

  return (
    <div className="page app-page">
      <section className="hero app-topbar">
        <h1>Tech Knowledge Coach</h1>
        <p>Teach Me mode: pick a topic, then get a clear lesson with a simple explanation and an everyday metaphor.</p>
        <div className="app-topbar-actions">
          <nav className="top-nav hero-nav">
            <a href="/" className="nav-link">Overview</a>
            <a href="/flashcards.html" className="nav-link">Flashcards</a>
            <a href="/teach.html" className="nav-link active">Teach Me</a>
            <a href="/languages/index.html" className="nav-link">Languages</a>
            <a href="/confidence.html" className="nav-link">Off Screen</a>
          </nav>
          <div className="theme-picker">
            <CustomSelect
              id="teach-theme-mode"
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
              <h2>Term Picker</h2>
              <p className="muted">Choose a study set, then click any topic to load it into Teach Me mode.</p>
            </div>
            <span className="pill">{cards.length} topics</span>
          </div>

          <div className="group-picker">
            <CustomSelect
              id="teach-group-select"
              label="Study set"
              value={selectedStudySetId}
              options={groupOptions.map((group) => ({
                value: group.id,
                label: `${group.label} (${group.count})`
              }))}
              onChange={(nextStudySetId) => {
                resetTeachSelection({ setLesson, setError, setNotice });
                setSelectedStudySetId(nextStudySetId);
              }}
              disabled={loadingCards || teaching || adding}
              fullWidth
            />
          </div>

          {selectedStudySetId === LANGUAGE_FRAMEWORKS_GROUP_ID && languageGroupOptions.length > 0 && (
            <div className="group-picker sub-picker">
              <CustomSelect
                id="teach-language-select"
                label="Language / framework"
                value={selectedLanguageGroupId}
                options={languageGroupOptions.map((group) => ({
                  value: group.id,
                  label: `${group.label} (${group.count})`
                }))}
                onChange={(nextLanguageGroupId) => {
                  resetTeachSelection({ setLesson, setError, setNotice });
                  setSelectedLanguageGroupId(nextLanguageGroupId);
                }}
                disabled={loadingCards || teaching || adding}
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

          <div className="topic-list-wrap">
            <div className="sidebar-subheading">
              <strong>Topics</strong>
              <span className="pill subtle">Click to load</span>
            </div>

            {loadingCards && <p className="muted">Loading terms...</p>}

            {!loadingCards && cards.length > 0 && (
              <div className="topic-list" role="list">
                {cards.map((card) => {
                  const isActive = String(card.id) === selectedId;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      className={isActive ? 'topic-list-item active' : 'topic-list-item'}
                      onClick={() => selectCard(card.id)}
                      disabled={teaching || adding}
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

            {!loadingCards && cards.length === 0 && (
              <div className="empty-state">
                <strong>No terms in this study set yet.</strong>
                <div>Add one below and it will be saved into the selected group.</div>
              </div>
            )}
          </div>
        </aside>

        <section className="panel">
          <div className="section-heading">
            <h2>Teach This Topic</h2>
            <span className="pill subtle">{selectedContentGroup?.label || 'Study Set'}</span>
          </div>

          {selectedCard && (
            <div className="question">
              <div className="question-meta">
                <strong>{selectedCard.term}</strong>
                <span className="pill subtle">
                  {selectedCard.attempts > 0
                    ? `${selectedCard.attempts} flashcard attempt${selectedCard.attempts === 1 ? '' : 's'}`
                    : 'Fresh topic'}
                </span>
              </div>
              <div>{selectedCard.prompt}</div>
            </div>
          )}

          {!loadingCards && !selectedCard && (
            <div className="empty-state">
              <strong>No active topic selected.</strong>
              <div>Choose a topic from the side panel to load its lesson.</div>
            </div>
          )}

          <div className="teach-action-row">
            <button className="primary" onClick={teachSelected} disabled={teaching || !selectedId || adding}>
              {teaching ? 'Teaching...' : 'Teach Me This'}
            </button>
          </div>

          {error && <p className="muted error-text">{error}</p>}
          {notice && <p className="muted success-text">{notice}</p>}

          {lesson && (
            <div className="feedback">
              {lesson.fromCache && <p className="muted">Using stored lesson for offline-friendly learning.</p>}
              <p><strong>Teaching summary</strong></p>
              <p>{lesson.lesson}</p>
              <p><strong>Simple tech explanation</strong></p>
              <p>{lesson.simpleTechExplanation}</p>
              <p><strong>Everyday metaphor</strong></p>
              <p>{lesson.metaphor}</p>
            </div>
          )}

          <div className="add-term">
            <h3>Add a term</h3>
            <p className="muted">
              New terms are saved into the selected study set. If you are viewing All Study Sets, they go into Custom Terms.
            </p>
            <div className="teach-controls">
              <input
                type="text"
                placeholder="e.g. CSRF, indexing, message broker"
                value={newTerm}
                onChange={(event) => setNewTerm(event.target.value)}
                maxLength={80}
              />
              <button className="primary" onClick={addTerm} disabled={adding || teaching || !newTerm.trim()}>
                {adding ? 'Adding...' : 'Add Term'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<TeachPage />);
