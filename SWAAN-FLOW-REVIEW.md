# Swaan Jobs flow review

The screen map preserves the original Figma inventory. The current project has 271 screen identifiers, including desktop aliases, demo outcomes and validation states. Automated checks render the inventory at 390 and 1280 px with mocked native modules and validate configured link destinations. This does not establish 271 independent production features or visual parity.

| Start | Next actions | Scope |
| --- | --- | --- |
| Welcome | Sign up or sign in → Home | Hosted PHP session. Password length appears on invalid submission. |
| Home | Find jobs → Search or category → job → Save or Apply | Apply requires a job profile. Saved jobs and applications lead back to browsing. |
| Home | Post a job → company setup if missing → job editor → My jobs | Company logo and job locations belong to the posting flow. |
| Radar | Filter → add or remove custom titles → choose distance → apply → tap a pin | Added titles are saved on Apply. Zero means all distances within the city. |
| Profile | Everyone, Followers or Following → search → member → follow, unfollow or message | Only public listings on member pages. Empty lists offer discovery. |
| Notifications | Follow → member, message → chat, application → recruiting or job | Empty state links to jobs. Mark all read retains history. |
| Inbox | Thread or Find people → Message | Premium access is checked on the server. No live payment checkout verified. |
| Profile | Job profiles, résumés, courses, products, jobs, skills and company | File handling tested against local PHP. Native upload parity remains unverified. |
| Welcome or Share | Install instructions or browser install prompt | Offline fallback only. Private data stays outside the service worker cache. |

Unsupported member routes lead to an unavailable page with a Menu action. Some legacy links open their parent list. Demo checkout, booking, admin and status pages are not evidence of live integrations. The tests cover routes and selected workflows, not a manual walkthrough of every role. Figma fidelity, device installation, push notifications and social app previews still require separate checks.
