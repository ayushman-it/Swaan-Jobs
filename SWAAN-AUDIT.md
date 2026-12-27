# Swaan Jobs | Product and flow audit

**Release reviewed** — Hostinger web build r3, before the motion work. The core job loop works in local PHP tests. Full marketplace launch is blocked by inconsistent application records, missing account recovery and unsupported commercial journeys.

[Every route and its member destination](./SWAAN-ROUTES.csv) · [All configured action pairs](./SWAAN-LINKS.csv) · [Prototype](https://www.figma.com/proto/hUwqyDRaZV6MEFfX4FSi0V?node-id=85-396)

## Coverage

| Hosted render result | IDs | Interpretation |
|---|---:|---|
| Screen | 49 | 37 non-desktop IDs and 12 desktop aliases. Includes category variants, shared forms and tabs. |
| Shared destination | 22 | A list, parent or common detail page opens. It can omit the intended step. |
| Entry | 6 | Splash, welcome, login and registration plus two desktop aliases. Authenticated users return home. |
| List instead of error | 2 | Vacancy and create-skill error IDs resolve to lists. In-form validation exists separately. |
| Page unavailable | 192 | 157 non-desktop IDs and 35 desktop aliases. Some actions are implemented inline elsewhere. |
| Total | 271 | 268 reconstructed inventory labels and 3 later additions. 53 IDs are desktop aliases. |

The 667 configured actions point to existing IDs, covering 649 distinct directed pairs. 88 actions from non-fallback IDs point to member fallback IDs. This is a specification mismatch count, not 88 visible broken buttons. For example, the specification sends Follow to candidate-following while the real button saves a relationship in place.

## Fix before expanding access

1. **Reconcile job and application deletion.** Reproduced with isolated PHP accounts. Apply, mark hired, remove the job, remove the applicant profile, restore the job. The candidate still sees Applied while the employer receives zero applicants. Preserve a snapshot or require explicit closure before removal. Both sides must retain the same application ID and terminal status. See hosting/api/work.php remove, restore and applications queries.
2. **Finish vacancy lifecycle.** Hired changes an applicant status. Other users can still see the opening. Implement explicit open, paused, filled and closed states and reject applications to closed listings. Keep history after withdrawal. A removed listing disappears from My applications. Undo expires in 5.5 seconds with no persistent trash screen. Removed listings still count toward the 50 per-kind limit.
3. **Finish recovery and support.** Sign-up and login work. Forgot password and Google are hidden on hosted login. There is no reset email flow, verification journey, support ticket, abuse reporting, blocking or account deletion UI. Add recovery and escalation before inviting real users.
4. **Decide the premium release boundary.** Free sends are blocked by UI and PHP. Tests enable access directly in a local test database. The user cannot purchase or renew it. Call HR remains unavailable even with access. Use explicit unavailable copy until checkout, entitlement, cancellation, refund and contact consent work end to end.
5. **Plan moderation and operations.** All 24 admin-* routes lack a member destination, which alone is appropriate for ordinary users. No separate working administrator entry, role system, verification queue or moderation API was found in this project. Keep privileged tools separate. Define retention, scanning and recovery policies for uploaded files before launch.

## Journeys and missing designs

| Flow | Current behavior | Missing step or next acceptance check |
|---|---|---|
| Home → city → Explore | Home heading and Radar use the selected city. Category results filter by category. | Home, Spotlight and Search can show jobs from other cities. A Hyderabad fixture displayed a Bilaspur listing. Apply location consistently or label nationwide results. Add salary, schedule and experience filters. Spotlight and recommendations follow list order. |
| Radar → pin → job | Map, labels, chips, custom titles and radius work. Two chips returned two matching test jobs at 375 px. | Center starts on a listing or city, not device GPS. Three cities selectable. Publishing accepts other cities and defaults unknown coordinates to Hyderabad. Distinguish GPS, map center and chosen pin. Persist selected radius and titles if intended. |
| Job → apply | Details, follow, save, share, profile choice and withdrawal are present. | No profile sends the candidate to Profile without automatic return. Application details opens the list. Add a submission receipt, selected profile and timeline. Job shares use generic site metadata. The public company page lacks a direct job-header link. |
| Employer → company → post | One company with logo, inline job editor, map and applicant decision buttons. | Verification, document review, vacancy preview, publish receipt and specific applicant deep links are absent. Salary, skills, schedule and experience are optional. No expiry or explicit fill action. |
| Applicant review → HR | First employer view creates a card. Repeated views do not duplicate it. | Reapplying to the same job still leaves one HR card across both attempts. Decide whether introductions belong to a job or to each application. Profile edits change the submitted data. Employer receives selected text fields, not private résumés. Introduce explicit file-sharing consent before changing this. |
| Profile → Work | Multiple profiles, photos, private PDF résumés and upload replacement work on web. | Résumé manager repeats profile controls. No standalone file deletion, primary profile choice, profile completeness guide or independent settings page. Settings and preferences open Profile. |
| Following → public details | Follow, unfollow, follow back, counts, search and public listings work. | Relationship is with a member, not a separate company identity. Candidate, expert and company share one layout. Priority, mute, notification controls, portfolio and feeds are absent. |
| Inbox → Chat | One-to-one threads, latest-message list, empty illustrations, gated sending and HR introduction. | Six-second polling, last 200 messages per open peer, no older-history control, delivery or read receipts. No live calling, WhatsApp, blocking or reporting. |
| Alerts → item | In-app events, empty state and mark-all-read. | Latest 100 only. No individual read state action, unread count, push delivery or preference screen. Applicant events open the full jobs list. |
| Skills → offer | Basic title, summary and city listing CRUD, follow and gated messages. | Expert detail, rate, availability, leads, requirements, bids, negotiation, booking, service delivery and reviews lack a real lifecycle. |
| Courses and products | Private PDF/MP4 upload, download, archive and restore. Products support price, browse and CRUD. | Courses have no editor, learner catalogue, playback progress or enrolment. Archived files still count toward quota. Products have no image, stock, detail, order or checkout flow. |
| Native and PWA | Web manifest, logo assets, install control, sharing metadata and offline reconnect page exist. | Native builds require an API origin. Company logo, courses and profile files rely on web controls. Physical device installation, keyboard zoom, external share rendering and offline recovery remain unverified. |
| Desktop and navigation | Responsive layout with sidebar. Mobile Job Details includes tabs and sticky actions. | Desktop notification panel reuses Alerts. Search still has Menu. Signed-out redirects preserve a listing value but not its destination, so chat or member links can become job links after login. |
| Performance and feedback | Form errors, snackbars, illustrations and retry controls exist. | The workspace refreshes a broad response including all visible entries, people and logos, even for chat polling. Split endpoints and paginate. Loading visuals do not reduce this network cost. |

## Evidence and limits

- Used the hosted index guard and Screen with a synthetic signed-in board injected in memory. Rendered all IDs with mocked native controls at 390 and 1280 px, plus guest routing. Valid listing and peer values supplied for details. This is a render audit, not manual interaction with every route or proof of desktop hydration.
- 13 local tests passed including PHP account isolation, files, follows, company setup, application and message controls. TypeScript passed. Additional isolated PHP cases reproduced the data discrepancy above. Live public checks matched the built entry, manifest, worker, share image and session endpoint. Unauthenticated work requests returned 401. No live records changed during the audit.
- Reference notes say 11 frames previously returned detailed context. The current Figma account hit its Starter tool limit and the prototype could not be read via the web tool. Original export is missing. No pixel-match claim is made. Prioritize visual comparison of Home, Search, Radar, job detail, Inbox and Profile once source frames are accessible.
- Do not treat the original route directory as a production test result. The CSV links are the prototype specification. The route CSV records the separate hosted result and practical alternatives. Lint was skipped as requested.
