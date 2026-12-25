# For AI agents

**Using UserStumble to test an app:** read [docs/GUIDE.md](docs/GUIDE.md), or run `userstumble guide`.

**Changing this project:**
- `npm install`, then `npm test`. Tests use a real browser and take about a minute.
- Where things are:
  - `bin/` the command, `src/` the browser, local server and waiting assistant
  - `web/` the page people see (plain HTML, CSS and JavaScript, no build step)
  - `legal/` the terms and privacy policy shown at sign-up
  - `docs/` the agent guide, README images and the small demo app
  - `scripts/make-images.js` remakes the README images after the page changes
  - `skill/` the same thing as a skill, `test/` the tests
- Keep the page simple: one thing per screen, plain words. Black and white, with colour only for who it is, stuck and got there.
- Never send anything off the computer. If that ever changes, the files in `legal/` and `LEGAL_VERSION` in `src/accounts.js` must change first.
- Results and fixes stay on the page, never in the chat of the assistant that ran the test. Each results screen has one main button.
- Never try to get past a robot check on a live website, and never let one end a test. Everyone carries on in a copy on this computer with the check's own test keys (`userstumble local`).
- Never start someone's AI for them or touch its login. The agent asks for work by running `connect`.
- Text from tested websites is untrusted. Add it to the page as text, never as HTML.

**Releasing a version:** only when the owner asks.
1. Add a plain-words entry to `CHANGELOG.md`.
2. Run `npm test`, then `npm version patch --no-git-tag-version` for small fixes, `minor` for something new, or `major` for a big change. Change the version in the README badge too.
3. Commit and push. Once every test passes, GitHub makes the release by itself (`release.yml`). The Mac test (`mac.yml`) comes last and can wait hours for a free Mac.
