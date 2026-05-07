import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';

const EXECUTION_TIMEOUT_MS = 1000;
const CSHARP_EXECUTION_TIMEOUT_MS = 4000;
const JAVA_EXECUTION_TIMEOUT_MS = 4000;
const GO_EXECUTION_TIMEOUT_MS = 8000;
const PYTHON_MAX_BUFFER_BYTES = 1024 * 1024;
const CSHARP_MAX_BUFFER_BYTES = 1024 * 1024;
const JAVA_MAX_BUFFER_BYTES = 1024 * 1024;
const GO_MAX_BUFFER_BYTES = 1024 * 1024;
const PYTHON_WRAPPER = String.raw`
import ast
import io
import json
import sys
from contextlib import redirect_stdout

source = sys.stdin.read()
stdout_buffer = io.StringIO()
result = {
    "stdout": [],
    "definedFunctions": [],
    "calledNames": [],
    "loopKinds": [],
    "assignedVariables": [],
    "error": None,
}

try:
    tree = ast.parse(source, filename="language-snippet.py")

    class Analyzer(ast.NodeVisitor):
        def _record_assignment(self, target, value):
            if not isinstance(target, ast.Name):
                return

            kind = None
            if isinstance(value, ast.Constant):
                if isinstance(value.value, (int, float)):
                    kind = "number"
                elif isinstance(value.value, str):
                    kind = "string"
            elif isinstance(value, ast.List):
                kind = "list"

            if kind is not None:
                result["assignedVariables"].append(
                    {
                        "name": target.id,
                        "kind": kind,
                    }
                )

        def visit_FunctionDef(self, node):
            parameter_count = (
                len(getattr(node.args, "posonlyargs", []))
                + len(node.args.args)
                + len(node.args.kwonlyargs)
            )
            result["definedFunctions"].append(
                {
                    "name": node.name,
                    "parameterCount": parameter_count,
                }
            )
            self.generic_visit(node)

        def visit_AsyncFunctionDef(self, node):
            parameter_count = (
                len(getattr(node.args, "posonlyargs", []))
                + len(node.args.args)
                + len(node.args.kwonlyargs)
            )
            result["definedFunctions"].append(
                {
                    "name": node.name,
                    "parameterCount": parameter_count,
                }
            )
            self.generic_visit(node)

        def visit_Call(self, node):
            if isinstance(node.func, ast.Name):
                result["calledNames"].append(node.func.id)
            self.generic_visit(node)

        def visit_For(self, node):
            result["loopKinds"].append("for")
            self.generic_visit(node)

        def visit_While(self, node):
            result["loopKinds"].append("while")
            self.generic_visit(node)

        def visit_Assign(self, node):
            for target in node.targets:
                self._record_assignment(target, node.value)
            self.generic_visit(node)

        def visit_AnnAssign(self, node):
            if node.value is not None:
                self._record_assignment(node.target, node.value)
            self.generic_visit(node)

    Analyzer().visit(tree)

    namespace = {"__name__": "__main__"}
    with redirect_stdout(stdout_buffer):
        exec(compile(tree, filename="language-snippet.py", mode="exec"), namespace, namespace)
except Exception as error:
    result["error"] = {
        "name": error.__class__.__name__,
        "message": str(error),
    }

result["stdout"] = stdout_buffer.getvalue().splitlines()
print(json.dumps(result))
`;

const LANGUAGE_PAGES = [
  {
    id: 'javascript',
    label: 'JavaScript',
    summary:
      'Start with JavaScript basics, browse the official docs, and practice small exercises from Hello World through arithmetic and looping.',
    path: '/languages/javascript.html',
    docsUrl: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction',
    docsLabel: 'MDN JavaScript Guide'
  },
  {
    id: 'html',
    label: 'HTML',
    summary:
      'Start with HTML basics, browse the official docs, and practice beginner structure exercises with live page previews.',
    path: '/languages/html.html',
    docsUrl: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content',
    docsLabel: 'MDN HTML Structuring Content'
  },
  {
    id: 'css',
    label: 'CSS',
    summary:
      'Start with CSS basics, browse the official docs, and practice beginner styling exercises with live page previews.',
    path: '/languages/css.html',
    docsUrl: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics',
    docsLabel: 'MDN CSS Styling Basics'
  },
  {
    id: 'python',
    label: 'Python',
    summary:
      'Start with Python basics, browse the official docs, and practice small exercises from Hello World through arithmetic and looping.',
    path: '/languages/python.html',
    docsUrl: 'https://docs.python.org/3/tutorial/introduction.html',
    docsLabel: 'Python Tutorial'
  },
  {
    id: 'csharp',
    label: 'C#',
    summary:
      'Start with C# basics, browse the official docs, and practice small exercises from Hello World through arithmetic and looping.',
    path: '/languages/csharp.html',
    docsUrl: 'https://learn.microsoft.com/en-us/dotnet/csharp/tour-of-csharp/',
    docsLabel: 'Microsoft Learn C# Tour'
  },
  {
    id: 'java',
    label: 'Java',
    summary:
      'Start with Java basics, browse the official docs, and practice small exercises from Hello World through arithmetic and looping.',
    path: '/languages/java.html',
    docsUrl: 'https://dev.java/learn/',
    docsLabel: 'dev.java Learn'
  },
  {
    id: 'go',
    label: 'Go',
    summary:
      'Start with Go basics, browse the official docs, and practice small exercises from Hello World through arithmetic and looping.',
    path: '/languages/go.html',
    docsUrl: 'https://go.dev/tour/welcome/1',
    docsLabel: 'A Tour of Go'
  }
];

const LANGUAGE_PAGES_BY_ID = new Map(LANGUAGE_PAGES.map((language) => [language.id, language]));

function createArithmeticExercise({
  id,
  prompt,
  hint,
  expectedOutput,
  resultDescription,
  successVerb,
  modelAnswer,
  callExample
}) {
  return {
    id,
    kind: 'arithmetic',
    prompt,
    hint,
    expectedOutput: [String(expectedOutput)],
    resultDescription,
    successVerb,
    modelAnswer,
    callExample
  };
}

function createLoopExercise({ id, prompt, hint, loopKind, modelAnswer }) {
  return {
    id,
    kind: 'loop',
    prompt,
    hint,
    loopKind,
    expectedOutput: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
    modelAnswer
  };
}

function createHtmlStructureExercise({ id, prompt, hint, modelAnswer }) {
  return {
    id,
    kind: 'html-structure',
    prompt,
    hint,
    modelAnswer
  };
}

function createCssStyleExercise({ id, prompt, hint, modelAnswer }) {
  return {
    id,
    kind: 'css-style',
    prompt,
    hint,
    modelAnswer
  };
}

function createVariablesExercise({ id, prompt, hint, modelAnswer }) {
  return {
    id,
    kind: 'variables',
    prompt,
    hint,
    expectedOutput: ['7', 'Ada', '3'],
    modelAnswer
  };
}

const EXERCISES = {
  javascript: {
    'hello-world': {
      id: 'hello-world',
      kind: 'hello-world',
      prompt: 'Write a JavaScript function that prints "Hello, world!" to the console, then call the function.',
      hint: 'Define a function, place `console.log("Hello, world!")` inside it, and then invoke the function.',
      expectedOutput: ['Hello, world!'],
      modelAnswer: `function sayHello() {\n  console.log("Hello, world!");\n}\n\nsayHello();`
    },
    'variables-and-types': createVariablesExercise({
      id: 'variables-and-types',
      prompt:
        'Define a JavaScript number variable set to 7, a string variable set to `"Ada"`, and an array variable with three scores. Then log the number, the string, and the array length on separate lines.',
      hint:
        'Create three variables such as `const age = 7`, `const name = "Ada"`, and `const scores = [3, 5, 8]`, then log `age`, `name`, and `scores.length`.',
      modelAnswer:
        'const age = 7;\nconst name = "Ada";\nconst scores = [3, 5, 8];\n\nconsole.log(age);\nconsole.log(name);\nconsole.log(scores.length);'
    }),
    add: createArithmeticExercise({
      id: 'add',
      prompt:
        'Write a JavaScript function that accepts two numbers, adds them together, and then log the result of calling it with 2 and 3.',
      hint:
        'Define a function with two parameters, return their sum, and log the result of calling it with `2` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the sum of 2 and 3',
      successVerb: 'added',
      modelAnswer: `function addNumbers(firstNumber, secondNumber) {\n  return firstNumber + secondNumber;\n}\n\nconsole.log(addNumbers(2, 3));`,
      callExample: '2 and 3'
    }),
    subtract: createArithmeticExercise({
      id: 'subtract',
      prompt:
        'Write a JavaScript function that accepts two numbers, subtracts the second from the first, and then log the result of calling it with 8 and 3.',
      hint:
        'Define a function with two parameters, return `firstNumber - secondNumber`, and log the result of calling it with `8` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the result of subtracting 3 from 8',
      successVerb: 'subtracted',
      modelAnswer: `function subtractNumbers(firstNumber, secondNumber) {\n  return firstNumber - secondNumber;\n}\n\nconsole.log(subtractNumbers(8, 3));`,
      callExample: '8 and 3'
    }),
    multiply: createArithmeticExercise({
      id: 'multiply',
      prompt:
        'Write a JavaScript function that accepts two numbers, multiplies them together, and then log the result of calling it with 4 and 3.',
      hint:
        'Define a function with two parameters, return `firstNumber * secondNumber`, and log the result of calling it with `4` and `3`.',
      expectedOutput: 12,
      resultDescription: 'the product of 4 and 3',
      successVerb: 'multiplied',
      modelAnswer: `function multiplyNumbers(firstNumber, secondNumber) {\n  return firstNumber * secondNumber;\n}\n\nconsole.log(multiplyNumbers(4, 3));`,
      callExample: '4 and 3'
    }),
    divide: createArithmeticExercise({
      id: 'divide',
      prompt:
        'Write a JavaScript function that accepts two numbers, divides the first by the second, and then log the result of calling it with 8 and 2.',
      hint:
        'Define a function with two parameters, return `firstNumber / secondNumber`, and log the result of calling it with `8` and `2`.',
      expectedOutput: 4,
      resultDescription: 'the result of dividing 8 by 2',
      successVerb: 'divided',
      modelAnswer: `function divideNumbers(firstNumber, secondNumber) {\n  return firstNumber / secondNumber;\n}\n\nconsole.log(divideNumbers(8, 2));`,
      callExample: '8 and 2'
    }),
    'loop-for': createLoopExercise({
      id: 'loop-for',
      prompt:
        'Use a `for` loop to log the numbers 1 through 10 to the console, one number per line.',
      hint:
        'Start your counter at 1, keep looping while it is less than or equal to 10, and increment it each time.',
      loopKind: 'for',
      modelAnswer: `for (let number = 1; number <= 10; number += 1) {\n  console.log(number);\n}`
    }),
    'loop-while': createLoopExercise({
      id: 'loop-while',
      prompt:
        'Use a `while` loop to log the numbers 1 through 10 to the console, one number per line.',
      hint:
        'Create a counter variable before the loop, keep looping while it is less than or equal to 10, and increment it inside the loop.',
      loopKind: 'while',
      modelAnswer: `let number = 1;\n\nwhile (number <= 10) {\n  console.log(number);\n  number += 1;\n}`
    }),
    'loop-foreach': createLoopExercise({
      id: 'loop-foreach',
      prompt:
        'Use `forEach` to log the numbers 1 through 10 to the console, one number per line.',
      hint:
        'Build an array of numbers 1 through 10, then call `.forEach(...)` and log each number from the callback.',
      loopKind: 'forEach',
      modelAnswer:
        `[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach((number) => {\n  console.log(number);\n});`
    }),
    calculator: createArithmeticExercise({
      id: 'calculator',
      prompt:
        'Write a JavaScript function that accepts two numbers, adds them together, and then log the result of calling it with 2 and 3.',
      hint:
        'Define a function with two parameters, return their sum, and log the result of calling it with `2` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the sum of 2 and 3',
      successVerb: 'added',
      modelAnswer: `function addNumbers(firstNumber, secondNumber) {\n  return firstNumber + secondNumber;\n}\n\nconsole.log(addNumbers(2, 3));`,
      callExample: '2 and 3'
    })
  },
  html: {
    'intro-snippet': createHtmlStructureExercise({
      id: 'intro-snippet',
      prompt: 'Create a small intro block with a heading, a paragraph, and a link.',
      hint:
        'Add one heading like `<h1>`, one paragraph like `<p>`, and one link with an `href` attribute.',
      modelAnswer:
        '<h1>Welcome to my first page</h1>\n<p>I am learning how HTML gives content its structure.</p>\n<a href="https://developer.mozilla.org/">Read more on MDN</a>'
    }),
    'favorite-list': createHtmlStructureExercise({
      id: 'favorite-list',
      prompt: 'Build a section with a heading and an unordered list that contains at least three list items.',
      hint:
        'Wrap the content in `<section>`, use a heading like `<h2>`, then add a `<ul>` with three `<li>` items.',
      modelAnswer:
        '<section>\n  <h2>Favorite snacks</h2>\n  <ul>\n    <li>Apples</li>\n    <li>Popcorn</li>\n    <li>Toast</li>\n  </ul>\n</section>'
    }),
    'image-card': createHtmlStructureExercise({
      id: 'image-card',
      prompt: 'Create an image card using `figure`, `img`, and `figcaption`, with meaningful alt text on the image.',
      hint:
        'Use `<figure>` as the wrapper, add `<img src=\"...\" alt=\"...\"></img>` or a self-closing image tag, and place a short caption in `<figcaption>`.',
      modelAnswer:
        '<figure>\n  <img src=\"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80\" alt=\"Sunlight falling across a mountain lake\">\n  <figcaption>A peaceful mountain lake at sunrise.</figcaption>\n</figure>'
    }),
    'contact-form': createHtmlStructureExercise({
      id: 'contact-form',
      prompt: 'Create a small contact form with a label, an input, and a button.',
      hint:
        'Use `<form>`, then include at least one `<label>`, one `<input>`, and one `<button>`.',
      modelAnswer:
        '<form>\n  <label for=\"email\">Email address</label>\n  <input id=\"email\" name=\"email\" type=\"email\" placeholder=\"you@example.com\">\n  <button type=\"submit\">Send</button>\n</form>'
    }),
    'semantic-page': createHtmlStructureExercise({
      id: 'semantic-page',
      prompt: 'Create a semantic page shell with `header`, `main`, `section`, and `footer`.',
      hint:
        'Use each semantic tag once, and place the `section` inside `main` so the page has a clear structure.',
      modelAnswer:
        '<header>\n  <h1>My practice page</h1>\n</header>\n<main>\n  <section>\n    <h2>About this page</h2>\n    <p>This section sits inside the main content area.</p>\n  </section>\n</main>\n<footer>\n  <p>Thanks for visiting.</p>\n</footer>'
    })
  },
  css: {
    'typography-warmup': createCssStyleExercise({
      id: 'typography-warmup',
      prompt: 'Style the page typography by changing the `body`, `h1`, and `p` rules.',
      hint:
        'Add separate rules for `body`, `h1`, and `p`, then change things like font, color, line-height, or spacing.',
      modelAnswer:
        'body {\n  font-family: Georgia, serif;\n  color: #243043;\n  line-height: 1.6;\n}\n\nh1 {\n  color: #0f4c81;\n  letter-spacing: 0.04em;\n}\n\np {\n  font-size: 1.05rem;\n  max-width: 60ch;\n}'
    }),
    'link-button-polish': createCssStyleExercise({
      id: 'link-button-polish',
      prompt: 'Style the links and buttons, including hover and focus states.',
      hint:
        'Create rules for `a`, `button`, `a:hover`, and either `button:focus` or `button:focus-visible`.',
      modelAnswer:
        'a {\n  color: #0f766e;\n  text-decoration-thickness: 2px;\n}\n\na:hover {\n  color: #115e59;\n}\n\nbutton {\n  background: #0f766e;\n  color: white;\n  border: none;\n  padding: 0.75rem 1rem;\n  border-radius: 999px;\n}\n\nbutton:focus-visible {\n  outline: 3px solid #99f6e4;\n  outline-offset: 3px;\n}'
    }),
    'card-styling': createCssStyleExercise({
      id: 'card-styling',
      prompt: 'Style the repeated `section` cards with spacing, a border, and a background.',
      hint:
        'Target `section` and add padding, border, border-radius, and a background color.',
      modelAnswer:
        'section {\n  padding: 1rem;\n  border: 1px solid #cbd5e1;\n  border-radius: 16px;\n  background: #f8fafc;\n  margin-bottom: 1rem;\n}'
    }),
    'flex-layout': createCssStyleExercise({
      id: 'flex-layout',
      prompt: 'Turn the card container into a wrapping flex layout with `display: flex`, `gap`, and wrapping.',
      hint:
        'Target the container element and add `display: flex`, `gap`, and `flex-wrap: wrap`.',
      modelAnswer:
        'main {\n  display: flex;\n  gap: 1rem;\n  flex-wrap: wrap;\n}\n\nsection {\n  flex: 1 1 220px;\n}'
    }),
    'mobile-tweak': createCssStyleExercise({
      id: 'mobile-tweak',
      prompt: 'Add a small `@media` rule that improves the layout on narrow screens.',
      hint:
        'Write an `@media` block with a smaller breakpoint, then adjust layout or spacing inside it.',
      modelAnswer:
        'main {\n  display: flex;\n  gap: 1rem;\n}\n\n@media (max-width: 700px) {\n  main {\n    flex-direction: column;\n  }\n\n  body {\n    padding: 1rem;\n  }\n}'
    })
  },
  python: {
    'hello-world': {
      id: 'hello-world',
      kind: 'hello-world',
      prompt: 'Write a Python function that prints "Hello, world!", then call the function.',
      hint: 'Define a function with `def`, place `print("Hello, world!")` inside it, and then call the function.',
      expectedOutput: ['Hello, world!'],
      modelAnswer: `def say_hello():\n    print("Hello, world!")\n\nsay_hello()`
    },
    'variables-and-types': createVariablesExercise({
      id: 'variables-and-types',
      prompt:
        'Define a Python number variable set to `7`, a string variable set to `"Ada"`, and a list variable with three scores. Then print the number, the string, and the list length on separate lines.',
      hint:
        'Create values such as `age = 7`, `name = "Ada"`, and `scores = [3, 5, 8]`, then print `age`, `name`, and `len(scores)`.',
      modelAnswer:
        'age = 7\nname = "Ada"\nscores = [3, 5, 8]\n\nprint(age)\nprint(name)\nprint(len(scores))'
    }),
    add: createArithmeticExercise({
      id: 'add',
      prompt:
        'Write a Python function that accepts two numbers, adds them together, and then print the result of calling it with 2 and 3.',
      hint:
        'Define a function with two parameters, return their sum, and print the result of calling it with `2` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the sum of 2 and 3',
      successVerb: 'added',
      modelAnswer:
        'def add_numbers(first_number, second_number):\n    return first_number + second_number\n\nprint(add_numbers(2, 3))',
      callExample: '2 and 3'
    }),
    subtract: createArithmeticExercise({
      id: 'subtract',
      prompt:
        'Write a Python function that accepts two numbers, subtracts the second from the first, and then print the result of calling it with 8 and 3.',
      hint:
        'Define a function with two parameters, return `first_number - second_number`, and print the result of calling it with `8` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the result of subtracting 3 from 8',
      successVerb: 'subtracted',
      modelAnswer:
        'def subtract_numbers(first_number, second_number):\n    return first_number - second_number\n\nprint(subtract_numbers(8, 3))',
      callExample: '8 and 3'
    }),
    multiply: createArithmeticExercise({
      id: 'multiply',
      prompt:
        'Write a Python function that accepts two numbers, multiplies them together, and then print the result of calling it with 4 and 3.',
      hint:
        'Define a function with two parameters, return `first_number * second_number`, and print the result of calling it with `4` and `3`.',
      expectedOutput: 12,
      resultDescription: 'the product of 4 and 3',
      successVerb: 'multiplied',
      modelAnswer:
        'def multiply_numbers(first_number, second_number):\n    return first_number * second_number\n\nprint(multiply_numbers(4, 3))',
      callExample: '4 and 3'
    }),
    divide: createArithmeticExercise({
      id: 'divide',
      prompt:
        'Write a Python function that accepts two numbers, divides the first by the second, and then print the result of calling it with 8 and 2.',
      hint:
        'Define a function with two parameters, return `first_number / second_number`, and print the result of calling it with `8` and `2`.',
      expectedOutput: 4,
      resultDescription: 'the result of dividing 8 by 2',
      successVerb: 'divided',
      modelAnswer:
        'def divide_numbers(first_number, second_number):\n    return first_number / second_number\n\nprint(divide_numbers(8, 2))',
      callExample: '8 and 2'
    }),
    'loop-for': createLoopExercise({
      id: 'loop-for',
      prompt: 'Use a `for` loop to print the numbers 1 through 10, one number per line.',
      hint: 'Use `range(1, 11)` and print each number inside the loop body.',
      loopKind: 'for',
      modelAnswer: 'for number in range(1, 11):\n    print(number)'
    }),
    'loop-while': createLoopExercise({
      id: 'loop-while',
      prompt: 'Use a `while` loop to print the numbers 1 through 10, one number per line.',
      hint:
        'Create a counter before the loop, keep looping while it is less than or equal to 10, and increment it inside the loop.',
      loopKind: 'while',
      modelAnswer:
        'number = 1\n\nwhile number <= 10:\n    print(number)\n    number += 1'
    }),
    calculator: createArithmeticExercise({
      id: 'calculator',
      prompt:
        'Write a Python function that accepts two numbers, adds them together, and then print the result of calling it with 2 and 3.',
      hint:
        'Define a function with two parameters, return their sum, and print the result of calling it with `2` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the sum of 2 and 3',
      successVerb: 'added',
      modelAnswer:
        'def add_numbers(first_number, second_number):\n    return first_number + second_number\n\nprint(add_numbers(2, 3))',
      callExample: '2 and 3'
    })
  },
  csharp: {
    'hello-world': {
      id: 'hello-world',
      kind: 'hello-world',
      prompt: 'Write a C# method that prints "Hello, world!" with `Console.WriteLine`, then call the method.',
      hint:
        'Define a method, place `Console.WriteLine("Hello, world!");` inside it, and then call the method.',
      expectedOutput: ['Hello, world!'],
      modelAnswer: `void SayHello()\n{\n    Console.WriteLine("Hello, world!");\n}\n\nSayHello();`
    },
    'variables-and-types': createVariablesExercise({
      id: 'variables-and-types',
      prompt:
        'Define a C# integer variable set to `7`, a string variable set to `"Ada"`, and an array variable with three scores. Then print the number, the string, and the array length on separate lines.',
      hint:
        'Use declarations such as `int age = 7;`, `string name = "Ada";`, and `int[] scores = new[] { 3, 5, 8 };`, then print `age`, `name`, and `scores.Length`.',
      modelAnswer:
        'int age = 7;\nstring name = "Ada";\nint[] scores = new[] { 3, 5, 8 };\n\nConsole.WriteLine(age);\nConsole.WriteLine(name);\nConsole.WriteLine(scores.Length);'
    }),
    add: createArithmeticExercise({
      id: 'add',
      prompt:
        'Write a C# method that accepts two numbers, adds them together, and then print the result of calling it with 2 and 3.',
      hint:
        'Define a method with two parameters, return their sum, and print the result of calling it with `2` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the sum of 2 and 3',
      successVerb: 'added',
      modelAnswer:
        'int AddNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber + secondNumber;\n}\n\nConsole.WriteLine(AddNumbers(2, 3));',
      callExample: '2 and 3'
    }),
    subtract: createArithmeticExercise({
      id: 'subtract',
      prompt:
        'Write a C# method that accepts two numbers, subtracts the second from the first, and then print the result of calling it with 8 and 3.',
      hint:
        'Define a method with two parameters, return `firstNumber - secondNumber`, and print the result of calling it with `8` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the result of subtracting 3 from 8',
      successVerb: 'subtracted',
      modelAnswer:
        'int SubtractNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber - secondNumber;\n}\n\nConsole.WriteLine(SubtractNumbers(8, 3));',
      callExample: '8 and 3'
    }),
    multiply: createArithmeticExercise({
      id: 'multiply',
      prompt:
        'Write a C# method that accepts two numbers, multiplies them together, and then print the result of calling it with 4 and 3.',
      hint:
        'Define a method with two parameters, return `firstNumber * secondNumber`, and print the result of calling it with `4` and `3`.',
      expectedOutput: 12,
      resultDescription: 'the product of 4 and 3',
      successVerb: 'multiplied',
      modelAnswer:
        'int MultiplyNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber * secondNumber;\n}\n\nConsole.WriteLine(MultiplyNumbers(4, 3));',
      callExample: '4 and 3'
    }),
    divide: createArithmeticExercise({
      id: 'divide',
      prompt:
        'Write a C# method that accepts two numbers, divides the first by the second, and then print the result of calling it with 8 and 2.',
      hint:
        'Define a method with two parameters, return `firstNumber / secondNumber`, and print the result of calling it with `8` and `2`.',
      expectedOutput: 4,
      resultDescription: 'the result of dividing 8 by 2',
      successVerb: 'divided',
      modelAnswer:
        'int DivideNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber / secondNumber;\n}\n\nConsole.WriteLine(DivideNumbers(8, 2));',
      callExample: '8 and 2'
    }),
    'loop-for': createLoopExercise({
      id: 'loop-for',
      prompt: 'Use a `for` loop to print the numbers 1 through 10 with `Console.WriteLine`, one number per line.',
      hint:
        'Start your counter at 1, keep looping while it is less than or equal to 10, and increment it each time.',
      loopKind: 'for',
      modelAnswer:
        'for (var number = 1; number <= 10; number += 1)\n{\n    Console.WriteLine(number);\n}'
    }),
    'loop-while': createLoopExercise({
      id: 'loop-while',
      prompt: 'Use a `while` loop to print the numbers 1 through 10 with `Console.WriteLine`, one number per line.',
      hint:
        'Create a counter variable before the loop, keep looping while it is less than or equal to 10, and increment it inside the loop.',
      loopKind: 'while',
      modelAnswer:
        'var number = 1;\n\nwhile (number <= 10)\n{\n    Console.WriteLine(number);\n    number += 1;\n}'
    }),
    'loop-foreach': createLoopExercise({
      id: 'loop-foreach',
      prompt: 'Use a `foreach` loop to print the numbers 1 through 10 with `Console.WriteLine`, one number per line.',
      hint:
        'Create a collection that contains the numbers 1 through 10, then iterate over it with `foreach`.',
      loopKind: 'foreach',
      modelAnswer:
        'foreach (var number in new[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 })\n{\n    Console.WriteLine(number);\n}'
    }),
    calculator: createArithmeticExercise({
      id: 'calculator',
      prompt:
        'Write a C# method that accepts two numbers, adds them together, and then print the result of calling it with 2 and 3.',
      hint:
        'Define a method with two parameters, return their sum, and print the result of calling it with `2` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the sum of 2 and 3',
      successVerb: 'added',
      modelAnswer:
        'int AddNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber + secondNumber;\n}\n\nConsole.WriteLine(AddNumbers(2, 3));',
      callExample: '2 and 3'
    })
  },
  java: {
    'hello-world': {
      id: 'hello-world',
      kind: 'hello-world',
      prompt: 'Write a Java method that prints "Hello, world!" with `System.out.println`, then call the method.',
      hint:
        'Define a method, place `System.out.println("Hello, world!");` inside it, and then call the method.',
      expectedOutput: ['Hello, world!'],
      modelAnswer: `void sayHello()\n{\n    System.out.println("Hello, world!");\n}\n\nsayHello();`
    },
    'variables-and-types': createVariablesExercise({
      id: 'variables-and-types',
      prompt:
        'Define a Java integer variable set to `7`, a string variable set to `"Ada"`, and an array variable with three scores. Then print the number, the string, and the array length on separate lines.',
      hint:
        'Use declarations such as `int age = 7;`, `String name = "Ada";`, and `int[] scores = new int[] { 3, 5, 8 };`, then print `age`, `name`, and `scores.length`.',
      modelAnswer:
        'int age = 7;\nString name = "Ada";\nint[] scores = new int[] { 3, 5, 8 };\n\nSystem.out.println(age);\nSystem.out.println(name);\nSystem.out.println(scores.length);'
    }),
    add: createArithmeticExercise({
      id: 'add',
      prompt:
        'Write a Java method that accepts two numbers, adds them together, and then print the result of calling it with 2 and 3.',
      hint:
        'Define a method with two parameters, return their sum, and print the result of calling it with `2` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the sum of 2 and 3',
      successVerb: 'added',
      modelAnswer:
        'int addNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber + secondNumber;\n}\n\nSystem.out.println(addNumbers(2, 3));',
      callExample: '2 and 3'
    }),
    subtract: createArithmeticExercise({
      id: 'subtract',
      prompt:
        'Write a Java method that accepts two numbers, subtracts the second from the first, and then print the result of calling it with 8 and 3.',
      hint:
        'Define a method with two parameters, return `firstNumber - secondNumber`, and print the result of calling it with `8` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the result of subtracting 3 from 8',
      successVerb: 'subtracted',
      modelAnswer:
        'int subtractNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber - secondNumber;\n}\n\nSystem.out.println(subtractNumbers(8, 3));',
      callExample: '8 and 3'
    }),
    multiply: createArithmeticExercise({
      id: 'multiply',
      prompt:
        'Write a Java method that accepts two numbers, multiplies them together, and then print the result of calling it with 4 and 3.',
      hint:
        'Define a method with two parameters, return `firstNumber * secondNumber`, and print the result of calling it with `4` and `3`.',
      expectedOutput: 12,
      resultDescription: 'the product of 4 and 3',
      successVerb: 'multiplied',
      modelAnswer:
        'int multiplyNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber * secondNumber;\n}\n\nSystem.out.println(multiplyNumbers(4, 3));',
      callExample: '4 and 3'
    }),
    divide: createArithmeticExercise({
      id: 'divide',
      prompt:
        'Write a Java method that accepts two numbers, divides the first by the second, and then print the result of calling it with 8 and 2.',
      hint:
        'Define a method with two parameters, return `firstNumber / secondNumber`, and print the result of calling it with `8` and `2`.',
      expectedOutput: 4,
      resultDescription: 'the result of dividing 8 by 2',
      successVerb: 'divided',
      modelAnswer:
        'int divideNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber / secondNumber;\n}\n\nSystem.out.println(divideNumbers(8, 2));',
      callExample: '8 and 2'
    }),
    'loop-for': createLoopExercise({
      id: 'loop-for',
      prompt: 'Use a `for` loop to print the numbers 1 through 10 with `System.out.println`, one number per line.',
      hint:
        'Start your counter at 1, keep looping while it is less than or equal to 10, and increment it each time.',
      loopKind: 'for',
      modelAnswer:
        'for (int number = 1; number <= 10; number += 1)\n{\n    System.out.println(number);\n}'
    }),
    'loop-while': createLoopExercise({
      id: 'loop-while',
      prompt: 'Use a `while` loop to print the numbers 1 through 10 with `System.out.println`, one number per line.',
      hint:
        'Create a counter variable before the loop, keep looping while it is less than or equal to 10, and increment it inside the loop.',
      loopKind: 'while',
      modelAnswer:
        'int number = 1;\n\nwhile (number <= 10)\n{\n    System.out.println(number);\n    number += 1;\n}'
    }),
    'loop-enhanced-for': createLoopExercise({
      id: 'loop-enhanced-for',
      prompt:
        'Use an enhanced `for` loop to print the numbers 1 through 10 with `System.out.println`, one number per line.',
      hint:
        'Create an `int[]` that contains the numbers 1 through 10, then iterate over it with an enhanced `for` loop.',
      loopKind: 'enhanced-for',
      modelAnswer:
        'for (int number : new int[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 })\n{\n    System.out.println(number);\n}'
    }),
    calculator: createArithmeticExercise({
      id: 'calculator',
      prompt:
        'Write a Java method that accepts two numbers, adds them together, and then print the result of calling it with 2 and 3.',
      hint:
        'Define a method with two parameters, return their sum, and print the result of calling it with `2` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the sum of 2 and 3',
      successVerb: 'added',
      modelAnswer:
        'int addNumbers(int firstNumber, int secondNumber)\n{\n    return firstNumber + secondNumber;\n}\n\nSystem.out.println(addNumbers(2, 3));',
      callExample: '2 and 3'
    })
  },
  go: {
    'hello-world': {
      id: 'hello-world',
      kind: 'hello-world',
      prompt: 'Write a Go function that prints "Hello, world!" with `fmt.Println`, then call the function.',
      hint:
        'Define a function, place `fmt.Println("Hello, world!")` inside it, and then call the function.',
      expectedOutput: ['Hello, world!'],
      modelAnswer: `func sayHello() {\n    fmt.Println("Hello, world!")\n}\n\nsayHello()`
    },
    'variables-and-types': createVariablesExercise({
      id: 'variables-and-types',
      prompt:
        'Define a Go number variable set to `7`, a string variable set to `"Ada"`, and a slice variable with three scores. Then print the number, the string, and the slice length on separate lines.',
      hint:
        'Use values such as `age := 7`, `name := "Ada"`, and `scores := []int{3, 5, 8}`, then print `age`, `name`, and `len(scores)`.',
      modelAnswer:
        'age := 7\nname := "Ada"\nscores := []int{3, 5, 8}\n\nfmt.Println(age)\nfmt.Println(name)\nfmt.Println(len(scores))'
    }),
    add: createArithmeticExercise({
      id: 'add',
      prompt:
        'Write a Go function that accepts two numbers, adds them together, and then print the result of calling it with 2 and 3.',
      hint:
        'Define a function with two parameters, return their sum, and print the result of calling it with `2` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the sum of 2 and 3',
      successVerb: 'added',
      modelAnswer:
        'func addNumbers(firstNumber int, secondNumber int) int {\n    return firstNumber + secondNumber\n}\n\nfmt.Println(addNumbers(2, 3))',
      callExample: '2 and 3'
    }),
    subtract: createArithmeticExercise({
      id: 'subtract',
      prompt:
        'Write a Go function that accepts two numbers, subtracts the second from the first, and then print the result of calling it with 8 and 3.',
      hint:
        'Define a function with two parameters, return `firstNumber - secondNumber`, and print the result of calling it with `8` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the result of subtracting 3 from 8',
      successVerb: 'subtracted',
      modelAnswer:
        'func subtractNumbers(firstNumber int, secondNumber int) int {\n    return firstNumber - secondNumber\n}\n\nfmt.Println(subtractNumbers(8, 3))',
      callExample: '8 and 3'
    }),
    multiply: createArithmeticExercise({
      id: 'multiply',
      prompt:
        'Write a Go function that accepts two numbers, multiplies them together, and then print the result of calling it with 4 and 3.',
      hint:
        'Define a function with two parameters, return `firstNumber * secondNumber`, and print the result of calling it with `4` and `3`.',
      expectedOutput: 12,
      resultDescription: 'the product of 4 and 3',
      successVerb: 'multiplied',
      modelAnswer:
        'func multiplyNumbers(firstNumber int, secondNumber int) int {\n    return firstNumber * secondNumber\n}\n\nfmt.Println(multiplyNumbers(4, 3))',
      callExample: '4 and 3'
    }),
    divide: createArithmeticExercise({
      id: 'divide',
      prompt:
        'Write a Go function that accepts two numbers, divides the first by the second, and then print the result of calling it with 8 and 2.',
      hint:
        'Define a function with two parameters, return `firstNumber / secondNumber`, and print the result of calling it with `8` and `2`.',
      expectedOutput: 4,
      resultDescription: 'the result of dividing 8 by 2',
      successVerb: 'divided',
      modelAnswer:
        'func divideNumbers(firstNumber int, secondNumber int) int {\n    return firstNumber / secondNumber\n}\n\nfmt.Println(divideNumbers(8, 2))',
      callExample: '8 and 2'
    }),
    'loop-for-clause': createLoopExercise({
      id: 'loop-for-clause',
      prompt: 'Use a classic `for` loop to print the numbers 1 through 10 with `fmt.Println`, one number per line.',
      hint:
        'Start your counter at 1, keep looping while it is less than or equal to 10, and increment it each time.',
      loopKind: 'for-clause',
      modelAnswer:
        'for number := 1; number <= 10; number += 1 {\n    fmt.Println(number)\n}'
    }),
    'loop-for-condition': createLoopExercise({
      id: 'loop-for-condition',
      prompt:
        'Use a condition-only `for` loop to print the numbers 1 through 10 with `fmt.Println`, one number per line.',
      hint:
        'Create a counter variable before the loop, keep looping while it is less than or equal to 10, and increment it inside the loop.',
      loopKind: 'for-condition',
      modelAnswer:
        'number := 1\n\nfor number <= 10 {\n    fmt.Println(number)\n    number += 1\n}'
    }),
    'loop-for-range': createLoopExercise({
      id: 'loop-for-range',
      prompt:
        'Use a `for range` loop to print the numbers 1 through 10 with `fmt.Println`, one number per line.',
      hint:
        'Create a slice that contains the numbers 1 through 10, then iterate over it with `range`.',
      loopKind: 'for-range',
      modelAnswer:
        'for _, number := range []int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10} {\n    fmt.Println(number)\n}'
    }),
    calculator: createArithmeticExercise({
      id: 'calculator',
      prompt:
        'Write a Go function that accepts two numbers, adds them together, and then print the result of calling it with 2 and 3.',
      hint:
        'Define a function with two parameters, return their sum, and print the result of calling it with `2` and `3`.',
      expectedOutput: 5,
      resultDescription: 'the sum of 2 and 3',
      successVerb: 'added',
      modelAnswer:
        'func addNumbers(firstNumber int, secondNumber int) int {\n    return firstNumber + secondNumber\n}\n\nfmt.Println(addNumbers(2, 3))',
      callExample: '2 and 3'
    })
  }
};

const PLAYGROUNDS = {
  javascript: {
    console: {
      id: 'console',
      prompt: 'Try any JavaScript you like here. This playground is best for console output and quick experiments.'
    }
  },
  python: {
    console: {
      id: 'console',
      prompt: 'Try any Python you like here. This playground is best for print output and quick experiments.'
    }
  },
  csharp: {
    console: {
      id: 'console',
      prompt: 'Try any C# you like here. This playground is best for Console.WriteLine output and quick experiments.'
    }
  },
  java: {
    console: {
      id: 'console',
      prompt: 'Try any Java you like here. This playground is best for System.out.println output and quick experiments.'
    }
  },
  go: {
    console: {
      id: 'console',
      prompt: 'Try any Go you like here. This playground is best for fmt.Println output and quick experiments.'
    }
  }
};

function formatConsoleValue(value) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || value == null) {
    return String(value);
  }

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function countParameters(parameterSource) {
  const source = String(parameterSource || '').trim();
  if (!source) return 0;
  return source
    .split(',')
    .map((parameter) => parameter.trim())
    .filter(Boolean).length;
}

function detectDefinedFunctions(answer) {
  const definitions = new Map();
  const source = String(answer || '');

  const declarationPattern = /function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/g;
  let declarationMatch = declarationPattern.exec(source);
  while (declarationMatch) {
    definitions.set(declarationMatch[1], {
      name: declarationMatch[1],
      parameterCount: countParameters(declarationMatch[2])
    });
    declarationMatch = declarationPattern.exec(source);
  }

  const assignedPattern =
    /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\s*\(([^)]*)\)|\(([^)]*)\)\s*=>|([A-Za-z_$][\w$]*)\s*=>)/g;
  let assignedMatch = assignedPattern.exec(source);
  while (assignedMatch) {
    const parameterSource = assignedMatch[2] ?? assignedMatch[3] ?? assignedMatch[4] ?? '';
    definitions.set(assignedMatch[1], {
      name: assignedMatch[1],
      parameterCount: countParameters(parameterSource)
    });
    assignedMatch = assignedPattern.exec(source);
  }

  return [...definitions.values()];
}

function detectInvokedFunctionNames(answer, definedNames) {
  const source = String(answer || '');

  return definedNames.filter((name) => {
    const matches = source.match(new RegExp(`\\b${name}\\s*\\(`, 'g')) ?? [];
    return matches.length > 1 || (!source.includes(`function ${name}(`) && matches.length > 0);
  });
}

function detectCSharpDefinedMethods(answer) {
  return extractCSharpMethodBlocks(answer).map((methodBlock) => ({
    name: methodBlock.name,
    parameterCount: methodBlock.parameterCount
  }));
}

function detectInvokedCSharpMethodNames(answer, definedMethods) {
  const source = String(answer || '');
  const invocationCounts = new Map();
  const declarationCounts = new Map();

  for (const definition of definedMethods) {
    const declarationCount = declarationCounts.get(definition.name) ?? 0;
    declarationCounts.set(definition.name, declarationCount + 1);

    const invocationMatches = source.match(new RegExp(`\\b${definition.name}\\s*\\(`, 'g')) ?? [];
    invocationCounts.set(definition.name, invocationMatches.length);
  }

  return [...new Set(definedMethods.map((definition) => definition.name))].filter((name) => {
    return (invocationCounts.get(name) ?? 0) > (declarationCounts.get(name) ?? 0);
  });
}

function detectJavaDefinedMethods(answer) {
  return extractJavaMethodBlocks(answer).map((methodBlock) => ({
    name: methodBlock.name,
    parameterCount: methodBlock.parameterCount
  }));
}

function detectInvokedJavaMethodNames(answer, definedMethods) {
  const source = String(answer || '');
  const invocationCounts = new Map();
  const declarationCounts = new Map();

  for (const definition of definedMethods) {
    const declarationCount = declarationCounts.get(definition.name) ?? 0;
    declarationCounts.set(definition.name, declarationCount + 1);

    const invocationMatches = source.match(new RegExp(`\\b${definition.name}\\s*\\(`, 'g')) ?? [];
    invocationCounts.set(definition.name, invocationMatches.length);
  }

  return [...new Set(definedMethods.map((definition) => definition.name))].filter((name) => {
    return (invocationCounts.get(name) ?? 0) > (declarationCounts.get(name) ?? 0);
  });
}

function detectGoDefinedFunctions(answer) {
  return extractGoFunctionBlocks(answer).map((functionBlock) => ({
    name: functionBlock.name,
    parameterCount: functionBlock.parameterCount
  }));
}

function detectInvokedGoFunctionNames(answer, definedFunctions) {
  const source = String(answer || '');
  const invocationCounts = new Map();
  const declarationCounts = new Map();

  for (const definition of definedFunctions) {
    const declarationCount = declarationCounts.get(definition.name) ?? 0;
    declarationCounts.set(definition.name, declarationCount + 1);

    const invocationMatches = source.match(new RegExp(`\\b${definition.name}\\s*\\(`, 'g')) ?? [];
    invocationCounts.set(definition.name, invocationMatches.length);
  }

  return [...new Set(definedFunctions.map((definition) => definition.name))].filter((name) => {
    return (invocationCounts.get(name) ?? 0) > (declarationCounts.get(name) ?? 0);
  });
}

function formatDetectedVariableDetails(names, kindLabel, missingDetails) {
  if (!names.length) return missingDetails;

  return `Found ${kindLabel} variable${names.length === 1 ? '' : 's'} ${names.join(', ')}.`;
}

function collectNamedMatches(source, patterns) {
  const names = new Set();

  for (const pattern of patterns) {
    const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
    const expression = new RegExp(pattern.source, flags);
    let match = expression.exec(source);

    while (match) {
      const name = String(match[1] || '').trim();
      if (name) names.add(name);
      if (expression.lastIndex === match.index) {
        expression.lastIndex += 1;
      }
      match = expression.exec(source);
    }
  }

  return [...names];
}

function isJavaScriptNumberLiteral(source) {
  return /^-?\d+(?:\.\d+)?$/.test(String(source || '').trim());
}

function isJavaScriptStringLiteral(source) {
  return /^(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[\s\S]*`)$/.test(String(source || '').trim());
}

function isJavaScriptArrayLiteral(source) {
  return /^\[[\s\S]*\]$/.test(String(source || '').trim());
}

function detectJavaScriptVariableKinds(answer) {
  const source = String(answer || '');
  const numberVariables = [];
  const stringVariables = [];
  const collectionVariables = [];
  const declarationPattern = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([^;\n]+)/g;
  let declarationMatch = declarationPattern.exec(source);

  while (declarationMatch) {
    const name = declarationMatch[1];
    const valueSource = declarationMatch[2].trim();

    if (isJavaScriptNumberLiteral(valueSource)) {
      numberVariables.push(name);
    } else if (isJavaScriptStringLiteral(valueSource)) {
      stringVariables.push(name);
    } else if (isJavaScriptArrayLiteral(valueSource)) {
      collectionVariables.push(name);
    }

    declarationMatch = declarationPattern.exec(source);
  }

  return {
    numberVariables: [...new Set(numberVariables)],
    stringVariables: [...new Set(stringVariables)],
    collectionVariables: [...new Set(collectionVariables)]
  };
}

function detectPythonVariableKinds(assignedVariables) {
  const numberVariables = [];
  const stringVariables = [];
  const collectionVariables = [];

  for (const assignedVariable of assignedVariables) {
    if (assignedVariable.kind === 'number') {
      numberVariables.push(assignedVariable.name);
    } else if (assignedVariable.kind === 'string') {
      stringVariables.push(assignedVariable.name);
    } else if (assignedVariable.kind === 'list') {
      collectionVariables.push(assignedVariable.name);
    }
  }

  return {
    numberVariables: [...new Set(numberVariables)],
    stringVariables: [...new Set(stringVariables)],
    collectionVariables: [...new Set(collectionVariables)]
  };
}

function detectCSharpVariableKinds(answer) {
  const source = String(answer || '');

  return {
    numberVariables: collectNamedMatches(source, [
      /\b(?:var|sbyte|byte|short|ushort|int|uint|long|ulong|float|double|decimal)\s+([A-Za-z_]\w*)\s*=\s*-?\d+(?:\.\d+)?(?:[mMdDfFlLuU]+)?\s*;/g
    ]),
    stringVariables: collectNamedMatches(source, [
      /\b(?:var|string)\s+([A-Za-z_]\w*)\s*=\s*"(?:[^"\\]|\\.)*"\s*;/g
    ]),
    collectionVariables: collectNamedMatches(source, [
      /\b(?:var|[A-Za-z_][\w<>\[\],.?]*\[\]|(?:List|IList|IEnumerable)<[^>]+>)\s+([A-Za-z_]\w*)\s*=\s*(?:new\s*\[\]\s*\{[\s\S]*?\}|new\s+[A-Za-z_][\w<>\[\],.?]*\s*\[\]\s*\{[\s\S]*?\}|new\s+List<[^>]+>\s*\{[\s\S]*?\})\s*;/g
    ])
  };
}

function detectJavaVariableKinds(answer) {
  const source = String(answer || '');

  return {
    numberVariables: collectNamedMatches(source, [
      /\b(?:var|byte|short|int|long|float|double)\s+([A-Za-z_]\w*)\s*=\s*-?\d+(?:\.\d+)?(?:[dDfFlL])?\s*;/g
    ]),
    stringVariables: collectNamedMatches(source, [
      /\b(?:var|String)\s+([A-Za-z_]\w*)\s*=\s*"(?:[^"\\]|\\.)*"\s*;/g
    ]),
    collectionVariables: collectNamedMatches(source, [
      /\b(?:var|[A-Za-z_][\w<>\[\],.?]*\[\]|List<[^>]+>)\s+([A-Za-z_]\w*)\s*=\s*(?:new\s+[A-Za-z_][\w<>\[\],.?]*\s*\[\]\s*\{[\s\S]*?\}|Arrays\.asList\s*\([\s\S]*?\)|List\.of\s*\([\s\S]*?\))\s*;/g
    ])
  };
}

function detectGoVariableKinds(answer) {
  const source = String(answer || '');

  return {
    numberVariables: collectNamedMatches(source, [
      /\bvar\s+([A-Za-z_]\w*)\s+(?:int|int8|int16|int32|int64|uint|uint8|uint16|uint32|uint64|float32|float64)\s*=\s*-?\d+(?:\.\d+)?\b/g,
      /\b([A-Za-z_]\w*)\s*:=\s*-?\d+(?:\.\d+)?\b/g
    ]),
    stringVariables: collectNamedMatches(source, [
      /\bvar\s+([A-Za-z_]\w*)\s+string\s*=\s*"(?:[^"\\]|\\.)*"/g,
      /\b([A-Za-z_]\w*)\s*:=\s*"(?:[^"\\]|\\.)*"/g
    ]),
    collectionVariables: collectNamedMatches(source, [
      /\bvar\s+([A-Za-z_]\w*)\s+(?:\[\]|\[\d+\])[A-Za-z_][\w*]*\s*=\s*(?:\[\]|\[\d+\])[A-Za-z_][\w*]*\s*\{[\s\S]*?\}/g,
      /\b([A-Za-z_]\w*)\s*:=\s*(?:\[\]|\[\d+\])[A-Za-z_][\w*]*\s*\{[\s\S]*?\}/g
    ])
  };
}

function getVariablesExerciseChecks({ numberVariables, stringVariables, collectionVariables, expectedOutput, outputMatches, executionError }) {
  return [
    buildCheck(
      'defines-number-variable',
      'Defines a number variable',
      numberVariables.length > 0,
      formatDetectedVariableDetails(numberVariables, 'number', 'Define a variable that stores the number `7`.')
    ),
    buildCheck(
      'defines-string-variable',
      'Defines a string variable',
      stringVariables.length > 0,
      formatDetectedVariableDetails(stringVariables, 'string', 'Define a variable that stores the string `"Ada"`.')
    ),
    buildCheck(
      'defines-collection-variable',
      'Defines an array/list/slice variable',
      collectionVariables.length > 0,
      formatDetectedVariableDetails(
        collectionVariables,
        'array/list/slice',
        'Define an array, list, or slice variable with exactly three items.'
      )
    ),
    buildCheck(
      'prints-expected-values',
      'Prints 7, Ada, and 3',
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected values exactly.'
        : executionError
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${expectedOutput.join('\\n') || '(none)'}`
    )
  ];
}

function extractCSharpMethodBlocks(answer) {
  const source = String(answer || '');
  const methodBlocks = [];
  const methodPattern =
    /(?:^|\n)\s*(?:(?:public|private|internal|protected|static|virtual|override|async|sealed|new|partial)\s+)*(?:[A-Za-z_][\w<>\[\],.?]*|void)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{/g;

  let methodMatch = methodPattern.exec(source);
  while (methodMatch) {
    const leadingWhitespace = methodMatch[0].match(/^\s*/)?.[0].length ?? 0;
    const start = methodMatch.index + leadingWhitespace;
    const openingBraceIndex = methodMatch.index + methodMatch[0].lastIndexOf('{');
    let depth = 0;
    let end = -1;

    for (let index = openingBraceIndex; index < source.length; index += 1) {
      const character = source[index];
      if (character === '{') {
        depth += 1;
      } else if (character === '}') {
        depth -= 1;
        if (depth === 0) {
          end = index + 1;
          break;
        }
      }
    }

    if (end === -1) {
      break;
    }

    methodBlocks.push({
      name: methodMatch[1],
      parameterCount: countParameters(methodMatch[2]),
      start,
      end,
      code: source.slice(start, end)
    });

    methodPattern.lastIndex = end;
    methodMatch = methodPattern.exec(source);
  }

  return methodBlocks;
}

function extractJavaMethodBlocks(answer) {
  const source = String(answer || '');
  const methodBlocks = [];
  const methodPattern =
    /(?:^|\n)\s*(?:(?:public|private|protected|static|final|abstract|synchronized|native|strictfp)\s+)*(?:[A-Za-z_][\w<>\[\],.?]*|void)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:throws\s+[A-Za-z_][\w.,\s<>]*)?\s*\{/g;

  let methodMatch = methodPattern.exec(source);
  while (methodMatch) {
    const leadingWhitespace = methodMatch[0].match(/^\s*/)?.[0].length ?? 0;
    const start = methodMatch.index + leadingWhitespace;
    const openingBraceIndex = methodMatch.index + methodMatch[0].lastIndexOf('{');
    let depth = 0;
    let end = -1;

    for (let index = openingBraceIndex; index < source.length; index += 1) {
      const character = source[index];
      if (character === '{') {
        depth += 1;
      } else if (character === '}') {
        depth -= 1;
        if (depth === 0) {
          end = index + 1;
          break;
        }
      }
    }

    if (end === -1) {
      break;
    }

    methodBlocks.push({
      name: methodMatch[1],
      parameterCount: countParameters(methodMatch[2]),
      start,
      end,
      code: source.slice(start, end)
    });

    methodPattern.lastIndex = end;
    methodMatch = methodPattern.exec(source);
  }

  return methodBlocks;
}

function extractGoFunctionBlocks(answer) {
  const source = String(answer || '');
  const functionBlocks = [];
  const functionPattern =
    /(?:^|\n)\s*func\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:\([^)]*\)|[A-Za-z_][\w\[\]*]*)?\s*\{/g;

  let functionMatch = functionPattern.exec(source);
  while (functionMatch) {
    const leadingWhitespace = functionMatch[0].match(/^\s*/)?.[0].length ?? 0;
    const start = functionMatch.index + leadingWhitespace;
    const openingBraceIndex = functionMatch.index + functionMatch[0].lastIndexOf('{');
    let depth = 0;
    let end = -1;

    for (let index = openingBraceIndex; index < source.length; index += 1) {
      const character = source[index];
      if (character === '{') {
        depth += 1;
      } else if (character === '}') {
        depth -= 1;
        if (depth === 0) {
          end = index + 1;
          break;
        }
      }
    }

    if (end === -1) {
      break;
    }

    functionBlocks.push({
      name: functionMatch[1],
      parameterCount: countParameters(functionMatch[2]),
      start,
      end,
      code: source.slice(start, end)
    });

    functionPattern.lastIndex = end;
    functionMatch = functionPattern.exec(source);
  }

  return functionBlocks;
}

function buildCheck(id, label, passed, details) {
  return { id, label, passed, details };
}

function serializeExecutionError(error) {
  const errorName =
    error && typeof error === 'object' && 'name' in error ? String(error.name) : 'Error';
  const errorMessage =
    error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error);

  return {
    name: errorName,
    message: errorMessage
  };
}

function normalizePythonAnalysis(analysis) {
  return {
    stdout: Array.isArray(analysis?.stdout) ? analysis.stdout.map((line) => String(line)) : [],
    definedFunctions: Array.isArray(analysis?.definedFunctions)
      ? analysis.definedFunctions
          .filter((definition) => definition && typeof definition === 'object')
          .map((definition) => ({
            name: String(definition.name || ''),
            parameterCount: Number(definition.parameterCount || 0)
          }))
          .filter((definition) => definition.name)
      : [],
    calledNames: Array.isArray(analysis?.calledNames)
      ? analysis.calledNames.map((name) => String(name)).filter(Boolean)
      : [],
    loopKinds: Array.isArray(analysis?.loopKinds)
      ? analysis.loopKinds.map((loopKind) => String(loopKind)).filter(Boolean)
      : [],
    assignedVariables: Array.isArray(analysis?.assignedVariables)
      ? analysis.assignedVariables
          .filter((assignedVariable) => assignedVariable && typeof assignedVariable === 'object')
          .map((assignedVariable) => ({
            name: String(assignedVariable.name || ''),
            kind: String(assignedVariable.kind || '')
          }))
          .filter((assignedVariable) => assignedVariable.name && assignedVariable.kind)
      : [],
    error: analysis?.error ? serializeExecutionError(analysis.error) : null
  };
}

function parseCSharpExecutionError(errorOutput) {
  const lines = String(errorOutput || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const firstLine =
    lines.find((line) => /error\s+CS\d+:/.test(line) || /^[A-Za-z_][\w.]+:\s+/.test(line)) ??
    lines.find((line) => !/^Unhandled Exception:?$/i.test(line) && !/^FATAL UNHANDLED EXCEPTION:?$/i.test(line)) ??
    null;

  if (!firstLine) return null;

  const compilerMatch = firstLine.match(/error\s+(CS\d+):\s*(.+)$/);
  if (compilerMatch) {
    return {
      name: compilerMatch[1],
      message: compilerMatch[2]
    };
  }

  const runtimeMatch = firstLine.match(/^([A-Za-z_][\w.]+):\s*(.+)$/);
  if (runtimeMatch) {
    return {
      name: runtimeMatch[1],
      message: runtimeMatch[2]
    };
  }

  return null;
}

function buildCSharpProgram(answer) {
  const source = String(answer || '');
  const methodBlocks = extractCSharpMethodBlocks(source);
  const topLevelParts = [];
  let cursor = 0;

  for (const methodBlock of methodBlocks) {
    topLevelParts.push(source.slice(cursor, methodBlock.start));
    cursor = methodBlock.end;
  }

  topLevelParts.push(source.slice(cursor));

  const topLevelStatements = topLevelParts
    .join('\n')
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .join('\n');

  const normalizedMethodBlocks = methodBlocks.map((methodBlock) => {
    const trimmedCode = methodBlock.code.trim();
    if (/^\s*(?:(?:public|private|internal|protected|static|virtual|override|async|sealed|new|partial)\s+)*static\s+/.test(trimmedCode)) {
      return trimmedCode;
    }

    return trimmedCode.replace(
      /^(\s*(?:(?:public|private|internal|protected|virtual|override|async|sealed|new|partial)\s+)*)/,
      '$1static '
    );
  });

  const programLines = [
    'using System;',
    '',
    'public static class ScriptHost',
    '{',
    '  public static void Main()',
    '  {'
  ];

  if (topLevelStatements) {
    programLines.push(...topLevelStatements.split(/\r?\n/).map((line) => `    ${line}`));
  }

  programLines.push('  }');

  if (normalizedMethodBlocks.length) {
    programLines.push('');
    normalizedMethodBlocks.forEach((methodBlock, index) => {
      programLines.push(...methodBlock.split(/\r?\n/).map((line) => `  ${line}`));
      if (index < normalizedMethodBlocks.length - 1) {
        programLines.push('');
      }
    });
  }

  programLines.push('}');

  return programLines.join('\n');
}

function parseJavaExecutionError(errorOutput) {
  const lines = String(errorOutput || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const runtimeLine = lines.find((line) => /^Exception in thread "[^"]+" [A-Za-z_$][\w.$]*(?::.*)?$/.test(line));
  if (runtimeLine) {
    const runtimeMatch = runtimeLine.match(/^Exception in thread "[^"]+" ([A-Za-z_$][\w.$]*)(?::\s*(.+))?$/);
    if (runtimeMatch) {
      return {
        name: runtimeMatch[1],
        message: runtimeMatch[2] ?? 'Java execution failed.'
      };
    }
  }

  const compilerLine = lines.find((line) => /\berror:\s+/.test(line));
  if (compilerLine) {
    return {
      name: 'CompilationError',
      message: compilerLine.replace(/^.*?\berror:\s+/, '')
    };
  }

  const exceptionLine = lines.find((line) => /^[A-Za-z_$][\w.$]*(?::\s*.+)?$/.test(line));
  if (exceptionLine) {
    const exceptionMatch = exceptionLine.match(/^([A-Za-z_$][\w.$]*)(?::\s*(.+))?$/);
    if (exceptionMatch) {
      return {
        name: exceptionMatch[1],
        message: exceptionMatch[2] ?? 'Java execution failed.'
      };
    }
  }

  return null;
}

function parseGoExecutionError(errorOutput) {
  const lines = String(errorOutput || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const panicLine = lines.find((line) => /^panic:\s*/.test(line));
  if (panicLine) {
    return {
      name: 'panic',
      message: panicLine.replace(/^panic:\s*/, '') || 'Go execution failed.'
    };
  }

  const compilerLine = lines.find((line) => /:\d+:\d+:\s+/.test(line));
  if (compilerLine) {
    return {
      name: 'CompilationError',
      message: compilerLine.replace(/^.*:\d+:\d+:\s+/, '')
    };
  }

  const goRunLine = lines.find((line) => /^exit status \d+/.test(line));
  if (goRunLine) {
    return {
      name: 'RuntimeError',
      message: goRunLine
    };
  }

  if (!lines.length) return null;

  return {
    name: 'Error',
    message: lines[0]
  };
}

function buildJavaProgram(answer) {
  const source = String(answer || '');
  const methodBlocks = extractJavaMethodBlocks(source);
  const topLevelParts = [];
  let cursor = 0;

  for (const methodBlock of methodBlocks) {
    topLevelParts.push(source.slice(cursor, methodBlock.start));
    cursor = methodBlock.end;
  }

  topLevelParts.push(source.slice(cursor));

  const importLines = [];
  const topLevelStatements = [];
  const uniqueImports = new Set();

  for (const line of topLevelParts.join('\n').split(/\r?\n/)) {
    if (!line.trim()) continue;

    if (/^\s*import\s+[A-Za-z_$][\w.$]*(?:\.\*)?;\s*$/.test(line)) {
      const normalizedImport = line.trim();
      if (!uniqueImports.has(normalizedImport)) {
        uniqueImports.add(normalizedImport);
        importLines.push(normalizedImport);
      }
      continue;
    }

    topLevelStatements.push(line);
  }

  const normalizedMethodBlocks = methodBlocks.map((methodBlock) => {
    const trimmedCode = methodBlock.code.trim();
    if (/^\s*(?:(?:public|private|protected|final|abstract|synchronized|native|strictfp)\s+)*static\s+/.test(trimmedCode)) {
      return trimmedCode;
    }

    return trimmedCode.replace(
      /^(\s*(?:(?:public|private|protected|final|abstract|synchronized|native|strictfp)\s+)*)/,
      '$1static '
    );
  });

  const programLines = [];

  if (importLines.length) {
    programLines.push(...importLines, '');
  }

  programLines.push('public class ScriptHost', '{', '  public static void main(String[] args)', '  {');

  if (topLevelStatements.length) {
    programLines.push(...topLevelStatements.map((line) => `    ${line}`));
  }

  programLines.push('  }');

  if (normalizedMethodBlocks.length) {
    programLines.push('');
    normalizedMethodBlocks.forEach((methodBlock, index) => {
      programLines.push(...methodBlock.split(/\r?\n/).map((line) => `  ${line}`));
      if (index < normalizedMethodBlocks.length - 1) {
        programLines.push('');
      }
    });
  }

  programLines.push('}');

  return programLines.join('\n');
}

function buildGoProgram(answer) {
  const source = String(answer || '');
  const functionBlocks = extractGoFunctionBlocks(source);
  const topLevelParts = [];
  let cursor = 0;

  for (const functionBlock of functionBlocks) {
    topLevelParts.push(source.slice(cursor, functionBlock.start));
    cursor = functionBlock.end;
  }

  topLevelParts.push(source.slice(cursor));

  const importPaths = new Set();
  let topLevelSource = topLevelParts.join('\n');

  topLevelSource = topLevelSource.replace(/^\s*package\s+\w+\s*$/gm, '');
  topLevelSource = topLevelSource.replace(/^\s*import\s+"([^"]+)"\s*$/gm, (_, importPath) => {
    importPaths.add(importPath);
    return '';
  });
  topLevelSource = topLevelSource.replace(/^\s*import\s*\(\s*([\s\S]*?)^\s*\)\s*$/gm, (_, importBlock) => {
    String(importBlock || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .forEach((line) => {
        const importMatch = line.match(/^"([^"]+)"$/);
        if (importMatch) {
          importPaths.add(importMatch[1]);
        }
      });

    return '';
  });

  if (/\bfmt\./.test(source)) {
    importPaths.add('fmt');
  }

  const topLevelStatements = topLevelSource
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .join('\n');

  const programLines = ['package main'];
  const imports = [...importPaths];

  if (imports.length === 1) {
    programLines.push('', `import "${imports[0]}"`);
  } else if (imports.length > 1) {
    programLines.push('', 'import (');
    imports.sort().forEach((importPath) => {
      programLines.push(`    "${importPath}"`);
    });
    programLines.push(')');
  }

  programLines.push('', 'func main() {');

  if (topLevelStatements) {
    programLines.push(...topLevelStatements.split(/\r?\n/).map((line) => `    ${line}`));
  }

  programLines.push('}');

  if (functionBlocks.length) {
    programLines.push('');
    functionBlocks.forEach((functionBlock, index) => {
      programLines.push(...functionBlock.code.trim().split(/\r?\n/));
      if (index < functionBlocks.length - 1) {
        programLines.push('');
      }
    });
  }

  return programLines.join('\n');
}

function runJavaScriptExercise(answer) {
  const stdout = [];
  const context = vm.createContext({
    console: {
      log: (...args) => {
        stdout.push(args.map(formatConsoleValue).join(' '));
      }
    }
  });

  const script = new vm.Script(String(answer || ''), {
    filename: 'language-exercise.js'
  });

  script.runInContext(context, { timeout: EXECUTION_TIMEOUT_MS });

  return { stdout };
}

function runJavaScriptPlayground(answer) {
  const stdout = [];
  const context = vm.createContext({
    console: {
      log: (...args) => {
        stdout.push(args.map(formatConsoleValue).join(' '));
      }
    }
  });

  const script = new vm.Script(String(answer || ''), {
    filename: 'language-playground.js'
  });

  script.runInContext(context, { timeout: EXECUTION_TIMEOUT_MS });

  return { stdout };
}

function runPythonSnippet(answer) {
  const execution = spawnSync('python3', ['-I', '-c', PYTHON_WRAPPER], {
    input: String(answer || ''),
    encoding: 'utf8',
    timeout: EXECUTION_TIMEOUT_MS,
    maxBuffer: PYTHON_MAX_BUFFER_BYTES
  });

  if (execution.error) {
    return {
      stdout: [],
      definedFunctions: [],
      calledNames: [],
      loopKinds: [],
      assignedVariables: [],
      error: serializeExecutionError(execution.error)
    };
  }

  try {
    return normalizePythonAnalysis(JSON.parse(execution.stdout || '{}'));
  } catch (error) {
    return {
      stdout: [],
      definedFunctions: [],
      calledNames: [],
      loopKinds: [],
      assignedVariables: [],
      error: serializeExecutionError(error)
    };
  }
}

function runCSharpSnippet(answer) {
  const tempDirectory = mkdtempSync(join(tmpdir(), 'tech-knowledge-coach-csharp-'));
  const sourcePath = join(tempDirectory, 'Program.cs');
  const executablePath = join(tempDirectory, 'Program.exe');

  try {
    writeFileSync(sourcePath, buildCSharpProgram(answer), 'utf8');

    const compilation = spawnSync('mcs', [`-out:${executablePath}`, sourcePath], {
      encoding: 'utf8',
      timeout: CSHARP_EXECUTION_TIMEOUT_MS,
      maxBuffer: CSHARP_MAX_BUFFER_BYTES
    });

    if (compilation.error) {
      return {
        stdout: [],
        error: serializeExecutionError(compilation.error)
      };
    }

    const compilationError = parseCSharpExecutionError(
      [compilation.stdout, compilation.stderr].filter(Boolean).join('\n')
    );
    if (compilation.status !== 0 || compilationError) {
      return {
        stdout: [],
        error: compilationError ?? {
          name: 'CompilationError',
          message: 'C# compilation failed.'
        }
      };
    }

    const execution = spawnSync('mono', [executablePath], {
      encoding: 'utf8',
      timeout: CSHARP_EXECUTION_TIMEOUT_MS,
      maxBuffer: CSHARP_MAX_BUFFER_BYTES
    });

    if (execution.error) {
      return {
        stdout: [],
        error: serializeExecutionError(execution.error)
      };
    }

    return {
      stdout: String(execution.stdout || '')
        .split(/\r?\n/)
        .filter((line, index, lines) => !(index === lines.length - 1 && line === '')),
      error: parseCSharpExecutionError([execution.stdout, execution.stderr].filter(Boolean).join('\n'))
    };
  } finally {
    rmSync(tempDirectory, { recursive: true, force: true });
  }
}

function runJavaSnippet(answer) {
  const tempDirectory = mkdtempSync(join(tmpdir(), 'tech-knowledge-coach-java-'));
  const sourcePath = join(tempDirectory, 'ScriptHost.java');

  try {
    writeFileSync(sourcePath, buildJavaProgram(answer), 'utf8');

    const compilation = spawnSync('javac', ['ScriptHost.java'], {
      cwd: tempDirectory,
      encoding: 'utf8',
      timeout: JAVA_EXECUTION_TIMEOUT_MS,
      maxBuffer: JAVA_MAX_BUFFER_BYTES
    });

    if (compilation.error) {
      return {
        stdout: [],
        error: serializeExecutionError(compilation.error)
      };
    }

    const compilationError = parseJavaExecutionError(
      [compilation.stdout, compilation.stderr].filter(Boolean).join('\n')
    );
    if (compilation.status !== 0 || compilationError) {
      return {
        stdout: [],
        error: compilationError ?? {
          name: 'CompilationError',
          message: 'Java compilation failed.'
        }
      };
    }

    const execution = spawnSync('java', ['-cp', tempDirectory, 'ScriptHost'], {
      encoding: 'utf8',
      timeout: JAVA_EXECUTION_TIMEOUT_MS,
      maxBuffer: JAVA_MAX_BUFFER_BYTES
    });

    if (execution.error) {
      return {
        stdout: [],
        error: serializeExecutionError(execution.error)
      };
    }

    return {
      stdout: String(execution.stdout || '')
        .split(/\r?\n/)
        .filter((line, index, lines) => !(index === lines.length - 1 && line === '')),
      error: parseJavaExecutionError([execution.stdout, execution.stderr].filter(Boolean).join('\n'))
    };
  } finally {
    rmSync(tempDirectory, { recursive: true, force: true });
  }
}

function runGoSnippet(answer) {
  const tempDirectory = mkdtempSync(join(tmpdir(), 'tech-knowledge-coach-go-'));
  const sourcePath = join(tempDirectory, 'main.go');

  try {
    writeFileSync(sourcePath, buildGoProgram(answer), 'utf8');

    const execution = spawnSync('go', ['run', 'main.go'], {
      cwd: tempDirectory,
      encoding: 'utf8',
      timeout: GO_EXECUTION_TIMEOUT_MS,
      maxBuffer: GO_MAX_BUFFER_BYTES
    });

    if (execution.error) {
      return {
        stdout: [],
        error: serializeExecutionError(execution.error)
      };
    }

    const error = parseGoExecutionError([execution.stdout, execution.stderr].filter(Boolean).join('\n'));

    return {
      stdout: String(execution.stdout || '')
        .split(/\r?\n/)
        .filter((line, index, lines) => !(index === lines.length - 1 && line === '')),
      error:
        execution.status === 0
          ? null
          : error ?? {
              name: 'CompilationError',
              message: 'Go execution failed.'
            }
    };
  } finally {
    rmSync(tempDirectory, { recursive: true, force: true });
  }
}

function getOutputMatch(stdout, expectedOutput) {
  return (
    stdout.length === expectedOutput.length &&
    stdout.every((line, index) => line === expectedOutput[index])
  );
}

function getDefinedFunctionNames(definitions) {
  return definitions.map((definition) => definition.name);
}

function getInvokedDefinedFunctionNames(calledNames, definedNames) {
  return [...new Set(calledNames.filter((name) => definedNames.includes(name)))];
}

function evaluateJavaScriptHelloWorld(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const stdout = [];

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout,
      error: null,
      summary: 'Type a JavaScript snippet first so we can run it.',
      checks: [
        buildCheck('defines-function', 'Defines a function', false, 'Add a function before running the exercise.'),
        buildCheck('calls-function', 'Calls the function', false, 'Invoke the function after defining it.'),
        buildCheck('prints-hello-world', 'Prints Hello, world!', false, 'The program needs to print the expected output.')
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const definedFunctions = detectDefinedFunctions(trimmedAnswer);
  const definedNames = getDefinedFunctionNames(definedFunctions);
  const invokedNames = detectInvokedFunctionNames(trimmedAnswer, definedNames);

  try {
    const execution = runJavaScriptExercise(trimmedAnswer);
    stdout.push(...execution.stdout);
  } catch (error) {
    return {
      passed: false,
      stdout,
      error: serializeExecutionError(error),
      summary: 'JavaScript execution failed before the checks could pass.',
      checks: [
        buildCheck(
          'defines-function',
          'Defines a function',
          definedNames.length > 0,
          definedNames.length > 0 ? `Found function ${definedNames[0]}.` : 'No function definition was detected.'
        ),
        buildCheck(
          'calls-function',
          'Calls the function',
          invokedNames.length > 0,
          invokedNames.length > 0 ? `Detected a call to ${invokedNames[0]}.` : 'The defined function does not appear to be called.'
        ),
        buildCheck(
          'prints-hello-world',
          'Prints Hello, world!',
          false,
          'Execution stopped before the expected output could be confirmed.'
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const expectedOutput = exercise.expectedOutput ?? [];
  const checks = [
    buildCheck(
      'defines-function',
      'Defines a function',
      definedNames.length > 0,
      definedNames.length > 0
        ? `Found function ${definedNames.join(', ')}.`
        : 'No function definition was detected in the submitted code.'
    ),
    buildCheck(
      'calls-function',
      'Calls the function',
      invokedNames.length > 0,
      invokedNames.length > 0
        ? `Detected a call to ${invokedNames.join(', ')}.`
        : 'Define a function and call it after the definition.'
    ),
    buildCheck(
      'prints-hello-world',
      'Prints Hello, world!',
      getOutputMatch(stdout, expectedOutput),
      getOutputMatch(stdout, expectedOutput)
        ? 'The console output matches the expected text exactly.'
        : `Expected stdout: ${expectedOutput.join('\\n') || '(none)'}`
    )
  ];

  const passed = checks.every((check) => check.passed);

  return {
    passed,
    stdout,
    error: null,
    summary: passed
      ? 'All checks passed. Your function ran and printed the expected output.'
      : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateJavaScriptArithmeticExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const stdout = [];
  const expectedLine = exercise.expectedOutput?.[0] ?? '(none)';

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout,
      error: null,
      summary: 'Type a JavaScript snippet first so we can run it.',
      checks: [
        buildCheck('defines-function', 'Defines a function', false, 'Add a function before running the exercise.'),
        buildCheck(
          'accepts-two-parameters',
          'Accepts two parameters',
          false,
          'Your function should take two numbers, like `firstNumber` and `secondNumber`.'
        ),
        buildCheck(
          'calls-function',
          'Calls the function',
          false,
          `Invoke the function with ${exercise.callExample} after defining it.`
        ),
        buildCheck(
          'prints-expected-result',
          `Prints ${expectedLine}`,
          false,
          `The program needs to print ${exercise.resultDescription}.`
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const definedFunctions = detectDefinedFunctions(trimmedAnswer);
  const definedNames = getDefinedFunctionNames(definedFunctions);
  const invokedNames = detectInvokedFunctionNames(trimmedAnswer, definedNames);
  const hasTwoParameters = definedFunctions.some((definition) => definition.parameterCount >= 2);

  try {
    const execution = runJavaScriptExercise(trimmedAnswer);
    stdout.push(...execution.stdout);
  } catch (error) {
    return {
      passed: false,
      stdout,
      error: serializeExecutionError(error),
      summary: 'JavaScript execution failed before the checks could pass.',
      checks: [
        buildCheck(
          'defines-function',
          'Defines a function',
          definedFunctions.length > 0,
          definedFunctions.length > 0
            ? `Found function ${definedFunctions[0].name}.`
            : 'No function definition was detected.'
        ),
        buildCheck(
          'accepts-two-parameters',
          'Accepts two parameters',
          hasTwoParameters,
          hasTwoParameters
            ? 'Detected a function with at least two parameters.'
            : 'No function with two parameters was detected.'
        ),
        buildCheck(
          'calls-function',
          'Calls the function',
          invokedNames.length > 0,
          invokedNames.length > 0 ? `Detected a call to ${invokedNames[0]}.` : 'The defined function does not appear to be called.'
        ),
        buildCheck(
          'prints-expected-result',
          `Prints ${expectedLine}`,
          false,
          'Execution stopped before the expected output could be confirmed.'
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const expectedOutput = exercise.expectedOutput ?? [];
  const outputMatches = getOutputMatch(stdout, expectedOutput);
  const checks = [
    buildCheck(
      'defines-function',
      'Defines a function',
      definedFunctions.length > 0,
      definedFunctions.length > 0
        ? `Found function ${definedNames.join(', ')}.`
        : 'No function definition was detected in the submitted code.'
    ),
    buildCheck(
      'accepts-two-parameters',
      'Accepts two parameters',
      hasTwoParameters,
      hasTwoParameters
        ? 'Detected a function with at least two parameters.'
        : 'Define your function with two parameters before adding the numbers.'
    ),
    buildCheck(
      'calls-function',
      'Calls the function',
      invokedNames.length > 0,
      invokedNames.length > 0
        ? `Detected a call to ${invokedNames.join(', ')}.`
        : `Define the function and call it with ${exercise.callExample}.`
    ),
    buildCheck(
      'prints-expected-result',
      `Prints ${expectedLine}`,
      outputMatches,
      outputMatches
        ? 'The console output matches the expected total exactly.'
        : `Expected stdout: ${expectedOutput.join('\\n') || '(none)'}`
    )
  ];

  const passed = checks.every((check) => check.passed);

  return {
    passed,
    stdout,
    error: null,
    summary: passed
      ? `All checks passed. Your function ${exercise.successVerb} the numbers and printed the expected result.`
      : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateJavaScriptVariablesExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const expectedOutput = exercise.expectedOutput ?? [];

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a JavaScript snippet first so we can run it.',
      checks: getVariablesExerciseChecks({
        numberVariables: [],
        stringVariables: [],
        collectionVariables: [],
        expectedOutput,
        outputMatches: false,
        executionError: null
      }),
      modelAnswer: exercise.modelAnswer
    };
  }

  const detectedVariables = detectJavaScriptVariableKinds(trimmedAnswer);

  try {
    const execution = runJavaScriptExercise(trimmedAnswer);
    const outputMatches = getOutputMatch(execution.stdout, expectedOutput);
    const checks = getVariablesExerciseChecks({
      ...detectedVariables,
      expectedOutput,
      outputMatches,
      executionError: null
    });
    const passed = checks.every((check) => check.passed);

    return {
      passed,
      stdout: execution.stdout,
      error: null,
      summary: passed
        ? 'All checks passed. Your variables were defined and printed in the expected order.'
        : 'Code executed, but one or more exercise checks failed.',
      checks,
      modelAnswer: exercise.modelAnswer
    };
  } catch (error) {
    return {
      passed: false,
      stdout: [],
      error: serializeExecutionError(error),
      summary: 'JavaScript execution failed before the checks could pass.',
      checks: getVariablesExerciseChecks({
        ...detectedVariables,
        expectedOutput,
        outputMatches: false,
        executionError: error
      }),
      modelAnswer: exercise.modelAnswer
    };
  }
}

function detectLoopType(answer, loopKind) {
  const source = String(answer || '');

  if (loopKind === 'enhanced-for') {
    return /\bfor\s*\([^)]*:[^)]*\)/.test(source);
  }

  if (loopKind === 'for') {
    return /\bfor\s*\([^)]*;[^)]*;[^)]*\)/.test(source);
  }

  if (loopKind === 'while') {
    return /\bwhile\s*\(/.test(source);
  }

  if (loopKind === 'forEach') {
    return /\.forEach\s*\(/.test(source);
  }

  if (loopKind === 'foreach') {
    return /\bforeach\s*\(/.test(source);
  }

  if (loopKind === 'for-clause') {
    return /\bfor\s+[^{}]*;[^{}]*;[^{}]*\{/.test(source);
  }

  if (loopKind === 'for-condition') {
    return source
      .split(/\r?\n/)
      .some((line) => /^\s*for\s+.+\{\s*$/.test(line) && !line.includes(';') && !/\brange\b/.test(line));
  }

  if (loopKind === 'for-range') {
    return /\bfor\s+[^{}]*\brange\b[^{}]*\{/.test(source);
  }

  return false;
}

function getLoopTypeLabel(loopKind) {
  if (loopKind === 'for-clause') return 'Uses classic for loop';
  if (loopKind === 'for-condition') return 'Uses condition-only for loop';
  if (loopKind === 'for-range') return 'Uses for range loop';
  if (loopKind === 'enhanced-for') return 'Uses enhanced for loop';
  if (loopKind === 'forEach') return 'Uses forEach';
  if (loopKind === 'foreach') return 'Uses foreach loop';
  return `Uses ${loopKind} loop`;
}

function getLoopTypeDetails(loopKind) {
  if (loopKind === 'for-clause') {
    return 'Use Go\'s classic `for init; condition; post` loop for this variation.';
  }

  if (loopKind === 'for-condition') {
    return 'Use Go\'s condition-only `for` loop for this variation.';
  }

  if (loopKind === 'for-range') {
    return 'Use `for ... range` to iterate through the numbers for this variation.';
  }

  if (loopKind === 'enhanced-for') {
    return 'Use an enhanced `for` loop for this variation.';
  }

  if (loopKind === 'forEach') {
    return 'Use `.forEach(...)` to iterate through the numbers.';
  }

  if (loopKind === 'foreach') {
    return 'Use a `foreach` loop for this variation.';
  }

  return `Use a \`${loopKind}\` loop for this variation.`;
}

function stripHtmlComments(answer) {
  return String(answer || '').replace(/<!--[\s\S]*?-->/g, '');
}

function stripCssComments(answer) {
  return String(answer || '').replace(/\/\*[\s\S]*?\*\//g, '');
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasHtmlTag(answer, tagName) {
  return new RegExp(`<${escapeRegExp(tagName)}\\b[^>]*>`, 'i').test(stripHtmlComments(answer));
}

function countHtmlTags(answer, tagName) {
  return stripHtmlComments(answer).match(new RegExp(`<${escapeRegExp(tagName)}\\b[^>]*>`, 'gi'))?.length ?? 0;
}

function hasHtmlTagWithAttribute(answer, tagName, attributeName) {
  return new RegExp(
    `<${escapeRegExp(tagName)}\\b[^>]*\\b${escapeRegExp(attributeName)}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+)`,
    'i'
  ).test(stripHtmlComments(answer));
}

function hasMeaningfulImageAlt(answer) {
  const source = stripHtmlComments(answer);
  const altMatch =
    source.match(/<img\b[^>]*\balt\s*=\s*"([^"]*)"/i) ??
    source.match(/<img\b[^>]*\balt\s*=\s*'([^']*)'/i) ??
    source.match(/<img\b[^>]*\balt\s*=\s*([^\s>]+)/i);

  if (!altMatch) return false;

  return String(altMatch[1] || '').trim().length >= 4;
}

function getHtmlStructureChecks(answer, exercise) {
  const trimmedAnswer = stripHtmlComments(answer).trim();

  if (exercise.id === 'intro-snippet') {
    return [
      buildCheck(
        'has-heading',
        'Adds a heading',
        hasHtmlTag(trimmedAnswer, 'h1') || hasHtmlTag(trimmedAnswer, 'h2'),
        hasHtmlTag(trimmedAnswer, 'h1') || hasHtmlTag(trimmedAnswer, 'h2')
          ? 'Found a heading element.'
          : 'Add a heading such as `<h1>` or `<h2>`.'
      ),
      buildCheck(
        'has-paragraph',
        'Adds a paragraph',
        hasHtmlTag(trimmedAnswer, 'p'),
        hasHtmlTag(trimmedAnswer, 'p') ? 'Found a paragraph element.' : 'Add a `<p>` element with some text.'
      ),
      buildCheck(
        'has-link',
        'Adds a link',
        hasHtmlTagWithAttribute(trimmedAnswer, 'a', 'href'),
        hasHtmlTagWithAttribute(trimmedAnswer, 'a', 'href')
          ? 'Found a link with an `href` attribute.'
          : 'Add an `<a>` element with an `href` attribute.'
      )
    ];
  }

  if (exercise.id === 'favorite-list') {
    return [
      buildCheck(
        'has-section',
        'Uses a section wrapper',
        hasHtmlTag(trimmedAnswer, 'section'),
        hasHtmlTag(trimmedAnswer, 'section') ? 'Found a `<section>` wrapper.' : 'Wrap the content in a `<section>` element.'
      ),
      buildCheck(
        'has-heading',
        'Adds a heading',
        hasHtmlTag(trimmedAnswer, 'h1') || hasHtmlTag(trimmedAnswer, 'h2') || hasHtmlTag(trimmedAnswer, 'h3'),
        hasHtmlTag(trimmedAnswer, 'h1') || hasHtmlTag(trimmedAnswer, 'h2') || hasHtmlTag(trimmedAnswer, 'h3')
          ? 'Found a heading for the list.'
          : 'Add a heading like `<h2>` above the list.'
      ),
      buildCheck(
        'has-unordered-list',
        'Uses an unordered list',
        hasHtmlTag(trimmedAnswer, 'ul'),
        hasHtmlTag(trimmedAnswer, 'ul') ? 'Found a `<ul>` element.' : 'Add a `<ul>` for the favorite items.'
      ),
      buildCheck(
        'has-three-items',
        'Adds at least three list items',
        countHtmlTags(trimmedAnswer, 'li') >= 3,
        countHtmlTags(trimmedAnswer, 'li') >= 3
          ? `Found ${countHtmlTags(trimmedAnswer, 'li')} list items.`
          : 'Add at least three `<li>` items.'
      )
    ];
  }

  if (exercise.id === 'image-card') {
    return [
      buildCheck(
        'has-figure',
        'Uses a figure wrapper',
        hasHtmlTag(trimmedAnswer, 'figure'),
        hasHtmlTag(trimmedAnswer, 'figure') ? 'Found a `<figure>` element.' : 'Wrap the image card in a `<figure>` element.'
      ),
      buildCheck(
        'has-image',
        'Adds an image',
        hasHtmlTag(trimmedAnswer, 'img'),
        hasHtmlTag(trimmedAnswer, 'img') ? 'Found an `<img>` element.' : 'Add an `<img>` element.'
      ),
      buildCheck(
        'has-alt',
        'Uses meaningful alt text',
        hasMeaningfulImageAlt(trimmedAnswer),
        hasMeaningfulImageAlt(trimmedAnswer)
          ? 'Found non-empty alt text on the image.'
          : 'Add descriptive `alt` text to the `<img>` element.'
      ),
      buildCheck(
        'has-caption',
        'Adds a figcaption',
        hasHtmlTag(trimmedAnswer, 'figcaption'),
        hasHtmlTag(trimmedAnswer, 'figcaption')
          ? 'Found a `<figcaption>` element.'
          : 'Add a `<figcaption>` to describe the image.'
      )
    ];
  }

  if (exercise.id === 'contact-form') {
    return [
      buildCheck(
        'has-form',
        'Uses a form',
        hasHtmlTag(trimmedAnswer, 'form'),
        hasHtmlTag(trimmedAnswer, 'form') ? 'Found a `<form>` element.' : 'Add a `<form>` element.'
      ),
      buildCheck(
        'has-label',
        'Adds a label',
        hasHtmlTag(trimmedAnswer, 'label'),
        hasHtmlTag(trimmedAnswer, 'label') ? 'Found a `<label>` element.' : 'Add a `<label>` for the form field.'
      ),
      buildCheck(
        'has-input',
        'Adds an input',
        hasHtmlTag(trimmedAnswer, 'input'),
        hasHtmlTag(trimmedAnswer, 'input') ? 'Found an `<input>` element.' : 'Add an `<input>` element.'
      ),
      buildCheck(
        'has-button',
        'Adds a button',
        hasHtmlTag(trimmedAnswer, 'button'),
        hasHtmlTag(trimmedAnswer, 'button') ? 'Found a `<button>` element.' : 'Add a `<button>` so the form can be submitted.'
      )
    ];
  }

  return [
    buildCheck(
      'has-header',
      'Uses a header',
      hasHtmlTag(trimmedAnswer, 'header'),
      hasHtmlTag(trimmedAnswer, 'header') ? 'Found a `<header>` element.' : 'Add a `<header>` element.'
    ),
    buildCheck(
      'has-main',
      'Uses a main region',
      hasHtmlTag(trimmedAnswer, 'main'),
      hasHtmlTag(trimmedAnswer, 'main') ? 'Found a `<main>` element.' : 'Add a `<main>` element.'
    ),
    buildCheck(
      'has-section',
      'Uses a section',
      hasHtmlTag(trimmedAnswer, 'section'),
      hasHtmlTag(trimmedAnswer, 'section') ? 'Found a `<section>` element.' : 'Add a `<section>` inside the page content.'
    ),
    buildCheck(
      'has-footer',
      'Uses a footer',
      hasHtmlTag(trimmedAnswer, 'footer'),
      hasHtmlTag(trimmedAnswer, 'footer') ? 'Found a `<footer>` element.' : 'Add a `<footer>` element.'
    )
  ];
}

function hasCssSelector(answer, selector) {
  return new RegExp(`${escapeRegExp(selector)}\\s*\\{[\\s\\S]*?\\}`, 'i').test(stripCssComments(answer));
}

function selectorHasCssProperty(answer, selector, property) {
  return new RegExp(`${escapeRegExp(selector)}\\s*\\{[\\s\\S]*?\\b${escapeRegExp(property)}\\s*:`, 'i').test(
    stripCssComments(answer)
  );
}

function hasAnyCssProperty(answer, propertyNames) {
  const source = stripCssComments(answer);
  return propertyNames.some((propertyName) => new RegExp(`\\b${escapeRegExp(propertyName)}\\s*:`, 'i').test(source));
}

function hasMediaQuery(answer) {
  return /@media\b/i.test(stripCssComments(answer));
}

function getCssStyleChecks(answer, exercise) {
  const trimmedAnswer = stripCssComments(answer).trim();

  if (exercise.id === 'typography-warmup') {
    return [
      buildCheck(
        'styles-body',
        'Styles the body',
        hasCssSelector(trimmedAnswer, 'body'),
        hasCssSelector(trimmedAnswer, 'body') ? 'Found a `body` rule.' : 'Add a `body { ... }` rule.'
      ),
      buildCheck(
        'styles-heading',
        'Styles the heading',
        hasCssSelector(trimmedAnswer, 'h1'),
        hasCssSelector(trimmedAnswer, 'h1') ? 'Found an `h1` rule.' : 'Add an `h1 { ... }` rule.'
      ),
      buildCheck(
        'styles-paragraph',
        'Styles the paragraph',
        hasCssSelector(trimmedAnswer, 'p'),
        hasCssSelector(trimmedAnswer, 'p') ? 'Found a `p` rule.' : 'Add a `p { ... }` rule.'
      ),
      buildCheck(
        'uses-typography-property',
        'Changes typography or spacing',
        hasAnyCssProperty(trimmedAnswer, ['font-family', 'font-size', 'line-height', 'color', 'letter-spacing']),
        hasAnyCssProperty(trimmedAnswer, ['font-family', 'font-size', 'line-height', 'color', 'letter-spacing'])
          ? 'Found typography-related properties.'
          : 'Try changing font, size, line-height, letter-spacing, or color.'
      )
    ];
  }

  if (exercise.id === 'link-button-polish') {
    return [
      buildCheck(
        'styles-link',
        'Styles links',
        hasCssSelector(trimmedAnswer, 'a'),
        hasCssSelector(trimmedAnswer, 'a') ? 'Found an `a` rule.' : 'Add an `a { ... }` rule.'
      ),
      buildCheck(
        'styles-button',
        'Styles buttons',
        hasCssSelector(trimmedAnswer, 'button'),
        hasCssSelector(trimmedAnswer, 'button') ? 'Found a `button` rule.' : 'Add a `button { ... }` rule.'
      ),
      buildCheck(
        'styles-hover',
        'Adds a hover state',
        hasCssSelector(trimmedAnswer, 'a:hover') || hasCssSelector(trimmedAnswer, 'button:hover'),
        hasCssSelector(trimmedAnswer, 'a:hover') || hasCssSelector(trimmedAnswer, 'button:hover')
          ? 'Found a hover rule.'
          : 'Add `:hover` to a link or button rule.'
      ),
      buildCheck(
        'styles-focus',
        'Adds a focus state',
        hasCssSelector(trimmedAnswer, 'a:focus') ||
          hasCssSelector(trimmedAnswer, 'a:focus-visible') ||
          hasCssSelector(trimmedAnswer, 'button:focus') ||
          hasCssSelector(trimmedAnswer, 'button:focus-visible'),
        hasCssSelector(trimmedAnswer, 'a:focus') ||
          hasCssSelector(trimmedAnswer, 'a:focus-visible') ||
          hasCssSelector(trimmedAnswer, 'button:focus') ||
          hasCssSelector(trimmedAnswer, 'button:focus-visible')
          ? 'Found a focus rule.'
          : 'Add `:focus` or `:focus-visible` so keyboard users get a clear state.'
      )
    ];
  }

  if (exercise.id === 'card-styling') {
    return [
      buildCheck(
        'styles-section',
        'Targets the cards',
        hasCssSelector(trimmedAnswer, 'section'),
        hasCssSelector(trimmedAnswer, 'section') ? 'Found a `section` rule.' : 'Style the repeated `section` cards.'
      ),
      buildCheck(
        'adds-spacing',
        'Adds spacing',
        selectorHasCssProperty(trimmedAnswer, 'section', 'padding') || selectorHasCssProperty(trimmedAnswer, 'section', 'margin'),
        selectorHasCssProperty(trimmedAnswer, 'section', 'padding') || selectorHasCssProperty(trimmedAnswer, 'section', 'margin')
          ? 'Found spacing on the card rule.'
          : 'Add spacing such as `padding` or `margin` to the cards.'
      ),
      buildCheck(
        'adds-border',
        'Adds a border',
        selectorHasCssProperty(trimmedAnswer, 'section', 'border'),
        selectorHasCssProperty(trimmedAnswer, 'section', 'border')
          ? 'Found a border on the card rule.'
          : 'Add a `border` to the cards.'
      ),
      buildCheck(
        'adds-background',
        'Adds a background',
        selectorHasCssProperty(trimmedAnswer, 'section', 'background') ||
          selectorHasCssProperty(trimmedAnswer, 'section', 'background-color'),
        selectorHasCssProperty(trimmedAnswer, 'section', 'background') ||
          selectorHasCssProperty(trimmedAnswer, 'section', 'background-color')
          ? 'Found a background color on the card rule.'
          : 'Add `background` or `background-color` to the cards.'
      )
    ];
  }

  if (exercise.id === 'flex-layout') {
    return [
      buildCheck(
        'targets-container',
        'Targets the container',
        hasCssSelector(trimmedAnswer, 'main'),
        hasCssSelector(trimmedAnswer, 'main') ? 'Found a `main` rule.' : 'Target the card container, such as `main`.'
      ),
      buildCheck(
        'uses-flex',
        'Uses flex layout',
        selectorHasCssProperty(trimmedAnswer, 'main', 'display') && /main\s*\{[\s\S]*?display\s*:\s*flex\b/i.test(trimmedAnswer),
        selectorHasCssProperty(trimmedAnswer, 'main', 'display') && /main\s*\{[\s\S]*?display\s*:\s*flex\b/i.test(trimmedAnswer)
          ? 'Found `display: flex` on the container.'
          : 'Add `display: flex` to the container.'
      ),
      buildCheck(
        'adds-gap',
        'Adds a gap',
        selectorHasCssProperty(trimmedAnswer, 'main', 'gap'),
        selectorHasCssProperty(trimmedAnswer, 'main', 'gap')
          ? 'Found a `gap` on the container.'
          : 'Add a `gap` between the cards.'
      ),
      buildCheck(
        'allows-wrap',
        'Allows wrapping',
        selectorHasCssProperty(trimmedAnswer, 'main', 'flex-wrap'),
        selectorHasCssProperty(trimmedAnswer, 'main', 'flex-wrap')
          ? 'Found `flex-wrap` on the container.'
          : 'Add `flex-wrap: wrap` so the cards can wrap.'
      )
    ];
  }

  return [
    buildCheck(
      'uses-media-query',
      'Adds a media query',
      hasMediaQuery(trimmedAnswer),
      hasMediaQuery(trimmedAnswer) ? 'Found an `@media` rule.' : 'Add an `@media` block for narrower screens.'
    ),
    buildCheck(
      'adjusts-layout',
      'Adjusts layout in the media query',
      /@media[\s\S]*?(flex-direction|grid-template-columns|padding|gap)\s*:/i.test(trimmedAnswer),
      /@media[\s\S]*?(flex-direction|grid-template-columns|padding|gap)\s*:/i.test(trimmedAnswer)
        ? 'Found layout changes inside the media query.'
        : 'Change layout or spacing inside the `@media` block.'
    )
  ];
}

function evaluateHtmlStructureExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Add some HTML first so we can check the structure.',
      checks: getHtmlStructureChecks('', exercise),
      modelAnswer: exercise.modelAnswer
    };
  }

  const checks = getHtmlStructureChecks(trimmedAnswer, exercise);
  const passed = checks.every((check) => check.passed);

  return {
    passed,
    stdout: [],
    error: null,
    summary: passed
      ? 'All checks passed. Your HTML structure matches the exercise goals.'
      : 'Your HTML is on the page, but one or more structure checks still need attention.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateCssStyleExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Add some CSS first so we can check the styling goals.',
      checks: getCssStyleChecks('', exercise),
      modelAnswer: exercise.modelAnswer
    };
  }

  const checks = getCssStyleChecks(trimmedAnswer, exercise);
  const passed = checks.every((check) => check.passed);

  return {
    passed,
    stdout: [],
    error: null,
    summary: passed
      ? 'All checks passed. Your CSS covers the styling goals for this exercise.'
      : 'Your CSS was checked, but one or more styling goals still need attention.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateJavaScriptLoopExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const stdout = [];
  const expectedOutput = exercise.expectedOutput ?? [];
  const loopDetected = detectLoopType(trimmedAnswer, exercise.loopKind);

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout,
      error: null,
      summary: 'Type a JavaScript snippet first so we can run it.',
      checks: [
        buildCheck('uses-loop-style', getLoopTypeLabel(exercise.loopKind), false, getLoopTypeDetails(exercise.loopKind)),
        buildCheck(
          'prints-range',
          'Prints 1 through 10',
          false,
          'The program should log each number from 1 to 10 on its own line.'
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  try {
    const execution = runJavaScriptExercise(trimmedAnswer);
    stdout.push(...execution.stdout);
  } catch (error) {
    return {
      passed: false,
      stdout,
      error: serializeExecutionError(error),
      summary: 'JavaScript execution failed before the checks could pass.',
      checks: [
        buildCheck(
          'uses-loop-style',
          getLoopTypeLabel(exercise.loopKind),
          loopDetected,
          loopDetected ? `Detected the expected ${exercise.loopKind} syntax.` : getLoopTypeDetails(exercise.loopKind)
        ),
        buildCheck(
          'prints-range',
          'Prints 1 through 10',
          false,
          'Execution stopped before the expected output could be confirmed.'
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const outputMatches = getOutputMatch(stdout, expectedOutput);
  const checks = [
    buildCheck(
      'uses-loop-style',
      getLoopTypeLabel(exercise.loopKind),
      loopDetected,
      loopDetected ? `Detected the expected ${exercise.loopKind} syntax.` : getLoopTypeDetails(exercise.loopKind)
    ),
    buildCheck(
      'prints-range',
      'Prints 1 through 10',
      outputMatches,
      outputMatches
        ? 'The console output matches the expected sequence exactly.'
        : `Expected stdout: ${expectedOutput.join('\\n') || '(none)'}`
    )
  ];

  const passed = checks.every((check) => check.passed);

  return {
    passed,
    stdout,
    error: null,
    summary: passed
      ? 'All checks passed. Your loop logged the numbers 1 through 10.'
      : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluatePythonHelloWorld(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Python snippet first so we can run it.',
      checks: [
        buildCheck('defines-function', 'Defines a function', false, 'Add a function before running the exercise.'),
        buildCheck('calls-function', 'Calls the function', false, 'Invoke the function after defining it.'),
        buildCheck('prints-hello-world', 'Prints Hello, world!', false, 'The program needs to print the expected output.')
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const execution = runPythonSnippet(trimmedAnswer);
  const definedNames = getDefinedFunctionNames(execution.definedFunctions);
  const invokedNames = getInvokedDefinedFunctionNames(execution.calledNames, definedNames);
  const outputMatches = getOutputMatch(execution.stdout, exercise.expectedOutput ?? []);

  const checks = [
    buildCheck(
      'defines-function',
      'Defines a function',
      definedNames.length > 0,
      definedNames.length > 0 ? `Found function ${definedNames.join(', ')}.` : 'No function definition was detected.'
    ),
    buildCheck(
      'calls-function',
      'Calls the function',
      invokedNames.length > 0,
      invokedNames.length > 0 ? `Detected a call to ${invokedNames.join(', ')}.` : 'The defined function does not appear to be called.'
    ),
    buildCheck(
      'prints-hello-world',
      'Prints Hello, world!',
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected text exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${(exercise.expectedOutput ?? []).join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Python execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your function ran and printed the expected output.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluatePythonArithmeticExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const expectedOutput = exercise.expectedOutput ?? [];
  const expectedLine = expectedOutput[0] ?? '(none)';

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Python snippet first so we can run it.',
      checks: [
        buildCheck('defines-function', 'Defines a function', false, 'Add a function before running the exercise.'),
        buildCheck(
          'accepts-two-parameters',
          'Accepts two parameters',
          false,
          'Your function should take two numbers, like `first_number` and `second_number`.'
        ),
        buildCheck(
          'calls-function',
          'Calls the function',
          false,
          `Invoke the function with ${exercise.callExample} after defining it.`
        ),
        buildCheck(
          'prints-expected-result',
          `Prints ${expectedLine}`,
          false,
          `The program needs to print ${exercise.resultDescription}.`
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const execution = runPythonSnippet(trimmedAnswer);
  const definedNames = getDefinedFunctionNames(execution.definedFunctions);
  const invokedNames = getInvokedDefinedFunctionNames(execution.calledNames, definedNames);
  const hasTwoParameters = execution.definedFunctions.some((definition) => definition.parameterCount >= 2);
  const outputMatches = getOutputMatch(execution.stdout, expectedOutput);

  const checks = [
    buildCheck(
      'defines-function',
      'Defines a function',
      definedNames.length > 0,
      definedNames.length > 0 ? `Found function ${definedNames.join(', ')}.` : 'No function definition was detected.'
    ),
    buildCheck(
      'accepts-two-parameters',
      'Accepts two parameters',
      hasTwoParameters,
      hasTwoParameters
        ? 'Detected a function with at least two parameters.'
        : 'Define your function with two parameters before combining the numbers.'
    ),
    buildCheck(
      'calls-function',
      'Calls the function',
      invokedNames.length > 0,
      invokedNames.length > 0
        ? `Detected a call to ${invokedNames.join(', ')}.`
        : `Define the function and call it with ${exercise.callExample}.`
    ),
    buildCheck(
      'prints-expected-result',
      `Prints ${expectedLine}`,
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected result exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${expectedOutput.join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Python execution failed before the checks could pass.'
      : passed
        ? `All checks passed. Your function ${exercise.successVerb} the numbers and printed the expected result.`
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluatePythonVariablesExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const expectedOutput = exercise.expectedOutput ?? [];

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Python snippet first so we can run it.',
      checks: getVariablesExerciseChecks({
        numberVariables: [],
        stringVariables: [],
        collectionVariables: [],
        expectedOutput,
        outputMatches: false,
        executionError: null
      }),
      modelAnswer: exercise.modelAnswer
    };
  }

  const execution = runPythonSnippet(trimmedAnswer);
  const detectedVariables = detectPythonVariableKinds(execution.assignedVariables);
  const outputMatches = getOutputMatch(execution.stdout, expectedOutput);
  const checks = getVariablesExerciseChecks({
    ...detectedVariables,
    expectedOutput,
    outputMatches,
    executionError: execution.error
  });
  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Python execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your variables were defined and printed in the expected order.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluatePythonLoopExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Python snippet first so we can run it.',
      checks: [
        buildCheck('uses-loop-style', getLoopTypeLabel(exercise.loopKind), false, getLoopTypeDetails(exercise.loopKind)),
        buildCheck(
          'prints-range',
          'Prints 1 through 10',
          false,
          'The program should print each number from 1 to 10 on its own line.'
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const execution = runPythonSnippet(trimmedAnswer);
  const loopDetected = execution.loopKinds.includes(exercise.loopKind);
  const outputMatches = getOutputMatch(execution.stdout, exercise.expectedOutput ?? []);

  const checks = [
    buildCheck(
      'uses-loop-style',
      getLoopTypeLabel(exercise.loopKind),
      loopDetected,
      loopDetected ? `Detected the expected ${exercise.loopKind} syntax.` : getLoopTypeDetails(exercise.loopKind)
    ),
    buildCheck(
      'prints-range',
      'Prints 1 through 10',
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected sequence exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${(exercise.expectedOutput ?? []).join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Python execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your loop logged the numbers 1 through 10.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateCSharpHelloWorld(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a C# snippet first so we can run it.',
      checks: [
        buildCheck('defines-method', 'Defines a method', false, 'Add a method before running the exercise.'),
        buildCheck('calls-method', 'Calls the method', false, 'Invoke the method after defining it.'),
        buildCheck('prints-hello-world', 'Prints Hello, world!', false, 'The program needs to print the expected output.')
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const definedMethods = detectCSharpDefinedMethods(trimmedAnswer);
  const definedNames = getDefinedFunctionNames(definedMethods);
  const invokedNames = detectInvokedCSharpMethodNames(trimmedAnswer, definedMethods);
  const execution = runCSharpSnippet(trimmedAnswer);
  const outputMatches = getOutputMatch(execution.stdout, exercise.expectedOutput ?? []);

  const checks = [
    buildCheck(
      'defines-method',
      'Defines a method',
      definedNames.length > 0,
      definedNames.length > 0 ? `Found method ${definedNames.join(', ')}.` : 'No method definition was detected.'
    ),
    buildCheck(
      'calls-method',
      'Calls the method',
      invokedNames.length > 0,
      invokedNames.length > 0 ? `Detected a call to ${invokedNames.join(', ')}.` : 'The defined method does not appear to be called.'
    ),
    buildCheck(
      'prints-hello-world',
      'Prints Hello, world!',
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected text exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${(exercise.expectedOutput ?? []).join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'C# execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your method ran and printed the expected output.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateCSharpArithmeticExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const expectedOutput = exercise.expectedOutput ?? [];
  const expectedLine = expectedOutput[0] ?? '(none)';

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a C# snippet first so we can run it.',
      checks: [
        buildCheck('defines-method', 'Defines a method', false, 'Add a method before running the exercise.'),
        buildCheck(
          'accepts-two-parameters',
          'Accepts two parameters',
          false,
          'Your method should take two numbers, like `firstNumber` and `secondNumber`.'
        ),
        buildCheck(
          'calls-method',
          'Calls the method',
          false,
          `Invoke the method with ${exercise.callExample} after defining it.`
        ),
        buildCheck(
          'prints-expected-result',
          `Prints ${expectedLine}`,
          false,
          `The program needs to print ${exercise.resultDescription}.`
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const definedMethods = detectCSharpDefinedMethods(trimmedAnswer);
  const definedNames = getDefinedFunctionNames(definedMethods);
  const invokedNames = detectInvokedCSharpMethodNames(trimmedAnswer, definedMethods);
  const hasTwoParameters = definedMethods.some((definition) => definition.parameterCount >= 2);
  const execution = runCSharpSnippet(trimmedAnswer);
  const outputMatches = getOutputMatch(execution.stdout, expectedOutput);

  const checks = [
    buildCheck(
      'defines-method',
      'Defines a method',
      definedNames.length > 0,
      definedNames.length > 0 ? `Found method ${definedNames.join(', ')}.` : 'No method definition was detected.'
    ),
    buildCheck(
      'accepts-two-parameters',
      'Accepts two parameters',
      hasTwoParameters,
      hasTwoParameters
        ? 'Detected a method with at least two parameters.'
        : 'Define your method with two parameters before combining the numbers.'
    ),
    buildCheck(
      'calls-method',
      'Calls the method',
      invokedNames.length > 0,
      invokedNames.length > 0
        ? `Detected a call to ${invokedNames.join(', ')}.`
        : `Define the method and call it with ${exercise.callExample}.`
    ),
    buildCheck(
      'prints-expected-result',
      `Prints ${expectedLine}`,
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected result exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${expectedOutput.join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'C# execution failed before the checks could pass.'
      : passed
        ? `All checks passed. Your method ${exercise.successVerb} the numbers and printed the expected result.`
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateCSharpVariablesExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const expectedOutput = exercise.expectedOutput ?? [];

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a C# snippet first so we can run it.',
      checks: getVariablesExerciseChecks({
        numberVariables: [],
        stringVariables: [],
        collectionVariables: [],
        expectedOutput,
        outputMatches: false,
        executionError: null
      }),
      modelAnswer: exercise.modelAnswer
    };
  }

  const detectedVariables = detectCSharpVariableKinds(trimmedAnswer);
  const execution = runCSharpSnippet(trimmedAnswer);
  const outputMatches = getOutputMatch(execution.stdout, expectedOutput);
  const checks = getVariablesExerciseChecks({
    ...detectedVariables,
    expectedOutput,
    outputMatches,
    executionError: execution.error
  });
  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'C# execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your variables were defined and printed in the expected order.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateCSharpLoopExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a C# snippet first so we can run it.',
      checks: [
        buildCheck('uses-loop-style', getLoopTypeLabel(exercise.loopKind), false, getLoopTypeDetails(exercise.loopKind)),
        buildCheck(
          'prints-range',
          'Prints 1 through 10',
          false,
          'The program should print each number from 1 to 10 on its own line.'
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const execution = runCSharpSnippet(trimmedAnswer);
  const loopDetected = detectLoopType(trimmedAnswer, exercise.loopKind);
  const outputMatches = getOutputMatch(execution.stdout, exercise.expectedOutput ?? []);

  const checks = [
    buildCheck(
      'uses-loop-style',
      getLoopTypeLabel(exercise.loopKind),
      loopDetected,
      loopDetected ? `Detected the expected ${exercise.loopKind} syntax.` : getLoopTypeDetails(exercise.loopKind)
    ),
    buildCheck(
      'prints-range',
      'Prints 1 through 10',
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected sequence exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${(exercise.expectedOutput ?? []).join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'C# execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your loop logged the numbers 1 through 10.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateJavaHelloWorld(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Java snippet first so we can run it.',
      checks: [
        buildCheck('defines-method', 'Defines a method', false, 'Add a method before running the exercise.'),
        buildCheck('calls-method', 'Calls the method', false, 'Invoke the method after defining it.'),
        buildCheck('prints-hello-world', 'Prints Hello, world!', false, 'The program needs to print the expected output.')
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const definedMethods = detectJavaDefinedMethods(trimmedAnswer);
  const definedNames = getDefinedFunctionNames(definedMethods);
  const invokedNames = detectInvokedJavaMethodNames(trimmedAnswer, definedMethods);
  const execution = runJavaSnippet(trimmedAnswer);
  const outputMatches = getOutputMatch(execution.stdout, exercise.expectedOutput ?? []);

  const checks = [
    buildCheck(
      'defines-method',
      'Defines a method',
      definedNames.length > 0,
      definedNames.length > 0 ? `Found method ${definedNames.join(', ')}.` : 'No method definition was detected.'
    ),
    buildCheck(
      'calls-method',
      'Calls the method',
      invokedNames.length > 0,
      invokedNames.length > 0 ? `Detected a call to ${invokedNames.join(', ')}.` : 'The defined method does not appear to be called.'
    ),
    buildCheck(
      'prints-hello-world',
      'Prints Hello, world!',
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected text exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${(exercise.expectedOutput ?? []).join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Java execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your method ran and printed the expected output.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateJavaArithmeticExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const expectedOutput = exercise.expectedOutput ?? [];
  const expectedLine = expectedOutput[0] ?? '(none)';

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Java snippet first so we can run it.',
      checks: [
        buildCheck('defines-method', 'Defines a method', false, 'Add a method before running the exercise.'),
        buildCheck(
          'accepts-two-parameters',
          'Accepts two parameters',
          false,
          'Your method should take two numbers, like `firstNumber` and `secondNumber`.'
        ),
        buildCheck(
          'calls-method',
          'Calls the method',
          false,
          `Invoke the method with ${exercise.callExample} after defining it.`
        ),
        buildCheck(
          'prints-expected-result',
          `Prints ${expectedLine}`,
          false,
          `The program needs to print ${exercise.resultDescription}.`
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const definedMethods = detectJavaDefinedMethods(trimmedAnswer);
  const definedNames = getDefinedFunctionNames(definedMethods);
  const invokedNames = detectInvokedJavaMethodNames(trimmedAnswer, definedMethods);
  const hasTwoParameters = definedMethods.some((definition) => definition.parameterCount >= 2);
  const execution = runJavaSnippet(trimmedAnswer);
  const outputMatches = getOutputMatch(execution.stdout, expectedOutput);

  const checks = [
    buildCheck(
      'defines-method',
      'Defines a method',
      definedNames.length > 0,
      definedNames.length > 0 ? `Found method ${definedNames.join(', ')}.` : 'No method definition was detected.'
    ),
    buildCheck(
      'accepts-two-parameters',
      'Accepts two parameters',
      hasTwoParameters,
      hasTwoParameters
        ? 'Detected a method with at least two parameters.'
        : 'Define your method with two parameters before combining the numbers.'
    ),
    buildCheck(
      'calls-method',
      'Calls the method',
      invokedNames.length > 0,
      invokedNames.length > 0
        ? `Detected a call to ${invokedNames.join(', ')}.`
        : `Define the method and call it with ${exercise.callExample}.`
    ),
    buildCheck(
      'prints-expected-result',
      `Prints ${expectedLine}`,
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected result exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${expectedOutput.join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Java execution failed before the checks could pass.'
      : passed
        ? `All checks passed. Your method ${exercise.successVerb} the numbers and printed the expected result.`
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateJavaVariablesExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const expectedOutput = exercise.expectedOutput ?? [];

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Java snippet first so we can run it.',
      checks: getVariablesExerciseChecks({
        numberVariables: [],
        stringVariables: [],
        collectionVariables: [],
        expectedOutput,
        outputMatches: false,
        executionError: null
      }),
      modelAnswer: exercise.modelAnswer
    };
  }

  const detectedVariables = detectJavaVariableKinds(trimmedAnswer);
  const execution = runJavaSnippet(trimmedAnswer);
  const outputMatches = getOutputMatch(execution.stdout, expectedOutput);
  const checks = getVariablesExerciseChecks({
    ...detectedVariables,
    expectedOutput,
    outputMatches,
    executionError: execution.error
  });
  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Java execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your variables were defined and printed in the expected order.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateJavaLoopExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Java snippet first so we can run it.',
      checks: [
        buildCheck('uses-loop-style', getLoopTypeLabel(exercise.loopKind), false, getLoopTypeDetails(exercise.loopKind)),
        buildCheck(
          'prints-range',
          'Prints 1 through 10',
          false,
          'The program should print each number from 1 to 10 on its own line.'
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const execution = runJavaSnippet(trimmedAnswer);
  const loopDetected = detectLoopType(trimmedAnswer, exercise.loopKind);
  const outputMatches = getOutputMatch(execution.stdout, exercise.expectedOutput ?? []);

  const checks = [
    buildCheck(
      'uses-loop-style',
      getLoopTypeLabel(exercise.loopKind),
      loopDetected,
      loopDetected ? `Detected the expected ${exercise.loopKind} syntax.` : getLoopTypeDetails(exercise.loopKind)
    ),
    buildCheck(
      'prints-range',
      'Prints 1 through 10',
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected sequence exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${(exercise.expectedOutput ?? []).join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Java execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your loop logged the numbers 1 through 10.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateGoHelloWorld(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Go snippet first so we can run it.',
      checks: [
        buildCheck('defines-function', 'Defines a function', false, 'Add a function before running the exercise.'),
        buildCheck('calls-function', 'Calls the function', false, 'Invoke the function after defining it.'),
        buildCheck('prints-hello-world', 'Prints Hello, world!', false, 'The program needs to print the expected output.')
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const definedFunctions = detectGoDefinedFunctions(trimmedAnswer);
  const definedNames = getDefinedFunctionNames(definedFunctions);
  const invokedNames = detectInvokedGoFunctionNames(trimmedAnswer, definedFunctions);
  const execution = runGoSnippet(trimmedAnswer);
  const outputMatches = getOutputMatch(execution.stdout, exercise.expectedOutput ?? []);

  const checks = [
    buildCheck(
      'defines-function',
      'Defines a function',
      definedNames.length > 0,
      definedNames.length > 0 ? `Found function ${definedNames.join(', ')}.` : 'No function definition was detected.'
    ),
    buildCheck(
      'calls-function',
      'Calls the function',
      invokedNames.length > 0,
      invokedNames.length > 0 ? `Detected a call to ${invokedNames.join(', ')}.` : 'The defined function does not appear to be called.'
    ),
    buildCheck(
      'prints-hello-world',
      'Prints Hello, world!',
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected text exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${(exercise.expectedOutput ?? []).join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Go execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your function ran and printed the expected output.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateGoArithmeticExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const expectedOutput = exercise.expectedOutput ?? [];
  const expectedLine = expectedOutput[0] ?? '(none)';

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Go snippet first so we can run it.',
      checks: [
        buildCheck('defines-function', 'Defines a function', false, 'Add a function before running the exercise.'),
        buildCheck(
          'accepts-two-parameters',
          'Accepts two parameters',
          false,
          'Your function should take two numbers, like `firstNumber int` and `secondNumber int`.'
        ),
        buildCheck(
          'calls-function',
          'Calls the function',
          false,
          `Invoke the function with ${exercise.callExample} after defining it.`
        ),
        buildCheck(
          'prints-expected-result',
          `Prints ${expectedLine}`,
          false,
          `The program needs to print ${exercise.resultDescription}.`
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const definedFunctions = detectGoDefinedFunctions(trimmedAnswer);
  const definedNames = getDefinedFunctionNames(definedFunctions);
  const invokedNames = detectInvokedGoFunctionNames(trimmedAnswer, definedFunctions);
  const hasTwoParameters = definedFunctions.some((definition) => definition.parameterCount >= 2);
  const execution = runGoSnippet(trimmedAnswer);
  const outputMatches = getOutputMatch(execution.stdout, expectedOutput);

  const checks = [
    buildCheck(
      'defines-function',
      'Defines a function',
      definedNames.length > 0,
      definedNames.length > 0 ? `Found function ${definedNames.join(', ')}.` : 'No function definition was detected.'
    ),
    buildCheck(
      'accepts-two-parameters',
      'Accepts two parameters',
      hasTwoParameters,
      hasTwoParameters
        ? 'Detected a function with at least two parameters.'
        : 'Define your function with two parameters before combining the numbers.'
    ),
    buildCheck(
      'calls-function',
      'Calls the function',
      invokedNames.length > 0,
      invokedNames.length > 0
        ? `Detected a call to ${invokedNames.join(', ')}.`
        : `Define the function and call it with ${exercise.callExample}.`
    ),
    buildCheck(
      'prints-expected-result',
      `Prints ${expectedLine}`,
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected result exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${expectedOutput.join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Go execution failed before the checks could pass.'
      : passed
        ? `All checks passed. Your function ${exercise.successVerb} the numbers and printed the expected result.`
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateGoVariablesExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();
  const expectedOutput = exercise.expectedOutput ?? [];

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Go snippet first so we can run it.',
      checks: getVariablesExerciseChecks({
        numberVariables: [],
        stringVariables: [],
        collectionVariables: [],
        expectedOutput,
        outputMatches: false,
        executionError: null
      }),
      modelAnswer: exercise.modelAnswer
    };
  }

  const detectedVariables = detectGoVariableKinds(trimmedAnswer);
  const execution = runGoSnippet(trimmedAnswer);
  const outputMatches = getOutputMatch(execution.stdout, expectedOutput);
  const checks = getVariablesExerciseChecks({
    ...detectedVariables,
    expectedOutput,
    outputMatches,
    executionError: execution.error
  });
  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Go execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your variables were defined and printed in the expected order.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

function evaluateGoLoopExercise(answer, exercise) {
  const trimmedAnswer = String(answer || '').trim();

  if (!trimmedAnswer) {
    return {
      passed: false,
      stdout: [],
      error: null,
      summary: 'Type a Go snippet first so we can run it.',
      checks: [
        buildCheck('uses-loop-style', getLoopTypeLabel(exercise.loopKind), false, getLoopTypeDetails(exercise.loopKind)),
        buildCheck(
          'prints-range',
          'Prints 1 through 10',
          false,
          'The program should print each number from 1 to 10 on its own line.'
        )
      ],
      modelAnswer: exercise.modelAnswer
    };
  }

  const execution = runGoSnippet(trimmedAnswer);
  const loopDetected = detectLoopType(trimmedAnswer, exercise.loopKind);
  const outputMatches = getOutputMatch(execution.stdout, exercise.expectedOutput ?? []);

  const checks = [
    buildCheck(
      'uses-loop-style',
      getLoopTypeLabel(exercise.loopKind),
      loopDetected,
      loopDetected ? `Detected the expected ${exercise.loopKind} syntax.` : getLoopTypeDetails(exercise.loopKind)
    ),
    buildCheck(
      'prints-range',
      'Prints 1 through 10',
      outputMatches,
      outputMatches
        ? 'The printed output matches the expected sequence exactly.'
        : execution.error
          ? 'Execution stopped before the expected output could be confirmed.'
          : `Expected stdout: ${(exercise.expectedOutput ?? []).join('\\n') || '(none)'}`
    )
  ];

  const passed = !execution.error && checks.every((check) => check.passed);

  return {
    passed,
    stdout: execution.stdout,
    error: execution.error,
    summary: execution.error
      ? 'Go execution failed before the checks could pass.'
      : passed
        ? 'All checks passed. Your loop logged the numbers 1 through 10.'
        : 'Code executed, but one or more exercise checks failed.',
    checks,
    modelAnswer: exercise.modelAnswer
  };
}

export function getLanguagePages() {
  return LANGUAGE_PAGES;
}

export function getLanguagePageById(languageId) {
  return LANGUAGE_PAGES_BY_ID.get(String(languageId || '').trim()) ?? null;
}

export function getLanguageExercise(languageId, exerciseId) {
  const exercisesByLanguage = EXERCISES[String(languageId || '').trim()];
  if (!exercisesByLanguage) return null;
  return exercisesByLanguage[String(exerciseId || '').trim()] ?? null;
}

export function getLanguagePlayground(languageId, playgroundId) {
  const playgroundsByLanguage = PLAYGROUNDS[String(languageId || '').trim()];
  if (!playgroundsByLanguage) return null;
  return playgroundsByLanguage[String(playgroundId || '').trim()] ?? null;
}

export function evaluateLanguageExercise({ languageId, exerciseId, answer }) {
  const language = getLanguagePageById(languageId);
  if (!language) {
    return {
      ok: false,
      code: 404,
      error: 'Language not found.'
    };
  }

  const exercise = getLanguageExercise(languageId, exerciseId);
  if (!exercise) {
    return {
      ok: false,
      code: 404,
      error: 'Exercise not found.'
    };
  }

  const trimmedAnswer = String(answer || '').trim();
  if (!trimmedAnswer) {
    return {
      ok: false,
      code: 400,
      error: 'languageId, exerciseId, and answer are required.'
    };
  }

  const languageEvaluators = {
    javascript: {
      'hello-world': evaluateJavaScriptHelloWorld,
      arithmetic: evaluateJavaScriptArithmeticExercise,
      variables: evaluateJavaScriptVariablesExercise,
      loop: evaluateJavaScriptLoopExercise
    },
    html: {
      'html-structure': evaluateHtmlStructureExercise
    },
    css: {
      'css-style': evaluateCssStyleExercise
    },
    python: {
      'hello-world': evaluatePythonHelloWorld,
      arithmetic: evaluatePythonArithmeticExercise,
      variables: evaluatePythonVariablesExercise,
      loop: evaluatePythonLoopExercise
    },
    csharp: {
      'hello-world': evaluateCSharpHelloWorld,
      arithmetic: evaluateCSharpArithmeticExercise,
      variables: evaluateCSharpVariablesExercise,
      loop: evaluateCSharpLoopExercise
    },
    java: {
      'hello-world': evaluateJavaHelloWorld,
      arithmetic: evaluateJavaArithmeticExercise,
      variables: evaluateJavaVariablesExercise,
      loop: evaluateJavaLoopExercise
    },
    go: {
      'hello-world': evaluateGoHelloWorld,
      arithmetic: evaluateGoArithmeticExercise,
      variables: evaluateGoVariablesExercise,
      loop: evaluateGoLoopExercise
    }
  };

  const evaluateExercise =
    languageEvaluators[language.id]?.[exercise.kind] ??
    languageEvaluators[language.id]?.[exercise.id] ??
    null;

  if (!evaluateExercise) {
    return {
      ok: false,
      code: 404,
      error: 'Exercise not found.'
    };
  }

  const evaluation = evaluateExercise(trimmedAnswer, exercise);

  return {
    ok: true,
    code: 200,
    payload: {
      languageId: language.id,
      exerciseId: exercise.id,
      result: evaluation
    }
  };
}

export function evaluateLanguagePlayground({ languageId, playgroundId, answer }) {
  const language = getLanguagePageById(languageId);
  if (!language) {
    return {
      ok: false,
      code: 404,
      error: 'Language not found.'
    };
  }

  const playground = getLanguagePlayground(languageId, playgroundId);
  if (!playground) {
    return {
      ok: false,
      code: 404,
      error: 'Playground not found.'
    };
  }

  const trimmedAnswer = String(answer || '').trim();
  if (!trimmedAnswer) {
    return {
      ok: false,
      code: 400,
      error: 'languageId, playgroundId, and answer are required.'
    };
  }

  if (language.id === 'python') {
    const execution = runPythonSnippet(trimmedAnswer);
    return {
      ok: true,
      code: 200,
      payload: {
        languageId: language.id,
        playgroundId: playground.id,
        result: {
          passed: !execution.error,
          stdout: execution.stdout,
          error: execution.error,
          summary: execution.error ? 'Code execution failed.' : 'Code ran successfully.'
        }
      }
    };
  }

  if (language.id === 'csharp') {
    const execution = runCSharpSnippet(trimmedAnswer);
    return {
      ok: true,
      code: 200,
      payload: {
        languageId: language.id,
        playgroundId: playground.id,
        result: {
          passed: !execution.error,
          stdout: execution.stdout,
          error: execution.error,
          summary: execution.error ? 'Code execution failed.' : 'Code ran successfully.'
        }
      }
    };
  }

  if (language.id === 'java') {
    const execution = runJavaSnippet(trimmedAnswer);
    return {
      ok: true,
      code: 200,
      payload: {
        languageId: language.id,
        playgroundId: playground.id,
        result: {
          passed: !execution.error,
          stdout: execution.stdout,
          error: execution.error,
          summary: execution.error ? 'Code execution failed.' : 'Code ran successfully.'
        }
      }
    };
  }

  if (language.id === 'go') {
    const execution = runGoSnippet(trimmedAnswer);
    return {
      ok: true,
      code: 200,
      payload: {
        languageId: language.id,
        playgroundId: playground.id,
        result: {
          passed: !execution.error,
          stdout: execution.stdout,
          error: execution.error,
          summary: execution.error ? 'Code execution failed.' : 'Code ran successfully.'
        }
      }
    };
  }

  try {
    const execution = runJavaScriptPlayground(trimmedAnswer);
    return {
      ok: true,
      code: 200,
      payload: {
        languageId: language.id,
        playgroundId: playground.id,
        result: {
          passed: true,
          stdout: execution.stdout,
          error: null,
          summary: 'Code ran successfully.'
        }
      }
    };
  } catch (error) {
    return {
      ok: true,
      code: 200,
      payload: {
        languageId: language.id,
        playgroundId: playground.id,
        result: {
          passed: false,
          stdout: [],
          error: serializeExecutionError(error),
          summary: 'Code execution failed.'
        }
      }
    };
  }
}
