# Swaan Jobs local preview

Run the existing Expo CLI with `node node_modules/expo/bin/cli start --localhost --port 8091`. Visit [the splash screen](http://localhost:8091/), tap the logo, then select an account path. Use fictional inputs only. The demo banner opens the [screen directory](http://localhost:8091/?screen=mobile-directory).

## Inventory and fidelity

[The source prototype](https://www.figma.com/proto/hUwqyDRaZV6MEFfX4FSi0V?node-id=85-396) starts at frame 85:396. The original Figma inventory covers 176 mobile frames, 12 additional Explore frames and 80 desktop/admin entries. It includes directories, error states, retained designs and alternate outcomes. Nine planning and handoff entries were excluded. Courses, Upload course and My products bring the directory to 271 entries.

The raw node export did not survive the interrupted session. The ordered labels in `src/swaan/inventory.json` and the route definitions in `src/swaan/screens.json` were reconstructed from the available notes. Keep their order aligned. Figma access limits prevented an exhaustive comparison. Only 11 frames returned detailed design context before the limit. Treat layout, typography, icon assignments, text, transitions and destinations as unverified across the inventory. Desktop routes reuse responsive mobile content where specified by a base key. Some flows use generic forms and action lists. Radar uses OpenStreetMap tiles. Only jobs with coordinates have pins.

## Personal accounts in the local PHP build

Use the PHP preview for multi-user testing. Run the build script below, set SWAAN_PRIVATE_DIR to a writable folder outside the web root and run `php -S 127.0.0.1:8769 -t dist/swaan-web`. Open [the local build](http://127.0.0.1:8769/). Create separate fictional accounts in different browser sessions. Keep real personal data out of testing. The shared demo account still uses illustrative data.

1. Select Post a job from Home. Create your company with a sample logo first. PHP GD is required for logo processing. Choose a category and drag the map to the job location. Include salary, schedule and required skills.
2. From another account open Profile → Create job profile. Add a title, summary and location, then attach sample files. Resumes and photos are private. Choose the job and apply with one profile. Later edits to that profile are visible to the hiring account.
3. From the hiring account open Menu → My jobs and shortlist the applicant. The applicant can check Profile → My applications. Withdrawal removes the application and status.
4. Open People, follow a member and send a message. The recipient can open the thread in Inbox. The view refreshes every six seconds and loads the latest 200 messages across conversations.
5. Use Profile to manage courses and product listings. Product sales, payments and email recovery are unavailable. Share previews depend on the hosted assets being published and accessible to the receiving app.

Native development uses demo mode unless EXPO_PUBLIC_SWAAN_ORIGIN points at a compatible HTTPS deployment. Native authentication and device behavior still need device tests. Uploads require the web build. Before a public launch, address registration abuse, session expiry, email verification, content safety, file scanning, retention, access review and backups.

## Hostinger preview build

Run `pwsh -File hosting/build.ps1` to create `dist/swaan-web.zip` for a dedicated PHP 8.1+ web root. The archive includes the SPA, HTTPS rewrite rules and `api/session.php`. Do not upload the repository or the test scripts. The regular Expo development server and native app still run locally without the PHP endpoint.

The [hosted app](https://swaanjobs.cuboidsoft.in/) uses PHP 8.1+, PDO SQLite, fileinfo and PHP sessions. A two-second splash opens Welcome or Home. Login checks a BCrypt hash and regenerates the session ID. There is one shared, non-admin test account. Use fictional data only. Sign-out clears the session, while the database remains available on the next login.

The host must provide a writable directory outside public_html. The default is swaan-private beside public_html. For local tests use SWAAN_PRIVATE_DIR outside the document root. Back up the SQLite file and private course files together. Configure SWAAN_TEST_PASSWORD for the API tests. Never put private data, credentials or the database inside a deploy ZIP.

The account snapshot stores demo form summaries, city, saved roles, applications, messages, job selection, coupon and subscription demo flags and status values. It uses a revision check against stale writes. This is not a marketplace transaction ledger. Credentials and selected verification fields are excluded. Form summaries usually retain one record per form type. A failed sync requires refreshing and rechecking the last saved state.

Menu → Courses → Upload course accepts one PDF or MP4 per entry. Metadata is stored in SQLite. Materials are served as authenticated attachments. The app limit is 20 MB per file and 100 MB or 100 materials per account, including archived files. Hosting limits can be lower. Archive and Restore are reversible. No virus scanner, transcoding or public publishing is included. The native builds direct users to the web uploader.

Previous hosted demo gaps include registration, recovery, per-user database storage, access controls for real employers and admins, email, payment, upload and messaging providers. All such screens are simulated. The single tester does not have real administrative permissions. The native preview still uses in-memory state.

## Local behavior

- The session holds demo jobs, saved roles, applications, messages, form summaries and selected statuses in memory. Reloading clears them.
- Sign-in, Google, password recovery, verification, OTP, attachments, payments, subscriptions, payouts, moderation and outbound communication are simulations. No credentials are verified and no requests are sent to these services.
- Use the directory to inspect error or outcome variants independently. Opening a variant directly does not perform the action it represents. Some sample records stay fixed after a preview action.
- Run `node --test scripts/swaan.test.cjs` and `node node_modules/typescript/bin/tsc --noEmit`. The tests check route references, selected journeys, coupon and validation logic, and static React Native Web rendering at two widths with mocked image, router and safe area modules. They do not measure pixels or exercise native devices.
