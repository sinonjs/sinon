---
title: How to stub ES module imports
---

# How to stub ES module imports

With native ES modules, a test cannot replace another module's exports. If you
control the dependency, you can export an ordinary object instead and stub a
method on that object.

## The problem

Consider a module that exports a function:

```javascript
// src/math.mjs
export function add(a, b) {
  return a + b;
}
```

Importing the entire module does not give the test a mutable object:

```javascript
// test/calculator.test.mjs
import sinon from "sinon";
import * as mathModule from "../src/math.mjs";

// TypeError: ES Modules cannot be stubbed
sinon.stub(mathModule, "add").returns(99);
```

The [module namespace object](https://tc39.es/ecma262/#sec-module-namespace-objects)
exposes live bindings, but importers cannot reassign them. Preloading a CommonJS
file that reassigns its own `require` does not change how Node.js loads these
`.mjs` files.

## Stub a method on a shared object

Export an object called `math`. Both the test and the calculator import the same
object. The calculator must call `math.add(a, b)` **when it runs** so it sees the
replacement. Copying the method with `const { add } = math` before the test
installs its stub would keep the original function.

If you cannot change the dependency, you can instead
[inject it into the code under test](./dependency-injection).

## Complete example: project layout

```
.
├── src
│   ├── math.mjs
│   └── calculator.mjs
├── test
│   └── calculator.test.mjs
└── package.json
```

### `package.json`

```json
{
  "name": "esm-sinon-example",
  "version": "1.0.0",
  "scripts": {
    "test": "mocha test/calculator.test.mjs"
  },
  "devDependencies": {
    "mocha": "^10.0.0",
    "sinon": "*"
  }
}
```

### `src/math.mjs`

```javascript
export const math = {
  add(a, b) {
    return a + b;
  }
};
```

### `src/calculator.mjs`

```javascript
import { math } from "./math.mjs";

export function calculate(a, b) {
  return math.add(a, b);
}
```

### `test/calculator.test.mjs`

```javascript
import assert from "node:assert/strict";
import sinon from "sinon";
import { math } from "../src/math.mjs";
import { calculate } from "../src/calculator.mjs";

describe("calculator", () => {
  afterEach(() => {
    sinon.restore();
  });

  it("should use the stubbed add function", () => {
    const add = sinon.stub(math, "add").returns(42);

    assert.equal(calculate(10, 20), 42);
    sinon.assert.calledOnceWithExactly(add, 10, 20);
  });

  it("should call the real add function when not stubbed", () => {
    assert.equal(calculate(3, 4), 7);
  });
});
```

Run `npm install` and then `npm test` from the project root. The first test
replaces `math.add` without reassigning the imported `math` binding.
`sinon.restore()` restores the original method before the second test.

## Related articles

- [How to stub a dependency of a module (CommonJS)](./stub-dependency)
- [How to stub out CommonJS modules using link seams](./link-seams-commonjs)
- [Real world dependency stubbing](./typescript-swc) (using TypeScript and SWC)
