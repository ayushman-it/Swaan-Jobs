# Swaan Jobs · Navigation and controls audit

## Findings and fixes

The public homepage served release 2a9c54eb at the time of review. That release treated detail and listing pages differently from the floating feeds. The older tab wrapper added eight pixels below the menu on top of the full device inset. The replacement applies the inset once to the menu and removes the bottom edge from the tabbed screen container. No parent selector support is needed. Pages without tabs keep their own protection.

| Area | Change or finding | Device checks still needed |
| --- | --- | --- |
| Job details and candidate details | Sticky actions remain in normal layout above the menu. The tab wrapper cannot shrink. | Test Apply, View applications, Save, Share and CV on iPhone. |
| My job posts, profile management and categories | Removed unnecessary 100 px end padding from shared non-overlay lists. | Scroll to the last row with and without the keyboard. |
| Home, Explore, Inbox and Job Map | Retained overlay layout. All tabs now use the same inset rules. | Check last card and map attribution with large Android navigation bars. |
| Private chat | No bottom tabs. Composer retains a separate safe area. | Test keyboard opening and dismissal. |
| Availability and profile settings | Four controls share 170 ms thumb movement and colour fade. Reduced motion skips transitions. State follows saved data. | Test rapid changes, slow network, VoiceOver and TalkBack. |
| Subscription and inbox | Active benefits exclude demo controls. Existing message threads and mutual contacts have different actions. | Test press and hold and modal dismissal on touch devices. |

## Evidence and limits

The inventory contains 218 base definitions plus 53 aliases and 524 configured actions. The local suite rendered all 271 entries at widths of 320, 390 and 1280 pixels with mocked platform services. These checks validate markup and configured links. They do not measure browser geometry, prove that all account states exist, or exercise every action in production.

29 automated tests passed, including tab inset arithmetic, switch semantics, navigation links, candidate permissions, message folders, application history, billing and PWA checks. The Expo typecheck, PHP syntax checks for seven files and separate billing checks passed. Expo lint was skipped per project owner request. No new software was installed.

Outstanding launch checks include device-specific uploads, authenticated production testing with two accounts, payment settlement and renewals, Google sign-in, email delivery and Firebase push. See SWAAN-PROFILES.md and SWAAN-PREMIUM.md for details. No live membership or customer records were modified during this review.
