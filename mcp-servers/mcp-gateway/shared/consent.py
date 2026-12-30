"""What a gateway connection can do, as shown on the shared consent page."""
from policy import authorize

NOTE = ("Google only confirms who you are. This doesn't give access to your Gmail or Google Drive. "
        "Reconnecting doesn't reset your credit limits.")


def gateway_consent(policy):
    """Return (sections, tool names) for the consent page from the shared access policy."""
    tools = authorize(policy, 'gateway_status')['tools']
    sections = []
    for provider, label, prefix in (("tavily", "Search the web", "tavily_"), ("firecrawl", "Read web pages", "firecrawl_")):
        if any(t.startswith(prefix) for t in tools):
            budget = policy["budgets"][provider]
            sections.append((label, f'Uses {provider.title()}, up to {budget["daily"]:,} credits a day and {budget["monthly"]:,} a month.'))
    if "publish_synthesis" in tools:
        sections.append(("Publish private pages", "Publish pages and small sites to your Cloudflare project, behind its access rules."))
    return sections, tools
