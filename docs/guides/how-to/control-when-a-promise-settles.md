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

Save the example as `control-promise.test.mjs` in a project with Sinon
installed and run `node --test control-promise.test.mjs`.

```js
import assert from "node:assert/strict";
import { test } from "node:test";
import sinon from "sinon";

function createLoader(fetchItem) {
  const state = { loading: false, item: null };

  async function load() {
    state.loading = true;
    try {
      state.item = await fetchItem();
    } finally {
      state.loading = false;
    }
  }

  return { state, load };
}

test("shows the item when the request finishes", async () => {
  const request = sinon.promise();
  const loader = createLoader(sinon.stub().returns(request));

  const load = loader.load();
  assert.deepEqual(loader.state, { loading: true, item: null });

  request.resolve("map");
  await load;
  assert.deepEqual(loader.state, { loading: false, item: "map" });
});

test("clears the loading state when the request fails", async () => {
  const request = sinon.promise();
  const loader = createLoader(sinon.stub().returns(request));
  const error = new Error("offline");

  const load = loader.load();
  const rejected = assert.rejects(load, error);
  assert.deepEqual(loader.state, { loading: true, item: null });

  request.reject(error);
  await rejected;
  assert.deepEqual(loader.state, { loading: false, item: null });
});
```

The rejection test starts listening for the error before rejecting the request
and awaits that assertion before inspecting the final state. For async code
that schedules timers, see [Async functions with fake timers](./fake-timers-async).
