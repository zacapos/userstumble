#!/usr/bin/env node
// Checked before anything else is loaded, so an old Node gets a clear message instead of a crash.
if (Number(process.versions.node.split('.')[0]) < 20) {
  console.error('UserStumble needs Node 20 or newer. This computer has Node ' + process.versions.node + '. Get the newest one from https://nodejs.org, then try again.');
  process.exit(1);
}
import('../src/cli.js');
