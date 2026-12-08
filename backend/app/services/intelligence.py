import re


def confidence(results):
    real = [r for r in results if not r.is_demo]
    dated = [r for r in real if r.published_at]
    return {
        "source_count": len(real),
        "demo_count": len(results) - len(real),
        "unique_domains": len(set(r.domain for r in real)),
        "source_types": len(set(r.source_type for r in real)),
        "dated_sources": len(dated),
        "latest_publication": max([r.published_at for r in dated], default=None),
        "official_sources": sum(r.official for r in real),
        "conflicts": "Not assessed — snippets alone cannot establish contradictions.",
        "note": "Evidence indicators, not a truth score. Government domains are identified by hostname; other official status is unverified.",
    }


def compare(results):
    tokens = [set(re.findall(r"[a-z]{5,}", r.description.lower())) for r in results]
    common = sorted(set.intersection(*tokens)) if tokens else []
    return {
        "sources": [
            {
                "id": r.id,
                "title": r.title,
                "url": r.url,
                "main_claims": r.description,
                "key_facts": "Not independently extracted or verified; inspect the excerpt and full source.",
                "date": r.published_at or "Not supplied",
                "type": r.source_type,
                "distinct_terms": sorted(
                    tokens[i]
                    - set().union(*(t for j, t in enumerate(tokens) if j != i))
                )[:8],
                "is_demo": r.is_demo,
            }
            for i, r in enumerate(results)
        ],
        "similarities": common[:12],
        "differences": "Distinct excerpt terms are shown for orientation; wording differences do not imply disagreement.",
        "contradictions": "Not assessed. These snippets are insufficient to establish factual contradictions.",
        "method": "Deterministic excerpt comparison — not a fact check.",
    }


def suggestions(query):
    return [
        f"{query} explained simply",
        f"{query} benefits and limitations",
        f"{query} practical examples",
        f"{query} research evidence",
        f"{query} alternatives",
    ]
