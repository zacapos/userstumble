import test from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path';
import { base } from './helpers.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js'; import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

test('an agent without a terminal can run a whole test over MCP', async () => {
  const c = new Client({ name: 'test', version: '1' });
  await c.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(import.meta.dirname, '../bin/userstumble.js'), 'mcp'], env: { ...process.env } }));
  try {
    const use = async (name, a) => { const r = await c.callTool({ name, arguments: a }); assert.ok(!r.isError, r.content[0].text); return r.content; };
    assert.deepEqual((await c.listTools()).tools.map((t) => t.name).sort(), ['act', 'app_ready', 'carry_on_here', 'finish_person', 'look', 'save_problem', 'start_test', 'wait_for_job', 'write_report']);
    assert.match((await use('start_test', { url: base, goal: 'Sign up', people: ['sam'] }))[0].text, /Sam, 22/);
    const seen = await use('look', { who: 'sam' }); assert.equal(seen[1].type, 'image');
    await use('act', { who: 'sam', action: 'scroll', target: 'down', thought: 'Too long.' });
    await use('finish_person', { who: 'sam', result: 'gave-up', thought: 'Nah, I am out of here.' });
    await use('save_problem', { who: 'sam', step: 1, severity: 'slows', title: 'Too long', story: 'I opened it, saw a wall of words with no button, and closed it before I found out what it does.', fix: 'Cut the first screen down to one sentence.' });
    assert.match((await use('write_report', { summary: 'Sam left after one screen because there was too much to read.' }))[0].text, /#\/test\/[\s\S]*Do not list the problems[\s\S]*call wait_for_job/);
  } finally { await c.close(); }
});
