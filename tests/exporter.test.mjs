import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  collectClaudeCodeSessions,
  exportKnowledgeBase,
  measureCyrillicShare,
  parseAnthropicConversations,
} from '../src/exporter.mjs';

test('parseAnthropicConversations and collectClaudeCodeSessions export clean Markdown + AGENTS.md + GEMINI.md', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-exp-'));
  try {
    const convs = parseAnthropicConversations([
      {
        uuid: 'u-1',
        name: 'Платёжный микросервис FastAPI',
        created_at: '2026-11-01T10:00:00Z',
        updated_at: '2026-11-01T10:30:00Z',
        chat_messages: [
          { sender: 'human', text: 'Проверь схему идемпотентности для PostgreSQL.' },
          { sender: 'assistant', content: [{ type: 'text', text: 'Используйте UNIQUE(event_id) + SERIALIZABLE.' }] },
        ],
      },
    ]);
    assert.equal(convs.length, 1);
    assert.equal(convs[0].messages.length, 2);

    const projDir = path.join(tmp, 'projects', 'demo-repo');
    fs.mkdirSync(projDir, { recursive: true });
    fs.writeFileSync(
      path.join(projDir, 'sess1.jsonl'),
      [
        JSON.stringify({ timestamp: '2026-11-05T12:00:00Z', message: { role: 'user', content: 'Refactor auth middleware' } }),
        JSON.stringify({ timestamp: '2026-11-05T12:01:00Z', message: { role: 'assistant', content: [{ type: 'text', text: 'Done: split JWT verify.' }] } }),
      ].join('\n'),
      'utf8',
    );
    const localSessions = collectClaudeCodeSessions(path.join(tmp, 'projects'));
    assert.equal(localSessions.length, 1);

    const outDir = path.join(tmp, 'out');
    const stats = exportKnowledgeBase({ conversations: [...convs, ...localSessions], outDir });
    assert.equal(stats.conversationsExported, 2);
    assert.equal(stats.totalMessages, 4);
    assert.ok(fs.existsSync(path.join(outDir, 'AGENTS.md')));
    assert.ok(fs.existsSync(path.join(outDir, 'GEMINI.md')));
    assert.ok(fs.existsSync(path.join(outDir, 'INDEX.md')));
    assert.equal(fs.readdirSync(path.join(outDir, 'chats')).length, 2);
    assert.ok(measureCyrillicShare('Привет мир hello') > 50);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
