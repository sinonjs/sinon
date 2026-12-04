---
title: How to restore stubs after each test
description: Use a Sinon sandbox to restore stubbed methods even when a test fails.
---

# How to restore stubs after each test

A stub installed on an object stays there until it is restored. If tests share
that object, a later test can inherit the stubbed behavior or fail when it tries
to stub the same method.

Create a sandbox for each test and restore it in the teardown hook. This example
uses Node.js's test runner. Save it as `sandbox.test.mjs` and run
`node --test sandbox.test.mjs` from a project with Sinon installed.

```js
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import sinon from "sinon";

const rates = {
  taxRate() {
    return 0.2;
  }
};

function total(subtotal) {
  return subtotal * (1 + rates.taxRate());
}

let sandbox;

beforeEach(() => {
  sandbox = sinon.createSandbox();
});

afterEach(() => {
  sandbox.restore();
});

test("calculates a tax-free total", () => {
  sandbox.stub(rates, "taxRate").returns(0);
  assert.equal(total(100), 100);
});

test("calculates a total with the real tax rate", () => {
  assert.equal(total(100), 120);
});
```

The teardown runs even if an assertion fails. Use `sandbox.stub()`,
`sandbox.spy()`, or `sandbox.replace()` for changes that this sandbox should
restore.

If all your tests use the default sandbox, the same pattern works with
`sinon.stub()` in the test and `sinon.restore()` in teardown. For the full set of
operations, see [Sandboxes](../../concepts/sandboxes/).
