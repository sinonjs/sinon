import t from "tap";
import sinon from "sinon";

t.test(
  "anonymous mock expects one call by default even with chained stub behaviors",
  (t) => {
    const defaultMock = sinon
      .mock()
      .onFirstCall()
      .returns("first")
      .onSecondCall()
      .returns("second");

    t.equal(defaultMock(), "first", "first call succeeds");
    t.throws(
      () => {
        defaultMock();
      },
      /already called once/,
      "second call throws without updating the expected call count"
    );

    const twiceMock = sinon
      .mock()
      .twice()
      .onFirstCall()
      .returns("first")
      .onSecondCall()
      .returns("second");

    t.equal(twiceMock(), "first", "first call returns first value");
    t.equal(twiceMock(), "second", "second call returns second value");
    t.doesNotThrow(() => {
      twiceMock.verify();
    }, "verify succeeds when expected call count is updated");

    t.end();
  }
);
