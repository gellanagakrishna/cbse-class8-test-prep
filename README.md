# Class 8 & Class 3 Test Prep (CBSE · NCERT 2026-27)

An offline-first web app for a CBSE Class 8 student: chapter-wise practice, timed tests (chapter, periodic, 80-mark mock, custom), self-marking of written answers, analytics, revision tools, a study planner, gamification and a parent view. Plain HTML/JS, no build tools or frameworks needed.

It also holds a **Class 3** question bank. Each signed-in account picks its class in **👪 Parent view → Class**; the app reloads with that class's subjects, and each class keeps its own progress (`cbse8-prep-v1:<user>` / `cbse3-prep-v1:<user>`). Class 8 data lives in `data/` (built into `data/bundle.js`); Class 3 data lives in `data/c3/` (built into `data/bundle-c3.js`). `node tools/build-data.js` builds both.

## Run it

- **Simplest:** double-click `index.html`. Everything works from the file system; progress is saved in the browser's local storage.
- **As an installable / fully offline app:** serve the folder over http, e.g. `python -m http.server 8000`, open `http://localhost:8000`, and use the browser's *Install app* option. A service worker caches the app for offline use.
- **Maths rendering:** KaTeX is loaded from `vendor/katex/` if present, otherwise from the jsDelivr CDN. For guaranteed offline maths, download the KaTeX release and put `katex.min.js`, `katex.min.css` and the `fonts/` folder in `vendor/katex/`. Without KaTeX a simple built-in formatter is used.

## Folder layout

```
index.html               app shell
css/styles.css           styles (light/dark, mobile-first)
js/util.js               escaping, maths formatting, dates
js/engine.js             bank, storage, grading, test building, analytics, badges, planner
js/question-view.js      renders/collects answers for every question type
js/app.js                screens + router
js/generators.js         parametric question generators (Maths)
data/syllabus.json       subjects → books → chapters → topics, summaries, key points, exam patterns
data/questions/*.json    question bank, one file per subject
data/bundle.js           GENERATED — do not edit
tools/build-data.js      validates the JSON and builds data/bundle.js
```

## Adding or updating chapters

Edit `data/syllabus.json`. Each chapter looks like:

```json
{ "id": "sci-14", "book": "cur", "no": 14, "section": "Physics", "title": "Sound",
  "topics": ["Vibration", "Pitch and loudness"],
  "summary": "One or two sentences.",
  "keyPoints": ["Frequency :: number of vibrations per second (Hz)"] }
```

- `id` must be unique; questions refer to it.
- `keyPoints` use `Term :: meaning`. These become the key-terms list and the flashcards.
- Optional flags: `"verify": true` shows a *verify* tag (title not yet confirmed against NCERT); `"questionsPending": true` stops the build warning that a chapter has fewer than 15 questions.
- Languages: subjects with `"language": true` can be switched on/off in Settings (Marathi and Sanskrit are marked optional).
- Test blueprints (sections, marks, durations) are in `examPatterns`.

Then run:

```
node tools/build-data.js
```

It checks every file and lists warnings (unknown chapter ids, topics not in the syllabus, chapters with fewer than 15 questions, bad answer formats). It then writes `data/bundle.js`.

## Adding questions

Add to `data/questions/<subject>.json` under the chapter id. Compact keys keep the files short; the build expands them to full records (`subject, chapter, topic, type, marks, difficulty, answer, explanation`).

| key | meaning |
|---|---|
| `t` | type: `mcq`, `ar` (assertion–reason), `tf`, `fib`, `match`, `case`, `vsa` (1 mark), `sa` (2–3), `la` (5), `map`, `num` |
| `tp` | topic (must match one in the syllabus chapter) |
| `d` | difficulty `e` / `m` / `h` |
| `m` | marks (defaults: objective 1, match 2, num 2, sa 3, la 5, map 3, case 4) |
| `q` | question text; inline maths in `$…$` (LaTeX) |
| `o` | options (mcq) |
| `a` | answer: option index (mcq/ar), `true/false` (tf), text with alternatives `"a|b"` (fib), number (num), model answer (written) |
| `x` | step-by-step explanation |
| `k` | marking-scheme keywords (written answers; shown as a tick list for self-evaluation) |
| `as`, `rs` | assertion and reason (ar). The four standard options are added automatically; `a` is 0–3 |
| `pairs` | `[[left, right], …]` for match (right side is shuffled in the app) |
| `p`, `sub` | passage and sub-questions (case): each sub is an `mcq`, `tf` or `fib` worth 1 part |

Examples:

```json
{"t":"mcq","tp":"Ratios","d":"e","q":"Simplify 45 : 60","o":["9 : 12","3 : 4","4 : 3","15 : 20"],"a":1,"x":"HCF is 15."}
{"t":"num","tp":"Pressure","d":"m","m":2,"q":"600 N on 2 m². Pressure (Pa)?","a":300,"x":"P = F/A = 300 Pa"}
{"t":"sa","tp":"Friction","d":"m","m":3,"q":"Give three uses of friction.","a":"Walking, writing, brakes…","k":["walking","writing","brakes"]}
```

Numerical answers accept ±0.5% (minimum 0.01). Fill-in answers ignore case, spaces and punctuation.

### Generating questions with AI (later)

The compact format is designed to be produced by a script or an LLM:
1. Send the chapter's `title`, `topics`, `summary` and `keyPoints` from `syllabus.json`, plus the table above, and ask for N questions as a JSON array.
2. Paste the result into the subject file and run `node tools/build-data.js`. The validator catches structural mistakes.
3. **Have a teacher or parent review the content**: the validator checks the format but cannot tell whether an answer is correct.

For numeric practice you can also add **generators** in `js/generators.js`. A generator is a function `(rng) => question` keyed by chapter id. The build uses them (with a fixed seed) to top up chapters below 15 questions. In practice mode, the **✨ More like this** button uses them to make fresh variants.

## Releasing an update

GitHub Pages lets browsers cache files for 10 minutes. After changing any file, bump the `?v=` number on `css/styles.css` and `js/lock.js` in `index.html` and `APP_VERSION` in `js/lock.js` (keep them the same), then commit and push. The service worker fetches fresh files first and uses its cache only offline.

## Sign-in (user ID and password)

When `js/lock.js` lists at least one user, the app shows a sign-in screen before it loads. Each user gets their own progress on the device, and **Settings → Sign out** returns to the sign-in screen.

```
node tools/users.js add <id>          # asks for the password twice (hidden)
node tools/users.js remove <id>
node tools/users.js list
```

Then commit and push. Passwords are never stored, only salted SHA-256 hashes (20,000 rounds).

This is a simple lock for a static site: it keeps casual visitors out, but the code and questions are readable in the public repository. For real access control, host the app behind a login such as Cloudflare Access.

## How things work

- **Syllabus completion:** a chapter counts as done when it is ticked on the subject page, or when 60% of its questions have been attempted.
- **Grading:** objective questions are marked automatically. Match and case questions get partial credit. Written answers show the model answer and keywords, and the student or a parent awards the marks.
- **Mock exam:** CBSE-style sections A–E (20×1, 5×2, 6×3, 4×5, 3×4 = 80 marks, 3 hours). The periodic test is a 40-mark, 90-minute version. Questions are spread across the chosen chapters.
- **Weak topics:** topics attempted at least twice with under 60% accuracy.
- **Mistakes Notebook:** every question answered wrongly anywhere. Answering it correctly in practice removes it.
- **Planner:** spreads each exam's chapters over the days before it, keeps the day before for revision and a mock, and lets you tick tasks off.
- **Parent view:** this week versus last week, tests, weak areas and upcoming exams. It can be printed and protected with an optional PIN.
- **Backup:** Settings → Export/Import moves progress between devices.

## Content status

- Chapters follow the new NCERT Grade 8 books: *Ganita Prakash* (Parts 1 & 2), *Curiosity*, *Exploring Society: India and Beyond* (Parts 1 & 2), *Poorvi*, *Malhar*, *Deepakam*. Titles were checked against public chapter listings, not the official PDFs. Items tagged **verify** in particular should be confirmed at ncert.nic.in.
- **Social Science Part 2:** all 8 chapters. Chapters 2–5 (India's Long Road to Independence; A Journey Through Indian Architecture; The Role of the Judiciary in Our Society; Citizenship: Rights and Duties) were written from the official NCERT PDFs (First Edition, June 2026).
- **School alignment:** chapter lists match the Class 8 syllabus page of Orchids The International School (Maths 14, Science 13, English *Poorvi* 15, Hindi *Malhar* 10, SST Parts 1 & 2).
- **Marathi:** follows Balbharati *Marathi Sulabhbharati, Class 8 (second language)*, 2018 edition (2022 reprint), as used in CBSE schools in Maharashtra: 13 lessons plus grammar (वाक्यप्रकार, शब्दांच्या जाती, विरामचिन्हे, शब्दसंपत्ती) and उपयोजित लेखन, 273 questions written from the textbook. Marathi options are authored with the correct answer first; `tools/build-data.js` shuffles them (and their translations) the same way on every build.
- **Class 3:** NCERT Grade 3 books as listed by the school — Maths *Maths Mela* (14 chapters), English *Santoor* (12), EVS *Our Wondrous World* (12) and Hindi *Veena* (18) — plus Marathi from Balbharati *मराठी सुलभभारती इयत्ता तिसरी* (31 lessons grouped into 13 chapters, with English/Telugu translation): 867 questions written from the textbooks, with a 40-mark term-exam mock and a 20-mark unit test.
- **Poorvi and Malhar:** every reader chapter now has questions, written from the official NCERT 2026-27 reprint PDFs, including *The Cherry Tree*, *Magnifying Glass* and *मत बाँधो*.
- **Not yet seeded (`questionsPending`):** Sanskrit chapters 7, 9 and 12. The content of these lessons couldn't be verified, so no questions were invented for them.
- Every other chapter has at least 15 questions. In total there are about 1,790 questions across all types and difficulties.
