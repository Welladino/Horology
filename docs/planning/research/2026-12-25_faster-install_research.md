# Research Brief

## Topic
- faster-install

## Question
- Setting up Horology is slow even when Claude Code or Codex does it. Where does the time go, and what would make it faster?

## Summary
- The commands are not the slow part. Cloning, `npm install` and the script tests take under 10 seconds together.
- The time goes on hand steps, on accounts and keys for MCP, and on an agent working through long guides, some written for the founder's own setup.
- Recommended: one `horology setup` command with two levels. **Local** gives a working setup on one computer. **Cloud** is a later upgrade for cloud agent sessions.
- The install is currently broken for new users: the setup prompt clones `main`, which doesn't have the agent guide or the deploy script.

## Sources
- Timed on the founder's Mac, 25 Dec 2026, one run each: clone 1.4 s, `npm install` 5.8 s (empty cache), Apps Script tests 0.5 s. MCP image builds were not timed, because Docker wasn't running. No full install was timed.
- Repository on `feat/pages-frontend`: `agent_setup.md`, `deploy.mjs`, `Setup.js`, `SheetCheck.js`, `Mcp.js`, the MCP Compose files and `alembic/versions`.
- [Fewer setup steps](2026-12-23_fewer-setup-steps_research.md), which covers the Apps Script half, and [Self-hosted Horology](2026-12-23_self-hosted-horology_research.md).
- Claude Code: [install plugins](https://code.claude.com/docs/en/plugins/install), [create a marketplace](https://code.claude.com/docs/en/plugins/create-marketplace). Codex: [package a plugin](https://developers.openai.com/plugins/build/plugins). Neon: [claimable Postgres](https://neon.com/docs/reference/claimable-postgres). Read through search summaries, not tried.

## Findings

### Blockers
| Problem | Effect |
| --- | --- |
| `agent_setup.md`, `deploy.mjs` and `release.json` are only on `feat/pages-frontend` | The prompt's `git clone` gets `main`, so the agent can't find its guide |
| `MCP_SYNC_ACCOUNT` in `Mcp.js` is the founder's service account | **Share for me** gives the founder's sync account access to a new user's registers and folders, which contradicts "no shared MCP" |
| `mcp_deployment.md` names the founder's Google Cloud project | A new user's agent has to stop or guess |
| The gateway's example policy holds the founder's Supabase project | It has to be edited before use |

### Where the time goes
| Part | Now | Cause |
| --- | --- | --- |
| Pipeline and script | Copy a Sheet, find the Script ID, run two functions in the editor, open a menu | Setup can't create the Sheet or its triggers |
| Skills | Build 17 zips and upload each one | Nothing in `plugins/` can be installed by Claude Code |
| MCP | Neon, OpenRouter, Tavily and Firecrawl accounts; three database passwords; migrations; two image builds | No installer; images aren't published |
| Agent's reading | About 1,600 words of guide, then several runbooks | Steps are prose rather than one command |

### Options
| Option | Saves | Costs | Limits |
| --- | --- | --- | --- |
| A. Setup creates the Pipeline and the workspace builds its tabs | Most Sheet and editor steps | Medium | Needs the three tests in the fewer-steps brief |
| B. Publish the skills as Claude Code and Codex plugins, with the local MCP addresses included | The 17 uploads and hand-added connectors | Small | claude.ai cloud sessions still need uploads |
| C. One Compose file with Postgres and pgvector, migrations and both services, from published images | Neon account, passwords, migrations by hand, image builds | Medium | Needs Docker; data lives on one computer and needs backups |
| D. Same, with a claimable Neon database instead | Neon sign-up at the start | Small on top of C | Expires after 72 hours unless claimed; claiming resets the password; pgvector unconfirmed |
| E. One `horology setup` command that runs A to C, can resume, and checks each result | The agent's reading and guessing | Medium | Depends on A to C |
| F. Hosted, shared service | Nearly everything | Large | Already rejected: users own their data and infrastructure |

- C keeps the guarantees that made MCP required, because run claims and IDs still live in Postgres. CI already runs the migrations on `pgvector/pgvector:0.8.0-pg16`.
- Keys can come later. The gateway reports a missing provider key when a tool needs it. The graph needs the OpenRouter key only for embeddings and AI calls; that claims work without it is read from the code, not tested.

## Recommendation
1. Fix the blockers first: get the setup files onto `main`, and stop **Share for me** using the founder's account.
2. Build B and C. They don't depend on Google's behaviour and remove the least-documented part.
3. Test A's three unknowns on a spare Google account, then build it.
4. Wrap them in E, so the pasted prompt becomes "run this command and help me through its stops".
5. Time a full install on a clean account before and after.

## Decided on 25 December 2026
- Local first. Google Cloud, and so cloud sessions, is a later upgrade.
- The gateway is optional at first.
- `feat/pages-frontend` is treated as `main`, and will be merged.
- **Share for me** is removed. See the [note](../notes/2026-12-25_own-services-and-identifiers_note.md).

## Open Questions
- Local Postgres or Neon as the default database?
