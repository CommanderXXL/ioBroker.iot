"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createIotDevice = createIotDevice;
exports.guardErrors = guardErrors;
exports.detachIotDevice = detachIotDevice;
const node_fs_1 = __importDefault(require("node:fs"));
const aws_iot_device_sdk_1 = require("aws-iot-device-sdk");
/**
 * Creates the AWS IoT device.
 *
 * aws-iot-device-sdk (common/lib/tls-reader.js) always calls `fs.existsSync(options.keyPath)`, `certPath` and
 * `caPath`, even if the certificates are given as Buffers. Node.js 24 warns about `fs.existsSync(undefined)`
 * (DEP0187). The certificates of this adapter are stored in states, not in files, so during the synchronous
 * constructor `existsSync` answers `undefined`/`null` itself with `false` - exactly what Node.js returns today.
 *
 * @param options options of the device
 */
function createIotDevice(options) {
    const writableFs = node_fs_1.default;
    const originalExistsSync = writableFs.existsSync;
    writableFs.existsSync = path => (path === undefined || path === null ? false : originalExistsSync(path));
    let device;
    try {
        device = new aws_iot_device_sdk_1.device(options);
    }
    finally {
        writableFs.existsSync = originalExistsSync;
    }
    guardErrors(device);
    return device;
}
const ignoreError = () => undefined;
/**
 * Network errors (e.g. "getaddrinfo EAI_AGAIN") are emitted asynchronously as "error" events. An EventEmitter
 * without an "error" listener throws them as an uncaught exception and terminates the adapter. So the client of the
 * SDK and - if reachable - its internal MQTT client and socket always get a passive listener.
 *
 * @param device the SDK client
 */
function guardErrors(device) {
    const internal = device.device;
    for (const emitter of [device, internal, internal?.stream]) {
        if (emitter && typeof emitter.on === 'function') {
            emitter.on('error', ignoreError);
        }
    }
}
/**
 * Remove the adapter's listeners after closing the cloud connection.
 *
 * @param device the discarded SDK client
 */
function detachIotDevice(device) {
    // The SDK can still forward transport errors after end() has completed, so the passive listener is set
    // before the adapter's listeners are removed: there is no moment without an "error" listener.
    if (!device.listeners('error').includes(ignoreError)) {
        device.on('error', ignoreError);
    }
    for (const event of device.eventNames()) {
        if (event !== 'error') {
            device.removeAllListeners(event);
        }
    }
    for (const listener of device.listeners('error')) {
        if (listener !== ignoreError) {
            device.removeListener('error', listener);
        }
    }
}
//# sourceMappingURL=createIotDevice.js.map