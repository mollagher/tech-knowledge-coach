import { spawnSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

function hasJavaCompiler() {
  const command = spawnSync('javac', ['-version'], { encoding: 'utf8' });
  return !command.error && command.status === 0;
}

const testIfJavaCompiler = hasJavaCompiler() ? test : test.skip;

async function setLanguageEditorValue(page, selector, value) {
  const editor = page.locator(selector);
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Backspace');
  await page.keyboard.type(value);
}

async function setTextareaValue(page, selector, value) {
  const textarea = page.locator(selector);
  await expect(textarea).toBeVisible();
  await textarea.fill(value);
}

async function selectCustomOption(page, label, optionText) {
  const trigger = page.getByRole('combobox', { name: label });
  await expect(trigger).toBeVisible();
  await trigger.click();

  const listbox = page.getByRole('listbox', { name: label });
  await expect(listbox).toBeVisible();
  await listbox.getByRole('option', { name: optionText }).click();
  await expect(listbox).toBeHidden();
}

test('flashcards flow shows teach-mode fallback when AI feedback is unavailable and keeps the header sticky while scrolling', async ({ page }) => {
  await page.goto('/flashcards.html');
  const firstTopic = page.locator('.topic-list-item').first();
  await expect(firstTopic).toBeVisible();
  await expect(firstTopic).toBeEnabled();

  await expect(page.getByText('New topic')).toHaveCount(0);
  await firstTopic.click();
  await page.getByPlaceholder('Type your explanation here...').fill(
    'Smoke tests give a quick sanity check that the most important release path still works after a change.'
  );
  await expect(page.getByRole('button', { name: 'Get Qualitative Feedback' })).toBeEnabled();
  await page.getByRole('button', { name: 'Get Qualitative Feedback' }).click();

  await expect(page.getByText('AI Feedback not available at this time', { exact: true })).toBeVisible();
  await expect(page.getByText('Simple tech explanation', { exact: true })).toBeVisible();
  await expect(page.getByText('Everyday metaphor', { exact: true })).toBeVisible();
  await expect(page.getByText('Qualitative feedback', { exact: true })).toHaveCount(0);

  const header = page.locator('.app-topbar');
  const beforeScroll = await header.boundingBox();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const afterScroll = await header.boundingBox();

  expect(beforeScroll).not.toBeNull();
  expect(afterScroll).not.toBeNull();
  expect(Math.abs(afterScroll.y - beforeScroll.y)).toBeLessThan(1);
  expect(afterScroll.y).toBeLessThan(24);
});

test('flashcards sidebar dropdown opens near the trigger and updates the selected study set', async ({ page }) => {
  await page.goto('/flashcards.html');

  const trigger = page.getByRole('combobox', { name: 'Study set' });
  await trigger.click();

  const listbox = page.getByRole('listbox', { name: 'Study set' });
  await expect(listbox).toBeVisible();

  const triggerBox = await trigger.boundingBox();
  const listboxBox = await listbox.boundingBox();

  expect(triggerBox).not.toBeNull();
  expect(listboxBox).not.toBeNull();
  expect(Math.abs(listboxBox.x - triggerBox.x)).toBeLessThan(24);
  expect(Math.abs(listboxBox.y - (triggerBox.y + triggerBox.height + 8))).toBeLessThan(40);

  await listbox.getByRole('option', { name: 'Cloud Engineering (12)' }).click();
  await expect(listbox).toBeHidden();
  await expect(trigger).toContainText('Cloud Engineering (12)');
  await expect(page.locator('.group-summary strong').first()).toHaveText('Cloud Engineering');
});

test('teach me flow loads a lesson and keeps sidebar items free of placeholder metadata', async ({ page }) => {
  await page.goto('/teach.html');
  const firstTopic = page.locator('.topic-list-item').first();
  await expect(firstTopic).toBeVisible();
  await expect(firstTopic).toBeEnabled();

  await expect(page.getByText('New topic')).toHaveCount(0);
  await expect(page.getByText('Ready to learn')).toHaveCount(0);

  await firstTopic.click();
  await page.getByRole('button', { name: 'Teach Me This' }).click();

  await expect(page.getByText('Teaching summary', { exact: true })).toBeVisible();
  await expect(page.getByText('Everyday metaphor', { exact: true })).toBeVisible();
});

test('teach me sidebar dropdown stays anchored near the trigger and closes after selection', async ({ page }) => {
  await page.goto('/teach.html');

  const trigger = page.getByRole('combobox', { name: 'Study set' });
  await trigger.click();

  const listbox = page.getByRole('listbox', { name: 'Study set' });
  await expect(listbox).toBeVisible();

  const triggerBox = await trigger.boundingBox();
  const listboxBox = await listbox.boundingBox();

  expect(triggerBox).not.toBeNull();
  expect(listboxBox).not.toBeNull();
  expect(Math.abs(listboxBox.x - triggerBox.x)).toBeLessThan(24);
  expect(Math.abs(listboxBox.y - (triggerBox.y + triggerBox.height + 8))).toBeLessThan(40);

  await listbox.getByRole('option', { name: 'Security And Web (8)' }).click();
  await expect(listbox).toBeHidden();
  await expect(trigger).toContainText('Security And Web (8)');
  await expect(page.locator('.group-summary strong').first()).toHaveText('Security And Web');
});

test('view mode persists across pages and system mode respects the active color scheme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/flashcards.html');

  const flashcardsThemeSelect = page.getByRole('combobox', { name: 'View mode' });
  await expect(flashcardsThemeSelect).toBeVisible();

  await selectCustomOption(page, 'View mode', 'Dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.getByRole('link', { name: 'Teach Me' }).click();
  await expect(page).toHaveURL(/teach\.html$/);
  await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('combobox', { name: 'View mode' })).toContainText('Dark');

  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.goto('/flashcards.html');
  await selectCustomOption(page, 'View mode', 'System');
  await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'system');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('view mode chooser stays usable on a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/flashcards.html');

  const themeSelect = page.getByRole('combobox', { name: 'View mode' });
  await expect(themeSelect).toBeVisible();

  await selectCustomOption(page, 'View mode', 'High Contrast');
  await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'high-contrast');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'high-contrast');
  await expect(page.locator('.app-topbar')).toBeVisible();
});

test('off screen page shows the off screen resources and keeps theme selection working', async ({ page }) => {
  await page.goto('/confidence.html');

  await expect(page.getByRole('heading', { name: 'Self Belief & Confidence' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'When confidence wobbles' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Off Screen' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Books' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Community' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show previous reminder' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show next reminder' })).toBeVisible();
  await expect(page.getByText('Reminder 1', { exact: true })).toBeVisible();
  await expect(page.getByText('Keep going', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Start with Why', { exact: true })).toBeVisible();
  await expect(page.getByText('Radical Candor', { exact: true })).toBeVisible();
  await expect(page.getByText('Hello World: How to Be Human in the Age of the Machine', { exact: true })).toBeVisible();
  await expect(page.getByText('The Secret', { exact: true })).toBeVisible();
  await expect(page.getByText('Meet-ups and tech events', { exact: true })).toBeVisible();
  await expect(page.getByText('Mentoring circles', { exact: true })).toBeVisible();
  await expect(page.getByText('Study groups and accountability buddies', { exact: true })).toBeVisible();

  await selectCustomOption(page, 'View mode', 'Dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'dark');

  await page.getByRole('link', { name: 'Languages' }).click();
  await expect(page).toHaveURL(/languages\/index\.html$/);
  await expect(page.getByRole('combobox', { name: 'View mode' })).toContainText('Dark');
});

test('language model answer stays hidden until the user reveals it', async ({ page }) => {
  await page.goto('/languages/javascript.html');

  await page.getByRole('button', { name: 'Hello world' }).click();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-code-editor"] .monaco-editor',
    'console.log("Hi");'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();

  const disclosure = page.locator('.model-answer-disclosure');
  await expect(disclosure).toBeVisible();
  await expect(disclosure).not.toHaveAttribute('open', '');
  await expect(page.getByText('function sayHello() {', { exact: false })).toBeHidden();

  await page.getByText('Show model answer', { exact: true }).click();
  await expect(disclosure).toHaveAttribute('open', '');
  await expect(page.getByText('function sayHello() {', { exact: false })).toBeVisible();
});

test('custom dropdown supports keyboard open, escape close, and arrow key selection', async ({ page }) => {
  await page.goto('/flashcards.html');

  const trigger = page.getByRole('combobox', { name: 'Study set' });
  await trigger.focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('listbox', { name: 'Study set' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox', { name: 'Study set' })).toBeHidden();

  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox', { name: 'Study set' })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(page.getByRole('listbox', { name: 'Study set' })).toBeHidden();
  await expect(trigger).toContainText('Languages & Frameworks (67)');
  await expect(page.locator('.group-summary strong').first()).toHaveText('Languages & Frameworks');
});

test('language hub and JavaScript practice page support docs and snippet feedback', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Open Languages' }).click();
  await expect(page).toHaveURL(/languages\/index\.html$/);
  await expect(page.getByRole('heading', { name: 'Tech Knowledge Coach' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'View mode' })).toBeVisible();
  await expect(page.locator('a[href="/languages/javascript.html"]')).toBeVisible();
  await expect(page.locator('a[href="/languages/html.html"]')).toBeVisible();
  await expect(page.locator('a[href="/languages/css.html"]')).toBeVisible();
  await expect(page.locator('a[href="/languages/python.html"]')).toBeVisible();
  await expect(page.locator('a[href="/languages/csharp.html"]')).toBeVisible();
  await expect(page.locator('a[href="/languages/java.html"]')).toBeVisible();
  await expect(page.locator('a[href="/languages/go.html"]')).toBeVisible();
  await expect(page.locator('.language-option-card strong')).toHaveText([
    'C#',
    'CSS',
    'Go',
    'HTML',
    'Java',
    'JavaScript',
    'Python'
  ]);

  await page.locator('a[href="/languages/javascript.html"]').click();
  await expect(page).toHaveURL(/languages\/javascript\.html$/);
  await expect(page.getByRole('button', { name: 'Read docs' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hello world' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Variables & types' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Calculator' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Loops' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Playground' })).toBeVisible();
  await expect(page.locator('[aria-label="JavaScript views"] .topic-list-title')).toHaveText([
    'Read docs',
    'Hello world',
    'Variables & types',
    'Calculator',
    'Loops',
    'Playground'
  ]);
  await expect(page.getByRole('heading', { name: 'Read docs' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hello world' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Variables & types' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Calculator' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Loops' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Playground' })).toHaveCount(0);

  const docsLink = page.locator(
    'a[href="https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction"]'
  );
  await expect(docsLink).toHaveAttribute(
    'href',
    'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction'
  );

  await page.getByRole('button', { name: 'Hello world' }).click();
  await expect(page.getByRole('heading', { name: 'Hello world' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Read docs' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Need a hint?' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('Start with the keyword `function`')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await setLanguageEditorValue(page, '[data-testid="language-code-editor"] .monaco-editor', 'function sayHello() { console.log("Hello, world!"); } sayHello();');
  await page.getByRole('button', { name: 'Check my code' }).click();

  await expect(page.getByText('All checks passed. Your function ran and printed the expected output.')).toBeVisible();
  await expect(page.locator('.terminal-code-block').first()).toContainText('Hello, world!');

  await page.getByRole('button', { name: 'Variables & types' }).click();
  await expect(page.getByRole('heading', { name: 'Variables & types' })).toBeVisible();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-variables-editor"] .monaco-editor',
    'const age = 7; const name = "Ada"; const scores = [3, 5, 8]; console.log(age); console.log(name); console.log(scores.length);'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();

  await expect(page.getByText('All checks passed. Your variables were defined and printed in the expected order.')).toBeVisible();
  await expect(page.locator('.terminal-code-block').first()).toContainText('7');
  await expect(page.locator('.terminal-code-block').first()).toContainText('Ada');
  await expect(page.locator('.terminal-code-block').first()).toContainText('3');

  await page.getByRole('button', { name: 'Hello world' }).click();
  await setLanguageEditorValue(page, '[data-testid="language-code-editor"] .monaco-editor', 'function sayHello( { console.log("Hello, world!"); } sayHello();');
  await page.getByRole('button', { name: 'Check my code' }).click();

  await expect(page.getByText('SyntaxError: Unexpected token')).toBeVisible();
});

test('language page shows test-style failures when the function is not called', async ({ page }) => {
  await page.goto('/languages/javascript.html');
  await page.getByRole('button', { name: 'Hello world' }).click();

  await setLanguageEditorValue(page, '[data-testid="language-code-editor"] .monaco-editor', 'function sayHello() { console.log("Hello, world!"); }');
  await page.getByRole('button', { name: 'Check my code' }).click();

  await expect(page.getByText('Code executed, but one or more exercise checks failed.')).toBeVisible();
  await expect(page.getByText('Calls the function')).toBeVisible();
  await expect(page.getByText('Define a function and call it after the definition.')).toBeVisible();
});

test('language page playground runs console log experiments', async ({ page }) => {
  await page.goto('/languages/javascript.html');
  await page.getByRole('button', { name: 'Calculator' }).click();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-add-editor"] .monaco-editor',
    'function addNumbers(firstNumber, secondNumber) { return firstNumber + secondNumber; } console.log(addNumbers(2, 3));'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await page.getByRole('button', { name: 'Playground' }).click();
  await expect(page.getByRole('heading', { name: 'Playground' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Read docs' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Hello world' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Calculator' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Loops' })).toHaveCount(0);

  await setLanguageEditorValue(
    page,
    '[data-testid="language-console-editor"] .monaco-editor',
    'console.log("Playground output");'
  );
  await page.getByRole('button', { name: 'Run code' }).click();

  await expect(page.getByText('Code ran successfully.')).toBeVisible();
  await expect(
    page.locator('.feedback.terminal-panel').last().locator('.terminal-code-block').first()
  ).toContainText('Playground output');
});

test('HTML language page supports docs, checked exercises, and live preview playground', async ({ page }) => {
  await page.goto('/languages/index.html');
  await page.locator('a[href="/languages/html.html"]').click();

  await expect(page).toHaveURL(/languages\/html\.html$/);
  await expect(page.getByRole('button', { name: 'Read docs' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exercises' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Playground' })).toBeVisible();

  const docsLink = page.locator(
    'a[href="https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content"]'
  );
  await expect(docsLink).toHaveAttribute(
    'href',
    'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content'
  );

  await page.getByRole('button', { name: 'Exercises' }).click();
  const exerciseList = page.locator('[aria-label="HTML exercises"]');
  await expect(exerciseList.getByRole('button', { name: 'Intro snippet' })).toBeVisible();
  await expect(exerciseList.getByRole('button', { name: 'Favorite list' })).toBeVisible();
  await expect(exerciseList.getByRole('button', { name: 'Image card' })).toBeVisible();
  await expect(exerciseList.getByRole('button', { name: 'Contact form' })).toBeVisible();
  await expect(exerciseList.getByRole('button', { name: 'Semantic shell' })).toBeVisible();

  await setTextareaValue(
    page,
    '[data-testid="language-preview-exercise-editor"]',
    '<h1>Hello</h1><p>Trying HTML</p><a href="https://developer.mozilla.org/">MDN</a>'
  );
  await expect(
    page.frameLocator('[data-testid="language-exercise-preview"]').locator('h1')
  ).toHaveText('Hello');
  await page.getByRole('button', { name: 'Check my code' }).click();

  await expect(page.getByText('All checks passed. Your HTML structure matches the exercise goals.')).toBeVisible();

  await setTextareaValue(page, '[data-testid="language-preview-exercise-editor"]', '<div>Missing pieces</div>');
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('Your HTML is on the page, but one or more structure checks still need attention.')).toBeVisible();

  await page.getByRole('button', { name: 'Playground' }).click();
  await setTextareaValue(
    page,
    '[data-testid="language-playground-html-editor"]',
    '<main><h1>Playground heading</h1><p>Preview this update.</p></main>'
  );
  await expect(
    page.frameLocator('[data-testid="language-playground-preview"]').locator('h1')
  ).toHaveText('Playground heading');
});

test('CSS language page supports docs, checked exercises, and live preview playground', async ({ page }) => {
  await page.goto('/languages/index.html');
  await page.locator('a[href="/languages/css.html"]').click();

  await expect(page).toHaveURL(/languages\/css\.html$/);
  await expect(page.getByRole('button', { name: 'Read docs' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exercises' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Playground' })).toBeVisible();

  const docsLink = page.locator(
    'a[href="https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics"]'
  );
  await expect(docsLink).toHaveAttribute(
    'href',
    'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics'
  );

  await page.getByRole('button', { name: 'Exercises' }).click();
  const exerciseList = page.locator('[aria-label="CSS exercises"]');
  await expect(exerciseList.getByRole('button', { name: 'Typography warm-up' })).toBeVisible();
  await expect(exerciseList.getByRole('button', { name: 'Link and button' })).toBeVisible();
  await expect(exerciseList.getByRole('button', { name: 'Card styling' })).toBeVisible();
  await expect(exerciseList.getByRole('button', { name: 'Flex layout' })).toBeVisible();
  await expect(exerciseList.getByRole('button', { name: 'Mobile tweak' })).toBeVisible();

  await exerciseList.getByRole('button', { name: 'Flex layout' }).click();
  await setTextareaValue(
    page,
    '[data-testid="language-preview-exercise-editor"]',
    'main { display: flex; gap: 1rem; flex-wrap: wrap; } section { flex: 1 1 220px; }'
  );
  await expect(page.locator('[data-testid="language-exercise-scaffold"]')).toContainText('<main>');
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your CSS covers the styling goals for this exercise.')).toBeVisible();

  await exerciseList.getByRole('button', { name: 'Link and button' }).click();
  await setTextareaValue(page, '[data-testid="language-preview-exercise-editor"]', 'a { color: blue; }');
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('Your CSS was checked, but one or more styling goals still need attention.')).toBeVisible();

  await page.getByRole('button', { name: 'Playground' }).click();
  await page.getByRole('tab', { name: 'HTML' }).click();
  await expect(page.locator('[data-testid="language-playground-html-editor"]')).toHaveValue(/^(?!.*class=)/s);
  await setTextareaValue(
    page,
    '[data-testid="language-playground-html-editor"]',
    '<main><h1 class="hero">Community board</h1><p>Now with a class.</p></main>'
  );
  await page.getByRole('tab', { name: 'CSS' }).click();
  await setTextareaValue(
    page,
    '[data-testid="language-playground-css-editor"]',
    '.hero { color: rgb(255, 0, 0); }'
  );
  await expect(
    page.frameLocator('[data-testid="language-playground-preview"]').locator('h1')
  ).toHaveCSS('color', 'rgb(255, 0, 0)');
  await page.getByRole('button', { name: 'Reset playground' }).click();
  await page.getByRole('tab', { name: 'HTML' }).click();
  await expect(page.locator('[data-testid="language-playground-html-editor"]')).toHaveValue(/^(?!.*class=)/s);
});

test('Python language page supports docs, checked exercises, loop choices, and playground output', async ({ page }) => {
  await page.goto('/languages/index.html');
  await page.locator('a[href="/languages/python.html"]').click();

  await expect(page).toHaveURL(/languages\/python\.html$/);
  await expect(page.getByRole('button', { name: 'Read docs' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hello world' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Variables & types' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Calculator' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Loops' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Playground' })).toBeVisible();

  const docsLink = page.locator('a[href="https://docs.python.org/3/tutorial/introduction.html"]');
  await expect(docsLink).toHaveAttribute('href', 'https://docs.python.org/3/tutorial/introduction.html');

  await page.getByRole('button', { name: 'Hello world' }).click();
  await expect(page.getByRole('heading', { name: 'Hello world' })).toBeVisible();

  await page.getByRole('button', { name: 'Need a hint?' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('Start with the keyword `def`')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await setLanguageEditorValue(
    page,
    '[data-testid="language-code-editor"] .monaco-editor',
    'def say_hello(): print("Hello, world!")\nsay_hello()'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();

  await expect(page.getByText('All checks passed. Your function ran and printed the expected output.')).toBeVisible();
  await expect(page.locator('.terminal-code-block').first()).toContainText('Hello, world!');

  await setLanguageEditorValue(
    page,
    '[data-testid="language-code-editor"] .monaco-editor',
    'def say_hello(: print("Hello, world!")\nsay_hello()'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText(/SyntaxError:/)).toBeVisible();

  await page.getByRole('button', { name: 'Variables & types' }).click();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-variables-editor"] .monaco-editor',
    'age = 7\nname = "Ada"\nscores = [3, 5, 8]\n\nprint(age)\nprint(name)\nprint(len(scores))'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your variables were defined and printed in the expected order.')).toBeVisible();

  await page.getByRole('button', { name: 'Calculator' }).click();
  const calculatorStyles = page.locator('[aria-label="Calculator styles"]');
  await expect(calculatorStyles.getByRole('button', { name: 'Add' })).toBeVisible();
  await expect(calculatorStyles.getByRole('button', { name: 'Subtract' })).toBeVisible();
  await expect(calculatorStyles.getByRole('button', { name: 'Multiply' })).toBeVisible();
  await expect(calculatorStyles.getByRole('button', { name: 'Divide' })).toBeVisible();

  await setLanguageEditorValue(
    page,
    '[data-testid="language-add-editor"] .monaco-editor',
    'def add_numbers(first_number, second_number): return first_number + second_number\nprint(add_numbers(2, 3))'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your function added the numbers and printed the expected result.')).toBeVisible();

  await page.getByRole('button', { name: 'Loops' }).click();
  const loopStyles = page.locator('[aria-label="Loop styles"]');
  await expect(loopStyles.getByRole('button', { name: 'For loop' })).toBeVisible();
  await expect(loopStyles.getByRole('button', { name: 'While loop' })).toBeVisible();
  await expect(loopStyles.getByRole('button', { name: 'forEach' })).toHaveCount(0);

  await setLanguageEditorValue(
    page,
    '[data-testid="language-loop-for-editor"] .monaco-editor',
    'for number in range(1, 11): print(number)'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your loop logged the numbers 1 through 10.')).toBeVisible();

  await page.getByRole('button', { name: 'Playground' }).click();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-console-editor"] .monaco-editor',
    'print("Playground output")'
  );
  await page.getByRole('button', { name: 'Run code' }).click();

  await expect(page.getByText('Code ran successfully.')).toBeVisible();
  await expect(
    page.locator('.feedback.terminal-panel').last().locator('.terminal-code-block').first()
  ).toContainText('Playground output');
});

test('C# language page supports docs, checked exercises, loop choices, and playground output', async ({ page }) => {
  await page.goto('/languages/index.html');
  await page.locator('a[href="/languages/csharp.html"]').click();

  await expect(page).toHaveURL(/languages\/csharp\.html$/);
  await expect(page.getByRole('button', { name: 'Read docs' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hello world' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Variables & types' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Calculator' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Loops' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Playground' })).toBeVisible();

  const docsLink = page.locator('a[href="https://learn.microsoft.com/en-us/dotnet/csharp/tour-of-csharp/"]');
  await expect(docsLink).toHaveAttribute('href', 'https://learn.microsoft.com/en-us/dotnet/csharp/tour-of-csharp/');

  await page.getByRole('button', { name: 'Hello world' }).click();
  await expect(page.getByRole('heading', { name: 'Hello world' })).toBeVisible();

  await page.getByRole('button', { name: 'Need a hint?' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('Start with a return type like `void`')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await setLanguageEditorValue(
    page,
    '[data-testid="language-code-editor"] .monaco-editor',
    'void SayHello() { Console.WriteLine("Hello, world!"); }\nSayHello();'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();

  await expect(page.getByText('All checks passed. Your method ran and printed the expected output.')).toBeVisible();
  await expect(page.locator('.terminal-code-block').first()).toContainText('Hello, world!');

  await page.getByRole('button', { name: 'Variables & types' }).click();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-variables-editor"] .monaco-editor',
    'int age = 7;\nstring name = "Ada";\nint[] scores = new[] { 3, 5, 8 };\n\nConsole.WriteLine(age);\nConsole.WriteLine(name);\nConsole.WriteLine(scores.Length);'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your variables were defined and printed in the expected order.')).toBeVisible();

  await page.getByRole('button', { name: 'Calculator' }).click();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-add-editor"] .monaco-editor',
    'int AddNumbers(int firstNumber, int secondNumber) { return firstNumber + secondNumber; }\nConsole.WriteLine(AddNumbers(2, 3));'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your method added the numbers and printed the expected result.')).toBeVisible();

  await page.getByRole('button', { name: 'Loops' }).click();
  const loopStyles = page.locator('[aria-label="Loop styles"]');
  await expect(loopStyles.getByRole('button', { name: 'For loop' })).toBeVisible();
  await expect(loopStyles.getByRole('button', { name: 'While loop' })).toBeVisible();
  await expect(loopStyles.getByRole('button', { name: 'foreach' })).toBeVisible();

  await loopStyles.getByRole('button', { name: 'foreach' }).click();
  await expect(page.getByText('Use a `foreach` loop to print the numbers 1 through 10 with `Console.WriteLine`, one number per line.')).toBeVisible();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-loop-foreach-editor"] .monaco-editor',
    'foreach (var number in new[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 }) { Console.WriteLine(number); }'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your loop logged the numbers 1 through 10.')).toBeVisible();

  await page.getByRole('button', { name: 'Playground' }).click();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-console-editor"] .monaco-editor',
    'Console.WriteLine("Playground output");'
  );
  await page.getByRole('button', { name: 'Run code' }).click();

  await expect(page.getByText('Code ran successfully.')).toBeVisible();
  await expect(
    page.locator('.feedback.terminal-panel').last().locator('.terminal-code-block').first()
  ).toContainText('Playground output');
});

testIfJavaCompiler('Java language page supports docs, checked exercises, loop choices, and playground output', async ({ page }) => {
  await page.goto('/languages/index.html');
  await page.locator('a[href="/languages/java.html"]').click();

  await expect(page).toHaveURL(/languages\/java\.html$/);
  await expect(page.getByRole('button', { name: 'Read docs' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hello world' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Variables & types' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Calculator' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Loops' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Playground' })).toBeVisible();

  const docsLink = page.locator('a[href="https://dev.java/learn/"]');
  await expect(docsLink).toHaveAttribute('href', 'https://dev.java/learn/');

  await page.getByRole('button', { name: 'Hello world' }).click();
  await expect(page.getByRole('heading', { name: 'Hello world' })).toBeVisible();

  await page.getByRole('button', { name: 'Need a hint?' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('Start with a return type like `void`')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await setLanguageEditorValue(
    page,
    '[data-testid="language-code-editor"] .monaco-editor',
    'void sayHello() { System.out.println("Hello, world!"); }\nsayHello();'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();

  await expect(page.getByText('All checks passed. Your method ran and printed the expected output.')).toBeVisible();
  await expect(page.locator('.terminal-code-block').first()).toContainText('Hello, world!');

  await setLanguageEditorValue(
    page,
    '[data-testid="language-code-editor"] .monaco-editor',
    'void sayHello( { System.out.println("Hello, world!"); }\nsayHello();'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText(/CompilationError:/)).toBeVisible();

  await page.getByRole('button', { name: 'Variables & types' }).click();
  await expect(page.getByRole('heading', { name: 'Variables & types' })).toBeVisible();

  await page.getByRole('button', { name: 'Calculator' }).click();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-add-editor"] .monaco-editor',
    'int addNumbers(int firstNumber, int secondNumber) { return firstNumber + secondNumber; }\nSystem.out.println(addNumbers(2, 3));'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your method added the numbers and printed the expected result.')).toBeVisible();

  await page.getByRole('button', { name: 'Loops' }).click();
  const loopStyles = page.locator('[aria-label="Loop styles"]');
  await expect(loopStyles.getByRole('button', { name: 'For loop' })).toBeVisible();
  await expect(loopStyles.getByRole('button', { name: 'While loop' })).toBeVisible();
  await expect(loopStyles.getByRole('button', { name: 'Enhanced for' })).toBeVisible();

  await loopStyles.getByRole('button', { name: 'Enhanced for' }).click();
  await expect(
    page.getByText('Use an enhanced `for` loop to print the numbers 1 through 10 with `System.out.println`, one number per line.')
  ).toBeVisible();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-loop-enhanced-for-editor"] .monaco-editor',
    'for (int number : new int[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 }) { System.out.println(number); }'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your loop logged the numbers 1 through 10.')).toBeVisible();

  await page.getByRole('button', { name: 'Playground' }).click();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-console-editor"] .monaco-editor',
    'System.out.println("Playground output");'
  );
  await page.getByRole('button', { name: 'Run code' }).click();

  await expect(page.getByText('Code ran successfully.')).toBeVisible();
  await expect(
    page.locator('.feedback.terminal-panel').last().locator('.terminal-code-block').first()
  ).toContainText('Playground output');
});

test('Go language page shows the variables and types exercise in the programme', async ({ page }) => {
  await page.goto('/languages/index.html');
  await page.locator('a[href="/languages/go.html"]').click();

  await expect(page).toHaveURL(/languages\/go\.html$/);
  await expect(page.getByRole('button', { name: 'Read docs' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hello world' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Variables & types' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Calculator' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Loops' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Playground' })).toBeVisible();

  await page.getByRole('button', { name: 'Variables & types' }).click();
  await expect(page.getByRole('heading', { name: 'Variables & types' })).toBeVisible();
});

test('language page calculator exercise offers add, subtract, multiply, and divide', async ({ page }) => {
  await page.goto('/languages/javascript.html');
  await page.getByRole('button', { name: 'Calculator' }).click();
  const calculatorStyles = page.locator('[aria-label="Calculator styles"]');

  await expect(page.getByRole('heading', { name: 'Calculator' })).toBeVisible();
  await expect(calculatorStyles.getByRole('button', { name: 'Add' })).toBeVisible();
  await expect(calculatorStyles.getByRole('button', { name: 'Subtract' })).toBeVisible();
  await expect(calculatorStyles.getByRole('button', { name: 'Multiply' })).toBeVisible();
  await expect(calculatorStyles.getByRole('button', { name: 'Divide' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Read docs' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Hello world' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Playground' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Loops' })).toHaveCount(0);

  await setLanguageEditorValue(
    page,
    '[data-testid="language-add-editor"] .monaco-editor',
    'function addNumbers(firstNumber, secondNumber) { return firstNumber + secondNumber; } console.log(addNumbers(2, 3));'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();

  await expect(page.getByText('All checks passed. Your function added the numbers and printed the expected result.')).toBeVisible();
  await expect(page.locator('.terminal-code-block').first()).toContainText('5');

  await calculatorStyles.getByRole('button', { name: 'Subtract' }).click();
  await expect(page.getByText('Write a JavaScript function that accepts two numbers, subtracts the second from the first')).toBeVisible();

  await setLanguageEditorValue(
    page,
    '[data-testid="language-subtract-editor"] .monaco-editor',
    'function subtractNumbers(firstNumber, secondNumber) { return firstNumber - secondNumber; } console.log(subtractNumbers(8, 3));'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();

  await expect(page.getByText('All checks passed. Your function subtracted the numbers and printed the expected result.')).toBeVisible();
  await expect(page.locator('.terminal-code-block').first()).toContainText('5');

  await calculatorStyles.getByRole('button', { name: 'Multiply' }).click();
  await expect(page.getByText('Write a JavaScript function that accepts two numbers, multiplies them together')).toBeVisible();

  await setLanguageEditorValue(
    page,
    '[data-testid="language-multiply-editor"] .monaco-editor',
    'function multiplyNumbers(firstNumber, secondNumber) { return firstNumber * secondNumber; } console.log(multiplyNumbers(4, 3));'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your function multiplied the numbers and printed the expected result.')).toBeVisible();
  await expect(page.locator('.terminal-code-block').first()).toContainText('12');

  await calculatorStyles.getByRole('button', { name: 'Divide' }).click();
  await expect(page.getByText('Write a JavaScript function that accepts two numbers, divides the first by the second')).toBeVisible();

  await setLanguageEditorValue(
    page,
    '[data-testid="language-divide-editor"] .monaco-editor',
    'function divideNumbers(firstNumber, secondNumber) { return firstNumber / secondNumber; } console.log(divideNumbers(8, 2));'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your function divided the numbers and printed the expected result.')).toBeVisible();
  await expect(page.locator('.terminal-code-block').first()).toContainText('4');
});

test('language page loops exercise offers for, while, and forEach IDEs', async ({ page }) => {
  await page.goto('/languages/javascript.html');
  await page.getByRole('button', { name: 'Loops' }).click();

  await expect(page.getByRole('heading', { name: 'Loops' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'For loop' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'While loop' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'forEach' })).toBeVisible();

  await setLanguageEditorValue(
    page,
    '[data-testid="language-loop-for-editor"] .monaco-editor',
    'for (let number = 1; number <= 10; number += 1) { console.log(number); }'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your loop logged the numbers 1 through 10.')).toBeVisible();
  await expect(page.locator('.terminal-code-block').first()).toContainText('10');

  await page.getByRole('button', { name: 'While loop' }).click();
  await expect(page.getByText('Use a `while` loop to log the numbers 1 through 10 to the console, one number per line.')).toBeVisible();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-loop-while-editor"] .monaco-editor',
    'let number = 1; while (number <= 10) { console.log(number); number += 1; }'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your loop logged the numbers 1 through 10.')).toBeVisible();

  await page.getByRole('button', { name: 'forEach' }).click();
  await expect(page.getByText('Use `forEach` to log the numbers 1 through 10 to the console, one number per line.')).toBeVisible();
  await setLanguageEditorValue(
    page,
    '[data-testid="language-loop-foreach-editor"] .monaco-editor',
    '[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach((number) => { console.log(number); });'
  );
  await page.getByRole('button', { name: 'Check my code' }).click();
  await expect(page.getByText('All checks passed. Your loop logged the numbers 1 through 10.')).toBeVisible();
});

test('language page keeps view mode selection across navigation', async ({ page }) => {
  await page.goto('/languages/javascript.html');

  const themeSelect = page.getByRole('combobox', { name: 'View mode' });
  await expect(themeSelect).toBeVisible();

  await selectCustomOption(page, 'View mode', 'Dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.getByRole('link', { name: 'Flashcards' }).click();
  await expect(page).toHaveURL(/flashcards\.html$/);
  await expect(page.getByRole('combobox', { name: 'View mode' })).toContainText('Dark');

  await page.getByRole('link', { name: 'Languages' }).click();
  await expect(page).toHaveURL(/languages\/index\.html$/);
});

test('language sidebar scrolls independently on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/languages/python.html');

  const sidebar = page.locator('.language-sidebar-scroll');
  await expect(sidebar).toBeVisible();

  const before = await sidebar.evaluate((element) => ({
    scrollTop: element.scrollTop,
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
    overflowY: window.getComputedStyle(element).overflowY
  }));

  expect(before.overflowY).toBe('auto');
  expect(before.scrollHeight).toBeGreaterThan(before.clientHeight);

  await sidebar.evaluate((element) => {
    element.scrollTop = 160;
  });

  const after = await sidebar.evaluate((element) => ({
    scrollTop: element.scrollTop
  }));

  expect(after.scrollTop).toBeGreaterThan(0);
});

test('flashcards sidebar scrolls independently on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/flashcards.html');

  const sidebar = page.locator('.selection-sidebar').first();
  await expect(sidebar).toBeVisible();
  await expect(page.locator('.topic-list-item')).toHaveCount(134);

  const before = await sidebar.evaluate((element) => ({
    scrollTop: element.scrollTop,
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
    overflowY: window.getComputedStyle(element).overflowY
  }));

  expect(before.overflowY).toBe('auto');
  expect(before.scrollHeight).toBeGreaterThan(before.clientHeight);

  await sidebar.evaluate((element) => {
    element.scrollTop = 240;
  });

  const after = await sidebar.evaluate((element) => ({
    scrollTop: element.scrollTop
  }));

  expect(after.scrollTop).toBeGreaterThan(0);
});
