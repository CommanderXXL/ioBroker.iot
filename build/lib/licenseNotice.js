"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EXPIRING_DAYS = void 0;
exports.licenseNotice = licenseNotice;
/** How many days before its end the license is reported as about to expire */
exports.EXPIRING_DAYS = 7;
const DAY = 24 * 3_600_000;
/**
 * What to tell the user about the end of the license that iobroker.pro reported.
 *
 * `expiring`: it ends within {@link EXPIRING_DAYS} days, `days` until then (1 on its last day).
 * `expired`: it has ended, `days` ago (0 on the day it ended).
 *
 * The end was once compared only against "less than seven days ahead", so an end years ago counted as
 * "about to expire" too, and every start of the adapter said so again.
 *
 * @param validTill the end of the license
 * @param now the current time, in ms
 */
function licenseNotice(validTill, now = Date.now()) {
    const diff = validTill.getTime() - now;
    if (isNaN(diff)) {
        return null;
    }
    if (diff <= 0) {
        return { kind: 'expired', days: Math.floor((now - validTill.getTime()) / DAY) };
    }
    const days = Math.ceil(diff / DAY);
    return days <= exports.EXPIRING_DAYS ? { kind: 'expiring', days } : null;
}
//# sourceMappingURL=licenseNotice.js.map