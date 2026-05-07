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

const CONFIDENCE_PILLARS = [
  {
    title: 'You are allowed to be learning',
    text:
      'Starting out in tech does not require knowing everything. It requires staying curious long enough to keep building understanding.'
  },
  {
    title: 'Questions are part of the work',
    text:
      'Asking for clarification is not falling behind. It is how people ship better code, make safer decisions, and learn faster.'
  },
  {
    title: 'Small wins count',
    text:
      'A fixed bug, a concept that finally clicks, or a cleaner explanation than yesterday all count as real momentum.'
  }
];

const STARTING_OUT_TIPS = [
  'Keep a note of concepts that finally made sense to you so you can revisit your progress on tougher days.',
  'When something feels overwhelming, shrink the problem to the next understandable step instead of the whole roadmap.',
  'Just doing it matters. Trying something new, even before you feel fully ready, is already something to be proud of.',
  'Everyone makes mistakes. Getting something wrong sometimes is normal, and there is often a lot to learn from it.',
  'Treat feedback as support for the next draft of your skills, not proof that you do not belong.'
];

const BOOK_RECOMMENDATIONS = [
  {
    id: 'start-with-why',
    coverSrc: 'https://books.google.com/books/content?id=fkOKDQAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api',
    title: 'Start with Why',
    note: 'A useful pick when you want to reconnect your motivation with the kind of work and impact you want to grow into.'
  },
  {
    id: 'radical-candor',
    coverSrc: 'https://books.google.com/books/content?id=IkLjDAAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api',
    title: 'Radical Candor',
    note: 'Helpful for building confidence in honest conversations, asking better questions, and learning how healthy feedback should feel.'
  },
  {
    id: 'hello-world',
    coverSrc: 'https://books.google.com/books/content?id=TGiOuQEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api',
    title: 'Hello World: How to Be Human in the Age of the Machine',
    note: 'A strong starting point for understanding the human side of technology and the bigger context around the systems we build.'
  },
  {
    id: 'the-secret',
    coverSrc: 'https://books.google.com/books/content?id=2sN5kscWNgEC&printsec=frontcover&img=1&zoom=1&source=gbs_api',
    title: 'The Secret',
    note: 'A mindset-focused read for people who want something more motivational alongside the practical side of starting in tech.'
  }
];

const COMMUNITY_RECOMMENDATIONS = [
  {
    id: 'meetups',
    title: 'Meet-ups and tech events',
    note: 'Low-pressure spaces to hear how other people learned, ask questions, and remember that everyone is still figuring things out.'
  },
  {
    id: 'mentoring',
    title: 'Mentoring circles',
    note: 'A good option when you want encouragement, honest perspective, and a reminder that your progress does not need to happen alone.'
  },
  {
    id: 'study-groups',
    title: 'Study groups and accountability buddies',
    note: 'Useful when consistency feels harder than capability. A regular check-in can make learning feel steadier and less isolating.'
  }
];

function ConfidencePage() {
  const [themeMode, setThemeMode] = useState(() => THEME_PREFERENCES.getStoredThemeMode(window));
  const [activeReminderIndex, setActiveReminderIndex] = useState(0);
  const reminderTrackRef = useRef(null);

  useEffect(() => {
    function syncThemeSelection() {
      setThemeMode(THEME_PREFERENCES.getStoredThemeMode(window));
    }

    window.addEventListener(THEME_PREFERENCES.THEME_CHANGE_EVENT, syncThemeSelection);
    return () => window.removeEventListener(THEME_PREFERENCES.THEME_CHANGE_EVENT, syncThemeSelection);
  }, []);

  function scrollToReminder(index) {
    const track = reminderTrackRef.current;
    if (!track) {
      return;
    }

    const boundedIndex = Math.max(0, Math.min(index, STARTING_OUT_TIPS.length - 1));
    const nextCard = track.children[boundedIndex];
    if (!nextCard) {
      return;
    }

    nextCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
    setActiveReminderIndex(boundedIndex);
  }

  function handleReminderScroll(event) {
    const track = event.currentTarget;
    const nextIndex = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
    const boundedIndex = Math.max(0, Math.min(nextIndex, STARTING_OUT_TIPS.length - 1));
    if (boundedIndex !== activeReminderIndex) {
      setActiveReminderIndex(boundedIndex);
    }
  }

  return (
    <div className="page app-page confidence-page">
      <section className="hero app-topbar">
        <h1>Tech Knowledge Coach</h1>
        <p>Off Screen: a calmer corner for self-belief, starting-out reminders, and supportive things to return to away from the screen while you grow in tech.</p>
        <div className="app-topbar-actions">
          <nav className="top-nav hero-nav">
            <a href="/" className="nav-link">Overview</a>
            <a href="/flashcards.html" className="nav-link">Flashcards</a>
            <a href="/teach.html" className="nav-link">Teach Me</a>
            <a href="/languages/index.html" className="nav-link">Languages</a>
            <a href="/confidence.html" className="nav-link active">Off Screen</a>
          </nav>
          <div className="theme-picker">
            <CustomSelect
              id="confidence-theme-mode"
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

      <section className="panel confidence-hero-panel">
        <div className="section-heading">
          <div>
            <h2>Self Belief & Confidence</h2>
            <p className="muted">A reminder that learning tech is not about performing certainty all the time. It is about building trust in your ability to keep figuring things out.</p>
          </div>
          <span className="pill">Starting out in tech</span>
        </div>

        <div className="confidence-pillars" role="list" aria-label="Confidence reminders">
          {CONFIDENCE_PILLARS.map((pillar, index) => (
            <article key={pillar.title} className="confidence-card" role="listitem">
              <span className="overview-icon confidence-card-icon">0{index + 1}</span>
              <strong>{pillar.title}</strong>
              <p>{pillar.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="panel confidence-notes-panel">
        <div className="section-heading">
          <div>
            <h2>When confidence wobbles</h2>
            <p className="muted">Come back to practical reminders that help turn pressure into progress.</p>
          </div>
          <div className="confidence-carousel-controls" aria-label="Reminder carousel controls">
            <button
              type="button"
              className="carousel-button"
              onClick={() => scrollToReminder(activeReminderIndex - 1)}
              disabled={activeReminderIndex === 0}
              aria-label="Show previous reminder"
            >
              Prev
            </button>
            <span className="pill subtle">{activeReminderIndex + 1} / {STARTING_OUT_TIPS.length}</span>
            <button
              type="button"
              className="carousel-button"
              onClick={() => scrollToReminder(activeReminderIndex + 1)}
              disabled={activeReminderIndex === STARTING_OUT_TIPS.length - 1}
              aria-label="Show next reminder"
            >
              Next
            </button>
          </div>
        </div>

        <div
          ref={reminderTrackRef}
          className="confidence-reminder-carousel"
          role="list"
          aria-label="Confidence reminders for starting out"
          onScroll={handleReminderScroll}
        >
          {STARTING_OUT_TIPS.map((tip, index) => (
            <article
              key={tip}
              className="confidence-reminder"
              role="listitem"
              aria-label={`Reminder ${index + 1} of ${STARTING_OUT_TIPS.length}`}
            >
              <p>{tip}</p>
            </article>
          ))}
        </div>

        <div className="confidence-carousel-dots" aria-label="Choose a reminder">
          {STARTING_OUT_TIPS.map((tip, index) => (
            <button
              key={tip}
              type="button"
              className={`confidence-carousel-dot${index === activeReminderIndex ? ' active' : ''}`}
              onClick={() => scrollToReminder(index)}
              aria-label={`Show reminder ${index + 1}`}
              aria-pressed={index === activeReminderIndex}
            />
          ))}
        </div>
      </section>

      <section className="panel offscreen-panel">
        <div className="section-heading">
          <div>
            <h2>Off Screen</h2>
            <p className="muted">A small collection of confidence-building support that lives beyond the laptop, with room for the books and community spaces you want to keep close.</p>
          </div>
          <span className="pill">{BOOK_RECOMMENDATIONS.length + COMMUNITY_RECOMMENDATIONS.length} picks</span>
        </div>

        <div className="offscreen-sections">
          <section className="offscreen-section">
            <div className="section-heading offscreen-subheading">
              <div>
                <h3>Books</h3>
                <p className="muted">A starter shelf for confidence, perspective, and motivation, now with the actual covers centred into each card.</p>
              </div>
              <span className="pill subtle">{BOOK_RECOMMENDATIONS.length} books</span>
            </div>

            <div className="book-grid" role="list" aria-label="Recommended books">
              {BOOK_RECOMMENDATIONS.map((book) => (
                <article key={book.id} className="book-card" role="listitem">
                  <div className="book-cover-frame">
                    <img
                      className="book-cover-image"
                      src={book.coverSrc}
                      alt={`Cover of ${book.title}`}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className="book-copy">
                    <span className="pill subtle">Book recommendation</span>
                    <h4>{book.title}</h4>
                    <p>{book.note}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="offscreen-section">
            <div className="section-heading offscreen-subheading">
              <div>
                <h3>Community</h3>
                <p className="muted">Places, groups, and rhythms that can help tech feel more human, more shared, and less tied to doing everything alone.</p>
              </div>
              <span className="pill subtle">{COMMUNITY_RECOMMENDATIONS.length} ideas</span>
            </div>

            <div className="community-grid" role="list" aria-label="Community recommendations">
              {COMMUNITY_RECOMMENDATIONS.map((item) => (
                <article key={item.id} className="community-card" role="listitem">
                  <div className="book-copy">
                    <span className="pill subtle">Community suggestion</span>
                    <h4>{item.title}</h4>
                    <p>{item.note}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<ConfidencePage />);
