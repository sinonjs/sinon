import commons from "@sinonjs/commons";

const { prototypes } = commons;
const { forEach, push } = prototypes.array;

/**
 * Returns the object's own methods with Sinon restore functions.
 *
 * @param {object} object The object to collect methods from
 * @returns {Array} Array of methods
 */
export default function collectOwnMethods(object) {
    const methods = [];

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
