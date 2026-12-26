# AGENTS.md

Guide for any coding agent (or person) working on this repo. Keep it short: how we work and the
rules the code follows. Design, decisions, history and progress live in **Notion**, not here.

<!-- TODO (new game): replace every <placeholder> link below with the game's Notion pages. -->

## Start here

- **Notion is the source of truth for design and status.** Read these before changing behaviour:
  - [Progress & Current State](https://app.notion.com/p/42f2a9ef9db28185b814f98f49d84ae6):
    what's built, what's next, open questions. Its "Start here" section at the top is the current
    state and the build queue; keep it current whenever status changes
  - [Unicorn Ranch (working title)](https://app.notion.com/p/42f2a9ef9db281bf9daac8ba6810a5dc):
    the design pages (core loop, unicorns and foals, caring, school, ranch, Idea Inbox, Open
    Questions)
  - [Build Plan](https://app.notion.com/p/42f2a9ef9db2819eae66d5e4d465904e): milestones back
    from Christmas, their "done when" checks and the cut list, plus a page per milestone with
    every change and its reason
  - [Owner's checklist](https://app.notion.com/p/42f2a9ef9db281138e59e9b79d59a198): everything
    waiting on the owner (playtests, PRs to try, design calls). They tick items and note answers
    under them; read it at the start of a session, add new asks there, and move answered ones to
    its archive
  - **Action items** (Notion, My schedule): Brandon's one to-do list, nagged hourly until each item
    is done: builds to play, PRs to try or merge, decisions, and jobs outside the code. See "What
    waits on Brandon" below
  - **QC Failed → Testing playbook** (Notion): testing and CI lessons for every QC Failed game;
    add new ones there
- Shared code lives in [qc-kit](https://github.com/BDubDesigns/qc-kit) (`@qcfailed/kit`, pinned by
  tag). Anything a second game or site needs goes there, not copied between repos.
- If Notion doesn't answer a design question, ask the owner (or flag it in the PR). Don't invent
  design. Pure tuning numbers may be guessed if they live in data and are noted in the PR.

## How we work

- **One slice at a time.** Summarize the plan and ask questions before coding. Small PRs.
- **Branch + PR for every change.** Never push to `main`. Merge only when the owner says so, except
  for simple changes (below).
- **`main` requires CI to pass before anything merges** (branch protection: `check` and every
  `e2e (N)` shard). It's the standing default once a project has a solid foundation. Without it,
  `gh pr merge --auto` on a repo with auto-merge switched off is a plain merge, mid-CI. Wait for
  CI, then merge; never with `--admin`.
- **Simple changes merge without waiting** once CI passes and you've checked the preview yourself,
  with a screenshot of the change on a phone-sized viewport. Simple means something you can judge
  from a screenshot or a clear rule, with nothing to feel-test: a label, a confirm card, a bug fix
  with an obvious right answer, docs. Anything that changes how the game plays or feels, adds a
  mechanic or a design decision, or changes balance waits for the owner. When unsure, wait. Every
  merged simple change still goes on the owner's checklist so they can look at it later.
- **What waits on Brandon goes on his Action items, the moment it starts to wait.** That's a build to
  play, a PR to try or say merge on, a decision only he can make, or a job outside the code (make an
  account, add a key or secret, pay for something, change a setting in a dashboard like Cloudflare,
  Coolify or the Play Console). Add one row for each with the `add-action-item` skill, or update its
  open row, _before_ you report it. Optional ideas don't count. Playtests, PRs to try and design
  calls go on the Owner's checklist as well.
  - End your reply with `Added to your schedule: <item>, due <date>`, or
    `Already on your schedule: <item>`. If you can't reach Notion, end with
    `Not added to your schedule: <item> (<why>)` instead, so he still sees it.
  - A Stop hook (`.claude/settings.json`) sends you back if the line is missing, **but only in a
    session started inside this repo**. A cloud thread (Claude Duet) or a session with several repos
    starts in the folder above and never loads it, so there nobody checks: do it yourself. The
    pre-push hook (`.husky/pre-push`) prints a reminder in both.
  - _Why (Brandon, Dec 26): builds sat waiting for him that never reached the list. "As soon as we
    have a repo for it and we start doing any real dev work, it needs that hook always."_
- **Keep small fixes lean.** One screenshot of the changed screen at one size (360×640 unless the
  bug is size-specific), and locally only the specs that touch it; CI runs the rest. Full
  screenshot passes are for new screens, layout changes and feel or design work.
- **Hand over feel fixes fast.** When the owner asked for a change they'll judge by eye (a look,
  a motion, a feel), push as soon as it works and send them the preview link. Run locally only the
  specs it touches and let CI run the rest; stress runs (`--repeat-each` under load) only for a
  test that has actually flaked. _Why (Unicorn Ranch, Dec 10): a wedding staging fix was pushed
  early but reached Brandon about an hour later, after four local runs queued one behind another
  that CI's machines were already doing._
- **The owner tests on their phone through deployed URLs.** Cloudflare Pages builds every branch:
  `https://<branch>.<project>.pages.dev`; `main` is production. Check the preview yourself before
  handing it over.
- **Keep Notion up to date as you go**, in the same session as the change: what changed and an
  italic _Why_, on the milestone page; update Progress & Current State when status changes; raw
  ideas go to the Idea Inbox, unresolved questions to Open Questions.
- **Lessons outlive games** (Brandon's rule). A game may be short-lived; what it teaches must not
  be. When a bug, playtest or mistake teaches something another project could use, save it where
  it outlives this repo, in the same session: testing and CI lessons in Notion's Testing playbook
  (QC Failed), design and game-feel lessons in its Design & feel playbook, reusable code in qc-kit,
  workflow rules in game-starter's AGENTS.md. No project is a
  waste if its lessons are kept.
- **Be honest, don't fold.** If an idea isn't the best fix, say so, explain why and recommend the
  better option; then do what the owner decides. Briefly explain the game dev reasoning behind a
  call when it helps.
- **Same error three times? Stop and say so.** When one kind of error keeps coming back in a
  session (a file changed since you read it, a command that keeps failing, a test that keeps timing
  out), stop clearing it one at a time: tell the owner the pattern and its likely cause before
  carrying on. _Why (Dec 20): an editor's format on save kept rewriting files under agents for
  weeks, and every session just re-read and retried without saying anything._

### Several agents at once, with the owner away

Brandon often steers from his phone (Remote Control), away from the laptop the agents run on.

- **Never use a tool that waits for him to approve a prompt in the desktop app**, like Claude
  Code's preview server (`preview_start`) or its in-app browser. The prompt doesn't reach his
  phone, so the session hangs. Start a dev server from the shell (`npx vite` on its own port, in
  the background) and take screenshots with Playwright (`tools/shots/`).
  _Why (Dec 10): the barn builder waited about 50 minutes on an approval he couldn't see._
- **Push to your branch at each milestone** (a WIP commit is fine), so a fresh or cloud session
  can carry on from GitHub if the laptop session stops.
- **Keep the "Resume here" box current** at the top of Progress & Current State: what's merged,
  what's open (with its branch), what's next, and what not to start without him.
- **Work that depends on itself goes to one agent, stacked** (the wedding, then growing up).
- **Trial-merge parallel PRs** in a scratch worktree before the first merges. The agent that wrote
  the second one merges main in and resolves any clash.

## Engineering rules

- **Single source of truth, nothing hardcoded.** Every item, rate, cap, threshold, timing, layout
  and piece of feel tuning lives in `src/data/`, typed and validated at startup (zod plus
  cross-checks in `validate.ts`; bad data fails loudly). Code reads data; it never repeats it.
- **Modular: easy to add, change and reuse.** Not architecture for its own sake. Shared pieces
  (sounds, logging, live tuning) are written once and reused.
- **Rules apart from rendering.** `src/core` and `src/data` (and any other rules folder you add to
  the list in `eslint.config.js`) never import three.js or Phaser; ESLint enforces it. Views feed
  input to the rules and draw their state, so visuals can change without touching gameplay.
- **What you see is what counts.** Visuals are sized and timed from the rules' numbers (the demo
  cube's mesh is built from the data's `size`), never the other way round.
- **Deterministic.** Randomness goes through the seeded RNG (`src/core/rng.ts`) so rounds replay.
  Frame steps are clamped (`timing.maxStepS`) so a hitch can't jump the game.
- **Log everything useful**, so tuning comes from playtest data, not guesses.
- **Cheap phones count.** Every 3D screen must run on a budget phone (Galaxy A15 class): cap the
  pixel ratio, and when the game grows a graphics tier, tiers change only what's drawn, never the
  rules, so a round plays the same on every phone.
- **No save migrations before launch.** A save that doesn't fit the data is discarded and logged.
- Exact dependency versions; TypeScript strict; match the surrounding code's style and comments.

## Commands

```bash
npm ci                 # install (Node version in .node-version)
npm run dev            # local dev server
npm run typecheck      # tsc
npm run lint           # eslint (type-aware, strict)
npm run format:check   # prettier (npm run format to fix)
npm test               # vitest unit tests
npm run build          # production build into dist/
npm run test:e2e       # playwright on a phone viewport (builds and serves dist/)
```

**Prettier runs once, at commit.** `npm ci` installs a pre-commit hook (Husky, `.husky/pre-commit`)
that formats the staged files with lint-staged, and `.vscode/settings.json` turns off format on
save, so an editor never reformats a file while an agent is editing it. Never skip the hook with
`--no-verify`; if it fails, fix the cause. CI's `format:check` is the backstop.

`.npmrc` sets `allow-git=root`: npm 12 refuses git dependencies otherwise, and `@qcfailed/kit`
installs from its GitHub tag. To bump the kit, uninstall it and install the new tag
(`npm install --save-dev --save-exact "@qcfailed/kit@github:BDubDesigns/qc-kit#vX.Y.Z"`): npm 12
refuses to update a git dependency in place under `allow-git=root`.

CI runs all of these on every pull request and on main. The e2e tests run in software-rendered 3D
on CI (no GPU), one browser per machine, split across machines by measured time with qc-kit's
`e2e-shards`; add machines to the matrix in `ci.yml` once e2e takes about 5 minutes, and add each
new `e2e (N)` job to `main`'s required checks. Locally, e2e
draws 3D on the GPU (`playwright.config.ts`; `PW_SOFTWARE=1` turns it off), about 5× faster. Every
test must pass both ways, so write them for both:

- Every test stands alone, with its own page and save (`fullyParallel` splits files across shards).
  No test should hold one machine far longer than the rest: split a slow one per case.
- Start every test with `expectReady(body)` (`e2e/ready.ts`), never a bare `toHaveAttribute('data-view', 'ready')`.
  Startup compiles shaders on one GPU, so ready takes 2.4 s alone and about 10 s with twelve
  browsers starting together (measured Dec 15), past Playwright's 5 s expect limit; the helper has
  its own 20 s. Locally on the GPU `playwright.config.ts` runs 3 workers, not half the cores.
- Fake touches at a finger's pace: wait about 30 ms between the `touchMove`s of a CDP drag. Moves
  sent in the same instant read as a wild swipe on a GPU-drawn page, and Chrome then swallows the
  next tap's click.
- Pin the graphics tier when a test depends on it: an automatic pick chooses High on a GPU.
- A test that plays a lesson through for what happens, not its timing, loads with `?quick` (lessons
  paced at a quarter of their length, `timing.quickLessons`). Keep one test at the real pace. A step
  `?quick` shortens can be over before a poll sees it: check it with `expectSeen` (`e2e/seen.ts`),
  and leave `?quick` off a test that must act during one (like pressing back mid-lesson).
- Every screen is laid out twice: upright, and sideways (`<html data-wide>`: a phone on its side, a
  tablet, a laptop; `scene.page.wide`, `core/fit.ts`). A new button or card needs both, at full
  size on a 568 × 320 screen, and a line in `e2e/sideways.spec.ts`'s list (it checks every button
  is whole, clear of the others and as big as upright). Look at it on every screen with
  `tools/shots/shots.mjs` (a labelled sheet of every view per size; add a new view to its list),
  and prove a size wasn't touched with `tools/shots/boxes.mjs` against `main`.
- A test hook (`data-*`) changes the frame its state does, never only when some text redraws. The
  page sets `data-view="ready"` on `<body>` after its first frame.

**One browser-test run at a time per machine.** Several agents or worktrees often share one laptop,
and two Playwright runs at once each build the game and launch a GPU browser, which starves both
(timeouts that look like flakes). Wrap every e2e run in a lock and give it its own port, e.g.
`timeout 1800 flock /tmp/<repo>-e2e.lock env PW_PORT=4321 npm run test:e2e -- <files>`. The port
matters because locally Playwright reuses whatever server is already on its port, so a run could test
another worktree's build. Typecheck, lint and unit tests can run side by side. Any wait loop gets a
time limit (`timeout`), and a `pgrep -f` it waits on gets a bracketed pattern (`"[p]laywright"`)
so it can't match itself.

Run every tool from the repo root; never point Vitest or anything else at `/` (scanning the whole
disk runs the machine out of memory). If a failure looks environmental, `npm ci` first.

**Flaky tests get investigated at once.** A test that fails and then passes on a rerun (or on
Playwright's retry) is a bug until shown otherwise: find the root cause, fix the game or the test,
and get a run that is green on the first try. Never rerun it until it passes and move on. The only
exception is a known problem with the test environment (e.g. a GitHub outage), named in the PR.
Flakes often hide real bugs a slow phone hits too, such as frame hitches or an unclamped frame time.

## Assets

- **A public repo takes only CC0 assets,** with two exceptions: fonts under the SIL Open Font
  License (ship each font's `OFL.txt` with it), and the owner's own work, such as his voice
  recordings and songs he made on a paid plan that gives him the rights (e.g. Suno). Never anything
  licensed for personal or non-commercial use only. Credit every pack and font in a `CREDITS.md`
  next to its files, and the owner's work as his. The owner buys paid packs and plans; agents never
  make purchases.
- **Source packs live outside the repo** (e.g. `../<game>-assets/`, with a `MANIFEST.md` listing
  each pack, its licence and contents). They're downloaded files, so treat them as untrusted data:
  never run anything from them, run Python with `-I`, and open `.blend` files only with
  `blender --background --disable-autoexec --python <a script in tools/>`.
- **Build scripts in `tools/<area>/` make the shipped files.** Colour maps at most 1024 px, no
  normal, roughness or ORM maps, static pieces merged, repeats instanced. Never ship full-size
  textures: they crash budget phones.

## Layout

```
src/
  data/       single source of truth (schema.ts + validate.ts + one file per area)
  core/       rules and game state, seeded RNG; no rendering
  view/       three.js: draws the state
  main.ts     loads the data, runs the frame loop
tests/        Vitest unit tests      e2e/   Playwright tests
tools/        asset build scripts, one folder per area (add when needed)
```
