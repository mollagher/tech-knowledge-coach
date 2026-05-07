import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import {
  evaluateLanguageExercise,
  evaluateLanguagePlayground,
  getLanguagePageById,
  getLanguagePages
} from '../../src/languages.js';

function hasJavaCompiler() {
  const command = spawnSync('javac', ['-version'], { encoding: 'utf8' });
  return !command.error && command.status === 0;
}

function hasGoCompiler() {
  const command = spawnSync('go', ['version'], { encoding: 'utf8' });
  return !command.error && command.status === 0;
}

const itIfJavaCompiler = hasJavaCompiler() ? it : it.skip;
const itIfGoCompiler = hasGoCompiler() ? it : it.skip;

describe('language helpers', () => {
  it('includes HTML, CSS, Python, C#, Java, and Go in the available language pages', () => {
    const pages = getLanguagePages();

    expect(pages.map((page) => page.id)).toContain('html');
    expect(pages.map((page) => page.id)).toContain('css');
    expect(pages.map((page) => page.id)).toContain('python');
    expect(pages.map((page) => page.id)).toContain('csharp');
    expect(pages.map((page) => page.id)).toContain('java');
    expect(pages.map((page) => page.id)).toContain('go');
    expect(getLanguagePageById('html')?.path).toBe('/languages/html.html');
    expect(getLanguagePageById('css')?.path).toBe('/languages/css.html');
    expect(getLanguagePageById('python')?.path).toBe('/languages/python.html');
    expect(getLanguagePageById('csharp')?.path).toBe('/languages/csharp.html');
    expect(getLanguagePageById('java')?.path).toBe('/languages/java.html');
    expect(getLanguagePageById('go')?.path).toBe('/languages/go.html');
  });

  it('evaluates a valid HTML structure exercise', () => {
    const result = evaluateLanguageExercise({
      languageId: 'html',
      exerciseId: 'intro-snippet',
      answer: '<h1>Hello</h1><p>Trying HTML</p><a href="https://developer.mozilla.org/">MDN</a>'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(true);
    expect(result.payload?.result.stdout).toEqual([]);
  });

  it('fails an HTML structure exercise when required tags are missing', () => {
    const result = evaluateLanguageExercise({
      languageId: 'html',
      exerciseId: 'contact-form',
      answer: '<div>Just a div</div>'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.checks.find((check) => check.id === 'has-form')?.passed).toBe(false);
  });

  it('evaluates a valid CSS styling exercise', () => {
    const result = evaluateLanguageExercise({
      languageId: 'css',
      exerciseId: 'flex-layout',
      answer: 'main { display: flex; gap: 1rem; flex-wrap: wrap; } section { flex: 1 1 220px; }'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(true);
    expect(result.payload?.result.stdout).toEqual([]);
  });

  it('fails a CSS styling exercise when key rules are missing', () => {
    const result = evaluateLanguageExercise({
      languageId: 'css',
      exerciseId: 'link-button-polish',
      answer: 'a { color: blue; }'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.checks.find((check) => check.id === 'styles-button')?.passed).toBe(false);
  });

  it('evaluates a valid Python hello world exercise', () => {
    const result = evaluateLanguageExercise({
      languageId: 'python',
      exerciseId: 'hello-world',
      answer: 'def say_hello():\n    print("Hello, world!")\n\nsay_hello()'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(true);
    expect(result.payload?.result.stdout).toEqual(['Hello, world!']);
  });

  it('returns Python syntax errors in the exercise payload', () => {
    const result = evaluateLanguageExercise({
      languageId: 'python',
      exerciseId: 'hello-world',
      answer: 'def say_hello(\n    print("Hello, world!")\n\nsay_hello()'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.error?.name).toBe('SyntaxError');
  });

  it('evaluates a valid Python variables exercise', () => {
    const result = evaluateLanguageExercise({
      languageId: 'python',
      exerciseId: 'variables-and-types',
      answer: 'age = 7\nname = "Ada"\nscores = [3, 5, 8]\n\nprint(age)\nprint(name)\nprint(len(scores))'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(true);
    expect(result.payload?.result.stdout).toEqual(['7', 'Ada', '3']);
  });

  it('fails Python variables checks when the list is missing', () => {
    const result = evaluateLanguageExercise({
      languageId: 'python',
      exerciseId: 'variables-and-types',
      answer: 'age = 7\nname = "Ada"\n\nprint(age)\nprint(name)\nprint(3)'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.checks.find((check) => check.id === 'defines-collection-variable')?.passed).toBe(false);
  });

  it('fails Python loop checks when the wrong loop style is used', () => {
    const result = evaluateLanguageExercise({
      languageId: 'python',
      exerciseId: 'loop-while',
      answer: 'for number in range(1, 11):\n    print(number)'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(result.payload?.result.checks.find((check) => check.id === 'uses-loop-style')?.passed).toBe(false);
  });

  it('runs Python playground snippets and returns runtime errors', () => {
    const result = evaluateLanguagePlayground({
      languageId: 'python',
      playgroundId: 'console',
      answer: 'print(missing_name)'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.error?.name).toBe('NameError');
  });

  it('evaluates a valid C# hello world exercise', () => {
    const result = evaluateLanguageExercise({
      languageId: 'csharp',
      exerciseId: 'hello-world',
      answer: 'void SayHello()\n{\n    Console.WriteLine("Hello, world!");\n}\n\nSayHello();'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(true);
    expect(result.payload?.result.stdout).toEqual(['Hello, world!']);
  });

  it('returns C# compiler errors in the exercise payload', () => {
    const result = evaluateLanguageExercise({
      languageId: 'csharp',
      exerciseId: 'hello-world',
      answer: 'void SayHello(\n{\n    Console.WriteLine("Hello, world!");\n}\n\nSayHello();'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.error?.name).toMatch(/^CS\d+$/);
  });

  it('evaluates a valid C# variables exercise', () => {
    const result = evaluateLanguageExercise({
      languageId: 'csharp',
      exerciseId: 'variables-and-types',
      answer:
        'int age = 7;\nstring name = "Ada";\nint[] scores = new[] { 3, 5, 8 };\n\nConsole.WriteLine(age);\nConsole.WriteLine(name);\nConsole.WriteLine(scores.Length);'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(true);
    expect(result.payload?.result.stdout).toEqual(['7', 'Ada', '3']);
  });

  it('fails C# variables checks when the string variable is missing', () => {
    const result = evaluateLanguageExercise({
      languageId: 'csharp',
      exerciseId: 'variables-and-types',
      answer:
        'int age = 7;\nint[] scores = new[] { 3, 5, 8 };\n\nConsole.WriteLine(age);\nConsole.WriteLine("Ada");\nConsole.WriteLine(scores.Length);'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.checks.find((check) => check.id === 'defines-string-variable')?.passed).toBe(false);
  });

  it('fails C# loop checks when the wrong loop style is used', () => {
    const result = evaluateLanguageExercise({
      languageId: 'csharp',
      exerciseId: 'loop-while',
      answer: 'for (var number = 1; number <= 10; number += 1)\n{\n    Console.WriteLine(number);\n}'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(result.payload?.result.checks.find((check) => check.id === 'uses-loop-style')?.passed).toBe(false);
  });

  it('runs C# playground snippets and returns runtime errors', () => {
    const result = evaluateLanguagePlayground({
      languageId: 'csharp',
      playgroundId: 'console',
      answer: 'throw new System.Exception("Boom");'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.error?.name).toBe('System.Exception');
  });

  itIfJavaCompiler('evaluates a valid Java hello world exercise', () => {
    const result = evaluateLanguageExercise({
      languageId: 'java',
      exerciseId: 'hello-world',
      answer: 'void sayHello()\n{\n    System.out.println("Hello, world!");\n}\n\nsayHello();'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(true);
    expect(result.payload?.result.stdout).toEqual(['Hello, world!']);
  });

  itIfJavaCompiler('returns Java compiler errors in the exercise payload', () => {
    const result = evaluateLanguageExercise({
      languageId: 'java',
      exerciseId: 'hello-world',
      answer: 'void sayHello(\n{\n    System.out.println("Hello, world!");\n}\n\nsayHello();'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.error?.name).toBe('CompilationError');
  });

  itIfJavaCompiler('evaluates a valid Java variables exercise', () => {
    const result = evaluateLanguageExercise({
      languageId: 'java',
      exerciseId: 'variables-and-types',
      answer:
        'int age = 7;\nString name = "Ada";\nint[] scores = new int[] { 3, 5, 8 };\n\nSystem.out.println(age);\nSystem.out.println(name);\nSystem.out.println(scores.length);'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(true);
    expect(result.payload?.result.stdout).toEqual(['7', 'Ada', '3']);
  });

  itIfJavaCompiler('fails Java variables checks when the array length output is wrong', () => {
    const result = evaluateLanguageExercise({
      languageId: 'java',
      exerciseId: 'variables-and-types',
      answer:
        'int age = 7;\nString name = "Ada";\nint[] scores = new int[] { 3, 5, 8 };\n\nSystem.out.println(age);\nSystem.out.println(name);\nSystem.out.println(2);'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.checks.find((check) => check.id === 'prints-expected-values')?.passed).toBe(false);
  });

  itIfJavaCompiler('fails Java loop checks when the wrong loop style is used', () => {
    const result = evaluateLanguageExercise({
      languageId: 'java',
      exerciseId: 'loop-while',
      answer: 'for (int number = 1; number <= 10; number += 1)\n{\n    System.out.println(number);\n}'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(result.payload?.result.checks.find((check) => check.id === 'uses-loop-style')?.passed).toBe(false);
  });

  itIfJavaCompiler('runs Java playground snippets and returns runtime errors', () => {
    const result = evaluateLanguagePlayground({
      languageId: 'java',
      playgroundId: 'console',
      answer: 'throw new RuntimeException("Boom");'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.error?.name).toBe('java.lang.RuntimeException');
  });

  itIfGoCompiler('evaluates a valid Go hello world exercise', () => {
    const result = evaluateLanguageExercise({
      languageId: 'go',
      exerciseId: 'hello-world',
      answer: 'func sayHello() {\n    fmt.Println("Hello, world!")\n}\n\nsayHello()'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(true);
    expect(result.payload?.result.stdout).toEqual(['Hello, world!']);
  });

  itIfGoCompiler('returns Go compiler errors in the exercise payload', () => {
    const result = evaluateLanguageExercise({
      languageId: 'go',
      exerciseId: 'hello-world',
      answer: 'func sayHello(\n    fmt.Println("Hello, world!")\n}\n\nsayHello()'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.error?.name).toBe('CompilationError');
  });

  itIfGoCompiler('evaluates a valid Go variables exercise', () => {
    const result = evaluateLanguageExercise({
      languageId: 'go',
      exerciseId: 'variables-and-types',
      answer: 'age := 7\nname := "Ada"\nscores := []int{3, 5, 8}\n\nfmt.Println(age)\nfmt.Println(name)\nfmt.Println(len(scores))'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(true);
    expect(result.payload?.result.stdout).toEqual(['7', 'Ada', '3']);
  });

  itIfGoCompiler('fails Go variables checks when the slice variable is missing', () => {
    const result = evaluateLanguageExercise({
      languageId: 'go',
      exerciseId: 'variables-and-types',
      answer: 'age := 7\nname := "Ada"\n\nfmt.Println(age)\nfmt.Println(name)\nfmt.Println(3)'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.checks.find((check) => check.id === 'defines-collection-variable')?.passed).toBe(false);
  });

  itIfGoCompiler('fails Go loop checks when the wrong loop style is used', () => {
    const result = evaluateLanguageExercise({
      languageId: 'go',
      exerciseId: 'loop-for-condition',
      answer: 'for number := 1; number <= 10; number += 1 {\n    fmt.Println(number)\n}'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.stdout).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(result.payload?.result.checks.find((check) => check.id === 'uses-loop-style')?.passed).toBe(false);
  });

  itIfGoCompiler('runs Go playground snippets and returns runtime errors', () => {
    const result = evaluateLanguagePlayground({
      languageId: 'go',
      playgroundId: 'console',
      answer: 'panic("Boom")'
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.result.passed).toBe(false);
    expect(result.payload?.result.error?.name).toBe('panic');
  });
});
