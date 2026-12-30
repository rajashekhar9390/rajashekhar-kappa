# HirePilot | Personal job search toolkit

Two independent clients for monitoring public employer listings. This repository ships a fictional sample candidate. Keep real applicant data outside GitHub.

## Browser dashboard

Serve the web folder locally with `python -m http.server 8080 --bind 127.0.0.1 --directory web` and open http://127.0.0.1:8080. Refresh jobs to query public boards. Browser access depends on provider CORS settings. Optional two-minute checks run while the tab is visible. Save listings, record status changes and export a JSON tracker. Screening answers synchronize with the owner-only Worker when available and can also be stored on the device. Enter an exact saved question in Ask HirePilot to retrieve its answer. Never enter passwords or one-time codes. Tailor resume accepts a job description and prints a single-column PDF using the sample profile. Never deploy your own resume on a public server.

Status changes reflect manual entries. This tool does not authenticate to portals, send applications or sync with a ChatGPT task. Keyword coverage is an estimate over a limited vocabulary. Always check experience, location and education requirements against the full posting.

## Local Python client


Python job watcher for a single candidate. It checks configured job feeds, timestamps listings and prepares targeted, single-column Word resumes from verified candidate text. It does not submit applications or log into job portals.

## Quick start on Windows

Use Python 3.11 or newer. From this folder in PowerShell run the following commands.

```powershell
python -m pip install -r requirements.txt
python -m unittest -v
Copy-Item settings.example.json settings.json
Copy-Item resume.example.txt resume.txt
```

Skip either copy if that personal file already exists. Edit both local files before running. A previous HirePilot Personal v0.1 resume.txt and settings.json can also be used. Keep all six section headings, put each project name on its own line and start bullets with • or -. Indent any wrapped lines. Keep the first summary sentence accurate for all roles.

| Command | Result |
| --- | --- |
| python agent.py draft job.txt | Read one UTF-8 job description and generate targeted.docx plus targeted.txt |
| python agent.py | Scan once and open dashboard.html manually |
| python agent.py --watch | Scan periodically until Ctrl+C |
| python agent.py remember | Save a verified answer locally |
| python agent.py answer "Current employer?" | Look up a normalized exact question |

Start.cmd runs watch mode. The computer must stay awake and connected. Dashboard times are UTC. Open dashboard.html in a browser and refresh after scans.

## How matching works

Public employer feeds use ashby:slug, greenhouse:slug or lever:slug. Only use permitted boards and adjust the interval to each provider's limits. Optional adzuna:in uses ADZUNA_APP_ID and ADZUNA_APP_KEY from the local environment for up to 50 results. No Gmail access is required. The watcher records data engineering titles and uses simple India, seniority and keyword filters. The watcher uses the employer and recognized requisition ID, falling back to URL. Reposts with new IDs may still appear. FAST means a listing was up to ten minutes old at scan time. BACKLOG covers the remaining 24-hour window. Unknown timestamps and aggregator listings are flagged separately. Ashby timestamps may indicate republication.

For eligible listings, the draft generator ranks skills and projects by overlap with the job description. It uses the candidate's text and does not copy unverified requirements into the resume. The keyword report covers a limited vocabulary. The DOCX is reopened and checked for readable text and absence of tables. Neither keyword coverage nor format checks predict an employer's ATS score. Review your personal facts before sharing drafts.

## Optional phone alerts

Use a dedicated Telegram bot with a private chat. Set HP_BOT_TOKEN and HP_CHAT_ID locally. Avoid other pollers or webhooks on this bot. Tap Allow or Deny for each source. The next poll saves that choice in personal.sqlite. Reset one decision with python agent.py forget greenhouse:stripe after stopping the watcher. This permission only covers reading a configured feed. Telegram receives source names, job titles, employer names, timestamps and URLs. Without phone configuration the first run uses your configured public feeds.

## Privacy

Keep resume.txt, settings.json, the database and generated documents on a protected device. They are unencrypted. The ignore file excludes local data from normal Git staging. Do not force-add sensitive files. Never enter credentials or one-time codes as saved answers.

## Optional private cloud backend

Run `node scripts/compose.mjs` and `node scripts/check.mjs` with Node 24. The generated worker/index.js embeds the assets and sample profile. Keep this generated file out of Git. Use an owner-only authenticated hosting boundary for every route. Never expose the Worker directly to the public. It relies on the hosting platform for authentication. Bind private object storage as BUCKET (R2 API). The static client can still refresh supported feeds directly if the server is unavailable.

POST /api/scan with X-HirePilot set to 1 refreshes 22 public employer feeds. GET /api/latest reads the last stored scan. An external scheduler must call the scan endpoint for unattended checks. A scan only identifies candidates for review. Scan times are Unix seconds rendered in IST. The web client's saved jobs and manual tracker remain on that device.

GET /api/applications reads the private application log. An authorized application client must reserve a requisition before applying. POST a JSON object with company, title, req (string), url, posted, seen and stage reserved. Keep the returned reservation for the outcome. A conflict blocks duplicate submission. Report confirmed only with submitted time and external confirmation evidence. Mark uncertain deliveries as uncertain and do not retry. The ledger validates data presence and cannot independently authenticate an employer acknowledgement. The worker does not send email or log into third-party sites. The mock tests use no real applications.

## Application preparation

An owner-only client can POST JSON to /api/packet with the verified JD in jd and an array of questions in questions. The response includes a tailored resume, matching and missing terms, and saved answers. Unrecognized questions return null. Add the field format with value docx to receive a Word document instead. Pass X-HirePilot set to 1 on POST. Browser users can choose Tailor resume, paste a JD, then Download Word.

GET /api/answers reads the private answer bank. POST a non-sensitive question and answer to update it. Never expose these endpoints on public hosting. Tests use mock storage and never send applications. To check the DOCX independently, set TEST_DOCX to a temporary filename before running the Node checks and open the result with python-docx.

The application client must preserve the original job identity and timestamps for the lifetime of a reservation. Uncertain delivery cannot be reset to blocked. Confirm only after verification. The private scheduled client and Gmail account are separate from this source distribution.

## Mobile alerts and email delivery

See android/README.md for the Android app. Its notifications are independent of the cloud scheduler.

An authenticated private application agent may call POST /api/prepare-email with the reservation fields, jd, questions, required (distinct skill names from the job), eligible, verifiedRoute, officialDomain and recipient. The agent must verify the employer, explicit instructions, domain, qualifications and user authorization independently. Passing the flags alone is not verification. The worker returns a reservation ticket and message draft. It does not send mail. Only the authorized scheduled client may use its connected mail account. Include the checked DOCX, honor the employer's subject and form requirements and never send a test application to a real recipient.

After a verified mail-service send, post the unchanged ticket with stage email_sent, submitted in Unix seconds and a short non-sensitive message reference. Preserve this timestamp for employer confirmation. A send alone is excluded from confirmed counts. Duplicate requests and reused send evidence are rejected. Do not retry if delivery is uncertain. Server checks use mock transport and synthetic records.

## India job feeds

The cloud scan uses 13 Ashby and Greenhouse boards plus nine SmartRecruiters boards with a country filter for India. The latter check the first 100 results per employer and request full details for relevant fresh roles. Missing qualifications or descriptions produce NEED_FULL_JD. The employer must still accept applications at the linked URL. The mobile APK and static fallback have separate source coverage.

The ten-minute countdown starts at publication. Active FAST jobs are sorted by earliest deadline, then BACKLOG jobs by newest posting. Never interpret a timer or a keyword score as an application confirmation.
