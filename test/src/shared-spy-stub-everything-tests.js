import referee from "@sinonjs/referee";
const assert = referee.assert;
const refute = referee.refute;

export default function shared(createSpyOrStub) {
    it("replaces all methods of an object when no property is given", function () {
        const obj = {
            func1() {
                return;
            },
            func2() {
                return;
            },
            func3() {
                return;
            },
        };

        createSpyOrStub(obj);

        assert.isFunction(obj.func1.restore);
        assert.isFunction(obj.func2.restore);
        assert.isFunction(obj.func3.restore);
    });

    it("replaces prototype methods", function () {
        function Obj() {
            return;
        }
        Obj.prototype.func1 = function () {
            return;
        };
        const obj = new Obj();

        createSpyOrStub(obj);

        assert.isFunction(obj.func1.restore);
    });

    it("returns object", function () {
        const object = {
            func1() {
                return;
            },
        };

        assert.same(createSpyOrStub(object), object);
    });

    it("only replaces functions", function () {
        const object = {
            foo: "bar",
            baz() {
                return;
            },
        };

        createSpyOrStub(object);

        assert.equals(object.foo, "bar");
    });

    it("handles non-enumerable properties", function () {
        const obj = {
            func1() {
                return;
            },
            func2() {
                return;
            },
        };

        Object.defineProperty(obj, "func3", {
            value() {
                return;
            },
            writable: true,
            configurable: true,
        });

        createSpyOrStub(obj);

        assert.isFunction(obj.func1.restore);
        assert.isFunction(obj.func2.restore);
        assert.isFunction(obj.func3.restore);
    });

    it("handles non-enumerable properties on prototypes", function () {
        function Obj() {
            return;
        }
        Object.defineProperty(Obj.prototype, "func1", {
            value() {
                return;
            },
            writable: true,
            configurable: true,
        });

        const obj = new Obj();

        createSpyOrStub(obj);

        assert.isFunction(obj.func1.restore);
    });

    it("replaces Symbol-keyed methods", function () {
        const method = Symbol("method");
        function Obj() {
            return;
        }
        Obj.prototype[method] = function () {
            return;
        };
        const obj = new Obj();
        obj.func1 = function () {
            return;
        };

        createSpyOrStub(obj);

        assert.isFunction(obj.func1.restore);
        assert.isFunction(obj[method].restore);
    });

    it("does not replace well-known Symbol methods", function () {
        class Obj {
            static func1() {
                return;
            }

            *[Symbol.iterator]() {
                yield 1;
            }
        }
        const obj = new Obj();
        obj.func2 = function () {
            return;
        };

        createSpyOrStub(obj);
        createSpyOrStub(Obj);

        refute.isFunction(obj[Symbol.iterator].restore);
        refute.isFunction(Obj[Symbol.hasInstance].restore);
        assert.equals([...obj], [1]);
        assert(obj instanceof Obj);
    });

    it("does not replace non-enumerable properties from Object.prototype", function () {
        const obj = {
            noop() {
                return;
            },
        };

        createSpyOrStub(obj);

        refute.isFunction(obj.toString.restore);
        refute.isFunction(obj.toLocaleString.restore);
        refute.isFunction(obj.propertyIsEnumerable.restore);
    });

    it("does not fail on overrides", function () {
        const parent = {
            func() {
                return;
            },
        };
        const child = Object.create(parent);
        child.func = function () {
            return;
        };

        refute.exception(() => {
            createSpyOrStub(child);
        });
    });

    it("throws on non-existent property", function () {
        const myObj = {
            ignoreme() {
                return;
            },
        };

        assert.exception(() => {
            createSpyOrStub(myObj, "ouch");
        });

        assert.isUndefined(myObj.ouch);
    });

    it("throws on data property descriptors that are not writable or configurable", function () {
        const myObj = {};
        Object.defineProperty(myObj, "ignoreme", {
            writable: false,
            configurable: false,
        });

        assert.exception(
            () => {
                createSpyOrStub(myObj, "ignoreme");
            },
            new TypeError(
                "The descriptor for property `ignoreme` is non-configurable and non-writable. " +
                    "Sinon cannot stub properties that are immutable. " +
                    "See https://sinonjs.org/faq#property-descriptor-errors for help fixing this issue.",
            ),
        );
    });

    it("throws on accessor property descriptors that are not configurable", function () {
        const myObj = {};
        Object.defineProperty(myObj, "ignoreme", {
            get(key) {
                return this[key];
            },
            set(key, val) {
                this[key] = val;
            },
            configurable: false,
        });

        assert.exception(() => {
            createSpyOrStub(myObj, "ignoreme");
        }, new TypeError("Descriptor for accessor property ignoreme is non-configurable"));
    });

    it("throws on data descriptors that are not stubbable", function () {
        const myObj = {};
        Object.defineProperty(myObj, "ignoreme", {
            writable: false,
            configurable: false,
        });

        assert.exception(() => {
            createSpyOrStub(myObj, "ignoreme");
        }, new TypeError("Descriptor for data property ignoreme is non-writable"));
    });
}
