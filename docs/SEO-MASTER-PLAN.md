# Swaan Jobs — SEO & organic growth master plan

Status: pre-launch, 30 December 2026 (IST). This is the proposed 90-day execution plan, not a claim that all features or SEO tasks are complete.

## Sources and baseline
- Public marketing URL: https://swaanjobs.cuboidsoft.in/website/
- Authenticated PWA: https://swaanjobs.cuboidsoft.in/
- OpenSEO project: https://app.openseo.so/p/284d7e75-ee3f-43d9-bca5-265f7b630a5d
- Initial audit: 34422e3e-6bf9-4daf-b175-04851b9b73dc; one crawled page only. Re-audit deployed landing pages.
- Search Console and Google Analytics: not connected at planning time.
- Existing repository assets: landing page, robots.txt, sitemap.xml, canonical and basic WebSite structured data. Verify deployed response and crawler rendering.

## Objective and guardrails
Acquire genuine job seekers, employers and service providers through helpful public pages, not raw traffic. Initial proposed focus Raipur, Bilaspur, Durg and Bhilai; expand only where inventory and coverage justify it. No fake listings, reviews, rankings, partners, ratings or user counts. Never expose private profiles, location coordinates, identity proofs, contact data or messages. Preserve current PWA routes, service workers, authentication and data. Brand: original swan logo, #D5F542, black and white, square components, outline icons, 4px spacing, accessible mobile-first design, reduced-motion support.

## Keyword mapping (India estimates from initial OpenSEO research)
| Cluster | Estimated searches/month | Proposed destination |
|---|---:|---|
| jobs near me | 301000 | /website/ and useful job discovery hub |
| part time jobs near me | 90500 | part-time jobs hub |
| jobs in raipur | 14800 | Raipur jobs page |
| driver jobs near me | 9900 | driver category |
| jobs in bilaspur | 8100 | Bilaspur jobs page |
| jobs in bhilai | 4400 | Bhilai jobs page |
| free job posting | 4400 | employer landing |
| electrician jobs near me | 1900 | electrician jobs category |
| job vacancy in chhattisgarh | 720 | Chhattisgarh employment hub |

Metrics are estimates, not expected traffic. Durg, Hindi/Hinglish, local services, employer and trade keywords need separate research. Proposed destinations must not be published as empty doorway pages.

## Phase 0: days 1–7 — foundation
- [ ] Confirm live HTML, canonical, HTTPS, robots, sitemap, redirects, crawlability, title/description, H1, alt text, links and mobile rendering.
- [ ] Connect GSC and privacy-conscious GA4; verify ownership, submit sitemap, inspect URLs and indexing.
- [ ] Audit private/auth-only routes: authorization first, appropriate noindex second; robots.txt alone is not access control.
- [ ] Validate structured data, establish performance/accessibility baselines and verify images/links.
- [ ] Publish accurate legal, contact, safety and support information after owner review.

## Phase 1: days 8–30 — local discovery
- [ ] Research real SERP competitors, keyword intent and content gaps; map each cluster to one page.
- [ ] Create useful city and category hubs only where actual coverage exists; internally link from landing and relevant articles.
- [ ] Build read-only public job detail routes for explicitly publishable, active listings, with safe field allowlists and no private contact leakage.
- [ ] Add valid JobPosting on individual eligible job detail pages only; validate current Google requirements; handle expired listings and remove expired structured data/sitemap entries.
- [ ] Validate canonical and pagination; avoid indexing internal search permutations and duplicate thin pages.

## Phase 2: days 31–60 — useful content and trust
- [ ] Publish original guides: finding local jobs, resume building, interviews, employer vacancy creation, service provider onboarding and scam awareness.
- [ ] Build English and Hindi content where useful; use correct language metadata/hreflang when equivalent localized pages exist. Natural Hinglish only where helpful.
- [ ] Build legitimate employer, training institution and local organization partnerships; no paid link schemes or fabricated reviews.
- [ ] Clarify Swaan Local verification limitations and Vayu guidance-only capabilities.
- [ ] Use a Google Business Profile only if eligibility is met.

## Phase 3: days 61–90 — optimization
- [ ] Use Search Console queries and page-level data to improve titles, CTR, content and internal linking.
- [ ] Track AEO/GEO brand visibility and source citations; publish clear factual answers, original insights and trustworthy references.
- [ ] Improve conversion and mobile performance from observed user journeys; expand locations/categories only with real supply.
- [ ] Review rankings and content regularly; no ranking guarantees.

## Measurement
Weekly report: indexed public pages, nonbrand impressions/clicks, CTR, keyword positions, organic sessions, completed signups, genuine applications, published vacancies, provider onboarding, LCP/CLS/INP and crawl errors. Baseline first, then agree targets. Never send OTP, identity documents, private messages or sensitive profile fields to analytics.

## Engineering release gate
Use semantic, server-readable HTML for marketing content. Test 320/390/768/1280px layout, keyboard navigation, focus states, target sizes, color contrast, reduced motion, internal URLs, canonical/sitemap consistency and performance. Run existing backend/UI tests, TypeScript and export before deploying via GitHub Actions. Confirm actual deployment and browser rendering; document rollback commit. Keep tests enabled. Do not ship unverified claims or break authenticated app routes.

## Operating prompt
Act as a senior technical SEO, local SEO, AEO/GEO, conversion and full-stack specialist. Inspect repository and actual OpenSEO/Search Console evidence, identify gaps, prioritize by impact and effort, implement production-safe fixes, verify results, and report completed changes separately from pending work. Deliver technical audit, keyword map, competitor analysis, sitemap, reusable page templates, 90-day editorial calendar, legitimate backlink plan, AI visibility plan, conversion instrumentation and weekly reporting. Do not invent metrics or bypass user privacy, security or product verification.

## 30 Dec update: metro expansion
Target Delhi NCR (including Noida/Gurugram), Mumbai, Bengaluru, Hyderabad, Chennai, Kolkata, Pune and Ahmedabad, with Bilaspur, Raipur, Durg and Bhilai. Static city and category guides are initially noindex until substantive inventory/content is verified. Indexable navigation hubs and safety guide are included in sitemap. Public job publication consent, expiry, and Google Jobs eligibility remain separate work; no private data is exposed.
