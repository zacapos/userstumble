# Changelog

What changed in each version, newest first.

- First number (v2.0.0): a big change to how it works
- Middle number (v1.1.0): something new
- Last number (v1.0.2): small fixes

## v1.3.0 (2 January 2027)

- You can now say "I don't agree" to a problem. It is left out of the fixes, and your AI is told not to bring it up in later tests of that app. This came from someone who used UserStumble and disagreed with a suggestion

## v1.2.0 (25 December 2026)

- A robot check no longer ends a test. Your assistant runs a copy of your app on your computer, and everyone carries on from the same page
- The page you watch a test on no longer gets stuck. It now checks for news by itself
- If the test browser closes by itself, people now keep their place
- A slow computer is no longer mistaken for an app that froze

## v1.1.1 (25 December 2026)

- The sign-up page now says what UserStumble does. We found this by having UserStumble test itself
- The page where you connect your AI now says where to look if you do not have one

## v1.1.0 (23 December 2026)

- UserStumble now updates itself, between tests. If an update does not work, it puts the old version back
- To turn that off, run `userstumble updates off`
- The terms and privacy policy explain it, so you will be asked to agree again

## v1.0.1 (23 December 2026)

- Setup now installs the newest finished version, after every test has passed
- We can see how many times UserStumble is downloaded, but not by whom
- The website counts visits, without cookies. The privacy policy explains it, so you will be asked to agree again

## v1.0.0 (23 December 2026)

First public version.

- Six AI people, or your own, try your app in a real browser
- Up to three of the biggest problems, circled on the real screen, in a short report
- Copy the fixes to your own assistant, then the same people try again on your computer
- Easier setup: it works with the newest npm, no longer needs Git, and says what to do if Node, a browser or a permission is missing

## v0.6.1 (23 December 2026)

A big round of testing, and fixes for what it turned up.

- Links that open a new tab now work in a test. Before, nothing happened
- If your app will not open, sends people to another website, freezes or stops halfway, the page says so in plain words
- Apps that move between localhost and 127.0.0.1, or use https on your own computer, can be tested
- If UserStumble stops or is updated, the page notices, catches up and never leaves a test stuck
- Updating swaps the running copy for the new one by itself
- If your browser refuses to copy the fixes, they are shown so you can copy them yourself
- Forgot your password? The reset link works straight away, even after wrong tries
- Damaged saved files are put aside and no longer break the page

## v0.6.0 (23 December 2026)

- New licence: free to use, read, change and share, but nobody can sell it or turn it into a competing product
- Clearer terms: what you do with UserStumble is your responsibility
- Before a live app is tested, you confirm once that you own it or have permission. An AI cannot confirm it for you
- Security: the test browser now runs with its own protections on, a live site being tested cannot reach your home network, passwords typed in a test are never saved, and a bad web address can no longer stop UserStumble

## v0.5.0 (23 December 2026)

- One main button on every results screen
- Problems and fixes stay in UserStumble. "Copy the fixes" gives you one thing to paste into the assistant that has your app's code. This replaces "Fix it for me"
- After the fixes, the same people test your app on your computer by themselves. Robot checks can use their own test keys there, so they no longer end the test
- Ideas for what people should try, read from the buttons on your app
- "Your apps" on the account page, with every test you have run on each one
- Report a problem by email from the Help button
- New logo in the browser tab

## v0.4.0 (23 December 2026)

- Connecting your AI is now the first step after you sign up, in three short steps
- A short report on one page at the end of every test, which you can copy
- Robot checks ("verify you are human") are spotted and explained, not counted as someone giving up. The page gives you the words to ask your AI for a copy of your app they can test
- "Help" at the top of the page: say what went wrong in your own words
- Pictures now show boxes from other sites, like robot checks and payment forms, at the right size

## v0.3.0 (23 December 2026)

- New name: UserStumble. It was called Fake Users, and the command is now `userstumble`
- The page no longer closes itself after 2 quiet hours
- Your AI can wait in the background for up to 12 hours
- "Report a problem" link on the account page

## v0.2.0 (23 December 2026)

- Connect your AI once, then press Start on the page. No more copying a message for every test
- "Fix it for me": your AI fixes a problem in the folder you choose
- Three new people: Leo, Mei and Ruth
- Make your own person to match who your app is for
- Stop a test, and carry on if your AI drops out
- Updated terms and privacy policy

## v0.1.0 (23 December 2026)

First private version.

- Margaret, Sam and Grace try your app in a real browser
- The 3 biggest problems, each with a circled picture and a fix to copy
- Live view, past tests, light and dark
- Accounts, terms and privacy policy
- Works from the terminal or over MCP
