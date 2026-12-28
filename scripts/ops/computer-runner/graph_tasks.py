"""Graph tasks from the Knowledge page, run with this computer's own document-graph sign-in.

No agent and no model tokens are involved: the worker calls graph tools directly.
- "sync" starts the Document Index sync (`sync_graph`). The sync runs in the cloud and writes its
  results to the Document Index itself.
- "map" reads the most-mentioned entities with their relationships and a few documents naming each,
  and sends them to the workspace, which writes the Entity links and Entity sources tabs.
"""
import asyncio

MAP_ENTITIES = 200  # list_entities returns at most 200, most documents first
SOURCES_PER_ENTITY = 3
CONCURRENCY = 4


async def entity_map(graph, limit=MAP_ENTITIES):
    """Links (one per relationship, both ends named) and sources for the top entities."""
    entities = await graph("list_entities", limit=limit) or []
    buckets = {e["id"]: e.get("bucket", "") for e in entities}
    gate = asyncio.Semaphore(CONCURRENCY)

    async def card(entity):
        async with gate:
            return await graph("entity_documents", entity_id=entity["id"], limit=SOURCES_PER_ENTITY)

    cards = await asyncio.gather(*(card(e) for e in entities))
    links, sources, seen = [], [], set()
    for entity, info in zip(entities, cards):
        info = info or {}
        buckets.setdefault(entity["id"], info.get("bucket", ""))
        for rel in info.get("relationships") or []:
            other = rel.get("entity_id")
            if not other:
                continue
            outgoing = rel.get("direction") != "incoming"
            from_id, to_id = (entity["id"], other) if outgoing else (other, entity["id"])
            from_name, to_name = (entity["name"], rel.get("entity", "")) if outgoing else (rel.get("entity", ""), entity["name"])
            key = (from_id, rel.get("relation", ""), to_id)
            if key in seen:
                continue
            seen.add(key)
            links.append({"fromId": from_id, "from": from_name, "relation": rel.get("relation", ""),
                          "toId": to_id, "to": to_name, "passages": rel.get("evidence", 0)})
        named = set()
        for mention in info.get("mentions") or []:
            if mention.get("document_id") in named:
                continue
            named.add(mention.get("document_id"))
            sources.append({"entityId": entity["id"], "entity": entity["name"], "title": mention.get("title", ""),
                            "type": mention.get("doc_type", ""), "url": mention.get("drive_url") or ""})
    for link in links:
        link["fromBucket"] = buckets.get(link["fromId"], "")
        link["toBucket"] = buckets.get(link["toId"], "")
    return {"entities": len(entities), "links": links, "sources": sources}


async def run_graph_task(queue, graph_session, task):
    """Run one task and report it. A failure is reported, never raised, so the runner keeps going."""
    kind, ticket = task.get("kind"), task.get("ticket")
    try:
        async with graph_session() as graph:
            if kind == "sync":
                result = await graph("sync_graph") or {}
                if result.get("started") is False:
                    wait = result.get("retry_after_seconds")
                    message = "A sync is already running" + (f"; try again in {int(wait) // 60 + 1} min" if wait else "") + "."
                    if result.get("reason") == "needs_cloud":
                        message = result.get("next_step") or "Syncing documents needs the Google Cloud setup."
                    await queue("graph-report", ticket=ticket, state="failed", message=message)
                else:
                    await queue("graph-report", ticket=ticket, state="done",
                                message="Sync started. Graph Sync Status fills in as documents finish.")
            elif kind == "map":
                snapshot = await entity_map(graph)
                await queue("graph-map", ticket=ticket, state="done", links=snapshot["links"], sources=snapshot["sources"],
                            message=f"Map refreshed: {snapshot['entities']} entities, {len(snapshot['links'])} links.")
            else:
                await queue("graph-report", ticket=ticket, state="failed", message="This runner doesn't know that task.")
                return "unknown"
        return kind
    except Exception as error:
        try:
            await queue("graph-report", ticket=ticket, state="failed",
                        message="This computer could not finish it: " + (str(error) or type(error).__name__)[:300])
        except Exception:  # nosec B110: the workspace is unreachable; the task is already failed here
            pass
        return "failed"
