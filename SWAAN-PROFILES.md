# Swaan job profiles · local release review

## Account rules

A free member can create one profile. Hidden, inactive and archived profiles still count. Removing the only profile makes room for another. Restoring a deleted profile cannot bypass the limit. Plus and Pro allow multiple profiles. Viewing another member’s published profiles is free. After expiry, the first eligible published profile remains discoverable. Other records are retained.

Profile → Find candidates opens available job seekers. Explore → Job seekers shows published profiles. Profile → Job profiles → select a role opens management and résumé actions. Public emails are explicitly supplied separately from the sign-in address. Mutual follows can chat for free unless a hiring introduction exists. Recruiter contact remains gated.

## Source and storage

- hosting/api/career.php adds career_settings, career_account, match_profile, submissions, public_careers and eligible_profiles. The existing SQLite database is upgraded on first request. Earlier applications can only be backfilled from data still available at migration.
- hosting/api/work.php checks ownership, entitlements, files, visibility, application snapshots and messaging. hosting/api/premium.php handles account-level entitlements and usage.
- src/swaan/Workspace.tsx, ProfileTools.tsx, Identity.tsx, Application.tsx, Plans.tsx, Screen.tsx and Activity.tsx contain the profile, contact, discovery, application and inbox changes.
- scripts/preview-api.test.cjs and scripts/swaan.test.cjs cover API behaviour and web rendering. scripts/premium-test.php checks billing periods and benefits.

## QA

24 local tests passed including free creation limits, multiple public roles visible to free members, private résumé access, PDF and DOCX round trips, application history, mutual messages and one-way denial. PHP syntax, billing checks and Expo typecheck passed. Web rendering tests use 390 and 1280 widths.

Pending device testing includes iOS file selection, Android, keyboard and bottom safe areas. Native document picking is not implemented. Advanced field display, structured record validation, full preference-based matching, résumé preview and historical employer file access need further work. Payment processing, Google sign-in, Firebase push and live mail delivery require separate configuration and verification.

## Release procedure

After approval, back up the current host files and private SQLite database consistently. Test the migration against a staging copy. Verify PHP SQLite, fileinfo, ZipArchive and SimpleXML, upload size of at least 2 MB and a larger POST limit. Run hosting/build.ps1 and inspect dist/swaan-web.zip. Publish API files together with the matching web assets, preserving private storage and server configuration. Verify two accounts, privacy, subscription expiry, uploads, application history and PWA refresh before rollout. Roll back code and restore the matching backup if migration fails, retaining any intervening submissions.
