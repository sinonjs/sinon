---
title: How to restore stubs after each test
description: Use a Sinon sandbox to restore stubbed methods even when a test fails.
---

# How to restore stubs after each test

A stub installed on an object stays there until it is restored. If tests share
that object, a later test can inherit the stubbed behavior or fail when it tries
to stub the same method.

Use Sinon's default sandbox for ordinary tests. Create the stub with
`sinon.stub()` and call `sinon.restore()` in the test runner's teardown hook.
The hook runs even when an assertion fails.

This example uses Tap. Save it as `sandbox.test.mjs` in a project with
`sinon` and `tap` installed, then run `npx tap sandbox.test.mjs --disable-coverage`.

<<< @/.vitepress/tests/docs/guides/how-to/sandbox-per-test.test.js

The first test replaces the tax rate with zero. The second test expects the
original rate of 20%. Without `sinon.restore()`, the second test gets 100
instead of 120.

Use a [custom sandbox](../../concepts/sandboxes/#using-a-custom-sandbox) when
you need a separate group of fakes that you can restore independently.
