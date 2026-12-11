# Challenge Time! (Year 3 weekly challenge app)

Static site, no build step. Deploy the `site/` folder to Netlify (publish directory: `site`).

## Links (stable, safe for QR codes)
- `/`            – always shows the current week (latest week whose `start` date has arrived)
- `/w/<weekId>`  – a specific week
- `/l/<lessonId>` – a single lesson's three challenges
- `/teacher`     – every link with a QR code, copy-link and Download QR (PNG) buttons

## Adding a week
Append a new object to `weeks` in `site/data/weeks.json`:
`id` (never change once a QR is printed), `title`, `start` (YYYY-MM-DD, the Monday),
`lessons[]` with `id`, `day`, `subject`, `emoji`, `title`, `objective`,
`challenges.mild|spicy|hot` (a string, or a list of strings for step-by-step bullets).

Lesson id convention: `<weekstart>-<subject>-<n>`, e.g. `2027-01-04-maths-1`.

QR library: vendor/qrcode.js (qrcode-generator by Kazuhiko Arase, MIT).
