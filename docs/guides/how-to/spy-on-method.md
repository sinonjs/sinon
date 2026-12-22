---
title: How to observe a real method with a spy
description: Wrap an existing method to verify its arguments and results while preserving its behavior.
---

# How to observe a real method with a spy

Sometimes a test needs to check how a collaborator was used while also
exercising its real behavior. For example, when placing an order, an inventory
reservation should update the available stock and be made exactly once with
the requested quantity. A spy can wrap the reservation method and record how
it is called.

## Wrap and exercise the method

This example uses a small in-memory inventory. The test creates a sandbox,
wraps `reserve` and then places an order for two items. It checks the call,
return value and resulting stock level.

<<< @/tests/docs/guides/how-to/spy-on-method.test.js

`sinon.assert.calledOnceWithExactly` checks the call count and exact arguments.
`firstCall.returnValue` shows what the actual method returned. Checking the
inventory independently confirms that the real reservation took place.

The `finally` block restores the wrapped method even if a test assertion
fails. Restoring the spy removes the wrapper while the stock updates made by
the original method remain in the inventory.

For additional call details, see the [spy call API](/concepts/spy-call/).
