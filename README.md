# Challenge Time! (Year 3 weekly challenge app)

Static site in `site/`, no build step, plus two small Netlify Functions that save who has finished which challenge.
Pushing to `main` deploys it.

## Links (stable, safe for QR codes)
- `/`            – always shows the current week (latest week whose `start` date has arrived)
- `/w/<weekId>`  – a specific week
- `/w/<weekId>/<subject>` – one subject's lessons
- `/l/<lessonId>` – a single lesson: pick Mild, Spicy or Hot
- `/results`     – teacher only: who has finished what (needs the teacher code)
- `/teacher`     – every link with a QR code, copy-link and Download QR (PNG) buttons

## Adding a week
Append a new object to `weeks` in `site/data/weeks.json`:
`id` (never change once a QR is printed), `title`, `start` (YYYY-MM-DD, the Monday),
`lessons[]` with `id`, `day`, `subject`, `emoji`, `title`, `objective`,
`challenges.mild|spicy|hot` (a string, or a list of strings for step-by-step bullets).

In challenge text, `3/4` is drawn as a stacked fraction and `[bar 3/4]` as a shaded bar.
Start a list item with `- ` to indent it under the one before.

Lesson id convention: `<weekstart>-<subject>-<n>`, e.g. `2027-01-04-maths-1`.

## Pupil tracking
Pupils type their name, then tap "I did it!". `netlify/functions/progress.mts` saves one entry per pupil, lesson and
level in Netlify Blobs (store `progress`; deploy previews use `progress-preview`). Pupils can't read anyone's results.
`netlify/functions/results.mts` lists or removes them and needs the `TEACHER_CODE` environment variable, set in Netlify.
Redeploy after changing the code. Ask pupils for first names only.

Run the tests with `npm install && npm test`.

QR library: vendor/qrcode.js (qrcode-generator by Kazuhiko Arase, MIT).
