# HirePilot | Personal job search toolkit

Two independent clients for monitoring public employer listings. This repository ships a fictional sample candidate. Keep real applicant data outside GitHub.

## Browser dashboard

Serve the web folder locally with `python -m http.server 8080 --bind 127.0.0.1 --directory web` and open http://127.0.0.1:8080. Refresh jobs to query public boards. Browser access depends on provider CORS settings. Optional two-minute checks run while the tab is visible. Save listings, record status changes and export a JSON tracker. Screening answers are saved in local browser storage. Enter an exact saved question in Ask HirePilot to retrieve its answer. Never enter passwords or one-time codes. Tailor resume accepts a job description and prints a single-column PDF using the sample profile. Never deploy your own resume on a public server.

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
