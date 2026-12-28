# Implementation Note

## Topic
- custom-mcp-services

## Context
- The MCP page listed two fixed services, the document graph and the gateway. The gateway was built for one person's own use, so new users saw an entry they had no reason to set up.
- People had nowhere to keep their other MCP services.

## Decision
- **The document graph is the only built-in entry.** The gateway becomes an ordinary entry in the owner's own list. Its code stays in the repository, and its sign-in is unchanged.
- **Each owner keeps a list of up to 20 services** in their own script, with a name, an address, what it is for and whether it needs a token.
- **No tokens are stored.** Addresses with a query string are refused, because keys are often put there. The commands show a placeholder that the person fills in.
- **The connection name is set once**, from the first name, so renaming a service never breaks Claude's or Codex's connection.
- **The list doesn't connect or authorize anything.** Agents see a service only after the person connects it in Claude or Codex.
- **The computer checks treat the gateway as optional.** **Check now** lists it only once it's added. The checks also find a document graph on this computer in Codex, by its name, and don't ask for a sign-in it doesn't have.
- **Still release 2**, which isn't published yet. With a script that lacks the list, the page asks for an update instead of offering **Add service**.

## Evidence
- `tests/test-mcp.cjs` covers adding, renaming, removing, refused addresses, the gateway's move, and one dead address not hiding the others.
- Not tried in a live workspace yet.
