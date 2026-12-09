# claude-ban-exporter

Открытая **100% офлайн-утилита** (MIT, 0 зависимостей, 0 сетевых запросов) для экстренного сохранения истории из **Claude (`Settings → Privacy → Export Data`)** и локальных сессий **Claude Code (`~/.claude/projects/*.jsonl`)** с конвертацией в чистый Markdown и компактные индекс-файлы:

- `chats/*.md` — полные читаемые диалоги, отсортированные по дате;
- `AGENTS.md` — готовый компактный индекс для **OpenAI Codex CLI**, **DeepSeek Harness (`dsh`)** и **OpenCode**;
- `GEMINI.md` — готовый индекс для **Google Antigravity (`agy`)** и **Gemini CLI**;
- `INDEX.md` — единое оглавление.

### Почему это важно

1. После блокировки или запроса KYC у вас обычно есть всего **24 часа**, чтобы скачать архив через `Export Data` — а закрытым платным сервисам миграции многие разработчики справедливо не доверяют историю рабочих репозиториев.
2. Корневые `AGENTS.md` / `GEMINI.md` специально формируются как **короткое стабильное оглавление на английском** со ссылками на `chats/*.md` — чтобы не ломать префикс Prompt Caching и не платить лишний «налог на кириллицу» (+30–54% токенов).

> Подробный Q&A про KYC в Claude, апелляции, чарджбек и переезд на API-шлюзы без привязки личного аккаунта: **[RULLM.ORG/qa/claude-kyc-pasport-prava-razblokirovka/](https://rullm.org/qa/claude-kyc-pasport-prava-razblokirovka/)**

---

## Быстрый старт (Node.js 18+, 100% офлайн)

```bash
git clone https://github.com/kasaraexp/claude-ban-exporter.git
cd claude-ban-exporter

# 1. Конвертировать conversations.json из архива Claude Export Data
node ./bin/cli.mjs --export-json ./conversations.json --out ./claude-backup

# 2. Конвертировать локальные сессии Claude Code (~/.claude/projects)
node ./bin/cli.mjs --claude-projects ~/.claude/projects --out ./claude-backup

# 3. Объединить оба источника в одну базу знаний
node ./bin/cli.mjs \
  --export-json ./conversations.json \
  --claude-projects ~/.claude/projects \
  --out ./claude-backup
```

## Что делать после экспорта

- [Q&A: Claude KYC, загранпаспорт, апелляция, Visa Chargeback и работа без KYC](https://rullm.org/qa/claude-kyc-pasport-prava-razblokirovka/)
- [Q&A: «Налог на кириллицу» +54% и как не ломать Prompt Caching](https://rullm.org/qa/claude-kirillitsa-54-prompt-caching/)
- [Аудит 18 AI API-шлюзов: нативные `/v1/messages` и `/v1/responses` + Prompt Cache](https://rullm.org/audit/)
- [Калькулятор бюджета для Codex CLI / DeepSeek Flash / Claude Opus](https://rullm.org/calculator/)

---

## English Summary

`claude-ban-exporter` is a 100% offline, zero-dependency MIT CLI that turns Anthropic `Export Data` (`conversations.json`) and local `~/.claude/projects/*.jsonl` transcripts into clean Markdown archives plus compact, Prompt-Cache-friendly `AGENTS.md` and `GEMINI.md` indexes for migrating to Codex CLI, DeepSeek Harness, OpenCode, or Antigravity.

```bash
npm test
```

## License

MIT
