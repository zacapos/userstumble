import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod'; import fs from 'node:fs';
import { SEVERITY } from './people.js'; import { testText } from './brief.js'; import { VERSION } from './store.js'; import { address, call, ensure, openPage } from './client.js';

// The same instructions, with tool names in place of terminal commands.
const mcpWords = (t) => t.replace(/ \(--who (\w+)\)/g, ' (who: $1)').replace('with --circle:', 'with circle:').replace(/Next: userstumble look --who (\w+)/, 'Next: look, with who set to $1').replace(/run: userstumble local --url (\S+)/, 'call carry_on_here with url $1').replace(/userstumble finish --who (\w+) --result blocked --thought "..." --why "..."/, 'finish_person with who $1, result blocked and why').replace('run "userstumble connect" again', 'call wait_for_job again').replace('Run the same command again', 'Call wait_for_job again');

export async function startMcp() {
  const server = new McpServer({ name: 'userstumble', version: VERSION }, { instructions: 'Lets different kinds of people try the user\'s own app in a real browser and reports where they got stuck. Only test apps the user owns or may test. Begin with wait_for_job, which opens the owner\'s page and waits for them to press a button there. Use start_test only if they ask for one in chat.' });
  const who = z.string().describe('Which person, such as margaret');
  const text = (t) => ({ content: [{ type: 'text', text: t }] });
  const view = async (r) => ({ content: [{ type: 'text', text: r.text }, { type: 'image', data: (await fs.promises.readFile(r.shot)).toString('base64'), mimeType: 'image/jpeg' }] });
  const tool = (name, description, shape, fn) => server.registerTool(name, { description, inputSchema: shape }, async (a) => { try { return await fn(a); } catch (e) { return { ...text('Problem: ' + e.message), isError: true }; } });

  let opened = false;
  tool('wait_for_job', 'Connect to the owner\'s page and wait for them to start a test. Returns the job, or says to call this again.', { agent: z.string().optional().describe('Your name, such as Cursor') }, async (a) => {
    const s = await ensure(), wait = call('wait', { agent: a.agent, seconds: 45 }); if (!opened) { opened = true; openPage(address(s)); }
    return text(mcpWords((await wait).text));
  });
  tool('app_ready', 'The app is running on this computer, so test it again with the same people.', { test: z.string().describe('The test id from the copied fixes'), url: z.string().describe('Where it is running, like http://localhost:3000') }, async (a) => text((await call('ready', a, { startServer: true })).text));
  tool('start_test', 'Start a test of an app the user owns. Returns who is testing and how to play them.', { url: z.string(), goal: z.string().describe('What the people are trying to do'), people: z.array(who).optional(), allow_forms: z.boolean().optional().describe('Let forms really send on a live website. Only if the owner said so. Apps on this computer always allow forms.') }, async (a) => {
    const r = await call('start', { url: a.url, goal: a.goal, people: a.people, allowForms: a.allow_forms }, { startServer: true }); openPage(`${r.address}/#/test/${r.id}`); return text(mcpWords(testText(r)));
  });
  tool('look', 'See what this person can see on their screen now.', { who }, async (a) => view(await call('look', a)));
  tool('act', 'Do one thing as this person, then see the new screen.', { who, action: z.enum(['tap', 'type', 'choose', 'scroll', 'back', 'press', 'wait']), target: z.string().optional().describe('Number from the screen for tap, type and choose. up or down for scroll. enter, escape or tab for press.'), text: z.string().optional().describe('What to type or choose'), thought: z.string().describe('What they are thinking, in their own voice') }, async (a) => view(await call('act', a)));
  tool('finish_person', 'This person reached the goal, gave up, or was blocked by a robot check.', { who, result: z.enum(['done', 'gave-up', 'blocked']), thought: z.string(), why: z.string().optional().describe('Only for blocked, when a copy on this computer really cannot be used: the reason, in plain words') }, async (a) => { const r = await call('finish', a); return text(r.hold ? mcpWords(r.text) : `${r.text} ${r.waiting.length ? 'Still to go: ' + r.waiting.join(', ') : 'Everyone has finished.'}`); });
  tool('carry_on_here', 'A robot check stopped someone. The app is now running on this computer, so everyone carries on there.', { url: z.string().describe('Where it is running, like http://localhost:3000') }, async (a) => { const r = await call('local', a); return text(`${r.text}${r.next ? ` Next: look, with who set to ${r.next}` : ''}`); });
  tool('save_problem', 'Save one of the top 3 problems, tied to a step that really happened.', { who, step: z.number().int(), severity: z.enum(Object.keys(SEVERITY)), circle: z.string().optional().describe('Words on that screen to circle on the picture: the thing that confused them. Leave out to circle what they pressed.'), title: z.string().describe('One short, plain sentence, at most 90 characters'), story: z.string().describe('How that person would tell a friend, 2 to 4 sentences'), fix: z.string().describe('A fix to paste into an AI coding agent') }, async (a) => text((await call('problem', a)).text));
  tool('write_report', 'Finish the test and write the report.', { summary: z.string(), good: z.string().optional().describe('What worked well') }, async (a) => { const r = await call('report', a); return text(mcpWords(`${r.text} ${r.address}/#/test/${r.id}\n${r.next}`)); });
  await server.connect(new StdioServerTransport());
}
