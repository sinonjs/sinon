const { defineProperty } = Object;

export default function defineAccessor(
    object,
    property,
    descriptor,
    replacement,
) {
    defineProperty(object, property, {
        configurable: descriptor.configurable,
        enumerable: descriptor.enumerable,
        get: descriptor.get,
        set: descriptor.set,
        ...replacement,
    });
}
