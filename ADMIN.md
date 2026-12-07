# Staff admin (separate from the shopper app)

## Who uses this

Only **staff** who know the PIN. Customers use the **Home / Orders / Profile** tabs — they **do not** see a link to admin.

## How to open

1. In development, open the route **`/admin`** (e.g. type `admin` in the Expo Router address bar on web, or navigate programmatically).
2. Production: use your app scheme, e.g. **`loomilaundry://admin`**, or a bookmarked deep link — **do not** share this in marketing.

## Set the PIN

In `app.json` → `expo.extra.adminPin`. Change before release. Rebuild after changing.

## What you’ll see

- **Dark “Staff console”** UI (not the same look as the customer app).
- After sign-out, you return to the **customer** home tabs.

> Client-side PIN is suitable for operational control, not for regulated data. For strong security, add server-side auth later.
