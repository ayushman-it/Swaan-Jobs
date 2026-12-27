# Swaan Jobs | TCM One launch audit

## Live database

The confirmed existing Cuboidsoft login owns both public profiles. Its password was unchanged. A separate read after the transaction confirmed one visible talent record with the three employers and selected skills, one company with logo and the supplied registration number, two active jobs with map records, and no remaining members or companies marked “· Demo”. Five test listings were archived (two jobs, two candidate profiles and one skill). The three identified test directory records and one demo company were copied into a private archive and removed from public directories. Login records, historical applications and conversations were preserved. No test applications were submitted to live vacancies.

- [Ayushman Chourasiya](https://swaanjobs.cuboidsoft.in/?screen=candidate-public&listing=45f318bbfcaa734a7674500fb9994e64%3A6) — Software Engineer, Bilaspur. Code Fusion 2017–2019, Aspire 2019–2024, Cognizant 2024–present. JavaScript, TypeScript, React, Node.js, SQL, Git and REST APIs. The role title is used throughout the timeline. No invented certificates, projects, endorsements or CV.
- [TCM One](https://swaanjobs.cuboidsoft.in/?screen=company-public&listing=45f318bbfcaa734a7674500fb9994e64) — [website](https://www.thecodemunk.in/) and [logo](https://thecodemunk.in/assets/logo.png). Main office in Waraseoni, MP. Public hiring status specifies Bilaspur. The Udyam number is supplied by the owner, not independently verified. The current company editor does not expose this field and saving edits may drop it. Team size was not supplied.
- [Data Analysis Mentor](https://swaanjobs.cuboidsoft.in/?screen=job&listing=7) — ₹12,000/month, two openings. Excel, SQL, Power BI, project review and mentoring.
- [Sales Executive](https://swaanjobs.cuboidsoft.in/?screen=job&listing=8) — ₹6,000–8,000/month, two openings. Course enquiries, counselling appointments, follow-up and lead tracking. Listed under Retail because there is no dedicated Sales category.

Both roles are on-site in Bilaspur, Chhattisgarh. The map uses the city centre for both roles. The vacancy text discloses this. The two-seat count is displayed in the listing and does not automatically close hiring after two selections. Company location filters use the main office city. Use All locations for the company and Bilaspur for jobs.

## Local checks

21 automated tests passed across the PHP API, authentication, app screens and PWA. Typecheck passed. Lint skipped as requested. The isolated test database now generates its own test password. No changes to production authentication.

| Flow | Evidence and limits |
|---|---|
| Account | Local email code, session persistence, reset and logout tests passed. Live email delivery and Google sign-in unverified. |
| Company and vacancies | Local validation rejected invalid logos and jobs without a company. Live database records verified separately. |
| Candidate | Local profile visibility, follow/unfollow and résumé access checks passed. Native file uploads unverified. |
| Application | Local separate accounts exercised apply, duplicate rejection, recruiter view, shortlist and HR call plan changes. Unauthorized status changes were rejected. |
| Inbox | Local premium restrictions and conversation isolation tested. Live payments and device push notifications unverified. |
| Screens and PWA | Mocked web renders at 390 and 1280 px, route inventory and service worker checks passed. No signed-in physical phone walkthrough. |

## Review with two accounts

1. Sign into a different real candidate account. Choose Bilaspur, open Explore → Jobs, select a vacancy and apply using a published or saved job profile. Check Applied jobs.
2. Use the confirmed Cuboidsoft login in a separate browser. Open Profile → My job posts & applicants → View applications. Review the candidate and update their status only when appropriate.
3. On the candidate account, verify the timeline and notifications. The vacancy owner cannot apply to their own job. Home also excludes the signed-in owner's own talent card.

The audit covers the records and flows above. It does not certify every demo route, payment, mobile installation or external delivery service.
