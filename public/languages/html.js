const HTML_LANGUAGE_PAGE = {
  id: 'html',
  label: 'HTML',
  summary:
    'HTML gives content its structure. These exercises focus on meaningful tags, simple page sections, and building confidence by seeing the page render live.',
  heroSummary: 'Languages mode: learn page structure, read the official docs, and see your HTML render live as you type.',
  sidebarSummary: 'Move between docs, checked structure exercises, and a freeform HTML playground.',
  docsUrl: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content',
  docsLabel: 'MDN HTML Structuring Content',
  docsMeta: 'Review semantic tags, document structure, and core markup habits.',
  exercisesMeta: 'Work through five first-time HTML structure exercises with live preview.',
  docsIntro:
    'When you want the standard explanation for tags, page structure, and semantic content, MDN is the best place to keep going.',
  docsCardText: 'Use the MDN HTML learning path when you want deeper explanations and more examples.',
  exerciseChooserText:
    'Each exercise keeps the goal small and visible so new users can connect tags to what appears on the page.',
  syntaxPoints: [
    'HTML describes structure, not the visual design details.',
    'Opening and closing tags help the browser understand where content begins and ends.',
    'Semantic tags like `header`, `main`, and `footer` make the page easier to read and maintain.',
    'Attributes such as `href`, `src`, and `alt` add important meaning to elements.',
    'The live preview updates as you type, so you can connect markup changes to the rendered page immediately.'
  ],
  previewMode: 'html',
  exercises: [
    {
      id: 'intro-snippet',
      label: 'Intro snippet',
      meta: 'Heading, paragraph, and link.',
      prompt: 'Add a heading, a paragraph, and a link to create a tiny page intro.',
      supportingText: 'This is a gentle first step because it introduces common tags and shows how text structure appears in the browser.',
      starterCode: '',
      hintItems: [
        'Use a heading like `<h1>` for the main title.',
        'Add a paragraph with `<p>` for the supporting text.',
        'Create a link with `<a href=\"...\">` so it has a destination.'
      ]
    },
    {
      id: 'favorite-list',
      label: 'Favorite list',
      meta: 'Section plus a 3-item list.',
      prompt: 'Create a section with a heading and an unordered list that has at least three items.',
      supportingText: 'This introduces grouping related content and using list markup instead of plain lines of text.',
      starterCode: '',
      hintItems: [
        'Wrap the block in `<section>`.',
        'Use a heading such as `<h2>` to name the group.',
        'Use `<ul>` with at least three `<li>` items.'
      ]
    },
    {
      id: 'image-card',
      label: 'Image card',
      meta: 'Figure, image, and caption.',
      prompt: 'Build an image card with `figure`, `img`, and `figcaption`, including meaningful alt text.',
      supportingText: 'This introduces image markup and the habit of writing alt text that helps real users.',
      starterCode: '',
      hintItems: [
        'Use `<figure>` as the outer wrapper.',
        'Add an `<img>` with both `src` and meaningful `alt` text.',
        'Use `<figcaption>` for the short description beneath the image.'
      ]
    },
    {
      id: 'contact-form',
      label: 'Contact form',
      meta: 'Form, label, input, button.',
      prompt: 'Create a simple contact form with a label, an input, and a button.',
      supportingText: 'This shows how forms are built from small, readable pieces instead of one big element.',
      starterCode: '',
      hintItems: [
        'Start with a `<form>` element.',
        'Add a `<label>` and an `<input>` so the form has a real field.',
        'Use a `<button>` for the action.'
      ]
    },
    {
      id: 'semantic-page',
      label: 'Semantic shell',
      meta: 'Header, main, section, footer.',
      prompt: 'Create a small page shell using `header`, `main`, `section`, and `footer`.',
      supportingText: 'This helps new users practice the idea that page areas can be named with semantic tags.',
      starterCode: '',
      hintItems: [
        'Use each semantic tag once so the page has clear regions.',
        'Put the `<section>` inside `<main>`.',
        'Add a little content inside each region so the structure is visible.'
      ]
    }
  ],
  playground: {
    meta: 'Try your own markup and watch it render live.',
    heading: 'Try your own HTML ideas',
    description:
      'Use this playground to experiment with headings, sections, lists, forms, and any other HTML you want to see rendered on the page.',
    starterHtml:
      '<main>\n  <h1>Playground title</h1>\n  <p>Change this content and watch the preview update.</p>\n</main>\n',
    starterCss: '',
    htmlHelper: 'Edit the markup directly and watch the preview update.'
  }
};

window.TechKnowledgeCoachPreviewLanguagePage.render(HTML_LANGUAGE_PAGE);
