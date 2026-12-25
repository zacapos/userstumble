<div align="center">

<img src="web/logo.png" width="72" alt="UserStumble logo">

# UserStumble

**AI people try your app in a real browser, and you see where they get stuck.**

Free to use. It runs on your computer and uses the AI assistant you already have.

[![Tests](https://github.com/zacapos/userstumble/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/zacapos/userstumble/actions/workflows/test.yml)
[![Version](https://img.shields.io/badge/version-1.1.1-black)](CHANGELOG.md)
[![Node](https://img.shields.io/badge/node-20%2B-black)](https://nodejs.org)
[![Licence](https://img.shields.io/badge/licence-PolyForm%20Shield-black)](LICENSE.md)

[Set it up](#set-it-up) · [How it works](#how-it-works) · [Good to know](#good-to-know) · [What's new](CHANGELOG.md) · [Security](SECURITY.md)

</div>

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/top-dark.jpg"><img alt="AI people try your app. See where they get stuck. Then get the fix." src="docs/images/top-light.jpg"></picture>

- **Different kinds of people.** Six are built in, each with their own habits and patience. You can make your own too.
- **A real browser.** They tap, type and scroll through your app on a phone or laptop screen.
- **Clear results.** Up to three of the biggest problems, each circled on the screen where it happened.
- **Fixes to copy.** One button gives you everything to paste into the assistant that has your code. Then the same people try again.

## Set it up

You need [Node 20 or newer](https://nodejs.org), Chrome or Edge, and an AI assistant that can run commands on your computer, like Claude Code, Codex or Cursor. Paste this into it:

```text
Set up UserStumble for me: https://github.com/zacapos/userstumble

1. Check I have Node 20 or newer, and Chrome or Edge. If one is missing,
   help me install it one simple step at a time. If you still cannot find
   it after that, ask me to restart you.
2. Run: npm install -g --allow-remote=root https://github.com/zacapos/userstumble/releases/latest/download/userstumble.tgz
   If it says permission denied, do not use sudo. Help me fix the npm folder.
3. Run: userstumble doctor
   If something is blocked, ask me to allow it.
4. Run: userstumble connect
   This opens a page in my browser. If it does not, give me the link.
   I will make my own account there and agree to the terms myself.
5. The command waits until I start a test on the page, then prints it.
   Follow what it prints, then run the command again. Keep going until it
   tells you to stop.

When a test ends, just tell me it is finished. I read the results on the page.
```

It keeps itself up to date after that.

## How it works

| 1. Pick who tries it | 2. Watch them try |
| :--- | :--- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/1-pick-dark.jpg"><img alt="Pick from six people, or make your own" src="docs/images/1-pick-light.jpg"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/2-watch-dark.jpg"><img alt="Margaret trying a plant app and wondering what a workspace is" src="docs/images/2-watch-light.jpg"></picture> |
| **3. See what stopped them** | **4. Read the report, then copy the fixes** |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/3-fix-dark.jpg"><img alt="The button that stopped Margaret, circled on the real screen" src="docs/images/3-fix-light.jpg"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/4-report-dark.jpg"><img alt="The short report, with who got there and what to fix" src="docs/images/4-report-light.jpg"></picture> |

## Good to know

- Only test apps you own or have permission to test.
- Tests use your AI assistant, so they count towards its usage limits.
- Your account and results are saved on your computer. Your AI assistant sees the pages it tests.
- It checks GitHub for a new version and installs it by itself, never during a test. To stop that: `userstumble updates off`.
- The people are AI and can be wrong. Try your app with real people too.

## More

- [What's new](CHANGELOG.md): every version and what changed
- [Guide for AI assistants](docs/GUIDE.md): every command, and how to play the people
- [Security](SECURITY.md): how it is set up, and how to report a problem
- [Terms](legal/TERMS.md) and [privacy](legal/PRIVACY.md): what you agree to, and what is saved where
- [Licence](LICENSE.md) and [notices](docs/NOTICES.md): what you may do with it, and the work of others it uses

## Built by

[Zac Apostolopoulos](https://zacapostolopoulos.com). You can use, read, change and share UserStumble for free. You cannot sell it or turn it into a competing product.

Something broken, or got an idea? Email [tryuserstumble@gmail.com](mailto:tryuserstumble@gmail.com).
