---
title: Match request arguments
description: Test an outgoing request with Sinon matchers while allowing generated IDs and additional metadata.
---

# Match request arguments

A function that sends an invitation should use the right endpoint, method and
recipient. Its request also contains a generated ID and metadata that can change
independently. A matcher lets the test describe the fields that belong to this
contract.

This tutorial uses an injected request function. The test replaces that function
with a fake, so running the example makes no network requests.

## Run the example

Use a current Node.js 22 or newer release. In an empty directory, install Sinon and the Tap test
runner:

```sh
npm install --save-dev sinon tap
```

Save the following as `match-request-arguments.test.mjs`, then run it with
`node match-request-arguments.test.mjs`:

<<< ../../tests/docs/guides/how-to/match-request-arguments.test.js

## Describe the request contract

`invitationFor(email)` combines three checks with [`and`][combining-matchers].
Every check must pass:

- `sinon.match({ method: "POST" })` matches the supplied object properties. Other
  request properties may be present.
- [`sinon.match.hasNested("body.email", email)`][has-nested] requires that nested
  property and compares its value with the expected email. A different recipient
  fails the match.
- `sinon.match.hasNested("headers.x-request-id", sinon.match.string)` requires a
  string request ID. The test accepts each newly generated ID. This checks its
  type; add a more specific matcher if your contract requires a particular format.

The request's `source` metadata is left out of the matcher. Changing that field or
adding another header will leave this test focused on sending the invitation.

## Check the call and the arguments

[`calledOnceWithExactly`][called-once-with-exactly] checks that the request function
was called once, with exactly two arguments. The endpoint is compared with the
literal string `"/invitations"`; the second argument is checked by the matcher.
The assertion's exact argument count still allows extra properties inside that
second argument, as specified by the matcher.

The fake resolves with a response, so the first test also checks that
`sendInvitation` returns that response to its caller.

## Check that incorrect requests fail

The second test passes three incorrect requests to fresh fakes: a wrong method,
a wrong email and a missing request ID. Each matching assertion must throw an
`AssertError`. These checks show that allowing extra metadata still rejects
changes to the contract.

Try changing the method in `sendInvitation` to `"GET"`, or removing its request ID.
The first test will fail. Restore the implementation before continuing.

For more matcher options, see the [Matchers overview][matchers] and the
[custom matcher guide][custom-matchers].

[combining-matchers]: /concepts/matchers/combining-matchers
[has-nested]: /concepts/matchers/api/has-nested
[called-once-with-exactly]: /concepts/assertions/api/called-once-with-exactly
[matchers]: /concepts/matchers/
[custom-matchers]: /concepts/matchers/custom-matchers
