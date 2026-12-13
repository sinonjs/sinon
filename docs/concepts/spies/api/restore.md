---
title: spy.restore
description: Replaces the [`spy`](../) or [`stub`](/concepts/stubs/) with the original method. Only available if the [`spy`](../) or [`stub`](/concepts/stubs/) replaced an existing method.
---

# `spy.restore`

Replaces the [`spy`](../) or [`stub`](/concepts/stubs/) with the original method. Only available if the [`spy`](../) or [`stub`](/concepts/stubs/) replaced an existing method.

<<< ../../../.vitepress/tests/docs/spies/api/restore.test.js

## Automatic cleanup with `using`

In runtimes that support `using` declarations and `Symbol.dispose`, a spy or stub that replaced a method restores it when its scope ends:

```js
import sinon from "sinon";

const object = {
  method() {
    return "original";
  }
};

{
  using stub = sinon.stub(object, "method").returns("stubbed");
  object.method(); // "stubbed"
}

object.method(); // "original"
```

The `[Symbol.dispose]()` method does the same as `restore()`. In runtimes without `Symbol.dispose`, call `restore()` explicitly.

## Other ways of restoring

You can also reset the whole sandbox, by using [`sinon.restore`](/concepts/sandboxes/api/restore) or [`sinon.reset`](/concepts/sandboxes/api/reset).
