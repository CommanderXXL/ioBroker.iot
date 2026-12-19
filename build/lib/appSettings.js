"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.APP_SETTINGS = void 0;
exports.confirmAppSetting = confirmAppSetting;
exports.confirmAppSettings = confirmAppSettings;
/**
 * The settings of the messages to the app, which the adapter reads when it sends one: a value written to them is
 * taken over at once, so the adapter confirms it with `ack`. Before, they stayed unconfirmed forever, and the system
 * health of admin reported the channel `app` as a device that does not answer its commands.
 */
exports.APP_SETTINGS = ['app.title', 'app.expire', 'app.priority'];
/**
 * Confirms a new value of a setting of the messages to the app
 *
 * @param adapter the adapter
 * @param id the full ID of the state
 * @param state its new state
 * @returns whether it was such a setting that was not confirmed yet
 */
async function confirmAppSetting(adapter, id, state) {
    if (!state || state.ack || !exports.APP_SETTINGS.some(setting => id === `${adapter.namespace}.${setting}`)) {
        return false;
    }
    await adapter.setStateAsync(id, state.val, true);
    return true;
}
/**
 * Confirms the settings of the messages to the app that were written while the adapter did not run, and subscribes
 * them to confirm every new value (in `stateChange` with {@link confirmAppSetting})
 *
 * @param adapter the adapter
 */
async function confirmAppSettings(adapter) {
    for (const setting of exports.APP_SETTINGS) {
        // first subscribe: a value written in between is not missed
        await adapter.subscribeStatesAsync(setting);
        const id = `${adapter.namespace}.${setting}`;
        await confirmAppSetting(adapter, id, await adapter.getStateAsync(id));
    }
}
//# sourceMappingURL=appSettings.js.map