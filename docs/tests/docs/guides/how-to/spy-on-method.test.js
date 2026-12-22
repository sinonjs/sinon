import tap from "tap";
import sinon from "sinon";

function placeOrder(inventory, quantity) {
  return { remaining: inventory.reserve(quantity) };
}

tap.test("observes a real inventory reservation", (t) => {
  const inventory = {
    available: 3,
    reserve(quantity) {
      this.available -= quantity;
      return this.available;
    }
  };
  const originalReserve = inventory.reserve;
  const sandbox = sinon.createSandbox();
  const reserve = sandbox.spy(inventory, "reserve");

  try {
    const order = placeOrder(inventory, 2);

    sinon.assert.calledOnceWithExactly(reserve, 2);
    t.equal(reserve.firstCall.returnValue, 1);
    t.same(order, { remaining: 1 });
    t.equal(inventory.available, 1);
  } finally {
    sandbox.restore();
  }

  t.equal(inventory.reserve, originalReserve);
  t.equal(inventory.reserve(1), 0);
  sinon.assert.calledOnce(reserve);
  t.end();
});
