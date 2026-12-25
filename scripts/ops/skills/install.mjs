#!/usr/bin/env node
// Install the Horology skills into Claude Code or Codex from this clone, with no account upload.
//
//   node scripts/ops/skills/install.mjs --agent claude|codex [--dry-run] [--json] [--bin PATH] [--output DIR]
//
// Builds plugin folders and a local marketplace in plugins/dist/local/<agent>/ (git-ignored), then
// adds that marketplace and its plugins with the program's own CLI. Rerun after pulling to update.
// Only the "horology-local" marketplace and its plugins are touched.
// Exit codes: 0 installed (or dry run finished), 3 the program isn't on this computer, 1 failed.
import { spawnSync } from 'node:child_process';
import { accessSync, constants, existsSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const BUILDER = join(REPO, 'scripts/ops/skills/build_local_plugins.py');
const PLUGINS = ['horology-workflows', 'horology-specialists', 'horology-document-graph', 'horology-tools'];
const MARKETPLACE = 'horology-local';
const TITLES = { claude: 'Claude Code', codex: 'Codex' };
const APP_CODEX = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex';

const options = { agent: '', dryRun: false, json: false, bin: '', output: '' };

function finish(code, installed, detail) {
  const result = { ok: code === 0, agent: options.agent, installed, detail };
  if (options.json) console.log(JSON.stringify(result));
  else (code === 0 ? console.log : console.error)(detail);
  process.exit(code);
}

function parse(argv) {
  const values = { '--agent': 'agent', '--bin': 'bin', '--output': 'output' };
  options.json = argv.includes('--json');
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--dry-run') options.dryRun = true;
    else if (argv[i] === '--json') continue;
    else if (values[argv[i]] && argv[i + 1]) options[values[argv[i]]] = argv[i += 1];
    else throw new Error(`Unknown or incomplete option: ${argv[i]}`);
  }
  if (!TITLES[options.agent]) throw new Error('Use --agent claude or --agent codex.');
}

function runnable(path) {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch { return false; }
}

function find(name) {
  return (process.env.PATH || '').split(delimiter).filter(Boolean).map((d) => join(d, name)).find(runnable);
}

function run(program, args) {
  const done = spawnSync(program, args, { encoding: 'utf8', cwd: REPO, stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 });
  if (done.error || done.status !== 0) {
    const reason = done.error?.message || (done.stderr || done.stdout).trim() || `exit ${done.status}`;
    throw new Error(`${[program, ...args].join(' ')}: ${reason.slice(-600)}`);
  }
  return done.stdout;
}

const real = (path) => { try { return realpathSync(path); } catch { return path; } };

// Claude Code reads a local marketplace in place or from a versioned cache, depending on its release.
// "update" covers the second case; the version changes whenever the built files change.
function installClaude(bin, output) {
  run(bin, ['plugin', 'marketplace', 'add', output]);
  run(bin, ['plugin', 'marketplace', 'update', MARKETPLACE]);
  for (const name of PLUGINS) {
    run(bin, ['plugin', 'install', `${name}@${MARKETPLACE}`, '--scope', 'user']);
    run(bin, ['plugin', 'update', `${name}@${MARKETPLACE}`, '--scope', 'user']);
  }
  return JSON.parse(run(bin, ['plugin', 'list', '--json']))
    .filter((p) => p.scope === 'user').map((p) => ({ id: p.id, enabled: p.enabled }));
}

function installCodex(bin, output) {
  const { marketplaces } = JSON.parse(run(bin, ['plugin', 'marketplace', 'list', '--json']));
  const known = marketplaces.find((m) => m.name === MARKETPLACE);
  // Codex refuses the same marketplace name from a new folder, which happens when the clone moves.
  if (known && real(known.root) !== real(output)) run(bin, ['plugin', 'marketplace', 'remove', MARKETPLACE]);
  run(bin, ['plugin', 'marketplace', 'add', output]);
  for (const name of PLUGINS) run(bin, ['plugin', 'add', `${name}@${MARKETPLACE}`]);
  return JSON.parse(run(bin, ['plugin', 'list', '--json'])).installed
    .map((p) => ({ id: p.pluginId, enabled: p.enabled }));
}

function main() {
  parse(process.argv.slice(2));
  const { agent } = options;
  const title = TITLES[agent];
  const bin = options.bin ? resolve(options.bin) : find(agent);
  if (!bin || !runnable(bin)) {
    const inApp = agent === 'codex' && !options.bin && existsSync(APP_CODEX);
    finish(3, [], `The ${agent} command was not found.${inApp
      ? ` The ChatGPT app includes one. To use it, run: node scripts/ops/skills/install.mjs --agent codex --bin ${APP_CODEX}`
      : ` Install ${title}, then run this again.`}`);
  }
  const output = resolve(options.output || join(REPO, 'plugins/dist/local', agent));
  if (options.dryRun) {
    const skills = PLUGINS.flatMap((p) => readdirSync(join(REPO, 'plugins', p, 'skills'))
      .filter((s) => existsSync(join(REPO, 'plugins', p, 'skills', s, 'SKILL.md'))));
    finish(0, [], `Dry run, nothing changed. Would build ${skills.length} skills into ${output}, add it to ${title} `
      + `as the ${MARKETPLACE} marketplace, and install or update ${PLUGINS.join(', ')} for this user. Skills: ${skills.join(', ')}.`);
  }
  const python = find('python3');
  if (!python) throw new Error('Python 3 is needed to build the skills. Install it, then run this again.');
  const built = JSON.parse(run(python, [BUILDER, agent, output]));
  const listed = (agent === 'claude' ? installClaude : installCodex)(bin, output);
  const missing = PLUGINS.filter((name) => !listed.some((p) => p.id === `${name}@${MARKETPLACE}`));
  if (missing.length) throw new Error(`${title} did not list ${missing.join(', ')} after the install.`);
  const off = PLUGINS.filter((name) => listed.some((p) => p.id === `${name}@${MARKETPLACE}` && !p.enabled));
  const skills = Object.values(built.plugins).flat();
  finish(0, skills, `${skills.length} Horology skills are installed in ${title}. Start a new session to use them.`
    + (off.length ? ` Turned off in ${title}, and left that way: ${off.join(', ')}.` : '')
    + ` If you also uploaded Horology skills to ${agent === 'claude' ? 'claude.ai' : 'ChatGPT'}, each may appear twice. Remove or turn off one copy.`);
}

try {
  main();
} catch (error) {
  finish(1, [], `Skills were not installed. ${error.message}`);
}
