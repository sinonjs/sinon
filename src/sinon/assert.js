import commons from "@sinonjs/commons";
import samsam from "@sinonjs/samsam";
import timesInWords from "./util/core/times-in-words.js";
import { inspect } from "util";

const {
    prototypes,
    calledInOrder,
    orderByFirstCall,
    typeOf,
    global: globalObject,
} = commons;
const { createMatcher } = samsam;
const { slice: arraySlice, concat, forEach, join, splice } = prototypes.array;
const { slice: stringSlice } = prototypes.string;
const { add: setAdd, delete: setDelete, has: setHas } = prototypes.set;
const { defineProperty, getOwnPropertySymbols, keys: objectKeys } = Object;

const MATCHED = "(matched)";
const CIRCULAR = "[Circular]";

function canTraverse(actual, expectation) {
    return (
        typeOf(actual) === "object" &&
        typeOf(expectation) === "object" &&
        !createMatcher.isMatcher(expectation) &&
        typeof expectation.test !== "function"
    );
}

function setProp(target, key, value) {
    defineProperty(target, key, { value, enumerable: true });
}

function pruneMismatch(act, exp, seenA, seenE) {
    if (typeOf(act) === "object" && act === exp) {
        return { matched: true };
    }
    if (!canTraverse(act, exp)) {
        return createMatcher({ value: exp }).test({ value: act })
            ? { matched: true }
            : {
                  matched: false,
                  expected: exp,
                  actual: setHas(seenA, act) ? CIRCULAR : act,
              };
    }
    if (setHas(seenA, act) || setHas(seenE, exp)) {
        return {
            matched: false,
            expected: setHas(seenE, exp) ? CIRCULAR : exp,
            actual: setHas(seenA, act) ? CIRCULAR : act,
        };
    }

    setAdd(seenA, act);
    setAdd(seenE, exp);
    const expected = {};
    const pruned = {};
    let allMatched = true;
    const keys = concat(objectKeys(exp), getOwnPropertySymbols(exp));

    forEach(keys, (key) => {
        const res = pruneMismatch(act[key], exp[key], seenA, seenE);
        allMatched &&= res.matched;
        setProp(expected, key, res.matched ? MATCHED : res.expected);
        setProp(pruned, key, res.matched ? MATCHED : res.actual);
    });

    setDelete(seenA, act);
    setDelete(seenE, exp);
    return allMatched
        ? { matched: true }
        : { matched: false, expected, actual: pruned };
}

function formatMatchFailure(actual, expectation) {
    const res = canTraverse(actual, expectation)
        ? pruneMismatch(actual, expectation, new Set(), new Set())
        : { matched: true };
    return res.matched
        ? { expected: inspect(expectation), actual: inspect(actual) }
        : { expected: inspect(res.expected), actual: inspect(res.actual) };
}

function applyDefaults(obj, defaults) {
    for (const key of Object.keys(defaults)) {
        const val = obj[key];
        if (val === null || typeof val === "undefined") {
            obj[key] = defaults[key];
        }
    }
}

/**
 * @typedef {object} CreateAssertOptions
 * @global
 *
 * @property {boolean} [shouldLimitAssertionLogs] default is false
 * @property {number}  [assertionLogLimit] default is 10K
 */

/**
 * Create an assertion object that exposes several methods to invoke
 *
 * @param {CreateAssertOptions}  [opts] options bag
 * @returns {object} object with multiple assertion methods
 */
function createAssertObject(opts) {
    const cleanedAssertOptions = opts || {};
    applyDefaults(cleanedAssertOptions, {
        shouldLimitAssertionLogs: false,
        assertionLogLimit: 1e4,
    });

    const assert = {
        fail: function fail(message) {
            let msg = message;
            if (cleanedAssertOptions.shouldLimitAssertionLogs) {
                msg = message.slice(
                    0,
                    Math.max(
                        0,
                        cleanedAssertOptions.assertionLogLimit === undefined
                            ? Infinity
                            : cleanedAssertOptions.assertionLogLimit,
                    ),
                );
            }
            const error = new Error(msg);
            error.name = "AssertError";

            throw error;
        },

        pass: function pass() {
            return;
        },

        callOrder: function assertCallOrder(...spies) {
            verifyIsStub(...spies);
            let expected = "";
            let actual = "";

            if (!calledInOrder(spies)) {
                try {
                    expected = join(spies, ", ");
                    const calls = arraySlice(spies);
                    let i = calls.length;
                    while (i) {
                        if (!calls[--i].called) {
                            splice(calls, i, 1);
                        }
                    }
                    actual = join(orderByFirstCall(calls), ", ");
                } catch {
                    // If this fails, we'll just fall back to the blank string
                }

                failAssertion(
                    this,
                    `expected ${expected} to be called in order but were called as ${actual}`,
                );
            } else {
                assert.pass("callOrder");
            }
        },

        callCount: function assertCallCount(method, count) {
            verifyIsStub(method);

            let msg;
            if (typeof count !== "number") {
                msg =
                    `expected ${inspect(count)} to be a number ` +
                    `but was of type ${typeof count}`;
                failAssertion(this, msg);
            } else if (method.callCount !== count) {
                msg =
                    `expected %n to be called ${timesInWords(count)} ` +
                    `but was called %c%C`;
                failAssertion(this, method.printf(msg));
            } else {
                assert.pass("callCount");
            }
        },

        expose: function expose(target, options) {
            if (!target) {
                throw new TypeError("target is null or undefined");
            }

            const o = options || {};
            const prefix =
                (typeof o.prefix === "undefined" && "assert") || o.prefix;
            const includeFail =
                typeof o.includeFail === "undefined" || Boolean(o.includeFail);
            const instance = this;

            forEach(Object.keys(instance), (method) => {
                if (
                    method !== "expose" &&
                    (includeFail || !/^(fail)/.test(method))
                ) {
                    target[exposedName(prefix, method)] = instance[method];
                }
            });

            return target;
        },

        match: function match(actual, expectation) {
            const matcher = createMatcher(expectation);
            if (matcher.test(actual)) {
                assert.pass("match");
            } else {
                const { expected, actual: formattedActual } =
                    formatMatchFailure(actual, expectation);
                const formatted = [
                    "expected value to match",
                    `    expected = ${expected}`,
                    `    actual = ${formattedActual}`,
                ];

                failAssertion(this, join(formatted, "\n"));
            }
        },
    };

    function verifyIsStub(...args) {
        forEach(args, (method) => {
            if (!method) {
                assert.fail("fake is not a spy");
            }

            if (method.proxy && method.proxy.isSinonProxy) {
                verifyIsStub(method.proxy);
            } else {
                if (typeof method !== "function") {
                    assert.fail(`${method} is not a function`);
                }

                if (typeof method.getCall !== "function") {
                    assert.fail(`${method} is not stubbed`);
                }
            }
        });
    }

    function verifyIsValidAssertion(assertionMethod, assertionArgs) {
        switch (assertionMethod) {
            case "notCalled":
            case "called":
            case "calledOnce":
            case "calledTwice":
            case "calledThrice":
                if (assertionArgs.length !== 0) {
                    assert.fail(
                        `${assertionMethod} takes 1 argument but was called with ${
                            assertionArgs.length + 1
                        } arguments`,
                    );
                }
                break;
            default:
                break;
        }
    }

    function failAssertion(object, msg) {
        const obj = object || globalObject;
        const failMethod = obj.fail || assert.fail;
        failMethod.call(obj, msg);
    }

    function mirrorPropAsAssertion(name, method, message) {
        let msg = message;
        let meth = method;
        if (arguments.length === 2) {
            msg = method;
            meth = name;
        }

        assert[name] = function (fake, ...args) {
            verifyIsStub(fake);

            let failed = false;

            verifyIsValidAssertion(name, args);

            if (
                (name === "calledOnce" || name === "calledOnceWithExactly") &&
                typeof fake !== "function"
            ) {
                failAssertion(this, `${name} requires a spy, not a spy call`);
                return;
            }

            if (typeof meth === "function") {
                failed = !meth(fake);
            } else {
                failed =
                    typeof fake[meth] === "function"
                        ? !fake[meth](...args)
                        : !fake[meth];
            }

            if (failed) {
                failAssertion(
                    this,
                    (fake.printf || fake.proxy.printf).apply(
                        fake,
                        concat([msg], args),
                    ),
                );
            } else {
                assert.pass(name);
            }
        };
    }

    function exposedName(prefix, prop) {
        return !prefix || prop.startsWith("fail")
            ? prop
            : prefix +
                  stringSlice(prop, 0, 1).toUpperCase() +
                  stringSlice(prop, 1);
    }

    mirrorPropAsAssertion(
        "called",
        "expected %n to have been called at least once but was never called",
    );
    mirrorPropAsAssertion(
        "notCalled",
        (spy) => !spy.called,
        "expected %n to not have been called but was called %c%C",
    );
    mirrorPropAsAssertion(
        "calledOnce",
        "expected %n to be called once but was called %c%C",
    );
    mirrorPropAsAssertion(
        "calledTwice",
        "expected %n to be called twice but was called %c%C",
    );
    mirrorPropAsAssertion(
        "calledThrice",
        "expected %n to be called thrice but was called %c%C",
    );
    mirrorPropAsAssertion(
        "calledOn",
        "expected %n to be called with %1 as this but was called with %t",
    );
    mirrorPropAsAssertion(
        "alwaysCalledOn",
        "expected %n to always be called with %1 as this but was called with %t",
    );
    mirrorPropAsAssertion("calledWithNew", "expected %n to be called with new");
    mirrorPropAsAssertion(
        "alwaysCalledWithNew",
        "expected %n to always be called with new",
    );
    mirrorPropAsAssertion(
        "calledWith",
        "expected %n to be called with arguments %D",
    );
    mirrorPropAsAssertion(
        "calledWithMatch",
        "expected %n to be called with match %D",
    );
    mirrorPropAsAssertion(
        "alwaysCalledWith",
        "expected %n to always be called with arguments %D",
    );
    mirrorPropAsAssertion(
        "alwaysCalledWithMatch",
        "expected %n to always be called with match %D",
    );
    mirrorPropAsAssertion(
        "calledWithExactly",
        "expected %n to be called with exact arguments %D",
    );
    mirrorPropAsAssertion(
        "calledOnceWith",
        "expected %n to be called once and with arguments %D",
    );
    mirrorPropAsAssertion(
        "calledOnceWithExactly",
        "expected %n to be called once and with exact arguments %D",
    );
    mirrorPropAsAssertion(
        "calledOnceWithMatch",
        "expected %n to be called once and with match %D",
    );
    mirrorPropAsAssertion(
        "alwaysCalledWithExactly",
        "expected %n to always be called with exact arguments %D",
    );
    mirrorPropAsAssertion(
        "neverCalledWith",
        "expected %n to never be called with arguments %*%C",
    );
    mirrorPropAsAssertion(
        "neverCalledWithMatch",
        "expected %n to never be called with match %*%C",
    );
    mirrorPropAsAssertion("threw", "%n did not throw exception%C");
    mirrorPropAsAssertion("alwaysThrew", "%n did not always throw exception%C");

    return assert;
}

const assert = createAssertObject();
assert.createAssertObject = createAssertObject;

export default assert;
