<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/top-dark.jpg"><img alt="AI people try your app. See where they get stuck. Then get the fix." src="docs/images/top-light.jpg"></picture>

# UserStumble

**AI people try your app in a real browser, and you see where they get stuck.**

Free to use. It runs on your computer and uses the AI assistant you already have.

## Set it up

You need [Node 20 or newer](https://nodejs.org), Chrome or Edge, and an AI assistant that can run commands on your computer, like Claude Code, Codex or Cursor. Paste this into it:

```text
Set up UserStumble for me: https://github.com/zacapos/userstumble

1. Check I have Node 20 or newer, and Chrome or Edge.
2. Run: npm install -g git+https://github.com/zacapos/userstumble.git
3. Run: userstumble doctor
4. Run: userstumble connect
   This opens a page in my browser. I will make my own account there and
   agree to the terms myself.
5. The command waits until I start a test on the page, then prints it.
   Follow what it prints, then run the command again. Keep going until it
   tells you to stop.

When a test ends, just tell me it is finished. I read the results on the page.
```

## 1. Pick who tries it

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/1-pick-dark.jpg"><img alt="Pick from six people, or make your own" src="docs/images/1-pick-light.jpg"></picture>

## 2. Watch them try

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/2-watch-dark.jpg"><img alt="Margaret trying a plant app and wondering what a workspace is" src="docs/images/2-watch-light.jpg"></picture>

## 3. See what stopped them

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/3-fix-dark.jpg"><img alt="The button that stopped Margaret, circled on the real screen" src="docs/images/3-fix-light.jpg"></picture>

The report ends with one button, **Copy the fixes**. Paste that into the assistant that has your app's code.

## Good to know

- Only test apps you own or have permission to test.
- Tests use your AI assistant, so they count towards its usage limits.
- Your account and results are saved on your computer. Your AI assistant sees the pages it tests.
- The people are AI and can be wrong. Try your app with real people too.

## Built by

[Zac Apostolopoulos](https://zacapostolopoulos.com). You can use, read, change and share UserStumble for free. You cannot sell it or turn it into a competing product.

Something broken, or got an idea? Email [tryuserstumble@gmail.com](mailto:tryuserstumble@gmail.com).

[What's new](CHANGELOG.md) · [Guide for AI assistants](docs/GUIDE.md) · [Terms](legal/TERMS.md) · [Privacy](legal/PRIVACY.md) · [Notices](docs/NOTICES.md) · [Licence](LICENSE.md)
