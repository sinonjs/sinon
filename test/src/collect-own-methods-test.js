import referee from "@sinonjs/referee";
import collectOwnMethods from "../../src/sinon/collect-own-methods.js";

const assert = referee.assert;

describe("collectOwnMethods", function () {
    it("should collect own methods with restore.sinon", function () {
        const method = function method() {
            return undefined;
        };
        method.restore = function restore() {
            return undefined;
        };
        method.restore.sinon = true;
        const obj = Object.defineProperty({}, "method", { value: method });

        const methods = collectOwnMethods(obj);
        assert.equals(methods.length, 1);
        assert.same(methods[0], method);
    });

    it("should not collect inherited methods", function () {
        const method = function method() {
            return undefined;
        };
        method.restore = function restore() {
            return undefined;
        };
        method.restore.sinon = true;
        const proto = {
            method,
        };
        const obj = Object.create(proto);

        const methods = collectOwnMethods(obj);
        assert.equals(methods.length, 0);
    });

    it("should not collect methods without restore.sinon", function () {
        const method = function method() {
            return undefined;
        };
        const obj = {
            method,
        };

        const methods = collectOwnMethods(obj);
        assert.equals(methods.length, 0);
    });

    it("reads only own string-keyed descriptors once without calling getters", function () {
        const reads = [];
        const target = {
            get accessor() {
                throw new Error("Unexpected getter call");
            },
            [Symbol("method")]() {
                return undefined;
            },
        };
        const object = new Proxy(target, {
            getOwnPropertyDescriptor(obj, property) {
                reads.push(property);
                return Reflect.getOwnPropertyDescriptor(obj, property);
            },
            getPrototypeOf() {
                throw new Error("Unexpected prototype lookup");
            },
        });

        assert.equals(collectOwnMethods(object), []);
        assert.equals(reads, ["accessor"]);
    });
});
