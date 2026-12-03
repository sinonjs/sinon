---
title: Test a welcome email with fakes
description: Write success and failure tests with Sinon fakes, inspect calls, and restore a replaced method.
---

# Test a welcome email with fakes

This tutorial tests a welcome-email function without sending an email. You will
control the mailer's result, check the message it receives, and test a delivery
failure. The examples use Node's assertions; Sinon also works with other test
runners and assertion libraries.

## Start with the function to test

The function receives its mailer as an argument, so a test can supply a fake
instead of connecting to an email service:

```js
async function welcomeUser(user, mailer) {
  const receipt = await mailer.send(user.email, `Welcome, ${user.name}!`);
  return receipt.id;
}
```

## Supply a successful result

A fake records its calls and has fixed behavior. `sinon.fake.resolves()` returns
a fake whose calls resolve to the value you provide:

```js
import assert from "node:assert/strict";
import sinon from "sinon";

const user = { name: "Ada", email: "ada@example.test" };
const mailer = { send: sinon.fake.resolves({ id: "message-123" }) };

const id = await welcomeUser(user, mailer);

assert.equal(id, "message-123");
sinon.assert.calledOnceWithExactly(
  mailer.send,
  "ada@example.test",
  "Welcome, Ada!"
);
```

The two assertions check different parts of the behavior: the caller receives the
message ID, and the mailer receives the intended address and message exactly once.
Passing the fake directly means no object methods have been replaced, so this
example needs no restoration.

## Test a delivery failure

Create a new fake for the failure case. A fake's behavior cannot be reconfigured;
`sinon.fake.rejects()` lets this test choose a rejected promise from the start:

```js
const deliveryError = new Error("email service unavailable");
const failingMailer = { send: sinon.fake.rejects(deliveryError) };

await assert.rejects(welcomeUser(user, failingMailer), deliveryError);
sinon.assert.calledOnceWithExactly(
  failingMailer.send,
  "ada@example.test",
  "Welcome, Ada!"
);
```

This checks that a delivery error reaches the caller. Nothing contacts the real
email service, and the test does not need a timer or network connection.

## Restore a method you replace

When the code under test already holds a reference to a mailer, use a sandbox to
replace its method. Always restore the sandbox, including when an assertion fails:

```js
const sandbox = sinon.createSandbox();
const originalSend = mailer.send;
const send = sinon.fake.resolves({ id: "message-456" });

try {
  sandbox.replace(mailer, "send", send);

  assert.equal(await welcomeUser(user, mailer), "message-456");
  sinon.assert.calledOnceWithExactly(send, user.email, "Welcome, Ada!");
} finally {
  sandbox.restore();
}

assert.equal(mailer.send, originalSend);
```

In a test suite, a test runner's cleanup hook can restore the sandbox after each
test instead of using `finally`. See [cleaning up after tests](/getting-started#cleaning-up-after-tests).

For the rest of the API, see [fakes](/concepts/fakes/),
[assertions](/concepts/assertions/), and [sandboxes](/concepts/sandboxes/).
