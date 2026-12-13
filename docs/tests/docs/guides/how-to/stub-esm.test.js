// Source: docs/guides/how-to/stub-esm.md
import t from "tap";
import sinon from "sinon";
import { math } from "./stub-esm/math.mjs";
import { calculate } from "./stub-esm/calculator.mjs";

t.test("stubs the method shared by the test and calculator", async (t) => {
  try {
    const add = sinon.stub(math, "add").returns(42);

    t.equal(calculate(10, 20), 42);
    sinon.assert.calledOnceWithExactly(add, 10, 20);
  } finally {
    sinon.restore();
  }

  t.equal(calculate(3, 4), 7);
});
