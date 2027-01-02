// Source: docs/guides/how-to/sandbox-per-test.md
import tap from "tap";
import sinon from "sinon";

const rates = {
  taxRate() {
    return 0.2;
  }
};

function total(subtotal) {
  return subtotal * (1 + rates.taxRate());
}

tap.afterEach(() => {
  sinon.restore();
});

tap.test("calculates a tax-free total", (t) => {
  sinon.stub(rates, "taxRate").returns(0);
  t.equal(total(100), 100);
  t.end();
});

tap.test("calculates a total with the real tax rate", (t) => {
  t.equal(total(100), 120);
  t.end();
});
