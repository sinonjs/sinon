import referee from "@sinonjs/referee";
import samsam from "@sinonjs/samsam";
import Colorizer from "../../src/sinon/colorizer.js";
import sinonStub from "../../src/sinon/stub.js";
import sinonSpy from "../../src/sinon/spy.js";
import sinonFake from "../../src/sinon/fake.js";
import sinonAssert from "../../src/sinon/assert.js";
import { inspect } from "util";

const color = new Colorizer();
const assert = referee.assert;
const refute = referee.refute;
const match = samsam.createMatcher;

function requiresValidFake(method) {
    it("should fail with non-function fake", function () {
        assert.exception(() => {
            sinonAssert[method]({});
        });
    });
}

function requiresSpy(method) {
    const args = method === "calledOnce" ? [] : [42, "hello"];
    const message = `${method} requires a spy, not a spy call`;

    it("rejects a spy call with a meaningful exception", function () {
        const spy = sinonSpy();
        spy(...args);

        assert.exception(() => sinonAssert[method](spy.firstCall, ...args), {
            name: "AssertError",
            message,
        });
    });

    it("rejects a spy call after multiple calls", function () {
        const spy = sinonSpy();
        spy(...args);
        spy(...args);

        assert.exception(() => sinonAssert[method](spy.lastCall, ...args), {
            name: "AssertError",
            message,
        });
    });

    it("accepts spies, stubs and fakes", function () {
        for (const createFake of [sinonSpy, sinonStub, sinonFake]) {
            const fake = createFake();
            fake(...args);

            refute.exception(() => sinonAssert[method](fake, ...args));
        }
    });

    it("accepts spies, stubs and fakes with a proxy property", function () {
        for (const createFake of [sinonSpy, sinonStub, sinonFake]) {
            const fake = createFake();
            fake.proxy = sinonSpy();
            fake(...args);

            refute.exception(() => sinonAssert[method](fake, ...args));
        }
    });

    it("uses a custom failure handler", function () {
        const customAssert = sinonAssert.createAssertObject();
        const spy = sinonSpy();
        spy(...args);
        customAssert.fail = function (msg) {
            throw new TypeError(msg);
        };

        assert.exception(() => customAssert[method](spy.firstCall, ...args), {
            name: "TypeError",
            message,
        });
    });

    it("does not report a pass when a failure handler returns", function () {
        const customAssert = sinonAssert.createAssertObject();
        const spy = sinonSpy();
        spy(...args);
        customAssert.fail = sinonSpy();
        customAssert.pass = sinonSpy();

        customAssert[method](spy.firstCall, ...args);

        assert(customAssert.fail.calledOnceWithExactly(message));
        refute(customAssert.pass.called);
    });

    it("uses the failure handler of exposed assertions", function () {
        const target = {
            fail(msg) {
                assert.same(this, target);
                throw new TypeError(msg);
            },
        };
        const spy = sinonSpy();
        spy(...args);
        sinonAssert.expose(target, { prefix: "", includeFail: false });

        assert.exception(() => target[method](spy.firstCall, ...args), {
            name: "TypeError",
            message,
        });
    });
}

describe("assert", function () {
    beforeEach(function () {
        this.global = typeof window !== "undefined" ? globalThis : globalThis;

        this.setUpStubs = function () {
            this.stub = sinonStub();
            sinonStub(sinonAssert, "fail").throws();
            sinonStub(sinonAssert, "pass");
        };

        this.tearDownStubs = function () {
            sinonAssert.fail.restore();
            sinonAssert.pass.restore();
        };
    });

    it("is object", function () {
        assert.isObject(sinonAssert);
    });

    it("supports proxy property", function () {
        const api = {
            method() {
                return;
            },
        };
        api.method.proxy = function () {
            return;
        };
        sinonSpy(api, "method");
        api.method();

        refute.exception(() => {
            sinonAssert.calledOnce(api.method);
            sinonAssert.calledOnceWithExactly(api.method);
        });
    });

    describe(".fail", function () {
        it("can be configured to limit the error message length", function () {
            const customAssert = sinonAssert.createAssertObject({
                shouldLimitAssertionLogs: true,
                assertionLogLimit: 10,
            });

            assert.exception(
                () => customAssert.fail("1234567890--THIS SHOULD NOT SHOW--"),
                { message: "1234567890" },
            );
        });

        it("throws exception", function () {
            assert.exception(
                () => {
                    sinonAssert.fail("Some message");
                },
                {
                    name: "AssertError",
                },
            );
        });
    });

    describe("spy-only assertions", function () {
        describe(".calledOnce", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresSpy("calledOnce");
        });

        describe(".calledOnceWithExactly", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresSpy("calledOnceWithExactly");
        });

        it("supports calledWithExactly on an individual call", function () {
            const spy = sinonSpy();
            spy("first");
            spy("second");

            refute.exception(() =>
                sinonAssert.calledWithExactly(spy.lastCall, "second"),
            );
            assert.exception(
                () => sinonAssert.calledWithExactly(spy.lastCall, "first"),
                {
                    name: "AssertError",
                    message: match("to be called with exact arguments"),
                },
            );
        });
    });

    describe("with stubs", function () {
        beforeEach(function () {
            this.setUpStubs();
        });

        afterEach(function () {
            this.tearDownStubs();
        });

        describe(".match", function () {
            it("fails when arguments to not match", function () {
                assert.exception(() => {
                    sinonAssert.match("foo", "bar");
                });

                assert(sinonAssert.fail.calledOnce);
            });

            it("passes when arguments match", function () {
                sinonAssert.match("foo", "foo");
                assert(sinonAssert.pass.calledOnce);
            });
        });

        describe(".called", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresValidFake("called");

            it("fails when method does not exist", function () {
                assert.exception(() => {
                    sinonAssert.called();
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method is not stub", function () {
                assert.exception(() => {
                    sinonAssert.called(() => undefined);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method was not called", function () {
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.called(stub);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when called with more than one argument", function () {
                const stub = this.stub;
                stub();

                assert.exception(() => {
                    sinonAssert.called(stub, 1);
                });
            });

            it("does not fail when method was called", function () {
                const stub = this.stub;
                stub();

                refute.exception(() => {
                    sinonAssert.called(stub);
                });

                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                const stub = this.stub;
                stub();

                refute.exception(() => {
                    sinonAssert.called(stub);
                });

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("called"));
            });
        });

        describe(".notCalled", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresValidFake("notCalled");

            it("fails when method does not exist", function () {
                assert.exception(() => {
                    sinonAssert.notCalled();
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method is not stub", function () {
                assert.exception(() => {
                    sinonAssert.notCalled(() => undefined);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method was called", function () {
                const stub = this.stub;
                stub();

                assert.exception(() => {
                    sinonAssert.notCalled(stub);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when called with more than one argument", function () {
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.notCalled(stub, 1);
                });
            });

            it("passes when method was not called", function () {
                const stub = this.stub;

                refute.exception(() => {
                    sinonAssert.notCalled(stub);
                });

                assert.isFalse(sinonAssert.fail.called);
            });

            it("should call pass callback", function () {
                const stub = this.stub;
                sinonAssert.notCalled(stub);

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("notCalled"));
            });
        });

        describe(".calledOnce", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresValidFake("calledOnce");

            it("fails when method does not exist", function () {
                assert.exception(() => {
                    sinonAssert.calledOnce();
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method is not stub", function () {
                assert.exception(() => {
                    sinonAssert.calledOnce(() => undefined);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method was not called", function () {
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.calledOnce(stub);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when called with more than one argument", function () {
                const stub = this.stub;
                stub();

                assert.exception(() => {
                    sinonAssert.calledOnce(stub, 1);
                });
            });

            it("passes when method was called", function () {
                const stub = this.stub;
                stub();

                refute.exception(() => {
                    sinonAssert.calledOnce(stub);
                });

                assert.isFalse(sinonAssert.fail.called);
            });

            it("fails when method was called more than once", function () {
                const stub = this.stub;
                stub();
                stub();

                assert.exception(() => {
                    sinonAssert.calledOnce(stub);
                });

                assert(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                const stub = this.stub;
                stub();
                sinonAssert.calledOnce(stub);

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledOnce"));
            });
        });

        describe(".calledTwice", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresValidFake("calledTwice");

            it("fails if called once", function () {
                const stub = this.stub;
                this.stub();

                assert.exception(() => {
                    sinonAssert.calledTwice(stub);
                });
            });

            it("fails when called with more than one argument", function () {
                const stub = this.stub;
                this.stub();
                this.stub();

                assert.exception(() => {
                    sinonAssert.calledTwice(stub, 1);
                });
            });

            it("passes if called twice", function () {
                const stub = this.stub;
                this.stub();
                this.stub();

                refute.exception(() => {
                    sinonAssert.calledTwice(stub);
                });
            });

            it("calls pass callback", function () {
                const stub = this.stub;
                stub();
                stub();
                sinonAssert.calledTwice(stub);

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledTwice"));
            });
        });

        describe(".calledThrice", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresValidFake("calledThrice");

            it("fails if called once", function () {
                const stub = this.stub;
                this.stub();

                assert.exception(() => {
                    sinonAssert.calledThrice(stub);
                });
            });

            it("fails when called with more than one argument", function () {
                const stub = this.stub;
                this.stub();
                this.stub();
                this.stub();

                assert.exception(() => {
                    sinonAssert.calledThrice(stub, 1);
                });
            });

            it("passes if called thrice", function () {
                const stub = this.stub;
                this.stub();
                this.stub();
                this.stub();

                refute.exception(() => {
                    sinonAssert.calledThrice(stub);
                });
            });

            it("calls pass callback", function () {
                const stub = this.stub;
                stub();
                stub();
                stub();
                sinonAssert.calledThrice(stub);

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledThrice"));
            });
        });

        describe(".callOrder", function () {
            it("passes when calls were done in right order", function () {
                const spy1 = sinonSpy();
                const spy2 = sinonSpy();
                spy1();
                spy2();

                refute.exception(() => {
                    sinonAssert.callOrder(spy1, spy2);
                });
            });

            it("fails when calls were done in wrong order", function () {
                const spy1 = sinonSpy();
                const spy2 = sinonSpy();
                spy2();
                spy1();

                assert.exception(() => {
                    sinonAssert.callOrder(spy1, spy2);
                });

                assert(sinonAssert.fail.called);
            });

            it("passes when many calls were done in right order", function () {
                const spy1 = sinonSpy();
                const spy2 = sinonSpy();
                const spy3 = sinonSpy();
                const spy4 = sinonSpy();
                spy1();
                spy2();
                spy3();
                spy4();

                refute.exception(() => {
                    sinonAssert.callOrder(spy1, spy2, spy3, spy4);
                });
            });

            it("fails when one of many calls were done in wrong order", function () {
                const spy1 = sinonSpy();
                const spy2 = sinonSpy();
                const spy3 = sinonSpy();
                const spy4 = sinonSpy();
                spy1();
                spy2();
                spy4();
                spy3();

                assert.exception(() => {
                    sinonAssert.callOrder(spy1, spy2, spy3, spy4);
                });

                assert(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                const stubs = [sinonSpy(), sinonSpy()];
                stubs[0]();
                stubs[1]();
                sinonAssert.callOrder(stubs[0], stubs[1]);

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("callOrder"));
            });

            it("passes for multiple calls to same spy", function () {
                const first = sinonSpy();
                const second = sinonSpy();

                first();
                second();
                first();

                refute.exception(() => {
                    sinonAssert.callOrder(first, second, first);
                });
            });

            it("fails if first spy was not called", function () {
                const first = sinonSpy();
                const second = sinonSpy();

                second();

                assert.exception(() => {
                    sinonAssert.callOrder(first, second);
                });
            });

            it("fails if second spy was not called", function () {
                const first = sinonSpy();
                const second = sinonSpy();

                first();

                assert.exception(() => {
                    sinonAssert.callOrder(first, second);
                });
            });
        });

        describe(".calledOn", function () {
            it("fails when method does not exist", function () {
                const object = {};
                sinonStub(this.stub, "calledOn");

                assert.exception(() => {
                    sinonAssert.calledOn(null, object);
                });

                assert.isFalse(this.stub.calledOn.calledWith(object));
                assert(sinonAssert.fail.called);
            });

            it("fails when method is not stub", function () {
                const object = {};
                sinonStub(this.stub, "calledOn");

                assert.exception(() => {
                    sinonAssert.calledOn(() => undefined, object);
                });

                assert.isFalse(this.stub.calledOn.calledWith(object));
                assert(sinonAssert.fail.called);
            });

            it("fails when method fails", function () {
                const object = {};
                sinonStub(this.stub, "calledOn").returns(false);
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.calledOn(stub, object);
                });

                assert(sinonAssert.fail.called);
            });

            it("passes when method doesn't fail", function () {
                const object = {};
                sinonStub(this.stub, "calledOn").returns(true);
                const stub = this.stub;

                sinonAssert.calledOn(stub, object);

                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                const obj = {};
                this.stub.call(obj);
                sinonAssert.calledOn(this.stub, obj);

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledOn"));
            });

            it("works with spyCall", function () {
                const spy = sinonSpy();
                const target = {};
                spy();
                spy.call(target);

                sinonAssert.calledOn(spy.lastCall, target);
                assert(sinonAssert.pass.calledOn);
                assert(sinonAssert.pass.calledWith("calledOn"));
            });

            it("fails when spyCall failed", function () {
                const spy = sinonSpy();
                const target = {};
                spy();
                spy.call(target);

                assert.exception(() => {
                    sinonAssert.calledOn(spy.lastCall, 1);
                });

                assert(sinonAssert.fail.called);
            });
        });

        describe(".calledWithNew", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresValidFake("calledWithNew");

            it("fails when method does not exist", function () {
                sinonStub(this.stub, "calledWithNew");

                assert.exception(() => {
                    sinonAssert.calledWithNew(null);
                });

                assert.isFalse(this.stub.calledWithNew.called);
                assert(sinonAssert.fail.called);
            });

            it("fails when method is not stub", function () {
                sinonStub(this.stub, "calledWithNew");

                assert.exception(() => {
                    sinonAssert.calledWithNew(() => undefined);
                });

                assert.isFalse(this.stub.calledWithNew.called);
                assert(sinonAssert.fail.called);
            });

            it("fails when method fails", function () {
                sinonStub(this.stub, "calledWithNew").returns(false);
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.calledWithNew(stub);
                });

                assert(sinonAssert.fail.called);
            });

            it("passes when method doesn't fail", function () {
                sinonStub(this.stub, "calledWithNew").returns(true);
                const stub = this.stub;

                sinonAssert.calledWithNew(stub);

                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                new this.stub(); // eslint-disable-line no-new, new-cap
                sinonAssert.calledWithNew(this.stub);

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledWithNew"));
            });

            it("works with spyCall", function () {
                const spy = sinonSpy();
                spy();
                new spy(); // eslint-disable-line no-new, new-cap

                sinonAssert.calledWithNew(spy.lastCall);
                assert(sinonAssert.pass.calledWithNew);
                assert(sinonAssert.pass.calledWith("calledWithNew"));
            });

            it("fails when spyCall failed", function () {
                const spy = sinonSpy();
                spy();
                new spy(); // eslint-disable-line no-new, new-cap

                assert.exception(() => {
                    sinonAssert.calledWithNew(spy.firstCall);
                });

                assert(sinonAssert.fail.called);
            });
        });

        describe(".alwaysCalledWithNew", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresValidFake("alwaysCalledWithNew");

            it("fails when method does not exist", function () {
                sinonStub(this.stub, "alwaysCalledWithNew");

                assert.exception(() => {
                    sinonAssert.alwaysCalledWithNew(null);
                });

                assert.isFalse(this.stub.alwaysCalledWithNew.called);
                assert(sinonAssert.fail.called);
            });

            it("fails when method is not stub", function () {
                sinonStub(this.stub, "alwaysCalledWithNew");

                assert.exception(() => {
                    sinonAssert.alwaysCalledWithNew(() => undefined);
                });

                assert.isFalse(this.stub.alwaysCalledWithNew.called);
                assert(sinonAssert.fail.called);
            });

            it("fails when method fails", function () {
                sinonStub(this.stub, "alwaysCalledWithNew").returns(false);
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.alwaysCalledWithNew(stub);
                });

                assert(sinonAssert.fail.called);
            });

            it("passes when method doesn't fail", function () {
                sinonStub(this.stub, "alwaysCalledWithNew").returns(true);
                const stub = this.stub;

                sinonAssert.alwaysCalledWithNew(stub);

                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                new this.stub(); // eslint-disable-line no-new, new-cap
                sinonAssert.alwaysCalledWithNew(this.stub);

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("alwaysCalledWithNew"));
            });
        });

        describe(".calledWith", function () {
            it("fails when method fails", function () {
                const object = {};
                sinonStub(this.stub, "calledWith").returns(false);
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.calledWith(stub, object, 1);
                });

                assert(this.stub.calledWith.calledWith(object, 1));
                assert(sinonAssert.fail.called);
            });

            it("passes when method doesn't fail", function () {
                const object = {};
                sinonStub(this.stub, "calledWith").returns(true);
                const stub = this.stub;

                refute.exception(() => {
                    sinonAssert.calledWith(stub, object, 1);
                });

                assert(this.stub.calledWith.calledWith(object, 1));
                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                this.stub("yeah");
                sinonAssert.calledWith(this.stub, "yeah");

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledWith"));
            });

            it("works with spyCall", function () {
                const spy = sinonSpy();
                const object = {};
                spy();
                spy(object);

                sinonAssert.calledWith(spy.lastCall, object);
                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledWith"));
            });

            it("fails when spyCall failed", function () {
                const spy = sinonSpy();
                const object = {};
                spy();
                spy(object);

                assert.exception(() => {
                    sinonAssert.calledWith(spy.lastCall, 1);
                });

                assert(sinonAssert.fail.called);
            });
        });

        describe(".calledWithExactly", function () {
            it("fails when method fails", function () {
                const object = {};
                sinonStub(this.stub, "calledWithExactly").returns(false);
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.calledWithExactly(stub, object, 1);
                });

                assert(
                    this.stub.calledWithExactly.calledWithExactly(object, 1),
                );
                assert(sinonAssert.fail.called);
            });

            it("passes when method doesn't fail", function () {
                const object = {};
                sinonStub(this.stub, "calledWithExactly").returns(true);
                const stub = this.stub;

                refute.exception(() => {
                    sinonAssert.calledWithExactly(stub, object, 1);
                });

                assert(
                    this.stub.calledWithExactly.calledWithExactly(object, 1),
                );
                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                this.stub("yeah");
                sinonAssert.calledWithExactly(this.stub, "yeah");

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledWithExactly"));
            });

            it("works with spyCall", function () {
                const spy = sinonSpy();
                const object = {};
                spy();
                spy(object);

                sinonAssert.calledWithExactly(spy.lastCall, object);
                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledWithExactly"));
            });

            it("fails when spyCall failed", function () {
                const spy = sinonSpy();
                const object = {};
                spy();
                spy(object);

                assert.exception(() => {
                    sinonAssert.calledWithExactly(spy.lastCall, 1);
                });

                assert(sinonAssert.fail.called);
            });
        });

        describe(".calledOnceWith", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresValidFake("calledOnceWith");

            it("fails when method fails", function () {
                const object = {};
                sinonStub(this.stub, "calledOnceWith").returns(false);
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.calledOnceWith(stub, object, 1);
                });

                assert(
                    this.stub.calledOnceWith.calledOnceWithExactly(object, 1),
                );
                assert(sinonAssert.fail.called);
            });

            it("passes when method doesn't fail", function () {
                const object = {};
                sinonStub(this.stub, "calledOnceWith").returns(true);
                const stub = this.stub;

                refute.exception(() => {
                    sinonAssert.calledOnceWith(stub, object, 1);
                });

                assert(
                    this.stub.calledOnceWith.calledOnceWithExactly(object, 1),
                );
                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                this.stub("yeah");
                sinonAssert.calledOnceWith(this.stub, "yeah");

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledOnceWith"));
            });

            it("fails when method does not exist", function () {
                assert.exception(() => {
                    sinonAssert.calledOnceWith();
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method is not stub", function () {
                assert.exception(() => {
                    sinonAssert.calledOnceWith(() => undefined);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method was not called", function () {
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.calledOnceWith(stub);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when called with more than one argument", function () {
                const stub = this.stub;
                stub();

                assert.exception(() => {
                    sinonAssert.calledOnceWith(stub, 1);
                });
            });

            it("passes when method was called", function () {
                const stub = this.stub;
                stub();

                refute.exception(() => {
                    sinonAssert.calledOnceWith(stub);
                });

                assert.isFalse(sinonAssert.fail.called);
            });

            it("fails when method was called more than once", function () {
                const stub = this.stub;
                stub();
                stub();

                assert.exception(() => {
                    sinonAssert.calledOnceWith(stub);
                });

                assert(sinonAssert.fail.called);
            });
        });

        describe(".calledOnceWithExactly", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresValidFake("calledOnceWithExactly");

            it("fails when method fails", function () {
                const object = {};
                sinonStub(this.stub, "calledOnceWithExactly").returns(false);
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.calledOnceWithExactly(stub, object, 1);
                });

                assert(
                    this.stub.calledOnceWithExactly.calledOnceWithExactly(
                        object,
                        1,
                    ),
                );
                assert(sinonAssert.fail.called);
            });

            it("passes when method doesn't fail", function () {
                const object = {};
                sinonStub(this.stub, "calledOnceWithExactly").returns(true);
                const stub = this.stub;

                refute.exception(() => {
                    sinonAssert.calledOnceWithExactly(stub, object, 1);
                });

                assert(
                    this.stub.calledOnceWithExactly.calledOnceWithExactly(
                        object,
                        1,
                    ),
                );
                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                this.stub("yeah");
                sinonAssert.calledOnceWithExactly(this.stub, "yeah");

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledOnceWithExactly"));
            });

            it("fails when method does not exist", function () {
                assert.exception(() => {
                    sinonAssert.calledOnceWithExactly();
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method is not stub", function () {
                assert.exception(() => {
                    sinonAssert.calledOnceWithExactly(() => undefined);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method was not called", function () {
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.calledOnceWithExactly(stub);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when called with more than one argument", function () {
                const stub = this.stub;
                stub();

                assert.exception(() => {
                    sinonAssert.calledOnceWithExactly(stub, 1);
                });
            });

            it("passes when method was called", function () {
                const stub = this.stub;
                stub();

                refute.exception(() => {
                    sinonAssert.calledOnceWithExactly(stub);
                });

                assert.isFalse(sinonAssert.fail.called);
            });

            it("fails when method was called more than once", function () {
                const stub = this.stub;
                stub();
                stub();

                assert.exception(() => {
                    sinonAssert.calledOnceWithExactly(stub);
                });

                assert(sinonAssert.fail.called);
            });
        });

        describe(".calledOnceWithMatch", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresValidFake("calledOnceWithMatch");

            it("fails when method fails", function () {
                const object = {};
                sinonStub(this.stub, "calledOnceWithMatch").returns(false);
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.calledOnceWithMatch(stub, object, 1);
                });

                assert(
                    this.stub.calledOnceWithMatch.calledOnceWithMatch(
                        object,
                        1,
                    ),
                );
                assert(sinonAssert.fail.called);
            });

            it("passes when method doesn't fail", function () {
                const object = {};
                sinonStub(this.stub, "calledOnceWithMatch").returns(true);
                const stub = this.stub;

                refute.exception(() => {
                    sinonAssert.calledOnceWithMatch(stub, object, 1);
                });

                assert(
                    this.stub.calledOnceWithMatch.calledOnceWithMatch(
                        object,
                        1,
                    ),
                );
                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                this.stub("yeah");
                sinonAssert.calledOnceWithMatch(this.stub, "yeah");

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("calledOnceWithMatch"));
            });

            it("fails when method does not exist", function () {
                assert.exception(() => {
                    sinonAssert.calledOnceWithMatch();
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method is not stub", function () {
                assert.exception(() => {
                    sinonAssert.calledOnceWithMatch(() => undefined);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when method was not called", function () {
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.calledOnceWithMatch(stub);
                });

                assert(sinonAssert.fail.called);
            });

            it("fails when called with more than one argument", function () {
                const stub = this.stub;
                stub();

                assert.exception(() => {
                    sinonAssert.calledOnceWithMatch(stub, 1);
                });
            });

            it("passes when method was called", function () {
                const stub = this.stub;
                stub();

                refute.exception(() => {
                    sinonAssert.calledOnceWithMatch(stub);
                });

                assert.isFalse(sinonAssert.fail.called);
            });

            it("fails when method was called more than once", function () {
                const stub = this.stub;
                stub();
                stub();

                assert.exception(() => {
                    sinonAssert.calledOnceWithMatch(stub);
                });

                assert(sinonAssert.fail.called);
            });
        });

        describe(".neverCalledWith", function () {
            it("fails when method fails", function () {
                const object = {};
                sinonStub(this.stub, "neverCalledWith").returns(false);
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.neverCalledWith(stub, object, 1);
                });

                assert(this.stub.neverCalledWith.calledWith(object, 1));
                assert(sinonAssert.fail.called);
            });

            it("passes when method doesn't fail", function () {
                const object = {};
                sinonStub(this.stub, "neverCalledWith").returns(true);
                const stub = this.stub;

                refute.exception(() => {
                    sinonAssert.neverCalledWith(stub, object, 1);
                });

                assert(this.stub.neverCalledWith.calledWith(object, 1));
                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                this.stub("yeah");
                sinonAssert.neverCalledWith(this.stub, "nah!");

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("neverCalledWith"));
            });
        });

        describe(".threw", function () {
            it("fails when method fails", function () {
                sinonStub(this.stub, "threw").returns(false);
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.threw(stub, 1, 2);
                });

                assert(this.stub.threw.calledWithExactly(1, 2));
                assert(sinonAssert.fail.called);
            });

            it("passes when method doesn't fail", function () {
                sinonStub(this.stub, "threw").returns(true);
                const stub = this.stub;

                refute.exception(() => {
                    sinonAssert.threw(stub, 1, 2);
                });

                assert(this.stub.threw.calledWithExactly(1, 2));
                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                sinonStub(this.stub, "threw").returns(true);
                this.stub();
                sinonAssert.threw(this.stub);

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("threw"));
            });

            it("works with spyCall", function () {
                const stub = sinonStub().throws("Error");
                assert.exception(() => {
                    stub();
                });

                sinonAssert.threw(stub.firstCall, "Error");
                assert(sinonAssert.pass.threw);
                assert(sinonAssert.pass.calledWith("threw"));
            });

            it("fails when spyCall failed", function () {
                const stub = sinonStub().returns("Error");
                stub();

                assert.exception(() => {
                    sinonAssert.threw(stub.firstCall, "Error");
                });

                assert(sinonAssert.fail.called);
            });
        });

        describe(".callCount", function () {
            // eslint-disable-next-line mocha/no-setup-in-describe
            requiresValidFake("callCount");

            it("fails when method fails", function () {
                this.stub();
                this.stub();
                const stub = this.stub;

                assert.exception(() => {
                    sinonAssert.callCount(stub, 3);
                });

                assert(sinonAssert.fail.called);
            });

            it("passes when method doesn't fail", function () {
                const stub = this.stub;
                this.stub.callCount = 3;

                refute.exception(() => {
                    sinonAssert.callCount(stub, 3);
                });

                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                this.stub();
                sinonAssert.callCount(this.stub, 1);

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("callCount"));
            });
        });

        describe(".alwaysCalledOn", function () {
            it("fails if method is missing", function () {
                assert.exception(() => {
                    sinonAssert.alwaysCalledOn();
                });
            });

            it("fails if method is not fake", function () {
                assert.exception(() => {
                    sinonAssert.alwaysCalledOn(() => undefined, {});
                });
            });

            it("fails if stub returns false", function () {
                const stub = sinonStub();
                sinonStub(stub, "alwaysCalledOn").returns(false);

                assert.exception(() => {
                    sinonAssert.alwaysCalledOn(stub, {});
                });

                assert(sinonAssert.fail.called);
            });

            it("passes if stub returns true", function () {
                const stub = sinonStub();
                sinonStub(stub, "alwaysCalledOn").returns(true);

                sinonAssert.alwaysCalledOn(stub, {});

                assert.isFalse(sinonAssert.fail.called);
            });

            it("calls pass callback", function () {
                this.stub();
                sinonAssert.alwaysCalledOn(this.stub, this);

                assert(sinonAssert.pass.calledOnce);
                assert(sinonAssert.pass.calledWith("alwaysCalledOn"));
            });
        });
    });

    describe(".alwaysCalledWith", function () {
        beforeEach(function () {
            sinonStub(sinonAssert, "fail").throws();
            sinonStub(sinonAssert, "pass");
        });

        afterEach(function () {
            sinonAssert.fail.restore();
            sinonAssert.pass.restore();
        });

        it("fails if method is missing", function () {
            assert.exception(() => {
                sinonAssert.alwaysCalledWith();
            });
        });

        it("fails if method is not fake", function () {
            assert.exception(() => {
                sinonAssert.alwaysCalledWith(() => undefined);
            });
        });

        it("fails if stub returns false", function () {
            const stub = sinonStub();
            sinonStub(stub, "alwaysCalledWith").returns(false);

            assert.exception(() => {
                sinonAssert.alwaysCalledWith(stub, {}, []);
            });

            assert(sinonAssert.fail.called);
        });

        it("passes if stub returns true", function () {
            const stub = sinonStub();
            sinonStub(stub, "alwaysCalledWith").returns(true);

            sinonAssert.alwaysCalledWith(stub, {}, []);

            assert.isFalse(sinonAssert.fail.called);
        });

        it("calls pass callback", function () {
            const spy = sinonSpy();
            spy("Hello");
            sinonAssert.alwaysCalledWith(spy, "Hello");

            assert(sinonAssert.pass.calledOnce);
            assert(sinonAssert.pass.calledWith("alwaysCalledWith"));
        });
    });

    describe(".alwaysCalledWithExactly", function () {
        beforeEach(function () {
            sinonStub(sinonAssert, "fail");
            sinonStub(sinonAssert, "pass");
        });

        afterEach(function () {
            sinonAssert.fail.restore();
            sinonAssert.pass.restore();
        });

        it("fails if stub returns false", function () {
            const stub = sinonStub();
            sinonStub(stub, "alwaysCalledWithExactly").returns(false);

            sinonAssert.alwaysCalledWithExactly(stub, {}, []);

            assert(sinonAssert.fail.called);
        });

        it("passes if stub returns true", function () {
            const stub = sinonStub();
            sinonStub(stub, "alwaysCalledWithExactly").returns(true);

            sinonAssert.alwaysCalledWithExactly(stub, {}, []);

            assert.isFalse(sinonAssert.fail.called);
        });

        it("calls pass callback", function () {
            const spy = sinonSpy();
            spy("Hello");
            sinonAssert.alwaysCalledWithExactly(spy, "Hello");

            assert(sinonAssert.pass.calledOnce);
            assert(sinonAssert.pass.calledWith("alwaysCalledWithExactly"));
        });
    });

    describe(".expose", function () {
        it("exposes asserts into object", function () {
            const test = {};
            sinonAssert.expose(test);

            assert.isFunction(test.fail);
            assert.isFunction(test.assertCalled);
            assert.isFunction(test.assertCalledOn);
            assert.isFunction(test.assertCalledWith);
            assert.isFunction(test.assertCalledWithExactly);
            assert.isFunction(test.assertCalledOnceWithExactly);
            assert.isFunction(test.assertThrew);
            assert.isFunction(test.assertCallCount);
        });

        it("exposes asserts into global", function () {
            sinonAssert.expose(this.global, {
                includeFail: false,
            });

            /*eslint-disable no-undef*/
            assert.isFunction(assertCalled);
            assert.isFunction(assertCalledOn);
            assert.isFunction(assertCalledWith);
            assert.isFunction(assertCalledWithExactly);
            assert.isFunction(assertCalledOnceWithExactly);
            assert.isFunction(assertThrew);
            assert.isFunction(assertCallCount);
            /*eslint-enable no-undef*/
        });

        it("fails exposed asserts without errors", function () {
            sinonAssert.expose(this.global, {
                includeFail: false,
            });

            assert.exception(
                () => {
                    assertCalled(sinonSpy()); // eslint-disable-line no-undef
                },
                {
                    message:
                        "expected spy to have been called at least once but was never called",
                },
            );
        });

        it("exposes asserts into object without prefixes", function () {
            const test = {};

            sinonAssert.expose(test, { prefix: "" });

            assert.isFunction(test.fail);
            assert.isFunction(test.called);
            assert.isFunction(test.calledOn);
            assert.isFunction(test.calledWith);
            assert.isFunction(test.calledWithExactly);
            assert.isFunction(test.calledOnceWithExactly);
            assert.isFunction(test.threw);
            assert.isFunction(test.callCount);
        });

        it("does not expose 'expose'", function () {
            const test = {};

            sinonAssert.expose(test, { prefix: "" });

            refute(test.expose, "Expose should not be exposed");
        });

        it("throws if target is undefined", function () {
            assert.exception(
                () => {
                    sinonAssert.expose();
                },
                { name: "TypeError" },
            );
        });

        it("throws if target is null", function () {
            assert.exception(
                () => {
                    sinonAssert.expose(null);
                },
                { name: "TypeError" },
            );
        });
    });

    describe("message", function () {
        beforeEach(function () {
            this.obj = {
                doSomething() {
                    return;
                },
            };

            sinonSpy(this.obj, "doSomething");

            /*eslint consistent-return: "off"*/
            this.message = function (method, ...args) {
                try {
                    sinonAssert[method](...args);
                } catch (e) {
                    /* We sometimes append stack frames to the message and they
                     * make assertions messy, so strip those off here
                     *
                     * In the regex we assume that a stack frame will have at
                     * least one "special character" (not a word or space) and
                     * use that to make sure we don't strip off the end of
                     * legitimate messages that end with "at least once..."
                     */
                    return e.message.replaceAll(/ at.*?[^\w\s].*/g, "");
                }
            };
        });

        it("assert.called exception message", function () {
            assert.equals(
                this.message("called", this.obj.doSomething),
                "expected doSomething to have been called at least once but was never called",
            );
        });

        it("assert.notCalled exception message one call", function () {
            this.obj.doSomething();

            assert.equals(
                this.message("notCalled", this.obj.doSomething),
                "expected doSomething to not have been called but was called once\n    doSomething()",
            );
        });

        it("assert.notCalled exception message four calls", function () {
            this.obj.doSomething();
            this.obj.doSomething();
            this.obj.doSomething();
            this.obj.doSomething();

            assert.equals(
                this.message("notCalled", this.obj.doSomething),
                "expected doSomething to not have been called " +
                    "but was called 4 times\n    doSomething()\n    " +
                    "doSomething()\n    doSomething()\n    doSomething()",
            );
        });

        it("assert.notCalled exception message with calls with arguments", function () {
            this.obj.doSomething();
            this.obj.doSomething(3);
            this.obj.doSomething(42, 1);
            this.obj.doSomething();

            assert.equals(
                this.message("notCalled", this.obj.doSomething),
                "expected doSomething to not have been called " +
                    "but was called 4 times\n    doSomething()\n    " +
                    "doSomething(3)\n    doSomething(42, 1)\n    doSomething()",
            );
        });

        it("assert.callOrder exception message", function () {
            const obj = {
                doop() {
                    return;
                },
                foo() {
                    return;
                },
            };
            sinonSpy(obj, "doop");
            sinonSpy(obj, "foo");

            obj.doop();
            this.obj.doSomething();
            obj.foo();

            const message = this.message(
                "callOrder",
                this.obj.doSomething,
                obj.doop,
                obj.foo,
            );

            assert.equals(
                message,
                "expected doSomething, doop, foo to be called in order but were called as doop, doSomething, foo",
            );
        });

        it("assert.callOrder with missing first call exception message", function () {
            const obj = {
                doop() {
                    return;
                },
                foo() {
                    return;
                },
            };
            sinonSpy(obj, "doop");
            sinonSpy(obj, "foo");

            obj.foo();

            const message = this.message("callOrder", obj.doop, obj.foo);

            assert.equals(
                message,
                "expected doop, foo to be called in order but were called as foo",
            );
        });

        it("assert.callOrder with missing last call exception message", function () {
            const obj = {
                doop() {
                    return;
                },
                foo() {
                    return;
                },
            };
            sinonSpy(obj, "doop");
            sinonSpy(obj, "foo");

            obj.doop();

            const message = this.message("callOrder", obj.doop, obj.foo);

            assert.equals(
                message,
                "expected doop, foo to be called in order but were called as doop",
            );
        });

        it("assert.callCount exception message", function () {
            this.obj.doSomething();

            assert.equals(
                this.message("callCount", this.obj.doSomething, 3),
                "expected doSomething to be called thrice but was called once\n    doSomething()",
            );
        });

        it("assert.callCount exception message with non-numeric argument", function () {
            this.obj.doSomething();

            assert.equals(
                this.message("callCount", this.obj.doSomething, "3"),
                "expected '3' to be a number but was of type string",
            );
        });

        it("assert.calledOnce exception message", function () {
            this.obj.doSomething();
            this.obj.doSomething();

            assert.equals(
                this.message("calledOnce", this.obj.doSomething),
                "expected doSomething to be called once but was called twice\n    doSomething()\n    doSomething()",
            );

            this.obj.doSomething();

            assert.equals(
                this.message("calledOnce", this.obj.doSomething),
                "expected doSomething to be called once but was called " +
                    "thrice\n    doSomething()\n    doSomething()\n    doSomething()",
            );
        });

        it("assert.calledTwice exception message", function () {
            this.obj.doSomething();

            assert.equals(
                this.message("calledTwice", this.obj.doSomething),
                "expected doSomething to be called twice but was called once\n    doSomething()",
            );
        });

        it("assert.calledThrice exception message", function () {
            this.obj.doSomething();
            this.obj.doSomething();
            this.obj.doSomething();
            this.obj.doSomething();

            assert.equals(
                this.message("calledThrice", this.obj.doSomething),
                "expected doSomething to be called thrice but was called 4 times\n" +
                    "    doSomething()\n    doSomething()\n    doSomething()\n    doSomething()",
            );
        });

        it("assert.calledOn exception message", function () {
            this.obj.toString = function () {
                return "[Oh yeah]";
            };

            const obj = {
                toString() {
                    return "[Oh no]";
                },
            };
            const obj2 = {
                toString() {
                    return "[Oh well]";
                },
            };

            this.obj.doSomething.call(obj);
            this.obj.doSomething.call(obj2);

            assert.equals(
                this.message("calledOn", this.obj.doSomething, this.obj),
                `expected doSomething to be called with ${inspect(
                    this.obj,
                )} as this but was called with ${inspect(obj)}, ${inspect(
                    obj2,
                )}`,
            );
        });

        it("assert.alwaysCalledOn exception message", function () {
            this.obj.toString = function () {
                return "[Oh yeah]";
            };

            const obj = {
                toString() {
                    return "[Oh no]";
                },
            };
            const obj2 = {
                toString() {
                    return "[Oh well]";
                },
            };

            this.obj.doSomething.call(obj);
            this.obj.doSomething.call(obj2);
            this.obj.doSomething();

            assert.equals(
                this.message("alwaysCalledOn", this.obj.doSomething, this.obj),
                `expected doSomething to always be called with ${inspect(
                    this.obj,
                )} as this but was called with ${inspect(obj)}, ${inspect(
                    obj2,
                )}, ${inspect(this.obj)}`,
            );
        });

        it("assert.calledWithNew exception message", function () {
            this.obj.doSomething();

            assert.equals(
                this.message("calledWithNew", this.obj.doSomething),
                "expected doSomething to be called with new",
            );
        });

        it("assert.alwaysCalledWithNew exception message", function () {
            new this.obj.doSomething(); // eslint-disable-line no-new, new-cap
            this.obj.doSomething();

            assert.equals(
                this.message("alwaysCalledWithNew", this.obj.doSomething),
                "expected doSomething to always be called with new",
            );
        });

        it("assert.calledWith exception message", function () {
            this.obj.doSomething(4, 3, "hey");

            assert.equals(
                this.message("calledWith", this.obj.doSomething, 1, 3, "hey"),
                `expected doSomething to be called with arguments \n${color.red(
                    "4",
                )} ${color.green("1")} \n3\n${inspect('"hey"')}`,
            );
        });

        it("assert.calledWith exception message with multiple calls", function () {
            this.obj.doSomething(4, 3, "hey");
            this.obj.doSomething(1, 3, "not");

            assert.equals(
                this.message("calledWith", this.obj.doSomething, 1, 3, "hey"),
                `${
                    "expected doSomething to be called with arguments \n" +
                    "Call 1:\n"
                }${color.red("4")} ${color.green("1")} \n` +
                    `3\n${inspect('"hey"')}\n` +
                    `Call 2:\n` +
                    `1\n` +
                    `3\n${color.red(inspect('"not"'))} ${color.green(
                        inspect('"hey"'),
                    )} `,
            );
        });

        it("assert.calledWith exception message with large object arguments", function () {
            const calledArg = [
                {
                    first: "a",
                    second: { nest: true },
                    third: [{ fourth: { nest: true } }],
                    mismatchKey: true,
                },
                "fifth",
            ];
            this.obj.doSomething(calledArg);

            const expectedArg = [
                {
                    first: "a",
                    second: { nest: true },
                    third: [{ fourth: { nest: false } }],
                    mismatchKeyX: true,
                },
                "fifth",
            ];

            const actual = this.message(
                "calledWith",
                this.obj.doSomething,
                expectedArg,
            );

            /**
             * Unfortunately, `util.inspect` behaves differently in node than
             * it does in browsers, so we need to detect the difference in order
             * to set the correct value for expected `expected`.
             *
             * In node the output uses more whitespace than in browsers.
             *
             * @type {boolean}
             */
            const usesCondensedFormat =
                inspect([
                    { apple: "e4d13f88-9b9b-4e05-8abb-f76df2d4ef40" },
                    { pear: "841b661f-80f4-4560-9cf4-133dcffd240c" },
                ]).indexOf("[ {") === 0;

            const expected = usesCondensedFormat
                ? `${
                      "expected doSomething to be called with arguments \n" +
                      "[ { first: 'a',\n" +
                      "    second: { nest: true },\n" +
                      "    third: [ [Object] ],\n"
                  }${color.red("    mismatchKey: true },\n")}${color.green(
                      "    mismatchKeyX: true },\n",
                  )}  'fifth' ]`
                : `${
                      "expected doSomething to be called with arguments \n" +
                      "[\n" +
                      "  {\n" +
                      "    first: 'a',\n" +
                      "    second: { nest: true },\n" +
                      "    third: [ [Object] ],\n"
                  }${color.red("    mismatchKey: true\n")}${color.green(
                      "    mismatchKeyX: true\n",
                  )}  },\n` +
                  `  'fifth'\n` +
                  `]`;

            assert.equals(actual, expected);
        });

        it("assert.calledWith exception message with a missing argument", function () {
            this.obj.doSomething(4);

            assert.equals(
                this.message("calledWith", this.obj.doSomething, 1, 3),
                `expected doSomething to be called with arguments \n${color.red(
                    "4",
                )} ${color.green("1")} \n${color.green("3")}`,
            );
        });

        it("assert.calledWith exception message with an excess argument", function () {
            this.obj.doSomething(4, 3);

            assert.equals(
                this.message("calledWith", this.obj.doSomething, 1),
                `expected doSomething to be called with arguments \n${color.red(
                    "4",
                )} ${color.green("1")} \n${color.red("3")}`,
            );
        });

        it("assert.calledWith match.any exception message", function () {
            this.obj.doSomething(true, true);

            assert.equals(
                this.message(
                    "calledWith",
                    this.obj.doSomething,
                    match.any,
                    false,
                ),
                `${
                    "expected doSomething to be called with arguments \n" +
                    "true any\n"
                }${color.red("true")} ${color.green("false")} `,
            );
        });

        it("assert.calledWith match.defined exception message", function () {
            this.obj.doSomething();

            assert.equals(
                this.message("calledWith", this.obj.doSomething, match.defined),
                `expected doSomething to be called with arguments \n ${color.red(
                    "defined",
                )}`,
            );
        });

        it("assert.calledWith match.truthy exception message", function () {
            this.obj.doSomething();

            assert.equals(
                this.message("calledWith", this.obj.doSomething, match.truthy),
                `expected doSomething to be called with arguments \n ${color.red(
                    "truthy",
                )}`,
            );
        });

        it("assert.calledWith match.falsy exception message", function () {
            this.obj.doSomething(true);

            assert.equals(
                this.message("calledWith", this.obj.doSomething, match.falsy),
                `expected doSomething to be called with arguments \n${color.green(
                    "true",
                )} ${color.red("falsy")}`,
            );
        });

        it("assert.calledWith match.same exception message", function () {
            this.obj.doSomething();

            assert.equals(
                this.message("calledWith", this.obj.doSomething, match.same(1)),
                `expected doSomething to be called with arguments \n ${color.red(
                    "same(1)",
                )}`,
            );
        });

        it("assert.calledWith match.typeOf exception message", function () {
            this.obj.doSomething();
            const matcher = match.typeOf("string");

            assert.equals(
                this.message("calledWith", this.obj.doSomething, matcher),
                `expected doSomething to be called with arguments \n ${color.red(
                    'typeOf("string")',
                )}`,
            );
        });

        it("assert.calledWith match.instanceOf exception message", function () {
            this.obj.doSomething();
            const matcher = match.instanceOf(function CustomType() {
                return;
            });

            assert.equals(
                this.message("calledWith", this.obj.doSomething, matcher),
                `expected doSomething to be called with arguments \n ${color.red(
                    "instanceOf(CustomType)",
                )}`,
            );
        });

        it("assert.calledWith match object exception message", function () {
            this.obj.doSomething();
            const matcher = match({ some: "value", and: 123 });

            assert.equals(
                this.message("calledWith", this.obj.doSomething, matcher),
                `expected doSomething to be called with arguments \n ${color.red(
                    "match(some: value, and: 123)",
                )}`,
            );
        });

        it("assert.calledWith match boolean exception message", function () {
            this.obj.doSomething();

            assert.equals(
                this.message("calledWith", this.obj.doSomething, match(true)),
                `expected doSomething to be called with arguments \n ${color.red(
                    "match(true)",
                )}`,
            );
        });

        it("assert.calledWith match number exception message", function () {
            this.obj.doSomething();

            assert.equals(
                this.message("calledWith", this.obj.doSomething, match(123)),
                `expected doSomething to be called with arguments \n ${color.red(
                    "match(123)",
                )}`,
            );
        });

        it("assert.calledWith match string exception message", function () {
            this.obj.doSomething();
            const matcher = match("Sinon");

            assert.equals(
                this.message("calledWith", this.obj.doSomething, matcher),
                `expected doSomething to be called with arguments \n ${color.red(
                    'match("Sinon")',
                )}`,
            );
        });

        it("assert.calledWith match regexp exception message", function () {
            this.obj.doSomething();

            assert.equals(
                this.message(
                    "calledWith",
                    this.obj.doSomething,
                    match(/[a-z]+/),
                ),
                `expected doSomething to be called with arguments \n ${color.red(
                    "match(/[a-z]+/)",
                )}`,
            );
        });

        it("assert.calledWith match test function exception message", function () {
            this.obj.doSomething();
            const matcher = match({
                test: function custom() {
                    return;
                },
            });

            assert.equals(
                this.message("calledWith", this.obj.doSomething, matcher),
                `expected doSomething to be called with arguments \n ${color.red(
                    "match(custom)",
                )}`,
            );
        });

        it("assert.calledWithMatch exception message", function () {
            this.obj.doSomething(1, 3, "hey");

            assert.equals(
                this.message(
                    "calledWithMatch",
                    this.obj.doSomething,
                    4,
                    3,
                    "hey",
                ),
                `expected doSomething to be called with match \n${color.red(
                    "1",
                )} ${color.green("4")} \n3\n${inspect('"hey"')}`,
            );
        });

        it("assert.alwaysCalledWith exception message", function () {
            this.obj.doSomething(1, 3, "hey");
            this.obj.doSomething(1, "hey");

            assert.equals(
                this.message(
                    "alwaysCalledWith",
                    this.obj.doSomething,
                    1,
                    "hey",
                ),
                `${
                    "expected doSomething to always be called with arguments \n" +
                    "Call 1:\n" +
                    "1\n"
                }${color.red("3")} ${color.green(
                    inspect('"hey"'),
                )} \n${color.red(inspect('"hey"'))}\n` +
                    `Call 2:\n` +
                    `1\n${inspect('"hey"')}`,
            );
        });

        it("assert.alwaysCalledWithMatch exception message", function () {
            this.obj.doSomething(1, 3, "hey");
            this.obj.doSomething(1, "hey");

            assert.equals(
                this.message(
                    "alwaysCalledWithMatch",
                    this.obj.doSomething,
                    1,
                    "hey",
                ),
                `${
                    "expected doSomething to always be called with match \n" +
                    "Call 1:\n" +
                    "1\n"
                }${color.red("3")} ${color.green(
                    inspect('"hey"'),
                )} \n${color.red(inspect('"hey"'))}\n` +
                    `Call 2:\n` +
                    `1\n${inspect('"hey"')}`,
            );
        });

        it("assert.calledWithExactly exception message", function () {
            this.obj.doSomething(1, 3, "hey");

            assert.equals(
                this.message("calledWithExactly", this.obj.doSomething, 1, 3),
                `expected doSomething to be called with exact arguments \n1\n3\n${color.red(
                    inspect('"hey"'),
                )}`,
            );
        });

        it("assert.calledOnceWithExactly exception messages", function () {
            assert.equals(
                this.message(
                    "calledOnceWithExactly",
                    this.obj.doSomething,
                    1,
                    3,
                    "bob",
                ),
                "expected doSomething to be called once and with exact arguments ",
            );

            this.obj.doSomething(4, 3, "bob");
            assert.equals(
                this.message(
                    "calledOnceWithExactly",
                    this.obj.doSomething,
                    1,
                    3,
                    "bob",
                ),
                `expected doSomething to be called once and with exact arguments \n${color.red(
                    "4",
                )} ${color.green("1")} \n3\n${inspect('"bob"')}`,
            );

            this.obj.doSomething();
            assert.equals(
                this.message("calledOnceWithExactly", this.obj.doSomething),
                `${
                    "expected doSomething to be called once and with exact arguments \n" +
                    "Call 1:\n"
                }${color.red("4")}\n${color.red("3")}\n${color.red(
                    inspect('"bob"'),
                )}\nCall 2:`,
            );
        });

        it("assert.calledWith exception message with equal string representations", function () {
            this.obj.doSomething(1234);

            assert.equals(
                this.message("calledWith", this.obj.doSomething, "1234"),
                `expected doSomething to be called with arguments \n${color.red(
                    1234,
                )} ${color.green(inspect('"1234"'))} `,
            );
        });

        it("assert.calledWith message is idempotent", function () {
            this.obj.doSomething("hey");

            this.message("calledWith", this.obj.doSomething, "");
            this.message("calledWith", this.obj.doSomething, "");
            this.message("calledWith", this.obj.doSomething, "");
            assert.contains(
                this.message("calledWith", this.obj.doSomething, ""),
                '"hey"',
            );
        });

        it("assert.alwaysCalledWithExactly exception message", function () {
            this.obj.doSomething(1, 3, "hey");
            this.obj.doSomething(1, 3);

            assert.equals(
                this.message(
                    "alwaysCalledWithExactly",
                    this.obj.doSomething,
                    1,
                    3,
                ),
                `${
                    "expected doSomething to always be called with exact arguments \n" +
                    "Call 1:\n" +
                    "1\n" +
                    "3\n"
                }${color.red(inspect('"hey"'))}\n` +
                    `Call 2:\n` +
                    `1\n` +
                    `3`,
            );
        });

        it("assert.neverCalledWith exception message", function () {
            this.obj.doSomething(1, 2, 3);

            assert.equals(
                this.message("neverCalledWith", this.obj.doSomething, 1, 2),
                "expected doSomething to never be called with arguments 1, 2\n    doSomething(1, 2, 3)",
            );
        });

        it("assert.neverCalledWithMatch exception message", function () {
            this.obj.doSomething(1, 2, 3);

            assert.equals(
                this.message(
                    "neverCalledWithMatch",
                    this.obj.doSomething,
                    1,
                    2,
                ),
                "expected doSomething to never be called with match 1, 2\n    doSomething(1, 2, 3)",
            );
        });

        it("assert.threw exception message", function () {
            this.obj.doSomething(1, 3, "hey");
            this.obj.doSomething(1, 3);

            assert.equals(
                this.message("threw", this.obj.doSomething),
                "doSomething did not throw exception\n    doSomething(1, 3, 'hey')\n    doSomething(1, 3)",
            );
        });

        it("assert.alwaysThrew exception message", function () {
            this.obj.doSomething(1, 3, "hey");
            this.obj.doSomething(1, 3);

            assert.equals(
                this.message("alwaysThrew", this.obj.doSomething),
                "doSomething did not always throw exception\n    doSomething(1, 3, 'hey')\n    doSomething(1, 3)",
            );
        });

        it("assert.match exception message", function () {
            assert.equals(
                this.message("match", { foo: 1 }, [1, 3]),
                "expected value to match\n    expected = [ 1, 3 ]\n    actual = { foo: 1 }",
            );
        });
    });

    describe("message for a spy call", function () {
        it("includes the arguments of a failed calledWith", function () {
            const { call, getMessage } = createTestContext();

            const message = getMessage("calledWith", call, 1, 3);

            assert.equals(
                message,
                `expected ${call} to be called with arguments \n${color.red(
                    "4",
                )} ${color.green("1")} \n3`,
            );
        });

        it("includes the arguments of a failed calledWithExactly", function () {
            const { call, getMessage } = createTestContext();

            const message = getMessage("calledWithExactly", call, 1, 3);

            assert.equals(
                message,
                `expected ${call} to be called with exact arguments \n${color.red(
                    "4",
                )} ${color.green("1")} \n3`,
            );
        });

        it("includes the arguments of a failed calledWithMatch", function () {
            const { call, getMessage } = createTestContext();

            const message = getMessage("calledWithMatch", call, 1, 3);

            assert.equals(
                message,
                `expected ${call} to be called with match \n${color.red(
                    "4",
                )} ${color.green("1")} \n3`,
            );
        });

        it("includes the this value of a failed calledOn", function () {
            const { call, getMessage } = createTestContext();
            const expected = { name: "expected" };

            const message = getMessage("calledOn", call, expected);

            assert.equals(
                message,
                `expected ${call} to be called with ${inspect(
                    expected,
                )} as this but was called with ${inspect({ name: "first" })}`,
            );
        });

        function createTestContext() {
            const spy = sinonSpy();
            spy.call({ name: "first" }, 4, 3);
            spy.call({ name: "second" }, 5, 6);

            return {
                call: spy.firstCall,
                getMessage(method, ...args) {
                    try {
                        sinonAssert[method](...args);
                    } catch (e) {
                        return e.message;
                    }

                    return undefined;
                },
            };
        }
    });

    describe("with symbol method names", function () {
        before(function () {
            if (typeof Symbol !== "function") {
                this.skip();
            }
        });

        const obj = {};

        function setupSymbol(symbol) {
            obj[symbol] = function () {
                return;
            };
            sinonSpy(obj, symbol);
        }

        function createExceptionMessage(method, arg) {
            try {
                sinonAssert[method](arg);
            } catch (e) {
                return e.message;
            }
        }

        it("should use the symbol's description in exception messages", function () {
            const symbol = Symbol("Something Symbolic");
            setupSymbol(symbol);

            assert.equals(
                createExceptionMessage("called", obj[symbol]),
                "expected Symbol(Something Symbolic) to have been called at least once but was never called",
            );
        });

        it(
            "should indicate that an assertion failure with a symbol method name " +
                "occurred in exception messages, even if the symbol has no description",
            function () {
                // eslint-disable-next-line symbol-description
                const symbol = Symbol();
                setupSymbol(symbol);

                assert.equals(
                    createExceptionMessage("called", obj[symbol]),
                    "expected Symbol() to have been called at least once but was never called",
                );
            },
        );
    });
});
