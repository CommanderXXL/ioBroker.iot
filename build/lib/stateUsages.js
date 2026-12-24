"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readStateUsagesRequest = readStateUsagesRequest;
exports.alexaDevices = alexaDevices;
exports.googleDevices = googleDevices;
exports.alisaDevices = alisaDevices;
exports.text2commandInstance = text2commandInstance;
exports.serviceDevices = serviceDevices;
exports.collectStateUsages = collectStateUsages;
const ACCESS = ['read', 'write', 'trigger'];
/**
 * Takes the IDs and the language from the message of admin and drops everything else
 *
 * @param message the message `getStateUsages`
 */
function readStateUsagesRequest(message) {
    const request = {};
    if (!message || typeof message !== 'object') {
        return request;
    }
    const { ids, lang } = message;
    if (Array.isArray(ids)) {
        request.ids = ids.filter((id) => typeof id === 'string' && !!id);
    }
    if (typeof lang === 'string' && lang) {
        request.lang = lang;
    }
    return request;
}
/**
 * The name of a device with its room, unless the name already says it
 *
 * @param name the name of the device
 * @param room the room, if known
 */
function withRoom(name, room) {
    if (!name || !room) {
        return name || room || '';
    }
    return name.toLowerCase().includes(room.toLowerCase()) ? name : `${name} (${room})`;
}
/**
 * The devices of Alexa (Smart Home skill V3): every control reads the getters of its properties, writes the setters
 * of the properties Alexa can control and follows the getters of its supported capabilities.
 *
 * @param devices the devices of the device manager
 * @param reportsChanges the changes of the followed states are reported to Alexa (ChangeReport)
 */
function alexaDevices(devices, reportsChanges) {
    return devices.map(device => {
        const states = [];
        for (const control of device.controls) {
            const { read, write, subscribed, named } = control.stateIds;
            const add = (id, access) => {
                states.push({ id, access: [access], runtime: !named.includes(id), objectId: control.objectId });
            };
            read.forEach(id => add(id, 'read'));
            write.forEach(id => add(id, 'write'));
            if (reportsChanges) {
                subscribed.forEach(id => add(id, 'trigger'));
            }
        }
        return { name: device.friendlyName, states };
    });
}
/**
 * The devices of Google Home: like `sync()`, only the devices that are sent to Google. The `get_` states are read and
 * followed, the `set_` states are written.
 *
 * @param devices the smart devices of Google Home
 * @param reportsStates the changes of the followed states are reported to Google (ReportState)
 */
function googleDevices(devices, reportsStates) {
    const result = [];
    for (const device of devices) {
        if (device.merged || !device.name?.name || !device.type || !device.traits?.length) {
            continue;
        }
        const states = [];
        for (const [key, id] of Object.entries(device.customData || {})) {
            let access;
            if (!id) {
                continue;
            }
            else if (key.startsWith('get_')) {
                access = reportsStates ? ['read', 'trigger'] : ['read'];
            }
            else if (key.startsWith('set_')) {
                access = ['write'];
            }
            else {
                continue;
            }
            states.push({ id, access, runtime: device.smartEnum === 'X' && id !== device.id, objectId: device.id });
        }
        result.push({ name: withRoom(device.name.name, device.roomHint), states });
    }
    return result;
}
/**
 * The devices of Alice (Yandex): the getters are read, the setters written; the getters of the attributes are also
 * followed.
 *
 * @param entities the smart devices of Alice
 * @param reportsStates the changes of the followed states are reported to Yandex
 */
function alisaDevices(entities, reportsStates) {
    return entities.map(entity => {
        const objectId = entity.context.id;
        const states = [];
        const add = (id, access) => {
            if (id) {
                states.push({ id, access, runtime: id !== objectId, objectId });
            }
        };
        add(entity.STATE.getId, ['read']);
        add(entity.STATE.setId, ['write']);
        add(entity.STATE.openId, ['write']);
        for (const attribute of entity.ATTRIBUTES || []) {
            add(attribute?.getId, reportsStates ? ['read', 'trigger'] : ['read']);
            add(attribute?.setId, ['write']);
        }
        return { name: withRoom(entity.context.name, entity.context.room), states };
    });
}
/**
 * The configured text2command instance, or an empty string if text2command is not set or disabled.
 *
 * @param text2command the instance number of text2command from the settings, empty or `_` if disabled
 */
function text2commandInstance(text2command) {
    const instance = text2command === undefined || text2command === null ? '' : `${text2command}`.trim();
    return instance === '_' ? '' : instance;
}
/**
 * The services of the cloud that write states: `text2command` writes the received text into the configured
 * text2command instance. The setting is "0" by default, also where text2command is not installed: the state of an
 * instance that does not exist is not reported as used.
 *
 * @param text2command the instance number of text2command from the settings, empty or `_` if disabled
 * @param installed whether this instance of text2command exists
 */
function serviceDevices(text2command, installed) {
    const instance = text2commandInstance(text2command);
    if (!installed || !instance) {
        return [];
    }
    return [{ name: 'text2command', states: [{ id: `text2command.${instance}.text`, access: ['write'] }] }];
}
/**
 * Collects the usages: one per place (assistant and device) and ID, with all its accesses.
 *
 * @param groups the assistants and services with their devices
 * @param ids only the usages of these IDs; all if not set or empty
 * @param link the settings of the instance
 */
function collectStateUsages(groups, ids, link) {
    const wanted = ids?.length ? new Set(ids) : null;
    const places = new Map();
    for (const group of groups) {
        for (const device of group.devices) {
            const where = [group.name, device.name];
            const key = JSON.stringify(where);
            let place = places.get(key);
            for (const state of device.states) {
                if (!state.id || (wanted && !wanted.has(state.id))) {
                    continue;
                }
                if (!place) {
                    place = { where, ids: new Map() };
                    places.set(key, place);
                }
                const entry = place.ids.get(state.id);
                if (entry) {
                    state.access.forEach(one => entry.access.add(one));
                    entry.runtime &&= !!state.runtime;
                    entry.objectId ||= state.objectId;
                }
                else {
                    place.ids.set(state.id, {
                        access: new Set(state.access),
                        runtime: !!state.runtime,
                        objectId: state.objectId,
                    });
                }
            }
        }
    }
    const result = [];
    for (const place of places.values()) {
        for (const [id, entry] of place.ids) {
            const usage = {
                id,
                access: ACCESS.filter(one => entry.access.has(one)),
                where: place.where,
                link,
            };
            if (entry.objectId) {
                usage.objectId = entry.objectId;
            }
            if (entry.runtime) {
                usage.runtime = true;
            }
            result.push(usage);
        }
    }
    return result;
}
//# sourceMappingURL=stateUsages.js.map