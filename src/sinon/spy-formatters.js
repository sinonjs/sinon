import commons from "@sinonjs/commons";
import Colorizer from "./colorizer.js";
import samsam from "@sinonjs/samsam";
import timesInWords from "./util/core/times-in-words.js";
import { inspect } from "util";
import * as jsDiff from "diff";

const { prototypes } = commons;
const { createMatcher: match } = samsam;
const { forEach, join, map, push, slice } = prototypes.array;
const colorizer = new Colorizer();

/**
 *
 * @param matcher
 * @param calledArg
 * @param calledArgMessage
 *
 * @returns {string} the colored text
 */
function colorSinonMatchText(matcher, calledArg, calledArgMessage) {
    let calledArgumentMessage = calledArgMessage;
    let matcherMessage = matcher.message;
    if (!matcher.test(calledArg)) {
        matcherMessage = colorizer.red(matcher.message);
        if (calledArgumentMessage) {
            calledArgumentMessage = colorizer.green(calledArgumentMessage);
        }
    }
    return `${calledArgumentMessage} ${matcherMessage}`;
}

/**
 * @param diff
 *
 * @returns {string} the colored diff
 */
function colorDiffText(diff) {
    const objects = map(diff, (part) => {
        let text = part.value;
        if (part.added) {
            text = colorizer.green(text);
        } else if (part.removed) {
            text = colorizer.red(text);
        }
        if (diff.length === 2) {
            text += " "; // format simple diffs
        }
        return text;
    });
    return join(objects, "");
}

/**
 *
 * @param value
 * @returns {string} a quoted string
 */
function quoteStringValue(value) {
    if (typeof value === "string") {
        return JSON.stringify(value);
    }
    return value;
}

/**
 * The assertions accept a single spy call as well as a spy
 *
 * @param {object} spyOrSpyCall
 * @returns {object[]} the calls to describe
 */
function getCalls(spyOrSpyCall) {
    return typeof spyOrSpyCall.getCalls === "function"
        ? spyOrSpyCall.getCalls()
        : [spyOrSpyCall];
}

export default {
    c(spyInstance) {
        return timesInWords(spyInstance.callCount);
    },

    n(spyInstance) {
        return spyInstance.toString();
    },

    D(spyInstance, args) {
        const calls = getCalls(spyInstance);
        let message = "";

        forEach(calls, (call, i) => {
            // describe multiple calls
            if (calls.length > 1) {
                message += `\nCall ${i + 1}:`;
            }
            const calledArgs = call.args;
            const expectedArgs = slice(args);

            for (
                let j = 0;
                j < calledArgs.length || j < expectedArgs.length;
                ++j
            ) {
                let calledArg = calledArgs[j];
                let expectedArg = expectedArgs[j];
                if (calledArg) {
                    calledArg = quoteStringValue(calledArg);
                }

                if (expectedArg) {
                    expectedArg = quoteStringValue(expectedArg);
                }

                message += "\n";

                const calledArgMessage =
                    j < calledArgs.length ? inspect(calledArg) : "";
                if (match.isMatcher(expectedArg)) {
                    message += colorSinonMatchText(
                        expectedArg,
                        calledArg,
                        calledArgMessage,
                    );
                } else {
                    const expectedArgMessage =
                        j < expectedArgs.length ? inspect(expectedArg) : "";
                    const diff = jsDiff.diffJson(
                        calledArgMessage,
                        expectedArgMessage,
                    );
                    message += colorDiffText(diff);
                }
            }
        });

        return message;
    },

    C(spyInstance) {
        const calls = [];

        for (let i = 0, l = spyInstance.callCount; i < l; ++i) {
            let stringifiedCall = `    ${spyInstance.getCall(i).toString()}`;
            if (/\n/.test(calls[i - 1])) {
                stringifiedCall = `\n${stringifiedCall}`;
            }
            push(calls, stringifiedCall);
        }

        return calls.length > 0 ? `\n${join(calls, "\n")}` : "";
    },

    t(spyInstance) {
        return join(
            map(getCalls(spyInstance), (call) => inspect(call.thisValue)),
            ", ",
        );
    },

    "*"(spyInstance, args) {
        return join(
            map(args, (arg) => inspect(arg)),
            ", ",
        );
    },
};
