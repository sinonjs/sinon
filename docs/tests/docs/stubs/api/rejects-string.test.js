import tap from "tap";
import * as sinon from "sinon";

tap.test("reject with a string instead of an Error", async (t) => {
  const stub = sinon.stub().callsFake(() => Promise.reject("not found"));

  try {
    await stub();
    t.fail("should have rejected");
  } catch (reason) {
    t.equal(reason, "not found");
  }

  t.end();
});
