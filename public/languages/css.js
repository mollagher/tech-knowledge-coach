const CSS_LANGUAGE_PAGE = {
  id: 'css',
  label: 'CSS',
  summary:
    'CSS changes how a page looks. These exercises focus on clear, visible styling changes so new users can see what selectors and properties actually do.',
  heroSummary: 'Languages mode: learn CSS styling, read the official docs, and see visual changes land live in a page preview.',
  sidebarSummary: 'Move between docs, checked styling exercises, and a freeform CSS playground.',
  docsUrl: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics',
  docsLabel: 'MDN CSS Styling Basics',
  docsMeta: 'Review selectors, declarations, layout ideas, and styling foundations.',
  exercisesMeta: 'Work through five first-time CSS styling exercises with live preview.',
  docsIntro:
    'When you want the standard explanation for selectors, properties, layout, and responsive ideas, MDN is the right place to keep going.',
  docsCardText: 'Use the MDN CSS learning path when you want deeper explanations and broader examples.',
  exerciseChooserText:
    'Each exercise uses a fixed HTML scaffold so the styling change is easier to notice and easier to check.',
  syntaxPoints: [
    'CSS is made of selectors plus declaration blocks inside curly braces.',
    'A selector chooses which HTML elements get styled.',
    'Properties such as `color`, `padding`, `border`, and `display` change the look and layout of elements.',
    'Pseudo-classes like `:hover` and `:focus-visible` let styles react to interaction.',
    'The live preview updates as you type so you can see which selectors and properties matter.'
  ],
  previewMode: 'css',
  exercises: [
    {
      id: 'typography-warmup',
      label: 'Typography warm-up',
      meta: 'Style body, h1, and p.',
      prompt: 'Style the page typography by changing the `body`, `h1`, and `p` rules.',
      supportingText: 'This is a gentle first step because it makes obvious visual changes without worrying about layout yet.',
      starterCode: '',
      previewHtml:
        '<main>\n  <h1>Fresh page title</h1>\n  <p>This paragraph gives you a simple block of text to style.</p>\n  <p>Try changing color, spacing, and font choices.</p>\n</main>',
      hintItems: [
        'Add separate rules for `body`, `h1`, and `p`.',
        'Change at least one typography-related property such as `font-family`, `font-size`, `line-height`, or `color`.',
        'Watch how a small rule change affects every matching element.'
      ]
    },
    {
      id: 'link-button-polish',
      label: 'Link and button',
      meta: 'Base, hover, and focus states.',
      prompt: 'Style the links and buttons, including hover and focus states.',
      supportingText: 'This exercise shows how CSS can communicate interaction, not just appearance.',
      starterCode: '',
      previewHtml:
        '<main>\n  <h1>Call to action</h1>\n  <p><a href="#">Read the full story</a></p>\n  <button type="button">Join now</button>\n</main>',
      hintItems: [
        'Create a base `a` rule and a `button` rule.',
        'Add a `:hover` state so one of the controls changes on hover.',
        'Add a `:focus` or `:focus-visible` rule so keyboard focus is visible.'
      ]
    },
    {
      id: 'card-styling',
      label: 'Card styling',
      meta: 'Spacing, border, background.',
      prompt: 'Style the repeated `section` cards with spacing, a border, and a background.',
      supportingText: 'This helps new users notice how spacing and surfaces can make content feel grouped.',
      starterCode: '',
      previewHtml:
        '<main>\n  <section>\n    <h2>Morning plan</h2>\n    <p>Stretch, coffee, and a quick walk.</p>\n  </section>\n  <section>\n    <h2>Afternoon plan</h2>\n    <p>Write, test, and review a small feature.</p>\n  </section>\n</main>',
      hintItems: [
        'Target `section` because each repeated card uses that element.',
        'Add spacing with `padding` or `margin`.',
        'Add a `border` and a `background` or `background-color`.'
      ]
    },
    {
      id: 'flex-layout',
      label: 'Flex layout',
      meta: 'Display flex, gap, wrap.',
      prompt: 'Turn the card container into a wrapping flex layout with `display: flex`, `gap`, and wrapping.',
      supportingText: 'This is a strong first layout win because the preview shifts from stacked blocks into a row-based layout.',
      starterCode: '',
      previewHtml:
        '<main>\n  <section>\n    <h2>Card one</h2>\n    <p>A short summary lives here.</p>\n  </section>\n  <section>\n    <h2>Card two</h2>\n    <p>Another card joins the row.</p>\n  </section>\n  <section>\n    <h2>Card three</h2>\n    <p>Wrapping keeps the layout usable.</p>\n  </section>\n</main>',
      hintItems: [
        'Target the container element, which is `main` in this scaffold.',
        'Add `display: flex` and `gap` to the container.',
        'Use `flex-wrap: wrap` so the cards can move onto a new line.'
      ]
    },
    {
      id: 'mobile-tweak',
      label: 'Mobile tweak',
      meta: 'Responsive @media rule.',
      prompt: 'Add a small `@media` rule that improves the layout on narrow screens.',
      supportingText: 'This introduces the idea that CSS can respond to screen size, not just static appearance.',
      starterCode: '',
      previewHtml:
        '<main>\n  <section>\n    <h2>One</h2>\n    <p>Resize the preview pane and refine the layout.</p>\n  </section>\n  <section>\n    <h2>Two</h2>\n    <p>Media queries are great for tighter screens.</p>\n  </section>\n</main>',
      hintItems: [
        'Write an `@media` block with a small-screen breakpoint.',
        'Change layout or spacing inside the media query.',
        'Common first tweaks are `flex-direction`, `gap`, or `padding`.'
      ]
    }
  ],
  playground: {
    meta: 'Edit HTML and CSS together in a live preview.',
    heading: 'Try your own CSS ideas',
    description:
      'The playground starts with standard HTML and no class attributes so you can add your own classes, selectors, and styles from scratch.',
    starterHtml:
      '<main>\n  <h1>Community board</h1>\n  <p>Use this starter HTML to experiment with your own selectors.</p>\n  <section>\n    <h2>Workshop</h2>\n    <p>Saturday at 10:00</p>\n    <a href="#">Reserve a spot</a>\n  </section>\n  <section>\n    <h2>Meet-up</h2>\n    <p>Wednesday at 18:30</p>\n    <button type="button">Join waitlist</button>\n  </section>\n</main>\n',
    starterCss:
      'body {\n  background: #fffdf8;\n}\n\nsection {\n  margin-top: 1rem;\n}\n',
    htmlHelper: 'The starter HTML has no class attributes. Add them yourself if you want.',
    cssHelper: 'Write selectors and declarations here to change the preview.'
  }
};

window.TechKnowledgeCoachPreviewLanguagePage.render(CSS_LANGUAGE_PAGE);
