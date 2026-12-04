import commons from "@sinonjs/commons";

const { functionName, prototypes } = commons;
const { filter: arrayFilter, map } = prototypes.array;
const { has } = prototypes.set;
import getPropertyDescriptor from "./get-property-descriptor.js";
import walk from "./walk.js";

/**
 * @callback ObjectMutator
 * @param {object} object
 * @param {string | symbol} property
 * @returns {void}
 */

/**
 * @callback ObjectFilter
 * @param {object} object
 * @param {string | symbol} property
 * @returns {boolean}
 */

// Built-in protocol methods such as Symbol.iterator or Symbol.hasInstance are not
// faked when walking a whole object: fakes would break iteration, instanceof or
// type conversion. A filter (as restoreObject uses) still sees them.
const wellKnownSymbols = new Set(
    arrayFilter(
        map(Object.getOwnPropertyNames(Symbol), (name) => Symbol[name]),
        (value) => typeof value === "symbol",
    ),
);

const applyMutations = function (mutator, object, filter) {
    let called = false;
    const name = functionName(mutator);

    if (!object) {
        throw new Error(
            `Trying to ${name} object but received ${String(object)}`,
        );
    }

    walk(object, (prop, propOwner) => {
        // we don't want to stub things like toString(), valueOf(), etc. so we only stub if the object
        // is not Object.prototype
        if (
            propOwner !== Object.prototype &&
            prop !== "constructor" &&
            (filter || !has(wellKnownSymbols, prop)) &&
            typeof getPropertyDescriptor(propOwner, prop).value === "function"
        ) {
            if (filter) {
                if (filter(object, prop)) {
                    called = true;
                    mutator(object, prop);
                }
            } else {
                called = true;
                mutator(object, prop);
            }
        }
    });

    return called;
};

/**
 * A utility that allows traversing an object, applying mutating functions on the properties
 *
 * @param {ObjectMutator} mutator called on each property
 * @param {object} object the object we are walking over
 * @param {ObjectFilter} filter a predicate (boolean function) that will decide whether or not to apply the mutator to the current property
 * @returns {void} nothing
 */
export const walkObject = function (mutator, object, filter) {
    applyMutations(mutator, object, filter);

    return object;
};

/**
 * Like walkObject, but throws if the mutator was never applied to any property
 *
 * @param {ObjectMutator} mutator called on each property
 * @param {object} object the object we are walking over
 * @param {ObjectFilter} filter a predicate (boolean function) that will decide whether or not to apply the mutator to the current property
 * @returns {void} nothing
 */
export const walkObjectStrict = function (mutator, object, filter) {
    if (!applyMutations(mutator, object, filter)) {
        throw new Error(
            `Found no methods on object to which we could apply mutations`,
        );
    }

    return object;
};
