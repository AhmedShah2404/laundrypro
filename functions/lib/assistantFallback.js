"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assistantRulesFallback = assistantRulesFallback;
exports.heuristicRecommendations = heuristicRecommendations;
/** Deterministic fallback when Gemini is unavailable — keeps signed-in demos usable. */
function assistantRulesFallback(message) {
    const raw = message.trim();
    const q = raw.toLowerCase();
    const intents = [];
    const tag = (...ids) => {
        for (const id of ids) {
            if (!intents.includes(id))
                intents.push(id);
        }
    };
    if (q.includes('price') || q.includes('cost') || q.includes('how much')) {
        tag('pricing');
        return {
            reply: 'Open **Shop / Price list** for live SAR pricing — it reflects what ops publish. Add items to Cart to see totals with delivery.',
            intents,
        };
    }
    if (q.includes('track') || q.includes('status') || q.includes('where is my')) {
        tag('orders', 'tracking');
        return {
            reply: 'Open the **Orders** tab for live stages. Tap an active order for tracking and ETA when a driver is assigned.',
            intents,
        };
    }
    if (q.includes('pickup') || q.includes('delivery') || q.includes('schedule') || q.includes('slot')) {
        tag('scheduling', 'delivery');
        return {
            reply: 'Pickup windows depend on your area and fleet load — use **Schedule** after setting your delivery address so we can propose realistic slots.',
            intents,
        };
    }
    if (q.includes('stain') || q.includes('spot') || q.includes('coffee') || q.includes('wine') || q.includes('ink')) {
        tag('fabric_care');
        return {
            reply: 'Try **Stain assistant** under Profile pilot tools (when enabled): attach a photo, pick a stain class, and we’ll propose conservative first steps before shop QC.',
            intents,
        };
    }
    if (q.includes('refer') || q.includes('coupon') || q.includes('offer') || q.includes('promo')) {
        tag('growth');
        return {
            reply: 'Check **Offers** on Home and referral tools under **Gift** — promos merge at checkout when valid.',
            intents,
        };
    }
    if (q.includes('support') || q.includes('help') || q.includes('whatsapp')) {
        tag('support');
        return {
            reply: 'For urgent cases use **WhatsApp** from Home if your build exposes it — otherwise Profile → Help. I can guide in-app flows (orders, billing, pickups).',
            intents,
        };
    }
    tag('general');
    return {
        reply: 'I handle laundry pickup FAQs: pricing browse, Orders & tracking, scheduling, bundles, and care questions. Ask in one sentence and mention if it’s stain-related, billing, or delivery.',
        intents,
    };
}
/** Lightweight non-LLM reco when Gemini is disabled — deterministic from frequency. */
function heuristicRecommendations(lines) {
    if (lines.length === 0) {
        return [
            { label: 'Wash & fold basics', rationale: 'Start with essentials while we learn your repeats.' },
            { label: 'Dry clean shirts', rationale: 'Low-friction weekday refresh bundle.' },
            { label: 'Bedding bundle', rationale: 'High-impact deep clean cadence monthly.' },
        ];
    }
    const top = [...lines].sort((a, b) => b.count - a.count).slice(0, 4);
    const crossSell = (title) => {
        const t = title.toLowerCase();
        if (/thobe|thobes/.test(t))
            return 'Often paired with starch finish + express slot.';
        if (/abaya|abayas/.test(t))
            return 'Pair with hypoallergenic fine-care lane.';
        if (/shirt|shirts/.test(t))
            return 'Add dress shirts on same pickup to amortize fees.';
        if (/bed|duvet|sheet/.test(t))
            return 'Weekly bedding refresh increases pickup efficiency.';
        if (/shoe|sneaker/.test(t))
            return 'Bundle sneakers with leather touch-up services.';
        return 'Bundle with staples on the next pickup.';
    };
    return top.map((row) => ({
        label: row.title.slice(0, 80),
        rationale: `${row.count}× historically · ${crossSell(row.title)}`,
    }));
}
//# sourceMappingURL=assistantFallback.js.map