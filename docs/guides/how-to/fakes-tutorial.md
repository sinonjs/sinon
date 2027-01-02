---
title: Test a welcome email with fakes
description: Write success and failure tests with Sinon fakes, inspect calls, and restore a replaced method.
---

# Test a welcome email with fakes

This tutorial tests a welcome-email function without sending an email. You will
control the mailer's result, check the message it receives, and test a delivery
failure. The examples use Node's assertions and the TAP test runner; Sinon also
works with other test runners and assertion libraries.

You need Node.js 22 or newer, Sinon and `tap`. From a Sinon checkout, install the
dependencies and run the complete example:

```sh
npm ci && npm run build-artifacts
cd docs
npm ci
npx tap tests/docs/guides/how-to/fakes-tutorial.test.js --disable-coverage
```

The snippets below come from that test file. Later sections reuse the imports,
function and `user` defined in the first block; each test creates its own mailer.

## Start with the function to test

The function receives its mailer as an argument, so a test can supply a fake
instead of connecting to an email service:

<<< ../../.vitepress/tests/docs/guides/how-to/fakes-tutorial.test.js#setup

## Supply a successful result

A fake records its calls and has fixed behavior. `sinon.fake.resolves()` returns
a fake whose calls resolve to the value you provide:

<<< ../../.vitepress/tests/docs/guides/how-to/fakes-tutorial.test.js#successful-delivery

The two assertions check different parts of the behavior: the caller receives the
message ID, and the mailer receives the intended address and message exactly once.
Passing the fake directly means no object methods have been replaced, so this
example needs no restoration.

## Test a delivery failure

Create a new fake for the failure case. A fake's behavior cannot be reconfigured;
`sinon.fake.rejects()` lets this test choose a rejected promise from the start:

<<< ../../.vitepress/tests/docs/guides/how-to/fakes-tutorial.test.js#failed-delivery

This checks that a delivery error reaches the caller. Nothing contacts the real
email service, and the test does not need a timer or network connection.

## Restore a method you replace

When the code under test already holds a reference to a mailer, use a sandbox to
replace its method. Always restore the sandbox, including when an assertion fails:

<<< ../../.vitepress/tests/docs/guides/how-to/fakes-tutorial.test.js#restore-method

In a test suite, a test runner's cleanup hook can restore the sandbox after each
test instead of using `finally`. See [cleaning up after tests](/getting-started#cleaning-up-after-tests).

For the rest of the API, see [fakes](/concepts/fakes/),
[assertions](/concepts/assertions/), and [sandboxes](/concepts/sandboxes/).
