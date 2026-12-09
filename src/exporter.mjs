import fs from 'node:fs';
import path from 'node:path';

export function slugify(input, fallback = 'chat') {
  const s = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9а-яё_-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return s || fallback;
}

function extractMessageText(msg) {
  if (!msg) return '';
  if (typeof msg.text === 'string' && msg.text.trim()) return msg.text.trim();
  if (typeof msg.content === 'string' && msg.content.trim()) return msg.content.trim();
  if (Array.isArray(msg.content)) {
    return msg.content
      .map(part => {
        if (typeof part === 'string') return part;
        if (part?.type === 'text' && typeof part.text === 'string') return part.text;
        return '';
      })
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  return '';
}

export function parseAnthropicConversations(rawJson) {
  const arr = Array.isArray(rawJson) ? rawJson : Array.isArray(rawJson?.conversations) ? rawJson.conversations : [];
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const conv = arr[i];
    const msgs = Array.isArray(conv?.chat_messages) ? conv.chat_messages : [];
    const normalized = [];
    for (const m of msgs) {
      const text = extractMessageText(m);
      if (!text) continue;
      normalized.push({
        role: m.sender === 'human' || m.role === 'user' ? 'user' : 'assistant',
        createdAt: m.created_at || conv.created_at || '',
        text,
      });
    }
    if (!normalized.length) continue;
    out.push({
      id: conv.uuid || `conv-${i + 1}`,
      title: (conv.name || normalized[0].text.slice(0, 72) || `Conversation ${i + 1}`).trim(),
      createdAt: conv.created_at || normalized[0].createdAt || '',
      updatedAt: conv.updated_at || normalized[normalized.length - 1].createdAt || '',
      source: 'anthropic-export',
      messages: normalized,
    });
  }
  return out;
}

export function parseClaudeCodeJsonlFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const messages = [];
  let createdAt = '';
  let updatedAt = '';

  for (const line of lines) {
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    const ts = row.timestamp || row.created_at || '';
    if (ts && !createdAt) createdAt = ts;
    if (ts) updatedAt = ts;

    const msgObj = row.message || row;
    const roleRaw = msgObj.role || row.type || '';
    if (roleRaw !== 'user' && roleRaw !== 'assistant') continue;
    const text = extractMessageText(msgObj);
    if (!text) continue;
    messages.push({ role: roleRaw, createdAt: ts, text });
  }

  if (!messages.length) return null;
  const base = path.basename(filePath, path.extname(filePath));
  const parent = path.basename(path.dirname(filePath));
  return {
    id: base,
    title: `${parent}: ${messages[0].text.replace(/\s+/g, ' ').slice(0, 64)}`,
    createdAt,
    updatedAt,
    source: 'claude-code-jsonl',
    messages,
  };
}

export function collectClaudeCodeSessions(projectsDir) {
  const results = [];
  if (!projectsDir || !fs.existsSync(projectsDir)) return results;

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
        const parsed = parseClaudeCodeJsonlFile(full);
        if (parsed) results.push(parsed);
      }
    }
  }
  walk(projectsDir);
  return results;
}

export function measureCyrillicShare(text) {
  const letters = (text.match(/[a-zа-яё]/gi) || []).length;
  if (!letters) return 0;
  const cyrillic = (text.match(/[а-яё]/gi) || []).length;
  return Number(((cyrillic / letters) * 100).toFixed(1));
}

export function exportKnowledgeBase({ conversations, outDir, includeGemini = true }) {
  const chatsDir = path.join(outDir, 'chats');
  fs.mkdirSync(chatsDir, { recursive: true });

  const sorted = [...conversations].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const indexRows = [];
  let totalMessages = 0;
  let totalChars = 0;
  let allTextSample = '';

  for (let i = 0; i < sorted.length; i++) {
    const conv = sorted[i];
    const datePrefix = (conv.createdAt || '').slice(0, 10) || 'undated';
    const fileName = `${String(i + 1).padStart(3, '0')}-${datePrefix}-${slugify(conv.title, 'chat')}.md`;
    const relPath = `chats/${fileName}`;

    const mdLines = [
      `# ${conv.title}`,
      '',
      `- **Source**: \`${conv.source}\``,
      `- **Created**: ${conv.createdAt || 'unknown'}`,
      `- **Messages**: ${conv.messages.length}`,
      '',
      '---',
      '',
    ];

    for (const m of conv.messages) {
      totalMessages += 1;
      totalChars += m.text.length;
      if (allTextSample.length < 50000) allTextSample += '\n' + m.text;
      mdLines.push(`## ${m.role === 'user' ? 'User' : 'Assistant'}${m.createdAt ? ` (${m.createdAt})` : ''}`, '', m.text, '');
    }

    fs.writeFileSync(path.join(chatsDir, fileName), mdLines.join('\n'), 'utf8');
    indexRows.push({
      title: conv.title.replace(/\|/g, '/'),
      date: datePrefix,
      messages: conv.messages.length,
      relPath,
    });
  }

  const cyrillicPct = measureCyrillicShare(allTextSample);

  const stableIndexBody = [
    '# Project Memory Index (Migrated from Claude)',
    '',
    'This file is kept intentionally compact and stable to preserve Prompt Caching prefixes.',
    'Do NOT paste full chat transcripts here — read individual files under `chats/` on demand.',
    '',
    '## Exported Conversations',
    '',
    '| Date | Messages | Topic | File |',
    '|---|---:|---|---|',
    ...indexRows.slice(0, 100).map(r => `| ${r.date} | ${r.messages} | ${r.title} | \`${r.relPath}\` |`),
    '',
  ].join('\n');

  fs.writeFileSync(path.join(outDir, 'INDEX.md'), stableIndexBody, 'utf8');
  fs.writeFileSync(
    path.join(outDir, 'AGENTS.md'),
    `# AGENTS.md (Codex CLI / DeepSeek Harness / OpenCode)\n\n${stableIndexBody}`,
    'utf8',
  );
  if (includeGemini) {
    fs.writeFileSync(
      path.join(outDir, 'GEMINI.md'),
      `# GEMINI.md (Google Antigravity / Gemini CLI)\n\n${stableIndexBody}`,
      'utf8',
    );
  }

  return {
    outDir,
    conversationsExported: sorted.length,
    totalMessages,
    totalChars,
    cyrillicPct,
    filesGenerated: ['INDEX.md', 'AGENTS.md', ...(includeGemini ? ['GEMINI.md'] : []), `${sorted.length} files in chats/`],
  };
}
