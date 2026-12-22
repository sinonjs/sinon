import fake from "./fake.js";
import isRestorable from "./util/core/is-restorable.js";

const STATUS_PENDING = "pending";
const STATUS_RESOLVED = "resolved";
const STATUS_REJECTED = "rejected";

/**
 * @callback PromiseExecutor
 * @param {(value: unknown) => void} resolve
 * @param {(reason: unknown) => void} reject
 * @returns {void}
 */

/**
 * Returns a fake for a given function or undefined. If no function is given, a
 * new fake is returned. If the given function is already a fake, it is
 * returned as is. Otherwise the given function is wrapped in a new fake.
 *
 * @param {PromiseExecutor} [executor] The optional executor function.
 * @returns {PromiseExecutor}
 */
function getFakeExecutor(executor) {
    if (isRestorable(executor)) {
        return executor;
    }
    if (executor) {
        return fake(executor);
    }
    return fake();
}

/**
 * Returns a new promise that exposes it's internal `status`, `resolvedValue`
 * and `rejectedValue` and can be resolved or rejected from the outside by
 * calling `resolve(value)` or `reject(reason)`.
 *
 * @param {PromiseExecutor} [executor] The optional executor function.
 * @returns {Promise}
 */
export default function promise(executor) {
    const fakeExecutor = getFakeExecutor(executor);

    // Track settlement locally so that an executor which settles (or
    // throws) synchronously is reflected immediately, instead of only
    // once the internal handlers below run in a later microtask. Until
    // then `status` would still read "pending" and `resolve`/`reject`
    // would wrongly accept a second settlement.
    let status = STATUS_PENDING;
    let resolvedValue;
    let rejectedValue;
    // eslint-disable-next-line prefer-const
    let sinonPromise;

    function recordSettlement(newStatus, value) {
        if (status !== STATUS_PENDING) {
            return false;
        }

        status = newStatus;
        if (newStatus === STATUS_RESOLVED) {
            resolvedValue = value;
        } else {
            rejectedValue = value;
        }

        if (sinonPromise) {
            sinonPromise.status = status;
            sinonPromise.resolvedValue = resolvedValue;
            sinonPromise.rejectedValue = rejectedValue;
        }

        return true;
    }

    sinonPromise = new Promise((resolve, reject) => {
        function wrappedResolve(value) {
            if (recordSettlement(STATUS_RESOLVED, value)) {
                resolve(value);
            }
        }

        function wrappedReject(reason) {
            if (recordSettlement(STATUS_REJECTED, reason)) {
                reject(reason);
            }
        }

        try {
            fakeExecutor(wrappedResolve, wrappedReject);
        } catch (reason) {
            // Mirror the Promise constructor, which rejects when the
            // executor throws (unless it already settled).
            wrappedReject(reason);
        }
    });

    sinonPromise.status = status;
    sinonPromise.resolvedValue = resolvedValue;
    sinonPromise.rejectedValue = rejectedValue;
    sinonPromise
        .then((value) => {
            // The executor may have resolved with a thenable, in which
            // case the adopted value only becomes known here.
            status = STATUS_RESOLVED;
            resolvedValue = value;
            sinonPromise.status = status;
            sinonPromise.resolvedValue = resolvedValue;
            sinonPromise.rejectedValue = undefined;
        })
        .catch((reason) => {
            status = STATUS_REJECTED;
            rejectedValue = reason;
            sinonPromise.status = status;
            sinonPromise.rejectedValue = rejectedValue;
            sinonPromise.resolvedValue = undefined;
        });

    /**
     * Resolves or rejects the promise with the given value.
     *
     * @param {unknown} value
     * @param {(value: unknown) => unknown} callback
     */
    function finalize(value, callback) {
        if (status !== STATUS_PENDING) {
            throw new Error(`Promise already ${status}`);
        }

        // The callback is the wrapped resolve/reject handed to the
        // executor, which records the settlement synchronously.
        callback(value);
    }

    sinonPromise.resolve = function (value) {
        finalize(value, fakeExecutor.firstCall.args[0]);
        // Return the promise so that callers can await it:
        return sinonPromise;
    };
    sinonPromise.reject = function (reason) {
        finalize(reason, fakeExecutor.firstCall.args[1]);
        // Return a new promise that resolves when the sinon promise was
        // rejected, so that callers can await it:
        return new Promise((resolve) => {
            sinonPromise.catch(() => resolve());
        });
    };

    return sinonPromise;
}
