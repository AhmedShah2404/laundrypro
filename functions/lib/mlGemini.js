"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.readGeminiApiKey = readGeminiApiKey;
exports.geminiGenerate = geminiGenerate;
exports.geminiGenerateAssistantJson = geminiGenerateAssistantJson;
exports.geminiStainIdentifyJson = geminiStainIdentifyJson;
exports.stainStructuredFallback = stainStructuredFallback;
exports.geminiRecommendationsJson = geminiRecommendationsJson;
exports.stainFallbackTip = stainFallbackTip;
const functions = __importStar(require("firebase-functions"));
const DEFAULT_MODEL = 'gemini-1.5-flash';
function readGeminiApiKey() {
    const fromEnv = process.env.GEMINI_API_KEY?.trim();
    if (fromEnv)
        return fromEnv;
    try {
        const cfg = functions.config();
        const k = cfg.gemini?.api_key?.trim();
        return k || undefined;
    }
    catch {
        return undefined;
    }
}
function extractText(payload) {
    const data = payload;
    if (data.promptFeedback?.blockReason) {
        throw new Error(`blocked:${data.promptFeedback.blockReason}`);
    }
    const parts = data.candidates?.[0]?.content?.parts;
    const txt = (parts ?? []).map((p) => (typeof p?.text === 'string' ? p.text : '')).join('').trim();
    return txt;
}
/** Cap uploaded vision payload (~1.25MB decoded) to reduce latency and Gemini limits. */
const MAX_INLINE_B64 = 1700000;
async function geminiGenerate(params) {
    const apiKey = readGeminiApiKey();
    if (!apiKey) {
        throw new functions.https.HttpsError('failed-precondition', 'Gemini is not configured (GEMINI_API_KEY).');
    }
    const model = params.model ?? DEFAULT_MODEL;
    const parts = [];
    if (params.image) {
        const safeMime = /^image\/(jpeg|jpg|png|webp)$/i.test(params.image.mimeType) ? params.image.mimeType : 'image/jpeg';
        let b64 = params.image.base64.replace(/\s/g, '');
        if (b64.length > MAX_INLINE_B64) {
            b64 = b64.slice(0, MAX_INLINE_B64);
        }
        parts.push({ inline_data: { mime_type: safeMime, data: b64 } });
    }
    parts.push({ text: params.userText });
    const body = {
        contents: [{ role: 'user', parts }],
        generationConfig: {
            temperature: 0.35,
            maxOutputTokens: params.maxOutputTokens ?? 512,
        },
    };
    if (params.systemPrompt?.trim()) {
        body.system_instruction = { parts: [{ text: params.systemPrompt.trim() }] };
    }
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 55000);
    let resp;
    try {
        resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: controller.signal,
        });
    }
    finally {
        clearTimeout(t);
    }
    const json = (await resp.json());
    if (!resp.ok) {
        const msg = typeof json?.error === 'object' && json.error && typeof json.error.message === 'string'
            ? json.error.message
            : resp.statusText;
        throw new functions.https.HttpsError('internal', `Gemini error: ${msg}`);
    }
    const text = extractText(json);
    if (!text) {
        throw new functions.https.HttpsError('internal', 'Gemini returned an empty reply.');
    }
    return text;
}
/** Gemini 1.5+ JSON mode for structured extraction (intent tags + constrained fields). */
async function geminiGenerateAssistantJson(systemPrompt, userMessage) {
    const apiKey = readGeminiApiKey();
    if (!apiKey) {
        throw new functions.https.HttpsError('failed-precondition', 'Gemini is not configured (GEMINI_API_KEY).');
    }
    const model = DEFAULT_MODEL;
    const body = {
        system_instruction: { parts: [{ text: systemPrompt.trim() }] },
        contents: [{ role: 'user', parts: [{ text: userMessage }] }],
        generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 512,
            responseMimeType: 'application/json',
            responseSchema: {
                type: 'OBJECT',
                properties: {
                    reply: {
                        type: 'STRING',
                        description: 'Concise Markdown-OK answer for the customer.',
                    },
                    intents: {
                        type: 'ARRAY',
                        items: { type: 'STRING', description: 'Short intent ids e.g. pricing, orders, delivery' },
                    },
                    assistantAction: {
                        type: 'STRING',
                        description: 'When user clearly wants reorder or tracking, use "reorder" or "track". Otherwise omit or empty.',
                    },
                    assistantOrderId: {
                        type: 'STRING',
                        description: 'Target order id for assistantAction.',
                    },
                },
                required: ['reply'],
            },
        },
    };
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 55000);
    try {
        const resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: controller.signal,
        });
        const json = (await resp.json());
        if (!resp.ok) {
            const msg = typeof json?.error === 'object' && json.error && typeof json.error.message === 'string'
                ? json.error.message
                : resp.statusText;
            throw new Error(msg);
        }
        const txt = extractText(json);
        const parsed = JSON.parse(txt);
        const reply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';
        if (!reply)
            throw new Error('empty_reply');
        const intentsRaw = Array.isArray(parsed.intents) ? parsed.intents : [];
        const intents = intentsRaw.filter((x) => typeof x === 'string').slice(0, 8);
        const assistantActionRaw = parsed.assistantAction;
        const assistantOrderIdRaw = parsed.assistantOrderId;
        const assistantAction = typeof assistantActionRaw === 'string' && assistantActionRaw.trim().length > 0
            ? assistantActionRaw.trim().toLowerCase().slice(0, 24)
            : undefined;
        const assistantOrderId = typeof assistantOrderIdRaw === 'string' && assistantOrderIdRaw.trim().length > 0
            ? assistantOrderIdRaw.trim().slice(0, 80)
            : undefined;
        return { reply, intents, assistantAction, assistantOrderId };
    }
    finally {
        clearTimeout(t);
    }
}
async function geminiStainIdentifyJson(image) {
    const apiKey = readGeminiApiKey();
    if (!apiKey) {
        throw new functions.https.HttpsError('failed-precondition', 'Gemini is not configured (GEMINI_API_KEY).');
    }
    const model = DEFAULT_MODEL;
    const safeMime = /^image\/(jpeg|jpg|png|webp)$/i.test(image.mimeType) ? image.mimeType : 'image/jpeg';
    let b64 = image.base64.replace(/\s/g, '');
    if (b64.length > MAX_INLINE_B64) {
        b64 = b64.slice(0, MAX_INLINE_B64);
    }
    const userPrompt = 'Identify this fabric stain. Return ONLY JSON matching the schema fields. Be conservative; estimate confidence realistically. recommendedService examples: Dry clean, Standard wash & press, Spot treatment, Delicate launder. driverTip is one concise note for pickup/delivery staff.';
    const body = {
        contents: [
            {
                role: 'user',
                parts: [
                    { inline_data: { mime_type: safeMime, data: b64 } },
                    { text: userPrompt },
                ],
            },
        ],
        generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 256,
            responseMimeType: 'application/json',
            responseSchema: {
                type: 'OBJECT',
                properties: {
                    stainType: { type: 'STRING' },
                    confidence: { type: 'NUMBER', description: '0 to 1' },
                    recommendedService: { type: 'STRING' },
                    driverTip: { type: 'STRING' },
                },
                required: ['stainType', 'confidence', 'recommendedService', 'driverTip'],
            },
        },
    };
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 55000);
    try {
        const resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: controller.signal,
        });
        const parsedJson = (await resp.json());
        if (!resp.ok) {
            const msg = typeof parsedJson?.error === 'object' &&
                parsedJson.error &&
                typeof parsedJson.error.message === 'string'
                ? parsedJson.error.message
                : resp.statusText;
            throw new Error(msg);
        }
        const txt = extractText(parsedJson);
        const parsed = JSON.parse(txt);
        const stainType = typeof parsed.stainType === 'string' ? parsed.stainType.trim().slice(0, 160) : 'Unknown stain';
        const confRaw = typeof parsed.confidence === 'number' ? parsed.confidence : Number(parsed.confidence);
        const confidence = Number.isFinite(confRaw) ? Math.max(0, Math.min(1, confRaw)) : 0.5;
        const recommendedService = typeof parsed.recommendedService === 'string'
            ? parsed.recommendedService.trim().slice(0, 220)
            : 'Standard wash & press';
        const driverTip = typeof parsed.driverTip === 'string' ? parsed.driverTip.trim().slice(0, 400) : 'Handle gently; blot only.';
        return { stainType, confidence, recommendedService, driverTip };
    }
    finally {
        clearTimeout(t);
    }
}
/** Fallback when vision JSON unavailable — uses label hint only. */
function stainStructuredFallback(stainType, stainLabel) {
    const tip = stainFallbackTip(stainType);
    const name = stainLabel?.trim().slice(0, 120) || stainType;
    return {
        stainType: name,
        confidence: 0.35,
        recommendedService: 'Standard wash & press',
        driverTip: tip.slice(0, 400),
    };
}
async function geminiRecommendationsJson(summary, systemPrompt) {
    const apiKey = readGeminiApiKey();
    if (!apiKey) {
        throw new functions.https.HttpsError('failed-precondition', 'Gemini is not configured (GEMINI_API_KEY).');
    }
    const model = DEFAULT_MODEL;
    const body = {
        system_instruction: { parts: [{ text: systemPrompt.trim() }] },
        contents: [{ role: 'user', parts: [{ text: summary }] }],
        generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 400,
            responseMimeType: 'application/json',
            responseSchema: {
                type: 'OBJECT',
                properties: {
                    items: {
                        type: 'ARRAY',
                        items: {
                            type: 'OBJECT',
                            properties: {
                                label: { type: 'STRING' },
                                rationale: { type: 'STRING' },
                            },
                            required: ['label', 'rationale'],
                        },
                    },
                },
                required: ['items'],
            },
        },
    };
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 55000);
    try {
        const resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: controller.signal,
        });
        const json = (await resp.json());
        if (!resp.ok) {
            const msg = typeof json?.error === 'object' && json.error && typeof json.error.message === 'string'
                ? json.error.message
                : resp.statusText;
            throw new Error(msg);
        }
        const txt = extractText(json);
        const parsed = JSON.parse(txt);
        if (!Array.isArray(parsed.items))
            return [];
        return parsed.items
            .slice(0, 6)
            .map((row) => typeof row === 'object' &&
            row &&
            typeof row.label === 'string' &&
            typeof row.rationale === 'string'
            ? {
                label: String(row.label).trim().slice(0, 120),
                rationale: String(row.rationale).trim().slice(0, 200),
            }
            : null)
            .filter((x) => x != null && x.label.length > 0 && x.rationale.length > 0)
            .slice(0, 4);
    }
    finally {
        clearTimeout(t);
    }
}
function stainFallbackTip(stainType) {
    const id = stainType.trim().toLowerCase();
    const tips = {
        oil: 'Blot with a clean towel (cold), avoid rubbing. Pre-treat with a mild detergent gel, wash cool, air-dry until the spot is cleared.',
        wine: 'Lift excess liquid gently; sprinkle salt only on naturals before a cool rinse; avoid hot water; dry-clean blends with silk.',
        coffee: 'Dab/blot solids; rinse cool from fabric back; enzyme detergent safe for cotton; oxygen bleach safe only after fibre test — never chlorine on colors.',
        grease: 'Blot oily residue with absorbent paper; pre-treat with liquid dish detergent before cool/warm wash that matches the care label.',
        ink: 'Isolate layers; test-patch with rubbing alcohol on a hidden area; rinse cool; escalate to dry-clean if the fiber is viscose/acetate.',
        sweat: 'Short enzyme soak (~15 minutes), launder warm-cool depending on fiber, tumble low only after the mark is visually gone.',
    };
    return tips[id] ?? 'Blot gently, wash with the coolest safe temperature for that fiber, avoid heat-setting until stain lifts, ask staff if unsure.';
}
//# sourceMappingURL=mlGemini.js.map