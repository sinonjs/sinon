// Source: docs/guides/how-to/match-request-arguments.md
import { randomUUID } from "node:crypto";
import tap from "tap";
import sinon from "sinon";

function sendInvitation(request, email) {
  return request("/invitations", {
    method: "POST",
    headers: { "x-request-id": randomUUID() },
    body: { email, source: "dashboard" }
  });
}

function invitationFor(email) {
  return sinon
    .match({ method: "POST" })
    .and(sinon.match.hasNested("body.email", email))
    .and(sinon.match.hasNested("headers.x-request-id", sinon.match.string));
}

tap.test("sends an invitation with the expected request fields", async (t) => {
  const request = sinon.fake.resolves({ status: 202 });

  const response = await sendInvitation(request, "ada@example.test");

  sinon.assert.calledOnceWithExactly(
    request,
    "/invitations",
    invitationFor("ada@example.test")
  );
  t.equal(response.status, 202);
});

tap.test("rejects requests that break the contract", (t) => {
  const expected = invitationFor("ada@example.test");
  const validRequest = {
    method: "POST",
    headers: { "x-request-id": "request-123" },
    body: { email: "ada@example.test" }
  };
  const invalidRequests = [
    { ...validRequest, method: "GET" },
    { ...validRequest, body: { email: "grace@example.test" } },
    { method: "POST", body: validRequest.body }
  ];

  for (const options of invalidRequests) {
    const request = sinon.fake();
    request("/invitations", options);

    t.throws(
      () =>
        sinon.assert.calledOnceWithExactly(request, "/invitations", expected),
      { name: "AssertError" }
    );
  }
  t.end();
});
