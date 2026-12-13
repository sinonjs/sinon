// Source: docs/guides/how-to/fakes-tutorial.md
// #region setup
import assert from "node:assert/strict";
import tap from "tap";
import sinon from "sinon";

async function welcomeUser(user, mailer) {
  const receipt = await mailer.send(user.email, `Welcome, ${user.name}!`);
  return receipt.id;
}

const user = { name: "Ada", email: "ada@example.test" };
// #endregion setup

// #region successful-delivery
tap.test("fake supplies a successful email delivery", async () => {
  const mailer = { send: sinon.fake.resolves({ id: "message-123" }) };

  const id = await welcomeUser(user, mailer);

  assert.equal(id, "message-123");
  sinon.assert.calledOnceWithExactly(
    mailer.send,
    "ada@example.test",
    "Welcome, Ada!"
  );
});
// #endregion successful-delivery

// #region failed-delivery
tap.test("fake supplies a delivery failure", async () => {
  const deliveryError = new Error("email service unavailable");
  const failingMailer = { send: sinon.fake.rejects(deliveryError) };

  await assert.rejects(welcomeUser(user, failingMailer), deliveryError);
  sinon.assert.calledOnceWithExactly(
    failingMailer.send,
    "ada@example.test",
    "Welcome, Ada!"
  );
});
// #endregion failed-delivery

// #region restore-method
tap.test("sandbox restores the replaced method", async () => {
  const mailer = { send: sinon.fake.resolves({ id: "message-123" }) };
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
});
// #endregion restore-method
