import commons from "@sinonjs/commons";

const { prototypes } = commons;
import * as proxyCallUtil from "./proxy-call-util.js";

const { push, forEach, map, concat, filter, includes, indexOf, slice } =
    prototypes.array;
const ErrorConstructor = Error.prototype.constructor;
const { bind } = Function.prototype;

const maxSafeInteger = Number.MAX_SAFE_INTEGER;

// Default context for backward compatibility when used outside a sandbox
const defaultContext = { callId: 0 };

/**
 * @callback SinonFunction
 * @param {...unknown} args
 * @returns {unknown}
 */

/**
 * Invokes a proxy function.
 *
 * @param {SinonFunction} func The original function
 * @param {unknown} thisValue The `this` context for the call
 * @param {Array} args The arguments for the call
 * @returns {unknown} The return value of the function call
 */
export default function invoke(func, thisValue, args) {
    let matchings = this.matchingFakes(args);
    const callIndex = this.callCount;
    const fakeCount = this.fakes ? this.fakes.length : 0;
    // Use the proxy's context if available, otherwise fall back to the default
    const ctx = this.sinonContext || defaultContext;
    const currentCallId = ctx.callId;
    ctx.callId = ctx.callId >= maxSafeInteger ? 0 : ctx.callId + 1;
    let exception, returnValue;
    let didThrow = false;

    proxyCallUtil.incrementCallCount(this);
    push(this.thisValues, thisValue);
    push(this.args, args);
    push(this.callIds, currentCallId);
    let matchingCallIndices = map(matchings, (matching) => {
        proxyCallUtil.incrementCallCount(matching);
        push(matching.thisValues, thisValue);
        push(matching.args, args);
        push(matching.callIds, currentCallId);
        return matching.callCount - 1;
    });

    // Make call properties available from within the spied function:
    proxyCallUtil.createCallProperties(this);
    forEach(matchings, proxyCallUtil.createCallProperties);

    try {
        this.invoking = true;

        const thisCall = this.getCall(callIndex);

        if (thisCall.calledWithNew()) {
            // Call through with `new`
            returnValue = new (bind.apply(
                this.func || func,
                concat([thisValue], args),
            ))();

            if (
                typeof returnValue !== "object" &&
                typeof returnValue !== "function"
            ) {
                returnValue = thisValue;
            } else if (returnValue instanceof this) {
                // The bound construction ran the constructor on a new
                // instance, not on the `this` handed to the proxy, which
                // is discarded when the proxy returns an object. Record
                // the instance the constructor actually ran on (and the
                // caller receives) so thisValues and calledOn reflect it.
                // A constructor returning an unrelated object keeps the
                // original thisValue: that object was never the
                // constructor's `this`.
                this.thisValues[this.thisValues.length - 1] = returnValue;
                forEach(matchings, (matching) => {
                    matching.thisValues[matching.thisValues.length - 1] =
                        returnValue;
                });
            }
        } else {
            returnValue = (this.func || func).apply(thisValue, args);
        }
    } catch (e) {
        exception = e;
        didThrow = true;
    } finally {
        delete this.invoking;
    }

    // A fake that withArgs() created during the call copied the call before
    // it finished, so it still needs the result.
    if (this.fakes && this.fakes.length > fakeCount) {
        const lateMatchings = filter(slice(this.fakes, fakeCount), (fake) =>
            includes(fake.callIds, currentCallId),
        );
        matchingCallIndices = concat(
            matchingCallIndices,
            map(lateMatchings, (fake) => indexOf(fake.callIds, currentCallId)),
        );
        matchings = concat(matchings, lateMatchings);
    }

    // Recursive calls finish first, but their results must stay in call order.
    this.exceptions[callIndex] = exception;
    this.didThrowValues[callIndex] = didThrow;
    this.returnValues[callIndex] = returnValue;
    forEach(matchings, (matching, i) => {
        const matchingCallIndex = matchingCallIndices[i];
        matching.exceptions[matchingCallIndex] = exception;
        matching.didThrowValues[matchingCallIndex] = didThrow;
        matching.returnValues[matchingCallIndex] = returnValue;
    });

    const err = new ErrorConstructor();
    // 1. Please do not get stack at this point. It may be so very slow, and not actually used
    // 2. PhantomJS does not serialize the stack trace until the error has been thrown:
    // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/Stack
    try {
        throw err;
    } catch {
        /* empty */
    }
    this.errorsWithCallStack[callIndex] = err;
    forEach(matchings, (matching, i) => {
        matching.errorsWithCallStack[matchingCallIndices[i]] = err;
    });

    // Make return value and exception available in the calls:
    proxyCallUtil.createCallProperties(this);
    forEach(matchings, proxyCallUtil.createCallProperties);

    if (didThrow) {
        throw exception;
    }

    return returnValue;
}
