# Swaan sign-in configuration

The web build reads feature availability from the PHP session endpoint. Keep secrets in the hosting environment outside public_html. Do not place a credential in Expo public configuration.

## Email codes

Signup, sign-in (`purpose: "login"`) and password recovery use six digits, a ten-minute lifetime, a one-minute resend delay and up to five incorrect guesses per issued code.

Configure SMTP delivery by placing `mail.json` in the private storage directory (`swaan-private/`, outside `public_html`):

```json
{
  "host": "smtp.gmail.com",
  "port": 465,
  "encryption": "ssl",
  "username": "your-sender@gmail.com",
  "password": "YOUR_APP_PASSWORD",
  "from": "your-sender@gmail.com",
  "fromName": "Swaan Jobs"
}
```

Restrict file permissions to the PHP user and never commit credentials or paste them into chat. When `mail.json` is absent, the backend falls back to PHP `mail()` only when `SWAAN_OTP_FROM` is set to a verified sender and `SWAAN_OTP_ENABLED` is `1`. Verify delivery and spam handling in staging before opening live registration.

Note: Gmail SMTP works for testing and low volume (~500 emails/day). For higher volume and branded sender addresses, switch `mail.json` to Hostinger SMTP or a transactional provider.

Run `node --test scripts/auth.test.cjs` for isolated local tests. `SWAAN_TEST_MAILBOX` is restricted to the loopback PHP development server. Keep it unset elsewhere. No codes are returned through HTTP.

## Google sign-in

The web application uses the [Google popup code model](https://developers.google.com/identity/oauth2/web/guides/use-code-model). Register the production HTTPS origin https://swaanjobs.cuboidsoft.in for a web client. Configure SWAAN_GOOGLE_CLIENT_ID and SWAAN_GOOGLE_CLIENT_SECRET in PHP and enable cURL. The server exchanges the code, checks verified email and identifies returning accounts by Google subject. An existing password account with the same address must sign in by password. Automatic linking is deliberately disabled. Test the consent screen, cancellation, return visit and duplicate-email path with an approved test account before enabling live use. No native Google SDK was installed.

## Sessions and release checks

Successful sign-in issues a device cookie for fourteen days. Only its hash is stored in the private SQLite database. Sign out invalidates the current device and password reset invalidates all remembered logins for that account. A network failure during initial session lookup offers Retry. Private browsing, clearing site storage and a separate installed web app cookie store can still require another sign-in.

Before release verify on physical iOS Safari, the installed web app and Android Chrome. Test the header around the status bar, returning after backgrounding, signing out, resetting from a second browser and deep links to a job, company and conversation. See [OWASP password recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).
