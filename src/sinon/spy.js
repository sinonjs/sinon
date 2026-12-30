import commons from "@sinonjs/commons";
import samsam from "@sinonjs/samsam";
import createProxy from "./proxy.js";
import extend from "./util/core/extend.js";
import getPropertyDescriptor from "./util/core/get-property-descriptor.js";
import isEsModule from "./util/core/is-es-module.js";
import * as proxyCallUtil from "./proxy-call-util.js";
import { walkObjectStrict } from "./util/core/walk-object.js";
import wrapMethod from "./util/core/wrap-method.js";

const { prototypes, functionName, valueToString } = commons;
const { deepEqual } = samsam;
const { forEach, pop, push, slice } = prototypes.array;
const filter = Array.prototype.filter;

/**
 * @callback SinonFunction
 * @param {...unknown} args
 * @returns {unknown}
 */

const { is } = Object;

let uuid = 0;

function isPrimitive(value) {
    return (
        value === null ||
        (typeof value !== "object" && typeof value !== "function")
    );
}

// Cheap rejection: deepEqual is slow on argument arrays. Stop at the first
// non-primitive, so that matchers run as often as they did before.
function hasDifferentPrimitive(margs, args) {
    let i = 0;
    while (i < margs.length && isPrimitive(margs[i]) && isPrimitive(args[i])) {
        if (!is(margs[i], args[i])) {
            return true;
        }
        i++;
    }
    return false;
}

function matches(fake, args, strict) {
    const margs = fake.matchingArguments;
    if (
        margs.length <= args.length &&
        !hasDifferentPrimitive(margs, args) &&
        deepEqual(slice(args, 0, margs.length), margs)
    ) {
        return !strict || margs.length === args.length;
    }
    return false;
}

// Public API
const spyApi = {
    withArgs(...args) {
        const matching = pop(this.matchingFakes(args, true));
        if (matching) {
            return matching;
        }

        const original = this;
        const fakeInstance = this.instantiateFake();
        fakeInstance.matchingArguments = args;
        fakeInstance.parent = this;
        push(this.fakes, fakeInstance);

        fakeInstance.withArgs = function (...withArgs) {
            return original.withArgs(...withArgs);
        };

        forEach(original.args, (arg, i) => {
            if (!matches(fakeInstance, arg)) {
                return;
            }

            proxyCallUtil.incrementCallCount(fakeInstance);
            push(fakeInstance.thisValues, original.thisValues[i]);
            push(fakeInstance.args, arg);
            push(fakeInstance.returnValues, original.returnValues[i]);
            push(fakeInstance.exceptions, original.exceptions[i]);
            push(fakeInstance.didThrowValues, original.didThrowValues[i]);
            push(fakeInstance.callIds, original.callIds[i]);
        });

        proxyCallUtil.createCallProperties(fakeInstance);

        return fakeInstance;
    },

    // Override proxy default implementation
    matchingFakes(args, strict) {
        return filter.call(this.fakes, (fakeInstance) =>
            matches(fakeInstance, args, strict),
        );
    },
};

const delegateToCalls = proxyCallUtil.delegateToCalls;
delegateToCalls(spyApi, "callArg", false, "callArgWith", true, function () {
    throw new Error(
        `${this.toString()} cannot call arg since it was not yet invoked.`,
    );
});
spyApi.callArgWith = spyApi.callArg;
delegateToCalls(spyApi, "callArgOn", false, "callArgOnWith", true, function () {
    throw new Error(
        `${this.toString()} cannot call arg since it was not yet invoked.`,
    );
});
spyApi.callArgOnWith = spyApi.callArgOn;
delegateToCalls(spyApi, "throwArg", false, "throwArg", false, function () {
    throw new Error(
        `${this.toString()} cannot throw arg since it was not yet invoked.`,
    );
});
delegateToCalls(spyApi, "yield", false, "yield", true, function () {
    throw new Error(
        `${this.toString()} cannot yield since it was not yet invoked.`,
    );
});
// "invokeCallback" is an alias for "yield" since "yield" is invalid in strict mode.
spyApi.invokeCallback = spyApi.yield;
delegateToCalls(spyApi, "yieldOn", false, "yieldOn", true, function () {
    throw new Error(
        `${this.toString()} cannot yield since it was not yet invoked.`,
    );
});
delegateToCalls(spyApi, "yieldTo", false, "yieldTo", true, function (property) {
    throw new Error(
        `${this.toString()} cannot yield to '${valueToString(
            property,
        )}' since it was not yet invoked.`,
    );
});
delegateToCalls(
    spyApi,
    "yieldToOn",
    false,
    "yieldToOn",
    true,
    function (property) {
        throw new Error(
            `${this.toString()} cannot yield to '${valueToString(
                property,
            )}' since it was not yet invoked.`,
        );
    },
);

/**
 * Creates a spy from a function.
 *
 * @param {SinonFunction} func The function to spy on
 * @param {object} [context] The sinon context for callId tracking
 * @returns {SinonFunction} The spy
 */
function createSpy(func, context) {
    let name;
    let funk = func;

    if (typeof funk !== "function") {
        funk = function () {
            return;
        };
    } else {
        name = functionName(funk);
    }

    const proxy = createProxy(funk, funk, context);

    // Create a bound instantiateFake that preserves context
    const instantiateFake = function (f) {
        return createSpy(f, context);
    };

    // Inherit spy API:
    extend.nonEnum(proxy, spyApi);
    extend.nonEnum(proxy, {
        displayName: name || "spy",
        fakes: [],
        instantiateFake,
        id: `spy#${uuid++}`,
    });
    return proxy;
}

/**
 * Creates a spy.
 *
 * @param {object|SinonFunction} [object] The object or function to spy on
 * @param {string} [property] The property name to spy on
 * @param {Array} [types] Types of accessor to spy on (get, set)
 * @param {object} [context] The sinon context for callId tracking
 * @returns {SinonFunction|object} The spy or an object with spied accessors
 */
function spyImpl(object, property, types, context) {
    if (isEsModule(object)) {
        throw new TypeError("ES Modules cannot be spied");
    }

    if (!property && typeof object === "function") {
        return createSpy(object, context);
    }

    if (!property && typeof object === "object") {
        return walkObjectStrict(
            (obj, prop, propTypes) => spyImpl(obj, prop, propTypes, context),
            object,
        );
    }

    if (!object && !property) {
        // createSpy supplies an anonymous no-op function, which keeps the spy
        // constructible for calledWithNew() and its display name as "spy"
        return createSpy(undefined, context);
    }

    if (!types) {
        return wrapMethod(
            object,
            property,
            createSpy(object[property], context),
        );
    }

    const descriptor = {};
    const methodDesc = getPropertyDescriptor(object, property);

    forEach(types, (type) => {
        descriptor[type] = createSpy(methodDesc[type], context);
    });

    return wrapMethod(object, property, descriptor);
}

/**
 * Creates a spy (public API, backward compatible).
 *
 * @param {object|SinonFunction} [object] The object or function to spy on
 * @param {string} [property] The property name to spy on
 * @param {Array} [types] Types of accessor to spy on (get, set)
 * @returns {SinonFunction|object} The spy or an object with spied accessors
 */
export default function spy(object, property, types) {
    return spyImpl(object, property, types, undefined);
}

/**
 * Creates a spy with a specific context (for sandbox use).
 *
 * @param {object} context The sinon context for callId tracking
 * @param {object|SinonFunction} [object] The object or function to spy on
 * @param {string} [property] The property name to spy on
 * @param {Array} [types] Types of accessor to spy on (get, set)
 * @returns {SinonFunction|object} The spy or an object with spied accessors
 */
spy.withContext = function (context, object, property, types) {
    return spyImpl(object, property, types, context);
};

extend(spy, spyApi);
