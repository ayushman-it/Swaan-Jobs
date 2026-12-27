# Swaan premium release checklist

## Account rules

The server grants Plus or Pro from a paid term only. Lifetime accounts receive Pro, including permanent featured placement for the designated profile. Older temporary access maps to Plus. Free users can post vacancies, publish one professional profile, list skills and apply. Expired accounts retain their underlying records. Only the earliest published job profile stays discoverable on Free.

| Monthly allowance | Plus | Pro |
| --- | ---: | ---: |
| Profile | 5 | 15 |
| Vacancy | 5 | 15 |
| Skill | 2 | 10 |
| Unique contacts | 10 | 50 |
| Boost hours | 24 | 48 |

Quotas use the original UTC billing day with short months clamped to the last day. Lifetime and legacy accounts use UTC calendar months. Benefits end at expiry. Repeated contact with a peer costs one credit total per month. The first eligible vacancy introduction is free. Connected recruiter WhatsApp requires Pro and the candidate must have a paid or lifetime unlock.

## Payment integration

- The signed-in quote operation calculates the amount in minor units and returns checkout disabled. No browser request can issue a paid term. Pricing overrides and expiring percentage coupons are server configuration via SWAAN_PRICING_JSON. No live discount is configured. The app currently requests INR.
- Before taking money, persist an order with server-side pricing, member, currency and provider identifiers. Verify signed provider callbacks, retrieve payment status and match the order, amount and currency. Do not trust checkout redirects. Invoke recordSettlement only after verified payment. Use a globally unique provider receipt. Duplicate identical settlements are idempotent. Conflicting or overlapping terms fail.
- Pin the original quote for delayed settlements and coupon expiry. Implement subscription renewal scheduling, connect cancellation to the provider, add refund and dispute handling, reconciliation and invoice records. Current cancellation is a local intent to stop renewal. No gateway charges occur.
- Before selling subscriptions, reconcile existing untimed legacy profile boosts. Existing timed vacancy boosts count in the current monthly allowance. The old profile boost table is retained but no longer grants indefinite visibility.
- Add staff-only promotion and plan management, support routing, regional currency selection and audit logs. Pro search ordering and per-job metrics exist. Advanced bid analytics and a full expert selection workflow remain open.
- Configure Google, Gmail OTP and Firebase separately. Test signed-in upgrade, downgrade, recurring payments, recovery and real notifications on physical devices. Review privacy disclosures for profile view tracking before launch.

## QA

Run php scripts/premium-test.php and node --test scripts/*.test.cjs with PHP SQLite and existing project dependencies. Use isolated accounts. Do not trigger real notifications or change production membership for QA.
