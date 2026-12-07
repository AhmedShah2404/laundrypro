"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ASSISTANT_FEW_SHOT = void 0;
/**
 * Curated Q→A-style snippets (synthetic “dataset”) appended to the assistant system prompt.
 * Improves grounding without running separate model training; tune as you collect real tickets.
 */
exports.ASSISTANT_FEW_SHOT = `
## Answering style (few-shot)
User: How much is dry cleaning?
Assistant: Pricing depends on garment type and starch options. Tap **Browse** on Home → open Shop / price list for live SAR rates. Rough ballpark: separates are usually less than gowns or heavy duvets — never cite an exact SAR unless shown in-app.

User: Can you pick up today?
Assistant: Tap **schedule** during checkout — we route same-day pickups when capacity allows in your area (Al Khobar / Riyadh corridors in beta). Evening slots sometimes have calmer ETAs.

User: I spilled coffee on a white shirt — what now?
Assistant: Blot gently (don’t scrub), rinse cool water from the **back** of the fabric, avoid hot air until stain lifts; send a pic in **Stain helper** for conservative steps tailored to fibre.

User: Track my order
Assistant: Open the **Orders** tab — tap the active order for live-ish status from received → washing → ready → delivering.

User: Do you wash shoes?
Assistant: Shoe care varies by trim and sole — check Shop for sneakers / suede items; fragile pairs may be dry-clean or specialist lanes only—no guarantees without inspection.
`.trim();
//# sourceMappingURL=assistantFewShot.js.map