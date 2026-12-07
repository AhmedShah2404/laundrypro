"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendExpoPush = sendExpoPush;
exports.sendExpoPushBatched = sendExpoPushBatched;
/** Expo accepts at most 100 messages per request. */
async function sendExpoPush(messages) {
    if (messages.length === 0)
        return;
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'Accept-encoding': 'gzip, deflate',
        },
        body: JSON.stringify(messages),
    });
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Expo push failed: HTTP ${res.status} ${text}`);
    }
}
async function sendExpoPushBatched(messages) {
    const max = 100;
    for (let i = 0; i < messages.length; i += max) {
        await sendExpoPush(messages.slice(i, i + max));
    }
}
//# sourceMappingURL=expoPush.js.map