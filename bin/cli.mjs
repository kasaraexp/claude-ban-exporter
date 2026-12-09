#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  collectClaudeCodeSessions,
  exportKnowledgeBase,
  parseAnthropicConversations,
} from '../src/exporter.mjs';

function printHelp() {
  console.log(`claude-ban-exporter v1.0.0 — 100% offline Claude Export Data & Claude Code session migrator

Usage:
  claude-ban-exporter --export-json ./conversations.json --out ./claude-backup
  claude-ban-exporter --claude-projects ~/.claude/projects --out ./claude-backup
  claude-ban-exporter --export-json ./conversations.json --claude-projects ~/.claude/projects --out ./claude-backup

Options:
  --export-json <file>       Path to conversations.json from Claude Settings -> Privacy -> Export Data
  --claude-projects <dir>    Path to local Claude Code projects folder (default fallback: ~/.claude/projects)
  --out <dir>                Output folder (default: ./claude-backup)
  --help                     Show this help

Generates:
  - chats/*.md   (full clean Markdown transcripts, 100% offline)
  - AGENTS.md    (compact cache-friendly index for Codex CLI, DeepSeek Harness & OpenCode)
  - GEMINI.md    (compact cache-friendly index for Google Antigravity / Gemini CLI)
  - INDEX.md     (master catalog)

Claude KYC Q&A, appeals & zero-KYC gateway guide: https://rullm.org/qa/claude-kyc-pasport-prava-razblokirovka/`);
}

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  printHelp();
  process.exit(0);
}

let exportJson = '';
let claudeProjects = '';
let outDir = './claude-backup';

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--export-json') exportJson = args[++i] || '';
  else if (args[i] === '--claude-projects') claudeProjects = args[++i] || '';
  else if (args[i] === '--out') outDir = args[++i] || outDir;
}

if (!exportJson && !claudeProjects) {
  const defaultProj = path.join(os.homedir(), '.claude', 'projects');
  if (fs.existsSync(defaultProj)) {
    claudeProjects = defaultProj;
  } else {
    console.error('Error: pass --export-json <conversations.json> and/or --claude-projects <dir>.\n');
    printHelp();
    process.exit(1);
  }
}

const allConversations = [];
if (exportJson) {
  const parsed = JSON.parse(fs.readFileSync(exportJson, 'utf8'));
  allConversations.push(...parseAnthropicConversations(parsed));
}
if (claudeProjects) {
  allConversations.push(...collectClaudeCodeSessions(claudeProjects));
}

if (!allConversations.length) {
  console.error('No conversations found in the provided input.');
  process.exit(1);
}

const stats = exportKnowledgeBase({ conversations: allConversations, outDir });
console.log('\n=== claude-ban-exporter complete (100% offline) ===');
console.log(JSON.stringify(stats, null, 2));
if (stats.cyrillicPct >= 30) {
  console.log(
    `\nTip: ${stats.cyrillicPct}% of exported text is Cyrillic. Keeping AGENTS.md/GEMINI.md in compact English avoids +30-54% Cyrillic token overhead and preserves Prompt Caching.`,
  );
  console.log('Details: https://rullm.org/qa/claude-kirillitsa-54-prompt-caching/\n');
}
