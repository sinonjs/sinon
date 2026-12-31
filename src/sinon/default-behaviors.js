import getPropertyDescriptor from "./util/core/get-property-descriptor.js";
import exportAsyncBehaviors from "./util/core/export-async-behaviors.js";
import extend from "./util/core/extend.js";
import spy from "./spy.js";

const useLeftMostCallback = -1;
const useRightMostCallback = -2;

function throwsException(fake, error, message) {
    if (typeof error === "function") {
        fake.exceptionCreator = error;
    } else if (typeof error === "string") {
        fake.exceptionCreator = function () {
            const newException = new Error(
                message || `Sinon-provided ${error}`,
            );
            newException.name = error;
            return newException;
        };
    } else if (!error) {
        fake.exceptionCreator = function () {
            return new Error("Error");
        };
    } else {
        fake.exception = error;
    }
}

const defaultBehaviors = {
    callsFake: function callsFake(fake, fn) {
        fake.fakeFn = fn;
        fake.exception = undefined;
        fake.exceptionCreator = undefined;
        fake.callsThrough = false;
    },

    callsArg: function callsArg(fake, index) {
        if (typeof index !== "number") {
            throw new TypeError("argument index is not number");
        }

        fake.callArgAt = index;
        fake.callbackArguments = [];
        fake.callbackContext = undefined;
        fake.callArgProp = undefined;
        fake.callbackAsync = false;
        fake.callsThrough = false;
    },

    callsArgOn: function callsArgOn(fake, index, context) {
        if (typeof index !== "number") {
            throw new TypeError("argument index is not number");
        }

        fake.callArgAt = index;
        fake.callbackArguments = [];
        fake.callbackContext = context;
        fake.callArgProp = undefined;
        fake.callbackAsync = false;
        fake.callsThrough = false;
    },

    callsArgWith: function callsArgWith(fake, index, ...args) {
        if (typeof index !== "number") {
            throw new TypeError("argument index is not number");
        }

        fake.callArgAt = index;
        fake.callbackArguments = args;
        fake.callbackContext = undefined;
        fake.callArgProp = undefined;
        fake.callbackAsync = false;
        fake.callsThrough = false;
    },

    callsArgOnWith: function callsArgWith(fake, index, context, ...args) {
        if (typeof index !== "number") {
            throw new TypeError("argument index is not number");
        }

        fake.callArgAt = index;
        fake.callbackArguments = args;
        fake.callbackContext = context;
        fake.callArgProp = undefined;
        fake.callbackAsync = false;
        fake.callsThrough = false;
    },

    yields(fake, ...args) {
        fake.callArgAt = useLeftMostCallback;
        fake.callbackArguments = args;
        fake.callbackContext = undefined;
        fake.callArgProp = undefined;
        fake.callbackAsync = false;
        fake.fakeFn = undefined;
        fake.callsThrough = false;
    },

    yieldsRight(fake, ...args) {
        fake.callArgAt = useRightMostCallback;
        fake.callbackArguments = args;
        fake.callbackContext = undefined;
        fake.callArgProp = undefined;
        fake.callbackAsync = false;
        fake.callsThrough = false;
        fake.fakeFn = undefined;
    },

    yieldsOn(fake, context, ...args) {
        fake.callArgAt = useLeftMostCallback;
        fake.callbackArguments = args;
        fake.callbackContext = context;
        fake.callArgProp = undefined;
        fake.callbackAsync = false;
        fake.callsThrough = false;
        fake.fakeFn = undefined;
    },

    yieldsTo(fake, prop, ...args) {
        fake.callArgAt = useLeftMostCallback;
        fake.callbackArguments = args;
        fake.callbackContext = undefined;
        fake.callArgProp = prop;
        fake.callbackAsync = false;
        fake.callsThrough = false;
        fake.fakeFn = undefined;
    },

    yieldsToOn(fake, prop, context, ...args) {
        fake.callArgAt = useLeftMostCallback;
        fake.callbackArguments = args;
        fake.callbackContext = context;
        fake.callArgProp = prop;
        fake.callbackAsync = false;
        fake.fakeFn = undefined;
    },

    throws: throwsException,
    throwsException,

    returns: function returns(fake, value) {
        fake.callsThrough = false;
        fake.callsThroughWithNew = false;
        fake.returnValue = value;
        fake.returnArgAt = undefined;
        fake.returnThis = false;
        fake.throwArgAt = undefined;
        fake.resolve = false;
        fake.resolveArgAt = undefined;
        fake.resolveThis = false;
        fake.reject = false;
        fake.returnValueDefined = true;
        fake.exception = undefined;
        fake.exceptionCreator = undefined;
        fake.fakeFn = undefined;
    },

    returnsArg: function returnsArg(fake, index) {
        if (typeof index !== "number") {
            throw new TypeError("argument index is not number");
        }
        fake.callsThrough = false;
        fake.callsThroughWithNew = false;
        fake.returnValue = undefined;
        fake.returnValueDefined = false;
        fake.returnThis = false;
        fake.throwArgAt = undefined;
        fake.resolve = false;
        fake.resolveArgAt = undefined;
        fake.resolveThis = false;
        fake.reject = false;
        fake.exception = undefined;
        fake.exceptionCreator = undefined;
        fake.fakeFn = undefined;

        fake.returnArgAt = index;
    },

    throwsArg: function throwsArg(fake, index) {
        if (typeof index !== "number") {
            throw new TypeError("argument index is not number");
        }
        fake.callsThrough = false;
        fake.callsThroughWithNew = false;
        fake.returnValue = undefined;
        fake.returnValueDefined = false;
        fake.returnArgAt = undefined;
        fake.returnThis = false;
        fake.resolve = false;
        fake.resolveArgAt = undefined;
        fake.resolveThis = false;
        fake.reject = false;
        fake.exception = undefined;
        fake.exceptionCreator = undefined;
        fake.fakeFn = undefined;

        fake.throwArgAt = index;
    },

    returnsThis: function returnsThis(fake) {
        fake.returnThis = true;
        fake.callsThrough = false;
        fake.callsThroughWithNew = false;
        fake.returnValue = undefined;
        fake.returnValueDefined = false;
        fake.returnArgAt = undefined;
        fake.throwArgAt = undefined;
        fake.resolve = false;
        fake.resolveArgAt = undefined;
        fake.resolveThis = false;
        fake.reject = false;
        fake.exception = undefined;
        fake.exceptionCreator = undefined;
        fake.fakeFn = undefined;
    },

    resolves: function resolves(fake, value) {
        fake.returnValue = value;
        fake.resolve = true;
        fake.resolveArgAt = undefined;
        fake.resolveThis = false;
        fake.reject = false;
        fake.returnValueDefined = true;
        fake.returnArgAt = undefined;
        fake.returnThis = false;
        fake.throwArgAt = undefined;
        fake.exception = undefined;
        fake.exceptionCreator = undefined;
        fake.fakeFn = undefined;
        fake.callsThrough = false;
        fake.callsThroughWithNew = false;
    },

    resolvesArg: function resolvesArg(fake, index) {
        if (typeof index !== "number") {
            throw new TypeError("argument index is not number");
        }
        fake.resolveArgAt = index;
        fake.returnValue = undefined;
        fake.resolve = true;
        fake.resolveThis = false;
        fake.reject = false;
        fake.returnValueDefined = false;
        fake.returnArgAt = undefined;
        fake.returnThis = false;
        fake.throwArgAt = undefined;
        fake.exception = undefined;
        fake.exceptionCreator = undefined;
        fake.fakeFn = undefined;
        fake.callsThrough = false;
        fake.callsThroughWithNew = false;
    },

    rejects: function rejects(fake, error, message) {
        let reason;
        if (typeof error === "string") {
            reason = new Error(message || "");
            reason.name = error;
        } else if (!error) {
            reason = new Error("Error");
        } else {
            reason = error;
        }
        fake.returnValue = reason;
        fake.resolve = false;
        fake.resolveArgAt = undefined;
        fake.resolveThis = false;
        fake.reject = true;
        fake.returnValueDefined = true;
        fake.returnArgAt = undefined;
        fake.returnThis = false;
        fake.throwArgAt = undefined;
        fake.exception = undefined;
        fake.exceptionCreator = undefined;
        fake.fakeFn = undefined;
        fake.callsThrough = false;
        fake.callsThroughWithNew = false;

        return fake;
    },

    resolvesThis: function resolvesThis(fake) {
        fake.returnValue = undefined;
        fake.resolve = false;
        fake.resolveArgAt = undefined;
        fake.resolveThis = true;
        fake.reject = false;
        fake.returnValueDefined = false;
        fake.returnArgAt = undefined;
        fake.returnThis = false;
        fake.throwArgAt = undefined;
        fake.exception = undefined;
        fake.exceptionCreator = undefined;
        fake.fakeFn = undefined;
        fake.callsThrough = false;
        fake.callsThroughWithNew = false;
    },

    callThrough: function callThrough(fake) {
        fake.callsThrough = true;

        fake.callArgAt = undefined;
        fake.callsThroughWithNew = false;
        fake.exception = undefined;
        fake.exceptionCreator = undefined;
        fake.fakeFn = undefined;
        fake.reject = false;
        fake.resolve = false;
        fake.resolveArgAt = undefined;
        fake.resolveThis = false;
        fake.returnArgAt = undefined;
        fake.returnThis = false;
        fake.returnValue = undefined;
        fake.throwArgAt = undefined;

        fake.callArgProp = undefined;
        fake.callbackArguments = [];
        fake.callbackContext = undefined;
        fake.callbackAsync = false;
        fake.returnValueDefined = false;
    },

    callThroughWithNew: function callThroughWithNew(fake) {
        fake.callsThroughWithNew = true;

        fake.callArgAt = undefined;
        fake.exception = undefined;
        fake.exceptionCreator = undefined;
        fake.throwArgAt = undefined;

        fake.callArgProp = undefined;
        fake.callbackArguments = [];
        fake.callbackContext = undefined;
        fake.callbackAsync = false;
    },

    get: function get(fake, getterFunction) {
        const rootStub = fake.stub || fake;
        const descriptor = getPropertyDescriptor(
            rootStub.rootObj,
            rootStub.propName,
        ) || { configurable: true };

        // Wrap the replacement getter in a spy so that reading the property
        // records the access (callCount, calledOnce, ...). The spy is exposed
        // on the stub as `stub.getter`, mirroring the `spy.get` accessor that
        // `sinon.spy(obj, "prop", ["get"])` produces. See #1741.
        const getterSpy = spy(getterFunction);
        rootStub.getter = getterSpy;

        Object.defineProperty(rootStub.rootObj, rootStub.propName, {
            get: getterSpy,
            set: descriptor.set,
            enumerable: descriptor.enumerable,
            configurable: descriptor.configurable,
        });

        return fake;
    },

    set: function set(fake, setterFunction) {
        const rootStub = fake.stub || fake;
        const descriptor = getPropertyDescriptor(
            rootStub.rootObj,
            rootStub.propName,
        ) || { configurable: true };

        // Wrap the replacement setter in a spy so that writing the property
        // records the access (callCount, calledWith, ...). The spy is exposed
        // on the stub as `stub.setter`, mirroring the `spy.set` accessor that
        // `sinon.spy(obj, "prop", ["set"])` produces. See #1741.
        const setterSpy = spy(setterFunction);
        rootStub.setter = setterSpy;

        Object.defineProperty(rootStub.rootObj, rootStub.propName, {
            get: descriptor.get,
            set: setterSpy,
            enumerable: descriptor.enumerable,
            configurable: descriptor.configurable,
        });

        return fake;
    },

    value: function value(fake, newVal) {
        const rootStub = fake.stub || fake;
        const descriptor = getPropertyDescriptor(
            rootStub.rootObj,
            rootStub.propName,
        ) || { configurable: true };

        if (typeof rootStub.wrappedMethod === "function") {
            throw new TypeError(
                `${rootStub.propName} is a function and should not be overridden by .value(). Use .returns() when creating a function that returns a value`,
            );
        }

        Object.defineProperty(rootStub.rootObj, rootStub.propName, {
            value: newVal,
            enumerable:
                descriptor.isOwn && !descriptor.configurable
                    ? descriptor.enumerable
                    : true,
            writable: true,
            configurable:
                rootStub.shadowsPropOnPrototype || descriptor.configurable,
        });

        return fake;
    },
};

const asyncBehaviors = exportAsyncBehaviors(defaultBehaviors);

export default extend({}, defaultBehaviors, asyncBehaviors);
