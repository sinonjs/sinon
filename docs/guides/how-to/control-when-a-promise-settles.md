---
title: Control when a promise settles
description: Use a Sinon promise to test pending, fulfilled, and rejected requests.
---

# Control when a promise settles

When a test only needs the outcome of an async dependency, configure a stub
with [`resolves`](/concepts/stubs/api/resolves) or
[`rejects`](/concepts/stubs/api/rejects). To test what happens while the
dependency is pending, return a [`sinon.promise()`](/concepts/promises) from
the stub. The test can choose when to resolve or reject it.

The example checks a loader that shows a loading state until a request finishes.
Start the load, check the pending state, settle the dependency, and then await
the load to check the final state.

To run this example from a Sinon checkout, use Node.js 22 or later and npm.
Install the project and docs dependencies, build Sinon, and run the Tap test:

```sh
npm ci
npm run build-artifacts
cd docs
npm ci
npx tap --disable-coverage tests/docs/guides/how-to/control-promise.test.js
```

<<< ../../tests/docs/guides/how-to/control-promise.test.js

The rejection test starts listening for the error before rejecting the request
and awaits that assertion before inspecting the final state. For async code
that schedules timers, see [Async functions with fake timers](./fake-timers-async).
