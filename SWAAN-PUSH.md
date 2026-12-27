# Swaan Jobs PWA push

The deployed site must serve the matching index, Expo bundles, pwa/push.js, sw.js, api/work.php, api/push.php and api/push-worker.php together. The web app uses Firebase Messaging with the existing root service worker. No native binaries are included.

## Host setup

1. Use the existing Swaan Firebase project and registered web app. Verify FCM HTTP v1 and registration APIs and the public web push VAPID key.
2. In the private storage directory used by storage.php, outside public_html, store firebase-web.json with only apiKey, appId, projectId, messagingSenderId and vapidKey. Store the matching dedicated, least-privilege FCM sender service account JSON separately as firebase-sender.json. Restrict access to the PHP service user. Never commit credentials or send them in chat.
3. Enable HTTPS, PHP cURL, OpenSSL and SQLite. Open the authenticated Notifications page to initialize the device and queue tables. Schedule PHP CLI on api/push-worker.php every minute to retry transient failures and handle bursts. Normal sends start after event commit. Monitor delivery errors without logging tokens.
4. Enable notifications from the bell on each signed-in device. For iOS test using the installed Home Screen PWA. Check two accounts with app foregrounded, backgrounded and closed. Send only to approved test devices. Test message, match, follow, application and status events, spam and archive, sign-out, denied permission and notification taps.
5. Opt-out removes the device registration. Session expiry and logout stop further sends. To pause the integration remove the private sender config from the active path. In-app polling still works.

Local checks use node --test scripts/*.test.cjs and php scripts/push-test.php. The latter intentionally simulates HTTP 503. These checks do not establish production delivery.
