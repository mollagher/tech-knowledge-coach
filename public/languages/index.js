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

const LANGUAGE_OPTIONS = [
  {
    id: 'javascript',
    label: 'JavaScript',
    summary: 'Practice Hello World, arithmetic exercises, and looping with real execution feedback.',
    href: '/languages/javascript.html',
    badge: 'JS'
  },
  {
    id: 'html',
    label: 'HTML',
    summary: 'Build page structure with beginner exercises and a live preview playground.',
    href: '/languages/html.html',
    badge: 'HT'
  },
  {
    id: 'css',
    label: 'CSS',
    summary: 'Practice styling changes with beginner exercises and a live preview playground.',
    href: '/languages/css.html',
    badge: 'CS'
  },
  {
    id: 'python',
    label: 'Python',
    summary: 'Practice Hello World, arithmetic exercises, and looping with real execution feedback.',
    href: '/languages/python.html',
    badge: 'PY'
  },
  {
    id: 'csharp',
    label: 'C#',
    summary: 'Practice Hello World, arithmetic exercises, and looping with real execution feedback.',
    href: '/languages/csharp.html',
    badge: 'C#'
  },
  {
    id: 'java',
    label: 'Java',
    summary: 'Practice Hello World, arithmetic exercises, and looping with real execution feedback.',
    href: '/languages/java.html',
    badge: 'JV'
  },
  {
    id: 'go',
    label: 'Go',
    summary: 'Practice Hello World, arithmetic exercises, and Go-style looping with real execution feedback.',
    href: '/languages/go.html',
    badge: 'GO'
  }
];

const SORTED_LANGUAGE_OPTIONS = [...LANGUAGE_OPTIONS].sort((left, right) =>
  left.label.localeCompare(right.label, undefined, { sensitivity: 'base' })
);

function LanguagesHubPage() {
  const [themeMode, setThemeMode] = useState(() => THEME_PREFERENCES.getStoredThemeMode(window));

  useEffect(() => {
    function syncThemeSelection() {
      setThemeMode(THEME_PREFERENCES.getStoredThemeMode(window));
    }

    window.addEventListener(THEME_PREFERENCES.THEME_CHANGE_EVENT, syncThemeSelection);
    return () => window.removeEventListener(THEME_PREFERENCES.THEME_CHANGE_EVENT, syncThemeSelection);
  }, []);

  return (
    <div className="page app-page">
      <section className="hero app-topbar">
        <h1>Tech Knowledge Coach</h1>
        <p>Languages mode: choose a language, follow the docs, and run tiny syntax exercises with real execution feedback.</p>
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
              id="languages-hub-theme-mode"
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

      <section className="panel language-hub-panel">
        <div className="section-heading">
          <div>
            <h2>Choose a language</h2>
            <p className="muted">Start with a small syntax exercise and keep the standard docs close by.</p>
          </div>
          <span className="pill">{SORTED_LANGUAGE_OPTIONS.length} languages</span>
        </div>

        <div className="language-selector-grid" role="list" aria-label="Available languages">
          {SORTED_LANGUAGE_OPTIONS.map((language) => (
            <a
              key={language.id}
              href={language.href}
              className="language-option-card"
              role="listitem"
              aria-label={language.label}
            >
              <span className="overview-icon language-option-badge">{language.badge}</span>
              <strong>{language.label}</strong>
              <span>{language.summary}</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<LanguagesHubPage />);
