# Horology Codex setup

Horology has four plugins, matching the source folders under `plugins/`. Skills are maintained only in those folders; account releases are distributions.

| Source folder and plugin | Skills |
| --- | ---: |
| `horology-tools` | 1 |
| `horology-document-graph` | 1 |
| `horology-workflows` | 8 |
| `horology-specialists` | 9 |

The workflow plugin contains capture-triage, digest, planner, strategist, supervisor, template, watcher-setup and workspace-setup. The specialist plugin includes Stage 4 synthesis alongside research, data analyst, data scientist, technical, security, GTM, marketing and content skills. The obsolete `welladino-*` skill copies were removed from the workflow release. Platform-generated internal package names may differ from visible names; preserve backend identities on updates.

## Connections and verification

Install the account plugins and complete Google sign-in for the two MCP connections. Google Drive/Docs/Sheets and optional ClickUp remain separate workflow dependencies. Native ChatGPT MCP registration is required for the hosted connections: a bundled HTTPS MCP declaration alone can produce a desktop-only plugin.

For a smoke test in fresh local and cloud chats, check the 19 expected skills, then call `gateway_status` and a bounded `list_documents`. The current gateway status contains 11 callable tools plus the `tavily_advanced_search` permission; the document graph contains 21 tools. Avoid paid searches, scraping, embeddings, graph writes, syncs and run claims for connectivity checks.

## Existing local CLI connections

Local Codex also has direct MCP entries named `horology` and `horology-document-graph`. Their OAuth login can be renewed with:

```sh
codex mcp login horology --oauth-client-registration dcr
codex mcp login horology-document-graph --oauth-client-registration dcr
```

These local entries do not configure cloud connections. Avoid enabling duplicate tool sources in the same session. See [Codex plugin maintenance](codex_plugin_maintenance.md) for guarded account updates; building an archive does not publish it.

## For maintainers

Building, versioning and updating the existing account releases are intentionally kept in [Codex plugin maintenance](codex_plugin_maintenance.md). Claude has a separate distribution process in [Claude skills and connectors](claude_skills.md).
