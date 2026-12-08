from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.models.entities import SearchHistory
from app.auth.security import optional_user
from app.schemas.contracts import Mode, Focus, AnswerInput, CompareInput
from app.providers.search import get_search_provider
from app.providers.ai import get_ai_provider
from app.services.context import contexts
from app.services.intelligence import confidence, compare, suggestions
from app.config.settings import get_settings

router = APIRouter(tags=["Search & intelligence"])


@router.get("/search")
async def search(
    q: str = Query(min_length=1, max_length=500),
    mode: Mode = "ai",
    focus: Focus = "web",
    user=Depends(optional_user),
    db: Session = Depends(get_db),
):
    q = q.strip()
    if not q:
        raise HTTPException(422, "Enter a search query")
    results = await get_search_provider().search(q, mode, focus)
    context_id = contexts.put(q, results, user.id if user else None)
    if user and user.remember_history:
        db.add(SearchHistory(user_id=user.id, query=q, mode=mode, focus=focus))
        db.commit()
    return {
        "query": q,
        "mode": mode,
        "focus": focus,
        "results": results,
        "context_id": context_id,
        "provider": get_settings().search_provider,
        "is_demo": get_settings().search_provider == "mock",
        "confidence": confidence(results),
        "suggestions": suggestions(q),
        "map": [
            {"label": label, "query": f"{q} {label.lower()}"}
            for label in [
                "Fundamentals",
                "Applications",
                "Research",
                "Alternatives",
                "Limitations",
                "Future directions",
            ]
        ],
        
        "notice": (
            "Illustrative demo data. No live web search has been performed."
            if get_settings().search_provider == "mock"
            else (
                "Real results from SAM-XR's own search index. "
                "Coverage is limited to webpages crawled by SAM-XR."
            )
            if get_settings().search_provider == "local"
            else (
                "Results supplied by Brave Search. "
                "Summaries use result snippets, not full-page retrieval."
            )
        ),

    }


@router.post("/ai/answer")
async def answer(body: AnswerInput, user=Depends(optional_user)):
    context = contexts.get(body.context_id, user.id if user else None)
    result = await get_ai_provider().answer(
        context["query"],
        context["results"],
        body.lens,
        body.question,
        context["messages"],
    )
    if body.question:
        contexts.append(body.context_id, body.question, result["text"])
    return result


@router.post("/search/compare")
def compare_sources(body: CompareInput, user=Depends(optional_user)):
    context = contexts.get(body.context_id, user.id if user else None)
    by_id = {r.id: r for r in context["results"]}
    if any(i not in by_id for i in body.result_ids):
        raise HTTPException(422, "Select sources from this search")
    return compare([by_id[i] for i in body.result_ids])
