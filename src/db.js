import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const STUDY_GROUPS = [
  {
    id: 'general-coding',
    label: 'General Coding Terminology',
    description: 'Core code words, access modifiers, and typed-language building blocks.'
  },
  {
    id: 'csharp-dotnet',
    label: 'C# And .NET',
    description: 'C# language features, .NET runtime ideas, and common design philosophies.'
  },
  {
    id: 'javascript-typescript',
    label: 'JavaScript And TypeScript',
    description: 'Core JS/TS language ideas plus common frontend and backend framework terminology.'
  },
  {
    id: 'python',
    label: 'Python',
    description: 'Python language concepts, web frameworks, and app runtime patterns.'
  },
  {
    id: 'java',
    label: 'Java',
    description: 'Java platform concepts and the most common enterprise framework terminology.'
  },
  {
    id: 'go',
    label: 'Go',
    description: 'Go language fundamentals, concurrency concepts, and common web tooling terms.'
  },
  {
    id: 'cloud-engineering',
    label: 'Cloud Engineering',
    description: 'Infrastructure, scaling, containers, and platform concepts.'
  },
  {
    id: 'databases-and-data',
    label: 'Databases And Data',
    description: 'Storage models, consistency, transactions, and data design.'
  },
  {
    id: 'distributed-systems',
    label: 'Distributed Systems And Reliability',
    description: 'System-to-system behavior, resilience, and production operations.'
  },
  {
    id: 'delivery-and-testing',
    label: 'Delivery And Testing',
    description: 'Release strategies, pipelines, and confidence-building test approaches.'
  },
  {
    id: 'security-and-web',
    label: 'Security And Web',
    description: 'App security, identity, and internet-facing defensive basics.'
  }
];

const SEED_TOPICS = [
  {
    term: 'Recursion',
    groupId: 'general-coding',
    prompt: 'Explain recursion and give a simple code-like example of a base case and recursive case.',
    keywords: ['base case', 'stack', 'function calls', 'recursive case']
  },
  {
    term: 'Memory Leak',
    groupId: 'general-coding',
    prompt: 'What is a memory leak, and how might it show up in production behavior?',
    keywords: ['memory', 'garbage collection', 'retained', 'heap']
  },
  {
    term: 'Public Method',
    groupId: 'general-coding',
    prompt: 'What is a public method, and when would you expose one on a class?',
    keywords: ['any code', 'class', 'accessible', 'api'],
    offline: {
      lesson:
        'A public method is a class function that other parts of the program are allowed to call. You make a method public when it is part of the normal, safe way to use that class.',
      simpleTechExplanation:
        'Public means open to the outside. If another file has the object, it can call that method.',
      metaphor:
        'A public method is like the front doorbell on a house. Visitors are meant to use it to get your attention.'
    }
  },
  {
    term: 'Private Method',
    groupId: 'general-coding',
    prompt: 'What is a private method, and why do developers keep some methods private?',
    keywords: ['inside the class', 'hidden', 'helper', 'internal'],
    offline: {
      lesson:
        'A private method is only for the class itself. It usually holds helper logic that supports the public methods but should not be called directly from outside.',
      simpleTechExplanation:
        'Private means hidden inside the class. Only that class can use the method.',
      metaphor:
        'A private method is like the kitchen prep area in a restaurant. Customers should not walk in and use it themselves.'
    }
  },
  {
    term: 'Protected Method',
    groupId: 'general-coding',
    prompt: 'What is a protected method, and how is it different from public and private methods?',
    keywords: ['subclass', 'inheritance', 'class family', 'shared'],
    offline: {
      lesson:
        'A protected method is available inside the class and also inside classes that inherit from it. It is useful when child classes need a shared building block but outside code should still stay away from it.',
      simpleTechExplanation:
        'Protected means available to the class and its children, but not to unrelated code.',
      metaphor:
        'A protected method is like a staff room key that works for the team and their trainees, but not for the public.'
    }
  },
  {
    term: 'Static Method',
    groupId: 'general-coding',
    prompt: 'What is a static method, and when is it better than an instance method?',
    keywords: ['class level', 'no object', 'utility', 'shared'],
    offline: {
      lesson:
        'A static method belongs to the class itself instead of a specific object. It is a good fit when the logic does not need object-specific state.',
      simpleTechExplanation:
        'Static means you can call the method on the class without first creating an object.',
      metaphor:
        'A static method is like a company phone number. You call the business directly, not a specific employee.'
    }
  },
  {
    term: 'Abstract Method',
    groupId: 'general-coding',
    prompt: 'What is an abstract method, and why is it useful in strongly typed object-oriented languages?',
    keywords: ['must implement', 'child class', 'contract', 'template'],
    offline: {
      lesson:
        'An abstract method is a method signature with no finished body. It says, "every child class must provide its own version of this behavior."',
      simpleTechExplanation:
        'Abstract means the parent defines the shape of the method, but the child must write the real code.',
      metaphor:
        'An abstract method is like a form with a required blank section. Each team has to fill in its own details before the work is complete.'
    }
  },
  {
    term: 'Strictly Typed Language',
    groupId: 'general-coding',
    prompt: 'What is a strictly typed language, and how does strict typing affect function design?',
    keywords: ['types', 'compiler', 'correct shape', 'checks'],
    offline: {
      lesson:
        'A strictly typed language expects values to match the types the code declares. That means functions are clearer about what they accept and return, and many mistakes are caught earlier.',
      simpleTechExplanation:
        'Strict typing means the language checks that you are using the right kind of data in the right place.',
      metaphor:
        'A strictly typed language is like labeled storage boxes. If a box says "plates," putting shoes inside it gets spotted quickly.'
    }
  },
  {
    term: 'Interface',
    groupId: 'general-coding',
    prompt: 'What is an interface, and how does it help teams reason about code?',
    keywords: ['contract', 'shape', 'methods', 'implementation'],
    offline: {
      lesson:
        'An interface describes what a class or object must provide without saying how it is built. It helps different pieces of code agree on a shared contract.',
      simpleTechExplanation:
        'An interface is a promise about the methods or properties something will have.',
      metaphor:
        'An interface is like a plug socket standard. Different devices can be built differently, but they all fit the same socket shape.'
    }
  },
  {
    term: 'Class',
    groupId: 'general-coding',
    prompt: 'What is a class, and why do object-oriented languages use classes?',
    keywords: ['blueprint', 'object', 'state', 'methods'],
    offline: {
      lesson:
        'A class is a blueprint for creating objects. It groups together data and the functions that work with that data.',
      simpleTechExplanation:
        'A class is the template. An object is one real thing made from that template.',
      metaphor:
        'A class is like a cookie cutter shape, and each cookie is an object made from it.'
    }
  },
  {
    term: 'Inheritance',
    groupId: 'general-coding',
    prompt: 'What is inheritance, and when does it help versus causing confusion?',
    keywords: ['parent class', 'child class', 'reuse', 'override'],
    offline: {
      lesson:
        'Inheritance lets one class start from another class and reuse some of its behavior. It can be useful for shared foundations, but too much inheritance can make code hard to follow.',
      simpleTechExplanation:
        'Inheritance means a child class gets features from a parent class and can add or change some of them.',
      metaphor:
        'Inheritance is like using a family recipe as your starting point, then adjusting a few ingredients for your own version.'
    }
  },
  {
    term: 'Encapsulation',
    groupId: 'general-coding',
    prompt: 'What is encapsulation, and why is it useful when designing classes?',
    keywords: ['hide details', 'safe access', 'state', 'api'],
    offline: {
      lesson:
        'Encapsulation means keeping an object’s internal details inside the object and offering safer ways to interact with it. This protects the data from careless changes.',
      simpleTechExplanation:
        'Encapsulation means "hide the messy inside part, show a clean outside part."',
      metaphor:
        'Encapsulation is like a coffee machine. You press the buttons you need, but you do not have to touch all the wires and pipes inside.'
    }
  },
  {
    term: 'C# and .NET',
    groupId: 'csharp-dotnet',
    prompt: 'What is the difference between C# and .NET, and how do they work together when building an application?',
    keywords: ['language', 'runtime', 'framework', 'sdk', 'platform'],
    offline: {
      lesson:
        'C# is the programming language, while .NET is the broader platform that provides the runtime, base libraries, tooling, and app models. You write code in C#, and .NET provides the environment that compiles, runs, and supports that code.',
      simpleTechExplanation:
        'C# is what you write. .NET is the engine room and toolbox that helps the program run.',
      metaphor:
        'C# is like the recipe you write down, and .NET is the kitchen, equipment, and staff that turn the recipe into a meal.'
    }
  },
  {
    term: 'CLR and Managed Code',
    groupId: 'csharp-dotnet',
    prompt: 'What are the CLR and managed code in .NET, and why do they matter for performance and safety?',
    keywords: ['common language runtime', 'managed memory', 'garbage collection', 'jit'],
    offline: {
      lesson:
        'The CLR, or Common Language Runtime, is the execution engine for .NET applications. Managed code runs under the CLR, which handles services like memory management, garbage collection, exceptions, and runtime type checks so developers do not manage every low-level detail themselves.',
      simpleTechExplanation:
        'Managed code means the .NET runtime helps look after memory and execution instead of leaving all of that work to the developer.',
      metaphor:
        'The CLR is like a building manager who keeps the lights on, handles safety checks, and cleans up unused space while your team does its work.'
    }
  },
  {
    term: 'Value Types vs Reference Types in C#',
    groupId: 'csharp-dotnet',
    prompt: 'Compare value types and reference types in C#. How do their copying and memory behaviors affect design?',
    keywords: ['struct', 'class', 'copy', 'stack', 'heap'],
    offline: {
      lesson:
        'Value types hold their own data directly, so assigning them usually copies the actual value. Reference types hold a reference to shared data, so assigning them usually copies the reference instead. This matters because changes to a reference type can be seen from multiple places, while value types are often safer for small, self-contained data.',
      simpleTechExplanation:
        'Value types behave more like copied numbers. Reference types behave more like shared objects that several variables can point to.',
      metaphor:
        'A value type is like handing someone their own printed map, while a reference type is like giving several people directions to the same meeting room.'
    }
  },
  {
    term: 'Nullable Reference Types',
    groupId: 'csharp-dotnet',
    prompt: 'What are nullable reference types in C#, and how do they improve code quality?',
    keywords: ['null safety', 'compiler warnings', 'optional', 'annotations'],
    offline: {
      lesson:
        'Nullable reference types let C# distinguish between references that are expected to hold a value and references that may be null. The compiler can then warn when your code might dereference null unexpectedly, which helps teams catch bugs earlier and be clearer about intent.',
      simpleTechExplanation:
        'Nullable reference types are a way to tell the compiler, "this value should always exist" or "this one might be missing."',
      metaphor:
        'It is like marking boxes as "must contain item" versus "may be empty" so mistakes get spotted before anyone opens the wrong one.'
    }
  },
  {
    term: 'Properties in C#',
    groupId: 'csharp-dotnet',
    prompt: 'What are properties in C#, and when are they better than exposing fields directly?',
    keywords: ['get', 'set', 'encapsulation', 'backing field'],
    offline: {
      lesson:
        'Properties provide controlled access to data on a class, usually through get and set accessors. They help preserve encapsulation because you can validate values, make data read-only, or change internal implementation later without changing the public shape of the class.',
      simpleTechExplanation:
        'A property looks like a field from the outside, but it gives the class more control over reading and writing that value.',
      metaphor:
        'A property is like a reception desk for a building. Visitors ask for what they need there instead of walking straight into the control room.'
    }
  },
  {
    term: 'Methods, Local Functions, and Lambdas in C#',
    groupId: 'csharp-dotnet',
    prompt: 'How do methods, local functions, and lambda expressions differ in C#, and when would you choose each?',
    keywords: ['method', 'local function', 'lambda', 'scope', 'delegate'],
    offline: {
      lesson:
        'Methods are named behaviors on a type and are best for reusable, visible operations. Local functions are helper functions defined inside another member when logic is only relevant there. Lambdas are compact function expressions often used for short behavior passed into APIs like LINQ. Choosing between them is mostly about scope, readability, and whether the behavior should be reused elsewhere.',
      simpleTechExplanation:
        'Methods are the main named actions, local functions are private little helpers inside one method, and lambdas are small inline pieces of behavior.',
      metaphor:
        'A method is a full office room, a local function is a side desk inside that room, and a lambda is a quick sticky note used for one small task.'
    }
  },
  {
    term: 'Method Overloading',
    groupId: 'csharp-dotnet',
    prompt: 'What is method overloading in C#, and how can it improve or hurt API design?',
    keywords: ['same name', 'different parameters', 'api design', 'readability'],
    offline: {
      lesson:
        'Method overloading lets several methods share the same name as long as their parameter lists differ. This can make an API feel natural when the operations are truly related, but too many overloads can make behavior confusing and hide which version callers should use.',
      simpleTechExplanation:
        'Overloading means one method name can have several forms depending on the inputs.',
      metaphor:
        'It is like one customer service desk with different lanes for returns, exchanges, and questions. It feels organized until too many lanes make it hard to pick the right one.'
    }
  },
  {
    term: 'Static Members in C#',
    groupId: 'csharp-dotnet',
    prompt: 'What are static members in C#, and what design trade-offs come with using them heavily?',
    keywords: ['class level', 'shared state', 'utility', 'global access'],
    offline: {
      lesson:
        'Static members belong to the type itself rather than to individual instances. They are useful for stateless helpers, constants, and shared behaviors, but heavy use of static state can make code harder to test, harder to replace, and more tightly coupled.',
      simpleTechExplanation:
        'Static members are shared at the class level, so you do not need an object to use them.',
      metaphor:
        'A static member is like a noticeboard in a shared hallway. Everyone can use it, which is handy, but it can also become crowded and over-relied on.'
    }
  },
  {
    term: 'Abstract Classes in C#',
    groupId: 'csharp-dotnet',
    prompt: 'What is an abstract class in C#, and when is it better than a normal base class or an interface?',
    keywords: ['base class', 'shared behavior', 'cannot instantiate', 'template'],
    offline: {
      lesson:
        'An abstract class cannot be created directly and is meant to provide a shared foundation for subclasses. It works well when you want both a contract and some built-in common behavior. Compared with an interface, it is better when there is meaningful shared implementation, not just a shared shape.',
      simpleTechExplanation:
        'An abstract class is a partially finished parent type that child classes must complete.',
      metaphor:
        'It is like a standard company handbook with some mandatory blank sections each department must fill in for itself.'
    }
  },
  {
    term: 'Virtual and Override in C#',
    groupId: 'csharp-dotnet',
    prompt: 'How do virtual and override work in C#, and what should teams watch out for when using inheritance?',
    keywords: ['polymorphism', 'base behavior', 'derived behavior', 'inheritance'],
    offline: {
      lesson:
        'A virtual member in a base class says, "child classes may replace this behavior," and override provides the replacement in the derived class. This supports polymorphism, but it also creates coupling across a class hierarchy, so teams should use it where variation is intentional and stable rather than as a shortcut for general reuse.',
      simpleTechExplanation:
        'Virtual opens the door for child classes to customize behavior, and override is the child class stepping through that door.',
      metaphor:
        'It is like a parent event plan that says some steps may be customized by each local branch office.'
    }
  },
  {
    term: 'Interfaces and Dependency Injection in .NET',
    groupId: 'csharp-dotnet',
    prompt: 'Why do .NET teams often pair interfaces with dependency injection, and what problem does that solve?',
    keywords: ['interface', 'dependency injection', 'testability', 'loose coupling'],
    offline: {
      lesson:
        'Interfaces describe what a dependency can do, while dependency injection provides the concrete implementation from outside the consuming class. Together they reduce tight coupling, make testing easier, and let applications swap implementations without rewriting the class that depends on them.',
      simpleTechExplanation:
        'Instead of a class building its own helpers, dependency injection hands them in, often through an interface.',
      metaphor:
        'It is like hiring someone for a role based on the job description instead of hard-coding one specific person into the schedule.'
    }
  },
  {
    term: 'Extension Methods',
    groupId: 'csharp-dotnet',
    prompt: 'What are extension methods in C#, and when are they a clean design choice versus a hidden surprise?',
    keywords: ['static', 'syntax sugar', 'helper', 'fluent api'],
    offline: {
      lesson:
        'Extension methods let developers add method-like syntax to existing types without modifying those types directly. They are useful for readable helpers and fluent APIs, but they can also hide where behavior comes from, so they work best when they are discoverable, focused, and unsurprising.',
      simpleTechExplanation:
        'An extension method is a static helper that can be called as if it belonged to the type itself.',
      metaphor:
        'It is like adding a well-labeled tool attachment to an existing machine. Helpful if it is obvious, confusing if people think it was always built in.'
    }
  },
  {
    term: 'Async and Await in .NET',
    groupId: 'csharp-dotnet',
    prompt: 'How do async and await work in .NET, and why are they important for scalable applications?',
    keywords: ['task', 'non-blocking', 'io', 'concurrency'],
    offline: {
      lesson:
        'Async and await let .NET code represent work that will finish later, especially I/O like database or network calls, without blocking a thread while it waits. This improves responsiveness and helps servers handle more work efficiently, but teams still need to think carefully about exceptions, cancellation, and shared state.',
      simpleTechExplanation:
        'Async and await let the program keep moving while slow external work is in progress.',
      metaphor:
        'It is like taking a ticket at a cafe and sitting down until your order is ready instead of standing at the counter blocking everyone else.'
    }
  },
  {
    term: 'LINQ',
    groupId: 'csharp-dotnet',
    prompt: 'What is LINQ in C#, and what are the strengths and risks of using it heavily?',
    keywords: ['query', 'collection', 'filter', 'projection', 'deferred execution'],
    offline: {
      lesson:
        'LINQ gives C# a consistent way to query and transform collections using expressive operators like Where, Select, and GroupBy. It often makes code easier to read, but developers should understand deferred execution, repeated enumeration, and how LINQ providers translate queries so elegant-looking code does not create hidden performance costs.',
      simpleTechExplanation:
        'LINQ is C# query syntax for working with data in a more readable, chainable way.',
      metaphor:
        'It is like sorting and filtering a spreadsheet with a clean set of tools, as long as you still pay attention to how much work each filter causes.'
    }
  },
  {
    term: 'Composition Over Inheritance',
    groupId: 'csharp-dotnet',
    prompt: 'What does "composition over inheritance" mean in C# design, and why do many teams prefer it?',
    keywords: ['composition', 'inheritance', 'flexibility', 'coupling'],
    offline: {
      lesson:
        'Composition over inheritance means building behavior by combining smaller collaborating objects instead of relying mainly on deep class hierarchies. Many C# teams prefer it because it reduces coupling, makes code easier to test, and lets behavior change without reshaping an inheritance tree.',
      simpleTechExplanation:
        'Composition means assembling parts together instead of making everything descend from one big parent class.',
      metaphor:
        'It is like building with interchangeable blocks instead of carving every new tool out of one family tree of wood patterns.'
    }
  },
  {
    term: 'Records and Immutability in C#',
    groupId: 'csharp-dotnet',
    prompt: 'What are records in C#, and how do they support immutable design and clearer data modeling?',
    keywords: ['record', 'immutable', 'value equality', 'data model'],
    offline: {
      lesson:
        'Records are C# types designed to represent data more directly, often with value-based equality and a style that works well with immutability. They are useful when the main purpose of a type is to carry data clearly, especially when you want safer updates and fewer accidental side effects.',
      simpleTechExplanation:
        'Records are a convenient way to model data-focused objects, often in an immutable style.',
      metaphor:
        'A record is like a sealed shipping label with the important details printed clearly on it. If something changes, you usually create a fresh label instead of scribbling over the old one.'
    }
  },
  {
    term: 'JavaScript vs TypeScript',
    groupId: 'javascript-typescript',
    prompt: 'Compare JavaScript and TypeScript. What is the difference, when would you choose each, and what trade-offs come with adding TypeScript?',
    keywords: ['types', 'compile time', 'runtime', 'tooling', 'javascript'],
    offline: {
      lesson:
        'JavaScript is the runtime language that browsers and Node.js execute directly. TypeScript is a typed superset of JavaScript that adds compile-time checks and then transpiles back to JavaScript. Teams choose TypeScript when they want stronger tooling, clearer contracts, and earlier feedback, while plain JavaScript can be simpler and faster to start with for small projects.',
      simpleTechExplanation:
        'JavaScript is the language that runs. TypeScript adds type rules on top to catch more mistakes before the code runs.',
      metaphor:
        'JavaScript is like writing a note in plain pen, while TypeScript is like filling out a form with labeled boxes that help you avoid missing details.'
    }
  },
  {
    term: 'Transpilation',
    groupId: 'javascript-typescript',
    prompt: 'What is transpilation, when is it used in modern JavaScript or TypeScript projects, and what trade-offs does it introduce?',
    keywords: ['compile', 'babel', 'typescript', 'source code', 'target'],
    offline: {
      lesson:
        'Transpilation means converting source code from one version or flavor of a language into another version of that language. In the JS/TS world, it often means turning TypeScript or newer JavaScript syntax into JavaScript that more runtimes can execute. It improves compatibility and tooling, but it also adds build steps and can make debugging a little less direct.',
      simpleTechExplanation:
        'Transpilation is code being rewritten into a different but closely related form before it runs.',
      metaphor:
        'It is like rewriting a message into a simpler dialect so more people can understand it without changing the basic meaning.'
    }
  },
  {
    term: 'Type Inference',
    groupId: 'javascript-typescript',
    prompt: 'What is type inference in TypeScript, when does it help, and where can relying on it too much become unclear?',
    keywords: ['typescript', 'compiler', 'types', 'implicit', 'readability'],
    offline: {
      lesson:
        'Type inference is the compiler working out a type from how a value is created or used, even when you do not write the type explicitly. It reduces noise and keeps code readable, but being too implicit can make intent harder to understand in more complex code paths or shared APIs.',
      simpleTechExplanation:
        'Type inference means TypeScript can often guess the correct type for you.',
      metaphor:
        'It is like a receptionist recognizing who a visitor is from context, which is efficient until two visitors look similar and the guess becomes risky.'
    }
  },
  {
    term: 'Types vs Interfaces in TypeScript',
    groupId: 'javascript-typescript',
    prompt: 'Compare types and interfaces in TypeScript. When would you use each, and what design trade-offs matter in team codebases?',
    keywords: ['type alias', 'interface', 'shape', 'contract', 'typescript'],
    offline: {
      lesson:
        'Both types and interfaces describe the shape of data in TypeScript. Interfaces are often used for object-like contracts and extension through declaration merging, while type aliases are more flexible for unions, intersections, and mapped shapes. In practice, the important thing is consistency and choosing the one that best communicates intent in that codebase.',
      simpleTechExplanation:
        'Interfaces are a common way to describe object contracts, while types are a more flexible label for many kinds of shapes.',
      metaphor:
        'An interface is like a job description for a role, while a type alias is like a label you can attach to many different kinds of forms.'
    }
  },
  {
    term: 'Promises',
    groupId: 'javascript-typescript',
    prompt: 'What is a Promise in JavaScript, when should it be used, and what trade-offs does it solve compared with callback-heavy code?',
    keywords: ['async', 'future result', 'resolve', 'reject', 'then'],
    offline: {
      lesson:
        'A Promise represents a value that may finish later, such as the result of a network request. It gives async work a more structured model with success and failure handling, which is easier to compose than deeply nested callbacks. Teams still need to handle errors carefully and understand that Promise-heavy flows can become hard to follow if chained poorly.',
      simpleTechExplanation:
        'A Promise is a placeholder for a result that has not arrived yet.',
      metaphor:
        'It is like getting a claim ticket for a coat. You do not have the coat yet, but you have a clear way to receive it later.'
    }
  },
  {
    term: 'Event Loop',
    groupId: 'javascript-typescript',
    prompt: 'What is the JavaScript event loop, when does it matter in application behavior, and what trade-offs should engineers understand?',
    keywords: ['single thread', 'queue', 'async', 'tasks', 'non-blocking'],
    offline: {
      lesson:
        'The event loop is the mechanism that lets JavaScript handle asynchronous work while mainly running user code on a single thread. It processes queued tasks and callbacks so the app can stay responsive instead of blocking on slow I/O. This model is powerful, but long-running synchronous work can still freeze progress and confuse performance expectations.',
      simpleTechExplanation:
        'The event loop is the system that keeps checking what JavaScript should do next.',
      metaphor:
        'It is like one busy receptionist who keeps checking the inbox, answering calls, and moving through a task list instead of doing every slow job from start to finish before looking up.'
    }
  },
  {
    term: 'Node.js',
    groupId: 'javascript-typescript',
    prompt: 'What is Node.js, when would you use it, and what trade-offs does it bring compared with browser-only JavaScript or other backend runtimes?',
    keywords: ['runtime', 'server', 'javascript', 'backend', 'event loop'],
    offline: {
      lesson:
        'Node.js is a JavaScript runtime for running code outside the browser, especially on servers and developer tooling. It is popular because teams can reuse JS skills across frontend and backend work, and it handles I/O-heavy workloads well. The trade-offs are that CPU-heavy work needs care, and the ecosystem moves quickly, which can create maintenance overhead.',
      simpleTechExplanation:
        'Node.js lets JavaScript run on a server or in tools, not just in a browser.',
      metaphor:
        'It is like taking a language that used to be spoken only in one office and making it useful across the whole building.'
    }
  },
  {
    term: 'package.json',
    groupId: 'javascript-typescript',
    prompt: 'What is package.json in a JavaScript or TypeScript project, when is it important, and what trade-offs come with centralizing project metadata there?',
    keywords: ['dependencies', 'scripts', 'metadata', 'npm', 'project config'],
    offline: {
      lesson:
        'package.json is the file that describes a JS project to tools like npm. It usually defines dependencies, scripts, package metadata, and sometimes runtime or build settings. It is powerful because it becomes the shared control file for the project, but that also means it can grow crowded and turn into a confusing central hub if not kept tidy.',
      simpleTechExplanation:
        'package.json is the main project card that tells tooling what the app depends on and how to run common commands.',
      metaphor:
        'It is like the front page of a playbook that lists the team members, equipment, and the common drills everyone should know.'
    }
  },
  {
    term: 'React',
    groupId: 'javascript-typescript',
    prompt: 'What is React, when is it a good fit, and what trade-offs should teams understand before using it?',
    keywords: ['ui library', 'components', 'state', 'frontend', 'rendering'],
    offline: {
      lesson:
        'React is a UI library for building interfaces from reusable components. It is a strong fit when teams want to model screens as composable pieces with clear state and data flow. Its flexibility is useful, but it also means teams must make more architectural choices around routing, state, and conventions than with a more opinionated framework.',
      simpleTechExplanation:
        'React helps developers build screens by combining small reusable UI pieces.',
      metaphor:
        'It is like building a stage set from reusable panels and props that can be rearranged for different scenes.'
    }
  },
  {
    term: 'JSX',
    groupId: 'javascript-typescript',
    prompt: 'What is JSX in React, when is it useful, and what trade-offs come with mixing markup-like syntax into JavaScript?',
    keywords: ['react', 'syntax', 'components', 'markup', 'javascript'],
    offline: {
      lesson:
        'JSX is a syntax extension that lets React components describe UI in a markup-like style inside JavaScript or TypeScript. It makes component structure easier to read because the rendering logic and the UI shape live close together. Some developers find that helpful, while others think mixing these concerns can feel unusual at first.',
      simpleTechExplanation:
        'JSX is the React syntax that looks a bit like HTML inside JavaScript code.',
      metaphor:
        'It is like sketching the room layout directly next to the instructions for how the room should behave.'
    }
  },
  {
    term: 'Props vs State',
    groupId: 'javascript-typescript',
    prompt: 'Compare props and state in React. What does each represent, when should each be used, and what trade-offs matter in component design?',
    keywords: ['react', 'component', 'props', 'state', 'data flow'],
    offline: {
      lesson:
        'Props are inputs passed into a component from the outside, while state is data the component manages for itself. Good component design keeps this boundary clear so data flow stays predictable and easier to debug. Overusing local state or passing too many props can both make components harder to reason about.',
      simpleTechExplanation:
        'Props are values a component receives. State is data the component remembers for itself.',
      metaphor:
        'Props are ingredients handed to a chef, while state is what the chef is already keeping on the workstation during the recipe.'
    }
  },
  {
    term: 'React Hooks',
    groupId: 'javascript-typescript',
    prompt: 'What are React Hooks, when are they useful, and what trade-offs should teams consider when building with them?',
    keywords: ['useState', 'useEffect', 'react', 'stateful logic', 'function components'],
    offline: {
      lesson:
        'React Hooks are functions that let components use state, effects, and other React features without class components. They make logic reuse easier and often keep related behavior close together. The trade-off is that hook-driven code can become hard to follow if effect timing, dependencies, and state interactions are not handled carefully.',
      simpleTechExplanation:
        'Hooks are the React tools that let function components remember data and react to changes.',
      metaphor:
        'They are like plug-in control panels you can attach to a room so it gains lighting, alarms, or timers without rebuilding the room itself.'
    }
  },
  {
    term: 'Next.js',
    groupId: 'javascript-typescript',
    prompt: 'What is Next.js, when is it useful with React, and what trade-offs does it introduce compared with a simpler client-only app?',
    keywords: ['react framework', 'routing', 'ssr', 'full stack', 'frontend'],
    offline: {
      lesson:
        'Next.js is a framework built around React that adds structure for routing, rendering strategies, server features, and deployment patterns. It is useful when teams want a stronger out-of-the-box way to build production React apps. The trade-off is that more framework magic and conventions can make the runtime model feel less simple than a purely client-rendered app.',
      simpleTechExplanation:
        'Next.js is a React framework that adds built-in structure for pages, rendering, and server features.',
      metaphor:
        'If React is a box of building parts, Next.js is a kit with labeled compartments and a suggested assembly guide.'
    }
  },
  {
    term: 'Server-Side Rendering vs Client-Side Rendering',
    groupId: 'javascript-typescript',
    prompt: 'Compare server-side rendering and client-side rendering. When would teams choose each, and what trade-offs matter for user experience and operations?',
    keywords: ['ssr', 'csr', 'rendering', 'performance', 'seo'],
    offline: {
      lesson:
        'Server-side rendering builds the initial HTML on the server before it reaches the browser, while client-side rendering sends more JavaScript and builds much of the UI in the browser. SSR can improve first-load behavior and some SEO situations, while CSR can simplify certain frontend flows. The trade-off is balancing speed, infrastructure complexity, and the cost of more client-side JavaScript.',
      simpleTechExplanation:
        'SSR prepares the page before it arrives. CSR sends the ingredients and lets the browser build more of the page itself.',
      metaphor:
        'It is like choosing between delivering a meal ready-plated or sending a meal kit that the customer finishes at home.'
    }
  },
  {
    term: 'Express',
    groupId: 'javascript-typescript',
    prompt: 'What is Express in the Node.js ecosystem, when is it a good fit, and what trade-offs come with its lightweight style?',
    keywords: ['node', 'server', 'routing', 'middleware', 'api'],
    offline: {
      lesson:
        'Express is a lightweight web framework for Node.js that is often used to build APIs and web servers. It is popular because it is simple, flexible, and easy to get started with. The trade-off is that teams often need to make more decisions themselves about structure, validation, and conventions compared with more opinionated frameworks.',
      simpleTechExplanation:
        'Express gives Node.js a straightforward way to define routes and handle web requests.',
      metaphor:
        'It is like an empty shop unit that is quick to move into, but you have to decide where to put all the shelves and signs yourself.'
    }
  },
  {
    term: 'Middleware in Express',
    groupId: 'javascript-typescript',
    prompt: 'What is middleware in Express, when should it be used, and what trade-offs appear if too much behavior is pushed into middleware?',
    keywords: ['express', 'middleware', 'request', 'response', 'pipeline'],
    offline: {
      lesson:
        'Middleware in Express is code that runs during request handling before the final route finishes the response. It is useful for shared concerns like logging, authentication, parsing, or validation. The trade-off is that stacking too much hidden behavior into middleware can make request flow harder to trace and debug.',
      simpleTechExplanation:
        'Middleware is shared request-processing code that sits in the path before the final handler.',
      metaphor:
        'It is like a series of checkpoints in a building where each desk stamps or inspects a visitor before they reach the final office.'
    }
  },
  {
    term: 'Python',
    groupId: 'python',
    prompt: 'What is Python, when is it a strong choice, and what trade-offs should engineers understand before using it in production systems?',
    keywords: ['language', 'readability', 'scripting', 'backend', 'ecosystem'],
    offline: {
      lesson:
        'Python is a general-purpose language known for readability and a large ecosystem across web apps, automation, data work, and AI. It is a strong choice when developer speed and clarity matter. The trade-offs are that raw runtime performance is not its main strength, and larger Python systems still need disciplined structure to stay maintainable.',
      simpleTechExplanation:
        'Python is a readable language that is widely used for apps, scripts, and data-heavy work.',
      metaphor:
        'It is like a clear notebook format that many different teams can adapt for their own jobs.'
    }
  },
  {
    term: 'Virtual Environment',
    groupId: 'python',
    prompt: 'What is a virtual environment in Python, when should it be used, and what problems does it solve?',
    keywords: ['venv', 'dependencies', 'isolation', 'python', 'packages'],
    offline: {
      lesson:
        'A virtual environment is an isolated Python environment for one project. It keeps that project\'s packages separate from other projects and from the global system installation. This avoids dependency clashes and makes local setup more predictable, though it does add one more concept that developers need to manage correctly.',
      simpleTechExplanation:
        'A virtual environment gives one Python project its own private package space.',
      metaphor:
        'It is like giving each cooking class its own ingredients table so recipes do not get mixed together.'
    }
  },
  {
    term: 'pip and requirements',
    groupId: 'python',
    prompt: 'What do pip and requirements files do in Python projects, when are they important, and what trade-offs should teams watch for?',
    keywords: ['pip', 'dependencies', 'requirements.txt', 'packages', 'versions'],
    offline: {
      lesson:
        'pip is the standard Python package installer, and requirements files are a common way to list the package versions a project depends on. Together they make environments reproducible and easier to share. The trade-off is that dependency management can become messy if versions are not pinned carefully or if multiple tools are mixed without clear rules.',
      simpleTechExplanation:
        'pip installs Python packages, and requirements files list which ones a project needs.',
      metaphor:
        'It is like an order sheet for a workshop that says exactly which supplies need to be delivered.'
    }
  },
  {
    term: 'Duck Typing',
    groupId: 'python',
    prompt: 'What is duck typing in Python, when does it help, and what trade-offs come with relying on it heavily?',
    keywords: ['python', 'behavior', 'dynamic typing', 'interface', 'flexibility'],
    offline: {
      lesson:
        'Duck typing means code often cares more about what an object can do than what exact class it belongs to. This gives Python flexibility and can make abstractions feel lightweight. The trade-off is that mistakes may show up later at runtime if assumptions about behavior are not tested or documented clearly.',
      simpleTechExplanation:
        'Duck typing means "if it behaves like the thing I need, I can use it."',
      metaphor:
        'It is like letting someone join a job because they can do the tasks, even if they do not carry the usual title badge.'
    }
  },
  {
    term: 'Decorators',
    groupId: 'python',
    prompt: 'What are decorators in Python, when are they useful, and what trade-offs do they create for readability?',
    keywords: ['python', 'wrapper', 'function', 'reuse', 'annotation'],
    offline: {
      lesson:
        'Decorators are a Python feature for wrapping or modifying functions and classes with reusable behavior. They are useful for concerns like registration, logging, caching, or authorization. The trade-off is that they can hide behavior from the reader if used too heavily or without clear naming.',
      simpleTechExplanation:
        'A decorator is a reusable wrapper that adds behavior around a function or class.',
      metaphor:
        'It is like putting a standard stamp on a document so extra handling happens automatically when it moves through the office.'
    }
  },
  {
    term: 'Generators',
    groupId: 'python',
    prompt: 'What are generators in Python, when should they be used, and what trade-offs do they make compared with building full lists eagerly?',
    keywords: ['yield', 'iteration', 'lazy', 'memory', 'python'],
    offline: {
      lesson:
        'Generators produce values one at a time instead of building the whole collection up front. They are useful for streaming data, large datasets, and memory efficiency. The trade-off is that lazy behavior can sometimes make debugging or repeated consumption less obvious than working with a normal list.',
      simpleTechExplanation:
        'Generators let Python hand values out gradually instead of all at once.',
      metaphor:
        'It is like serving plates from a kitchen one by one instead of laying every meal on the table before guests arrive.'
    }
  },
  {
    term: 'Flask',
    groupId: 'python',
    prompt: 'What is Flask in Python, when is it a good fit, and what trade-offs come with its minimal style?',
    keywords: ['python', 'web framework', 'routing', 'lightweight', 'api'],
    offline: {
      lesson:
        'Flask is a lightweight Python web framework used for APIs, small web apps, and services where teams want flexibility. It is easy to understand and extend, which makes it good for smaller or more custom applications. The trade-off is that bigger systems may need more manual architectural choices and conventions.',
      simpleTechExplanation:
        'Flask is a small Python web framework that gives you the basics without a lot of built-in structure.',
      metaphor:
        'It is like getting a simple workshop room with tools, but not many prebuilt cabinets or labels.'
    }
  },
  {
    term: 'Django',
    groupId: 'python',
    prompt: 'What is Django, when is it a strong fit, and what trade-offs should teams understand compared with lighter Python frameworks?',
    keywords: ['python', 'web framework', 'batteries included', 'orm', 'admin'],
    offline: {
      lesson:
        'Django is a full-featured Python web framework with strong built-in support for models, admin tools, authentication, and app structure. It is a strong fit when teams want conventions and many common web concerns handled in one place. The trade-off is that the framework can feel heavier or more opinionated than a minimal alternative.',
      simpleTechExplanation:
        'Django is a larger Python web framework that comes with many built-in tools for common app needs.',
      metaphor:
        'It is like moving into a furnished office where many of the desks, systems, and signs are already set up for you.'
    }
  },
  {
    term: 'Django ORM',
    groupId: 'python',
    prompt: 'What is the Django ORM, when is it useful, and what trade-offs matter when using an ORM instead of writing every SQL query by hand?',
    keywords: ['django', 'orm', 'database', 'models', 'query'],
    offline: {
      lesson:
        'The Django ORM maps Python models to database tables and lets developers query data through Python code. It improves productivity and keeps data logic close to application models. The trade-off is that abstraction can hide the real database behavior, so teams still need to understand SQL and performance when queries become complex.',
      simpleTechExplanation:
        'The Django ORM lets you work with database rows as Python objects and queries.',
      metaphor:
        'It is like using a translation desk between your team and a database so you can speak in a more familiar language, while still needing to know what the translator is really asking for.'
    }
  },
  {
    term: 'FastAPI',
    groupId: 'python',
    prompt: 'What is FastAPI, when is it a good choice, and what trade-offs should teams understand before adopting it?',
    keywords: ['python', 'api', 'async', 'type hints', 'framework'],
    offline: {
      lesson:
        'FastAPI is a modern Python framework focused on building APIs with type hints, validation, and strong developer tooling. It is a good choice when teams want structured API development with async support and automatic documentation. The trade-off is that it works best when the team is comfortable with its validation model and async-oriented style.',
      simpleTechExplanation:
        'FastAPI is a Python framework designed to make API building fast, typed, and well-documented.',
      metaphor:
        'It is like using a modern order system that automatically checks forms and prints a clean menu for everyone to read.'
    }
  },
  {
    term: 'Pydantic',
    groupId: 'python',
    prompt: 'What is Pydantic in the Python ecosystem, when is it useful, and what trade-offs come with model-based validation?',
    keywords: ['validation', 'models', 'python', 'types', 'api'],
    offline: {
      lesson:
        'Pydantic is a Python library for defining data models with validation and parsing rules, often used in API systems like FastAPI. It helps teams make input and output shapes explicit and safer. The trade-off is that model layers add structure and ceremony, which is useful in bigger systems but can feel heavy for tiny scripts.',
      simpleTechExplanation:
        'Pydantic lets you describe what data should look like and checks whether real input matches it.',
      metaphor:
        'It is like a quality-control desk that checks incoming parcels against a required label format before they enter the warehouse.'
    }
  },
  {
    term: 'WSGI vs ASGI',
    groupId: 'python',
    prompt: 'Compare WSGI and ASGI in Python web applications. When would you use each, and what trade-offs matter for modern services?',
    keywords: ['python', 'web server', 'async', 'interface', 'framework'],
    offline: {
      lesson:
        'WSGI is the older standard interface between Python web apps and servers, mainly designed around synchronous request handling. ASGI is a newer interface that supports asynchronous patterns and long-lived connections more naturally. WSGI is still fine for many traditional apps, while ASGI is often preferred for modern async APIs and realtime features.',
      simpleTechExplanation:
        'WSGI is the traditional Python web app handshake, while ASGI is the newer one built to handle async work more naturally.',
      metaphor:
        'It is like comparing an older reception desk built for one queue at a time with a newer desk designed to juggle calls, messages, and visitors at once.'
    }
  },
  {
    term: 'Java and the JVM',
    groupId: 'java',
    prompt: 'What is the relationship between Java and the JVM, when is that distinction important, and what trade-offs should engineers understand?',
    keywords: ['java', 'jvm', 'runtime', 'bytecode', 'platform'],
    offline: {
      lesson:
        'Java is the programming language, while the JVM is the runtime that executes compiled Java bytecode. That distinction matters because the JVM provides portability, memory management, and runtime behavior beyond just the language syntax. It is powerful, but it also means developers need to think about both language-level design and runtime-level tuning.',
      simpleTechExplanation:
        'Java is the language you write, and the JVM is the engine that runs the compiled result.',
      metaphor:
        'Java is the script, and the JVM is the theater machinery that brings the performance to life on different stages.'
    }
  },
  {
    term: 'JDK vs JRE',
    groupId: 'java',
    prompt: 'Compare the JDK and the JRE. When do teams need each, and why is the difference useful to understand?',
    keywords: ['jdk', 'jre', 'java', 'tooling', 'runtime'],
    offline: {
      lesson:
        'The JRE is the environment needed to run Java applications, while the JDK includes the JRE plus developer tools such as the compiler and other utilities. Teams use the JDK when building software and only need runtime capabilities when just executing it. Understanding the difference helps clarify what belongs in a developer environment versus a deployment environment.',
      simpleTechExplanation:
        'The JRE runs Java apps. The JDK runs them and also gives developers the tools to build them.',
      metaphor:
        'The JRE is the stage for the performance, while the JDK is the stage plus the workshop and rehearsal tools.'
    }
  },
  {
    term: 'Generics in Java',
    groupId: 'java',
    prompt: 'What are generics in Java, when should they be used, and what trade-offs do they solve in API design?',
    keywords: ['java', 'types', 'collections', 'compile time', 'reusable'],
    offline: {
      lesson:
        'Generics let Java code work with a family of types while keeping compile-time type safety. They are especially useful in collections and reusable APIs where you want flexibility without falling back to raw Object values everywhere. The trade-off is that the syntax can look more complex, especially for newer developers or advanced generic patterns.',
      simpleTechExplanation:
        'Generics let Java say "this works for many types, but still in a type-safe way."',
      metaphor:
        'It is like using labeled storage crates that can hold different categories, while still clearly marking what kind of item belongs in each one.'
    }
  },
  {
    term: 'Maven vs Gradle',
    groupId: 'java',
    prompt: 'Compare Maven and Gradle in Java projects. When would teams choose each, and what trade-offs matter in build tooling?',
    keywords: ['build tool', 'java', 'dependencies', 'automation', 'project'],
    offline: {
      lesson:
        'Maven and Gradle are both build tools used to compile, test, and package Java applications. Maven is known for convention and predictable structure, while Gradle offers more flexible and programmable configuration. Maven can feel simpler for standard setups, while Gradle can be more powerful but also more complex if over-customized.',
      simpleTechExplanation:
        'Both tools help Java projects build and manage dependencies, but Maven is more convention-driven and Gradle is more flexible.',
      metaphor:
        'Maven is like following a standard office template, while Gradle is like having a toolkit that lets you design your own workflow.'
    }
  },
  {
    term: 'Spring',
    groupId: 'java',
    prompt: 'What is Spring in the Java ecosystem, when is it useful, and what trade-offs come with using such a broad framework?',
    keywords: ['java', 'framework', 'dependency injection', 'enterprise', 'spring'],
    offline: {
      lesson:
        'Spring is a broad Java framework ecosystem used heavily in enterprise applications. It provides patterns and tooling for dependency injection, configuration, web apps, data access, and more. It is powerful because it solves many common problems, but its size and abstraction layers can also feel overwhelming if teams do not keep the architecture disciplined.',
      simpleTechExplanation:
        'Spring is a large Java framework family that helps structure application code and common platform concerns.',
      metaphor:
        'It is like a large business campus that already has departments, processes, and support desks set up for many different jobs.'
    }
  },
  {
    term: 'Spring Boot',
    groupId: 'java',
    prompt: 'What is Spring Boot, when is it a good fit, and what trade-offs does it solve compared with more manual Spring setup?',
    keywords: ['java', 'spring', 'boot', 'autoconfiguration', 'service'],
    offline: {
      lesson:
        'Spring Boot is a streamlined way to build Spring applications with sensible defaults, auto-configuration, and easier service startup. It is a good fit when teams want to move quickly without wiring every piece by hand. The trade-off is that the convenience can hide framework behavior, so developers still need to understand what is happening underneath.',
      simpleTechExplanation:
        'Spring Boot is the faster, more batteries-included way to start and run Spring apps.',
      metaphor:
        'It is like moving into a preconfigured office suite where many of the lights, desks, and network settings are already set up.'
    }
  },
  {
    term: 'Dependency Injection in Spring',
    groupId: 'java',
    prompt: 'What is dependency injection in Spring, when is it useful, and what trade-offs does it address in application design?',
    keywords: ['spring', 'dependency injection', 'java', 'coupling', 'testability'],
    offline: {
      lesson:
        'Dependency injection in Spring means objects receive the collaborators they need from the framework rather than creating those collaborators directly. This reduces tight coupling and improves testability because implementations can be swapped more easily. The trade-off is that the wiring becomes more indirect, so teams need clear conventions to avoid confusion.',
      simpleTechExplanation:
        'Spring can hand a class the helpers it needs instead of making the class build them itself.',
      metaphor:
        'It is like a facilities team placing the right equipment into each room before staff arrive, rather than having each person run around collecting their own tools.'
    }
  },
  {
    term: 'Spring Bean',
    groupId: 'java',
    prompt: 'What is a Spring bean, when does it matter in a Spring application, and what trade-offs come with letting the framework manage object lifecycles?',
    keywords: ['spring', 'bean', 'container', 'lifecycle', 'java'],
    offline: {
      lesson:
        'A Spring bean is an object managed by the Spring container. The framework creates it, wires its dependencies, and often controls how long it lives. This central management is useful for consistency and shared configuration, but it also means developers need to understand the container model rather than thinking only about plain new objects.',
      simpleTechExplanation:
        'A Spring bean is an application object that Spring creates and manages for you.',
      metaphor:
        'It is like an employee assigned and tracked by HR, rather than a freelancer who just appears in the office on their own.'
    }
  },
  {
    term: 'REST Controller',
    groupId: 'java',
    prompt: 'What is a REST controller in Spring-style Java applications, when is it used, and what trade-offs matter in API design?',
    keywords: ['spring', 'rest', 'controller', 'api', 'http'],
    offline: {
      lesson:
        'A REST controller is the part of an application that handles HTTP requests and returns API responses, often JSON. It is the boundary between external clients and internal application logic. Good controllers stay focused on request and response concerns, while pushing business logic deeper into services so the API layer stays understandable.',
      simpleTechExplanation:
        'A REST controller is the part of the app that receives web requests and sends API responses back.',
      metaphor:
        'It is like the front desk that greets visitors, records what they need, and passes the real work to the right internal team.'
    }
  },
  {
    term: 'JPA',
    groupId: 'java',
    prompt: 'What is JPA in Java applications, when is it useful, and what trade-offs come with using a persistence abstraction?',
    keywords: ['java', 'jpa', 'orm', 'persistence', 'database'],
    offline: {
      lesson:
        'JPA is the Java persistence API standard for mapping application objects to relational database data. It gives teams a common abstraction for working with entities and queries across implementations. That abstraction speeds development, but teams still need database knowledge to avoid slow queries and hidden persistence surprises.',
      simpleTechExplanation:
        'JPA is the standard Java way to describe how application objects connect to database tables.',
      metaphor:
        'It is like a standard filing system that different office suppliers can implement, so the team works the same way even if the cabinets come from different brands.'
    }
  },
  {
    term: 'Hibernate',
    groupId: 'java',
    prompt: 'What is Hibernate, when would Java teams use it, and what trade-offs matter when it sits between code and the database?',
    keywords: ['hibernate', 'java', 'orm', 'jpa', 'database'],
    offline: {
      lesson:
        'Hibernate is a popular ORM implementation in the Java ecosystem and is commonly used underneath JPA-based applications. It helps map Java objects to database rows and reduces repetitive data access code. The trade-off is that the abstraction can make database behavior less visible, so teams still need to inspect generated queries and performance carefully.',
      simpleTechExplanation:
        'Hibernate is a Java ORM tool that helps translate between objects in code and rows in a database.',
      metaphor:
        'It is like having a translator between your office team and an external archive, helpful as long as you still check what the translator is actually sending.'
    }
  },
  {
    term: 'Annotations in Java',
    groupId: 'java',
    prompt: 'What are annotations in Java, when are they useful, and what trade-offs do they create in framework-heavy codebases?',
    keywords: ['java', 'annotations', 'metadata', 'framework', 'configuration'],
    offline: {
      lesson:
        'Annotations are a way to attach metadata to Java code so tools or frameworks can interpret it. They are useful because they keep configuration close to the class, method, or field that it affects. The trade-off is that behavior can become less obvious if too much framework logic is triggered through annotations that readers do not fully recognize.',
      simpleTechExplanation:
        'Annotations are labels on Java code that tell tools or frameworks how to treat it.',
      metaphor:
        'They are like stickers on folders that tell the office mailroom, archive team, or security desk how to handle each file.'
    }
  },
  {
    term: 'Go',
    groupId: 'go',
    prompt: 'What is Go, when is it a strong fit, and what trade-offs should teams understand before choosing it?',
    keywords: ['golang', 'language', 'concurrency', 'backend', 'simplicity'],
    offline: {
      lesson:
        'Go is a language designed around simplicity, fast compilation, and practical concurrency for services and systems work. It is a strong fit when teams want readable backend code, straightforward deployment, and good support for networked systems. The trade-off is that its minimal style can feel restrictive to developers who prefer more expressive language features.',
      simpleTechExplanation:
        'Go is a simple, fast language that is popular for backend services and systems tools.',
      metaphor:
        'It is like a reliable workshop with fewer fancy attachments but a very clear, efficient way of getting standard jobs done.'
    }
  },
  {
    term: 'Goroutines',
    groupId: 'go',
    prompt: 'What are goroutines in Go, when are they useful, and what trade-offs should engineers keep in mind when using them heavily?',
    keywords: ['go', 'goroutine', 'concurrency', 'lightweight', 'async'],
    offline: {
      lesson:
        'Goroutines are lightweight concurrent units of work managed by the Go runtime. They make it easy to run many tasks at once, especially in networked applications. The trade-off is that concurrency is still complex, so developers must think about coordination, cancellation, and avoiding subtle race conditions.',
      simpleTechExplanation:
        'A goroutine is a lightweight way for Go to run another task alongside the current one.',
      metaphor:
        'It is like quickly spinning up another assistant to handle a task without needing to hire a whole new department.'
    }
  },
  {
    term: 'Channels',
    groupId: 'go',
    prompt: 'What are channels in Go, when should they be used, and what trade-offs do they solve compared with more ad hoc shared-state coordination?',
    keywords: ['go', 'channels', 'communication', 'concurrency', 'synchronization'],
    offline: {
      lesson:
        'Channels are Go\'s built-in mechanism for passing values safely between goroutines. They are useful for coordinating work and structuring concurrent flows around communication rather than uncontrolled shared state. The trade-off is that channel-heavy systems can still become confusing if the flow of ownership and timing is not designed clearly.',
      simpleTechExplanation:
        'Channels are Go pipes for sending data between concurrent tasks.',
      metaphor:
        'They are like labeled conveyor belts moving parcels between teams instead of everyone reaching into the same pile at once.'
    }
  },
  {
    term: 'Interfaces in Go',
    groupId: 'go',
    prompt: 'How do interfaces work in Go, when are they useful, and what design trade-offs should teams understand?',
    keywords: ['go', 'interface', 'behavior', 'contracts', 'abstraction'],
    offline: {
      lesson:
        'Interfaces in Go describe behavior through method sets rather than class hierarchies. They are useful for abstraction, testability, and decoupling, especially when consumers depend on capabilities rather than concrete implementations. The trade-off is that overly broad interfaces can become vague, while tiny focused ones tend to stay clearer.',
      simpleTechExplanation:
        'A Go interface says what behavior something must provide, not what exact type it has to be.',
      metaphor:
        'It is like hiring based on what a person can do, rather than insisting they came from one exact training school.'
    }
  },
  {
    term: 'Error Handling in Go',
    groupId: 'go',
    prompt: 'How does error handling work in Go, when is its explicit style useful, and what trade-offs come with that approach?',
    keywords: ['go', 'errors', 'explicit', 'return values', 'handling'],
    offline: {
      lesson:
        'Go usually handles errors as explicit return values rather than through heavy exception use. This makes failure paths visible in code and encourages deliberate handling at each step. The trade-off is that error checks can feel repetitive, but many teams prefer that visibility over hidden control flow.',
      simpleTechExplanation:
        'In Go, functions often return an error value directly so the caller can decide what to do next.',
      metaphor:
        'It is like a delivery form that always includes a status box, so every handoff clearly says whether the parcel arrived cleanly or had a problem.'
    }
  },
  {
    term: 'Context in Go',
    groupId: 'go',
    prompt: 'What is context in Go, when should it be used, and what trade-offs matter in service code?',
    keywords: ['go', 'context', 'cancellation', 'timeout', 'request scope'],
    offline: {
      lesson:
        'Context in Go carries request-scoped signals such as cancellation, deadlines, and sometimes shared values across API boundaries. It is especially important in servers so work can stop cleanly when a request ends or times out. The trade-off is that teams need discipline about what belongs in context and what should be passed more explicitly.',
      simpleTechExplanation:
        'Context helps Go code know when work should stop or how long it has to finish.',
      metaphor:
        'It is like attaching a job ticket to a task that says who requested it, how urgent it is, and when to stop if the customer has already left.'
    }
  },
  {
    term: 'Struct Tags',
    groupId: 'go',
    prompt: 'What are struct tags in Go, when are they useful, and what trade-offs come with using metadata on fields this way?',
    keywords: ['go', 'struct tags', 'json', 'metadata', 'reflection'],
    offline: {
      lesson:
        'Struct tags are small metadata strings attached to Go struct fields, often used by libraries for JSON serialization, validation, or database mapping. They are useful because configuration stays close to the data model. The trade-off is that behavior can become more implicit, especially when reflection-driven libraries rely heavily on those tags.',
      simpleTechExplanation:
        'Struct tags are labels on Go fields that tell libraries how to treat those fields.',
      metaphor:
        'They are like sticky notes on storage boxes that tell different teams how each box should be handled.'
    }
  },
  {
    term: 'net/http',
    groupId: 'go',
    prompt: 'What is net/http in Go, when is it enough on its own, and what trade-offs matter compared with higher-level frameworks?',
    keywords: ['go', 'net/http', 'server', 'http', 'standard library'],
    offline: {
      lesson:
        'net/http is Go\'s standard library package for building HTTP clients and servers. It is enough for many services because it is stable, efficient, and close to the language\'s core patterns. The trade-off is that higher-level frameworks may offer more convenience for routing, validation, or middleware structure.',
      simpleTechExplanation:
        'net/http is the built-in Go toolkit for web requests and web servers.',
      metaphor:
        'It is like a dependable basic workshop that has the standard tools you need, even if it does not come with lots of decorative extras.'
    }
  },
  {
    term: 'Gin',
    groupId: 'go',
    prompt: 'What is Gin in the Go ecosystem, when is it useful, and what trade-offs come with using it instead of only the standard library?',
    keywords: ['go', 'gin', 'web framework', 'routing', 'middleware'],
    offline: {
      lesson:
        'Gin is a popular Go web framework that adds convenience around routing, middleware, and request handling. It is useful when teams want a productive API framework without building every pattern from scratch on top of net/http. The trade-off is introducing another abstraction layer and framework conventions that the team must understand.',
      simpleTechExplanation:
        'Gin is a Go web framework that gives developers a faster way to build APIs and services.',
      metaphor:
        'It is like adding a prefabricated front desk and hallway system to a plain office instead of constructing each part yourself.'
    }
  },
  {
    term: 'Fiber',
    groupId: 'go',
    prompt: 'What is Fiber in Go, when might teams choose it, and what trade-offs should they consider?',
    keywords: ['go', 'fiber', 'web framework', 'performance', 'api'],
    offline: {
      lesson:
        'Fiber is a Go web framework that focuses on developer ergonomics and high performance, with an API style that feels familiar to some JavaScript developers. Teams might choose it for fast API development and its framework experience. The trade-off is depending on a more opinionated framework layer instead of staying closer to the standard library.',
      simpleTechExplanation:
        'Fiber is a Go web framework designed to make building fast APIs pleasant and quick.',
      metaphor:
        'It is like choosing a modern service counter package that is fast to install and easy for staff to learn, but comes with its own house style.'
    }
  },
  {
    term: 'Middleware in Go',
    groupId: 'go',
    prompt: 'What is middleware in Go web services, when should it be used, and what trade-offs matter if too much logic is hidden there?',
    keywords: ['go', 'middleware', 'http', 'request', 'pipeline'],
    offline: {
      lesson:
        'Middleware in Go is shared request-processing logic that runs around handlers, often for logging, tracing, auth, or recovery. It is useful because cross-cutting concerns stay reusable and consistent. The trade-off is that too many hidden layers can make it harder to see the full path a request takes through the service.',
      simpleTechExplanation:
        'Middleware is shared web-request logic that runs before or around the main handler.',
      metaphor:
        'It is like a set of screening desks a visitor passes through before reaching the person they came to see.'
    }
  },
  {
    term: 'Containerisation',
    groupId: 'cloud-engineering',
    prompt: 'What is containerisation, and how is it different from a full virtual machine?',
    keywords: ['isolation', 'image', 'kernel', 'lightweight']
  },
  {
    term: 'Microservices',
    groupId: 'cloud-engineering',
    prompt: 'What are microservices, and what trade-offs do they introduce versus a monolith?',
    keywords: ['service boundary', 'independent', 'deployment', 'network']
  },
  {
    term: 'Horizontal Scaling',
    groupId: 'cloud-engineering',
    prompt: 'What is horizontal scaling, and when is it preferred over vertical scaling?',
    keywords: ['more instances', 'load balancer', 'distributed']
  },
  {
    term: 'Vertical Scaling',
    groupId: 'cloud-engineering',
    prompt: 'What is vertical scaling, and what practical limits does it have?',
    keywords: ['bigger machine', 'cpu', 'ram', 'single node']
  },
  {
    term: 'DNS',
    groupId: 'cloud-engineering',
    prompt: 'What does DNS do in a web request, and why does DNS caching matter?',
    keywords: ['domain', 'ip', 'resolver', 'record', 'lookup']
  },
  {
    term: 'S3',
    groupId: 'cloud-engineering',
    prompt: 'What is Amazon S3 typically used for, and what does object storage mean?',
    keywords: ['object storage', 'bucket', 'durable', 'files']
  },
  {
    term: 'EC2',
    groupId: 'cloud-engineering',
    prompt: 'What is Amazon EC2, and how does it differ from serverless compute?',
    keywords: ['virtual machine', 'instance', 'compute']
  },
  {
    term: 'Load Balancing',
    groupId: 'cloud-engineering',
    prompt: 'What does a load balancer do, and what is the difference between L4 and L7 balancing?',
    keywords: ['round robin', 'health check', 'l4', 'l7']
  },
  {
    term: 'CDN',
    groupId: 'cloud-engineering',
    prompt: 'How does a CDN improve performance, and when can it hurt correctness?',
    keywords: ['edge cache', 'geography', 'static content', 'cache invalidation']
  },
  {
    term: 'Cloudflare Basics',
    groupId: 'cloud-engineering',
    prompt: 'Why is Cloudflare useful for a website, and what problems can it help with?',
    keywords: ['cdn', 'waf', 'ddos', 'edge']
  },
  {
    term: 'Kubernetes',
    groupId: 'cloud-engineering',
    prompt: 'What is Kubernetes, and why do teams use it to run applications?',
    keywords: ['orchestration', 'containers', 'deployment', 'cluster'],
    offline: {
      lesson:
        'Kubernetes is a system that manages containers for you. It helps teams run apps across many machines, replace broken containers, and roll out updates more safely.',
      simpleTechExplanation:
        'Kubernetes is a traffic controller and caretaker for containers. It decides where they run and helps keep the right number alive.',
      metaphor:
        'Kubernetes is like a hotel manager who keeps assigning guests to rooms, replaces broken room keys, and makes sure enough staff are on duty.'
    }
  },
  {
    term: 'Pods',
    groupId: 'cloud-engineering',
    prompt: 'What is a pod in Kubernetes, and how is it different from a container?',
    keywords: ['smallest deployable unit', 'container group', 'shared network', 'shared storage'],
    offline: {
      lesson:
        'A pod is the smallest thing Kubernetes runs. It usually contains one container, but it can hold a small group of containers that need to stay together and share network or storage.',
      simpleTechExplanation:
        'A container is one running app unit. A pod is the wrapper Kubernetes uses to run one or more closely related containers.',
      metaphor:
        'A pod is like a room that usually has one person in it, but sometimes holds a small team that needs to work side by side.'
    }
  },
  {
    term: 'Caching',
    groupId: 'databases-and-data',
    prompt: 'What is caching, and when can caching make a system worse instead of better?',
    keywords: ['speed', 'memory', 'ttl', 'stale', 'invalidat', 'cache hit']
  },
  {
    term: 'SQL vs NoSQL',
    groupId: 'databases-and-data',
    prompt: 'Compare SQL and NoSQL databases. When would you choose each?',
    keywords: ['schema', 'relational', 'joins', 'consistency', 'document']
  },
  {
    term: 'CAP Theorem',
    groupId: 'databases-and-data',
    prompt: 'Explain CAP theorem in practical engineering terms, and give an example trade-off decision.',
    keywords: ['consistency', 'availability', 'partition tolerance', 'trade-off']
  },
  {
    term: 'Eventual Consistency',
    groupId: 'databases-and-data',
    prompt: 'What does eventual consistency mean, and what user-facing issues can it create?',
    keywords: ['replication lag', 'temporary inconsistency', 'converge', 'distributed']
  },
  {
    term: 'Transactions',
    groupId: 'databases-and-data',
    prompt: 'What is a database transaction and when should you avoid long-running transactions?',
    keywords: ['atomic', 'commit', 'rollback', 'consistency']
  },
  {
    term: 'Isolation Levels',
    groupId: 'databases-and-data',
    prompt: 'Explain SQL isolation levels and the types of anomalies they prevent.',
    keywords: ['read committed', 'repeatable read', 'serializable', 'phantom reads']
  },
  {
    term: 'Replication',
    groupId: 'databases-and-data',
    prompt: 'Why use database replication, and what consistency challenges can appear?',
    keywords: ['primary', 'replica', 'lag', 'read scaling']
  },
  {
    term: 'Sharding',
    groupId: 'databases-and-data',
    prompt: 'What is sharding, and what are common pitfalls when selecting a shard key?',
    keywords: ['partition key', 'hot shard', 'distribution', 'rebalancing']
  },
  {
    term: 'Data Modeling',
    groupId: 'databases-and-data',
    prompt: 'How do you approach data modeling for maintainability and future change?',
    keywords: ['normalization', 'denormalization', 'access patterns', 'constraints']
  },
  {
    term: 'Latency',
    groupId: 'distributed-systems',
    prompt: 'What is latency, and how is it different from throughput?',
    keywords: ['response time', 'delay', 'milliseconds', 'network']
  },
  {
    term: 'Throughput',
    groupId: 'distributed-systems',
    prompt: 'Define throughput. How can throughput increase while latency still gets worse?',
    keywords: ['requests per second', 'capacity', 'qps', 'bandwidth']
  },
  {
    term: 'Idempotency',
    groupId: 'distributed-systems',
    prompt: 'What is idempotency, and why is it critical for reliable distributed APIs?',
    keywords: ['safe retries', 'same result', 'duplicate request', 'idempotency key']
  },
  {
    term: 'Message Queues',
    groupId: 'distributed-systems',
    prompt: 'When would you introduce a message queue, and what failure modes must be handled?',
    keywords: ['asynchronous', 'consumer', 'producer', 'at-least-once']
  },
  {
    term: 'Backpressure',
    groupId: 'distributed-systems',
    prompt: 'What is backpressure and how do systems apply it to avoid overload?',
    keywords: ['throttle', 'queue depth', 'flow control', 'overload']
  },
  {
    term: 'Rate Limiting',
    groupId: 'distributed-systems',
    prompt: 'How do rate limits protect systems, and which algorithms are commonly used?',
    keywords: ['token bucket', 'leaky bucket', 'quota', 'abuse protection']
  },
  {
    term: 'Circuit Breaker',
    groupId: 'distributed-systems',
    prompt: 'Explain the circuit breaker pattern and how it improves resilience.',
    keywords: ['open', 'half-open', 'failure threshold', 'fallback']
  },
  {
    term: 'Retries and Jitter',
    groupId: 'distributed-systems',
    prompt: 'Why can naive retries make outages worse, and how does jitter help?',
    keywords: ['exponential backoff', 'thundering herd', 'random delay', 'retry storm']
  },
  {
    term: 'Observability',
    groupId: 'distributed-systems',
    prompt: 'What does observability mean beyond logging, and why does it matter in production?',
    keywords: ['logs', 'metrics', 'traces', 'debug']
  },
  {
    term: 'Distributed Tracing',
    groupId: 'distributed-systems',
    prompt: 'What is distributed tracing and how does it help debug microservice issues?',
    keywords: ['trace id', 'span', 'request path', 'latency']
  },
  {
    term: 'SLO vs SLA',
    groupId: 'distributed-systems',
    prompt: 'Compare SLO and SLA. How should engineering teams use each?',
    keywords: ['error budget', 'reliability target', 'contract', 'availability']
  },
  {
    term: 'Incident Response',
    groupId: 'distributed-systems',
    prompt: 'Describe strong incident response practices during and after a production outage.',
    keywords: ['runbook', 'mitigation', 'postmortem', 'communication']
  },
  {
    term: 'Unit Testing',
    groupId: 'delivery-and-testing',
    prompt: 'What makes a unit test valuable, and what kinds of behavior should unit tests avoid covering?',
    keywords: ['small scope', 'fast feedback', 'isolation', 'deterministic']
  },
  {
    term: 'Integration Testing',
    groupId: 'delivery-and-testing',
    prompt: 'What does an integration test verify, and why is it different from a unit test?',
    keywords: ['real components', 'boundaries', 'collaboration', 'wiring']
  },
  {
    term: 'Smoke Testing',
    groupId: 'delivery-and-testing',
    prompt: 'What is a smoke test, and when should a team run smoke tests in delivery pipelines?',
    keywords: ['critical path', 'sanity check', 'fast confidence', 'deployment gate']
  },
  {
    term: 'End-to-End Testing',
    groupId: 'delivery-and-testing',
    prompt: 'What do end-to-end tests prove, and what trade-offs do they introduce compared with lower-level tests?',
    keywords: ['user journey', 'full stack', 'slower', 'brittle']
  },
  {
    term: 'Regression Testing',
    groupId: 'delivery-and-testing',
    prompt: 'What is regression testing, and how does it help teams move faster without breaking existing behavior?',
    keywords: ['existing behavior', 'confidence', 'change safety', 'coverage']
  },
  {
    term: 'Contract Testing',
    groupId: 'delivery-and-testing',
    prompt: 'What is contract testing between services, and what kind of bugs does it prevent?',
    keywords: ['consumer-driven', 'api schema', 'compatibility', 'service boundary']
  },
  {
    term: 'Test Doubles',
    groupId: 'delivery-and-testing',
    prompt: 'What are test doubles, and when would you use stubs, mocks, or fakes in a test suite?',
    keywords: ['stub', 'mock', 'fake', 'controlled dependency']
  },
  {
    term: 'Test Pyramid',
    groupId: 'delivery-and-testing',
    prompt: 'Explain the test pyramid and how it influences confidence and feedback speed.',
    keywords: ['unit tests', 'integration tests', 'e2e tests', 'balance']
  },
  {
    term: 'CI/CD',
    groupId: 'delivery-and-testing',
    prompt: 'What are the key goals of CI/CD, and how does it reduce deployment risk?',
    keywords: ['automation', 'pipeline', 'build', 'deployment']
  },
  {
    term: 'Feature Flags',
    groupId: 'delivery-and-testing',
    prompt: 'How do feature flags support safer releases, and what risks do they introduce?',
    keywords: ['rollout', 'kill switch', 'progressive delivery', 'toggle debt']
  },
  {
    term: 'Canary Release',
    groupId: 'delivery-and-testing',
    prompt: 'What is a canary release, and how does it help teams reduce blast radius during deployment?',
    keywords: ['small audience', 'progressive rollout', 'blast radius', 'monitoring']
  },
  {
    term: 'Blue-Green Deployment',
    groupId: 'delivery-and-testing',
    prompt: 'How does blue-green deployment work, and when might canary be better?',
    keywords: ['traffic switch', 'rollback', 'two environments', 'release']
  },
  {
    term: 'Rollback Strategy',
    groupId: 'delivery-and-testing',
    prompt: 'Why does every release need a rollback strategy, and what makes a rollback safe in practice?',
    keywords: ['revert', 'restore service', 'failure recovery', 'deployment safety']
  },
  {
    term: 'Release Monitoring',
    groupId: 'delivery-and-testing',
    prompt: 'What should teams monitor during and after a release to catch delivery problems quickly?',
    keywords: ['error rates', 'latency', 'logs', 'alerts']
  },
  {
    term: 'Security in Depth',
    groupId: 'security-and-web',
    prompt: 'What does defense in depth mean in software systems? Give practical examples.',
    keywords: ['least privilege', 'layers', 'defense', 'hardening']
  },
  {
    term: 'OAuth 2.0 and OIDC',
    groupId: 'security-and-web',
    prompt: 'What roles do OAuth 2.0 and OpenID Connect play in authentication and authorization?',
    keywords: ['access token', 'identity token', 'authorization code', 'provider']
  },
  {
    term: 'JWT',
    groupId: 'security-and-web',
    prompt: 'What is a JWT, and what are the security pitfalls of using JWTs incorrectly?',
    keywords: ['signature', 'claims', 'expiration', 'token validation']
  },
  {
    term: 'Secrets Management',
    groupId: 'security-and-web',
    prompt: 'Why is secrets management important, and what anti-patterns should be avoided?',
    keywords: ['vault', 'rotation', 'environment variables', 'leak prevention']
  },
  {
    term: 'API Versioning',
    groupId: 'security-and-web',
    prompt: 'What are common API versioning strategies and their trade-offs?',
    keywords: ['backward compatibility', 'deprecation', 'v1', 'migration']
  },
  {
    term: 'Security Basics',
    groupId: 'security-and-web',
    prompt: 'What are practical day-to-day security best practices for building a web app?',
    keywords: ['least privilege', 'patching', 'mfa', 'secure defaults']
  },
  {
    term: 'Malicious Website Traffic',
    groupId: 'security-and-web',
    prompt: 'What kinds of malicious activity can hit a website, and how should teams respond simply?',
    keywords: ['bot', 'brute force', 'sql injection', 'xss']
  },
  {
    term: 'Input Validation',
    groupId: 'security-and-web',
    prompt: 'Why is input validation essential, and what can go wrong if we skip it?',
    keywords: ['sanitize', 'allowlist', 'injection', 'validation rules']
  }
];

const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'data', 'app.db');
const STUDY_GROUPS_BY_ID = new Map(STUDY_GROUPS.map((group) => [group.id, group]));
const SEED_TOPICS_BY_TERM = new Map(
  SEED_TOPICS.map((topic) => [topic.term.toLowerCase(), topic])
);

function ensureDirForFile(filePath) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
}

function hasColumn(db, tableName, columnName) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  return columns.some((column) => column.name === columnName);
}

function ensureCardsGroupColumn(db) {
  if (!hasColumn(db, 'cards', 'group_id')) {
    db.exec("ALTER TABLE cards ADD COLUMN group_id TEXT NOT NULL DEFAULT 'custom'");
  }
}

function resolveGroupMeta(groupId) {
  if (!groupId) {
    return {
      id: 'custom',
      label: 'Custom Terms',
      description: 'Terms you added yourself.'
    };
  }

  return (
    STUDY_GROUPS_BY_ID.get(groupId) ?? {
      id: groupId,
      label: groupId
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' '),
      description: 'Terms in this study set.'
    }
  );
}

export function normalizeStudyGroupId(groupId) {
  const normalized = String(groupId || '').trim();
  if (!normalized || normalized.toLowerCase() === 'all') {
    return null;
  }
  return normalized;
}

export function createDatabase(options = {}) {
  const dbPath = options.dbPath || process.env.TECH_KNOWLEDGE_COACH_DB_PATH || DEFAULT_DB_PATH;

  ensureDirForFile(dbPath);
  const db = new DatabaseSync(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      term TEXT NOT NULL UNIQUE,
      prompt TEXT NOT NULL,
      group_id TEXT NOT NULL DEFAULT 'custom'
    );

    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      card_id INTEGER NOT NULL,
      answer TEXT NOT NULL,
      score INTEGER NOT NULL,
      feedback TEXT NOT NULL,
      used_ai INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(card_id) REFERENCES cards(id)
    );

    CREATE TABLE IF NOT EXISTS card_descriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      card_id INTEGER NOT NULL UNIQUE,
      lesson TEXT NOT NULL,
      simple_tech_explanation TEXT NOT NULL,
      metaphor TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(card_id) REFERENCES cards(id)
    );
  `);

  ensureCardsGroupColumn(db);

  const insertCard = db.prepare(
    'INSERT OR IGNORE INTO cards (term, prompt, group_id) VALUES (?, ?, ?)'
  );
  const updateSeedCard = db.prepare(
    'UPDATE cards SET prompt = ?, group_id = ? WHERE lower(term) = lower(?)'
  );
  const getCardIdByTerm = db.prepare(
    'SELECT id FROM cards WHERE lower(term) = lower(?) LIMIT 1'
  );
  const insertDescription = db.prepare(`
    INSERT OR IGNORE INTO card_descriptions (card_id, lesson, simple_tech_explanation, metaphor)
    VALUES (?, ?, ?, ?)
  `);

  for (const topic of SEED_TOPICS) {
    insertCard.run(topic.term, topic.prompt, topic.groupId);
    updateSeedCard.run(topic.prompt, topic.groupId, topic.term);

    if (topic.offline) {
      const card = getCardIdByTerm.get(topic.term);
      if (card) {
        insertDescription.run(
          card.id,
          topic.offline.lesson,
          topic.offline.simpleTechExplanation,
          topic.offline.metaphor
        );
      }
    }
  }

  return db;
}

export function getKeywordsByTerm(term) {
  return SEED_TOPICS_BY_TERM.get(String(term || '').toLowerCase())?.keywords ?? [];
}

export function getStudyGroups(db) {
  const countQuery = db.prepare(`
    SELECT
      COALESCE(NULLIF(trim(group_id), ''), 'custom') AS groupId,
      COUNT(*) AS cardCount
    FROM cards
    GROUP BY COALESCE(NULLIF(trim(group_id), ''), 'custom')
  `);

  const countsByGroup = new Map(
    countQuery.all().map((row) => [row.groupId, Number(row.cardCount)])
  );

  return [...countsByGroup.entries()]
    .map(([groupId, count]) => {
      const group = resolveGroupMeta(groupId);
      return {
        id: group.id,
        label: group.label,
        description: group.description,
        count
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function getCardsWithProgress(db, groupId = null) {
  const normalizedGroupId = normalizeStudyGroupId(groupId);
  const query = normalizedGroupId
    ? db.prepare(`
        SELECT
          c.id,
          c.term,
          c.prompt,
          c.group_id AS groupId,
          COUNT(a.id) AS attempts
        FROM cards c
        LEFT JOIN attempts a ON a.card_id = c.id
        WHERE c.group_id = ?
        GROUP BY c.id, c.term, c.prompt, c.group_id
        ORDER BY c.term COLLATE NOCASE
      `)
    : db.prepare(`
        SELECT
          c.id,
          c.term,
          c.prompt,
          c.group_id AS groupId,
          COUNT(a.id) AS attempts
        FROM cards c
        LEFT JOIN attempts a ON a.card_id = c.id
        GROUP BY c.id, c.term, c.prompt, c.group_id
        ORDER BY c.term COLLATE NOCASE
      `);

  const rows = normalizedGroupId ? query.all(normalizedGroupId) : query.all();

  return rows.map((row) => ({
    id: row.id,
    term: row.term,
    prompt: row.prompt,
    groupId: row.groupId,
    attempts: Number(row.attempts)
  }));
}

export function getNextCard(db, groupId = null) {
  const cards = getCardsWithProgress(db, groupId);
  cards.sort((a, b) => {
    if (a.attempts !== b.attempts) return a.attempts - b.attempts;
    return Math.random() - 0.5;
  });
  return cards[0] ?? null;
}

export function recordAttempt(db, { cardId, answer, feedback, usedAi }) {
  const stmt = db.prepare(`
    INSERT INTO attempts (card_id, answer, score, feedback, used_ai)
    VALUES (?, ?, ?, ?, ?)
  `);
  stmt.run(cardId, answer, 0, feedback, usedAi ? 1 : 0);
}

export function getCardById(db, id) {
  const stmt = db.prepare(
    'SELECT id, term, prompt, group_id AS groupId FROM cards WHERE id = ? LIMIT 1'
  );
  return stmt.get(id) ?? null;
}

export function getCardByTerm(db, term) {
  const stmt = db.prepare(`
    SELECT id, term, prompt, group_id AS groupId
    FROM cards
    WHERE lower(term) = lower(?)
    LIMIT 1
  `);
  return stmt.get(term) ?? null;
}

export function createCardIfMissing(db, { term, prompt, groupId = 'custom' }) {
  const insertStmt = db.prepare(
    'INSERT OR IGNORE INTO cards (term, prompt, group_id) VALUES (?, ?, ?)'
  );
  insertStmt.run(term, prompt, groupId || 'custom');
  return getCardByTerm(db, term);
}

export function getCardDescription(db, cardId) {
  const stmt = db.prepare(`
    SELECT
      lesson,
      simple_tech_explanation AS simpleTechExplanation,
      metaphor
    FROM card_descriptions
    WHERE card_id = ?
    LIMIT 1
  `);
  return stmt.get(cardId) ?? null;
}

export function saveCardDescriptionIfMissing(db, { cardId, lesson, simpleTechExplanation, metaphor }) {
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO card_descriptions (card_id, lesson, simple_tech_explanation, metaphor)
    VALUES (?, ?, ?, ?)
  `);
  stmt.run(cardId, lesson, simpleTechExplanation, metaphor);
}
