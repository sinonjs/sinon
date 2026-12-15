import commons from "@sinonjs/commons";
import getPropertyDescriptor from "./util/core/get-property-descriptor.js";
import walk from "./util/core/walk.js";

const { prototypes } = commons;
const { hasOwnProperty } = prototypes.object;
const { forEach, push } = prototypes.array;

function collectMethod(methods, object, prop, propOwner) {
    const descriptor = getPropertyDescriptor(propOwner, prop);
    const value = descriptor.value;

    if (
        typeof value === "function" &&
        hasOwnProperty(object, prop) &&
        value &&
        value.restore &&
        value.restore.sinon
    ) {
        push(methods, value);
    }
}

/**
 * Returns the object's own methods with Sinon restore functions.
 *
 * @param {object} object The object to collect methods from
 * @returns {Array} Array of methods
 */
export default function collectOwnMethods(object) {
    const methods = [];

    if (typeof Object.getOwnPropertyNames !== "function") {
        walk(object, collectMethod.bind(null, methods, object));
        return methods;
    }

    forEach(Object.getOwnPropertyNames(object), (prop) => {
        if (prop === "__proto__") {
            return;
        }

        const value = Object.getOwnPropertyDescriptor(object, prop)?.value;
        if (
            typeof value === "function" &&
            value.restore &&
            value.restore.sinon
        ) {
            push(methods, value);
        }
    });

    return methods;
}
