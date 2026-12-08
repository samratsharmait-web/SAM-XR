from fastapi import APIRouter, Depends, HTTPException, Response, Query
from sqlalchemy import select, delete, func
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.models.entities import (
    SearchHistory,
    SavedSearch,
    Favorite,
    SearchJourney,
    JourneyItem,
    Workspace,
    WorkspaceItem,
)
from app.schemas.contracts import (
    SearchInput,
    FavoriteInput,
    NameInput,
    JourneyItemInput,
    WorkspaceItemInput,
)
from app.auth.security import current_user
from app.services.context import contexts

router = APIRouter(tags=["Personal workspace"])


def serialize(row):
    return {
        col.name: getattr(row, col.name)
        for col in row.__table__.columns
        if col.name != "user_id"
    }


def owned(db, model, id, user):
    row = db.scalar(select(model).where(model.id == id, model.user_id == user.id))
    if row is None:
        raise HTTPException(404, "Item not found")
    return row


def list_rows(db, model, user, limit=100, offset=0):
    return [
        serialize(r)
        for r in db.scalars(
            select(model)
            .where(model.user_id == user.id)
            .order_by(model.id.desc())
            .limit(limit)
            .offset(offset)
        )
    ]


@router.get("/history")
def history(
    user=Depends(current_user),
    db: Session = Depends(get_db),
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    return list_rows(db, SearchHistory, user, limit, offset)


@router.delete("/history", status_code=204)
def clear_history(user=Depends(current_user), db: Session = Depends(get_db)):
    db.execute(delete(SearchHistory).where(SearchHistory.user_id == user.id))
    db.commit()
    contexts.clear_user(user.id)
    return Response(status_code=204)


@router.get("/usage")
def usage(user=Depends(current_user), db: Session = Depends(get_db)):
    return {
        key: db.scalar(
            select(func.count()).select_from(model).where(model.user_id == user.id)
        )
        for key, model in [
            ("history", SearchHistory),
            ("saved", SavedSearch),
            ("favorites", Favorite),
            ("journeys", SearchJourney),
            ("workspaces", Workspace),
        ]
    }


def add_collection(path, model, schema):
    def listing(
        user=Depends(current_user),
        db: Session = Depends(get_db),
        limit: int = Query(100, ge=1, le=200),
        offset: int = Query(0, ge=0),
    ):
        return list_rows(db, model, user, limit, offset)

    def create(body, user=Depends(current_user), db: Session = Depends(get_db)):
        row = model(user_id=user.id, **body.model_dump(mode="json"))
        db.add(row)
        db.commit()
        return serialize(row)

    create.__annotations__["body"] = schema

    def remove(id: int, user=Depends(current_user), db: Session = Depends(get_db)):
        db.delete(owned(db, model, id, user))
        db.commit()
        return Response(status_code=204)

    router.add_api_route(
        path, listing, methods=["GET"], name=f"list_{model.__tablename__}"
    )
    router.add_api_route(
        path,
        create,
        methods=["POST"],
        status_code=201,
        name=f"create_{model.__tablename__}",
    )
    router.add_api_route(
        path + "/{id}",
        remove,
        methods=["DELETE"],
        status_code=204,
        name=f"delete_{model.__tablename__}",
    )


add_collection("/saved-searches", SavedSearch, SearchInput)
add_collection("/favorites", Favorite, FavoriteInput)
add_collection("/journeys", SearchJourney, NameInput)
add_collection("/workspaces", Workspace, NameInput)


def add_container_routes(path, model, child, schema, fk):
    def detail(id: int, user=Depends(current_user), db: Session = Depends(get_db)):
        row = owned(db, model, id, user)
        return {**serialize(row), "items": [serialize(i) for i in row.items]}

    def rename(
        id: int,
        body: NameInput,
        user=Depends(current_user),
        db: Session = Depends(get_db),
    ):
        row = owned(db, model, id, user)
        row.name = body.name
        db.commit()
        return serialize(row)

    def add_item(
        id: int, body, user=Depends(current_user), db: Session = Depends(get_db)
    ):
        owned(db, model, id, user)
        data = body.model_dump(mode="json")
        if child is JourneyItem and data.get("parent_id"):
            parent = db.scalar(
                select(JourneyItem).where(
                    JourneyItem.id == data["parent_id"], JourneyItem.journey_id == id
                )
            )
            if not parent:
                raise HTTPException(422, "Parent must belong to this journey")
        row = child(**{fk: id}, **data)
        db.add(row)
        db.commit()
        return serialize(row)

    add_item.__annotations__["body"] = schema

    def delete_item(
        id: int, item_id: int, user=Depends(current_user), db: Session = Depends(get_db)
    ):
        owned(db, model, id, user)
        item = db.scalar(
            select(child).where(child.id == item_id, getattr(child, fk) == id)
        )
        if not item:
            raise HTTPException(404, "Item not found")
        db.delete(item)
        db.commit()
        return Response(status_code=204)

    router.add_api_route(path + "/{id}", detail, methods=["GET"], name=f"get_{path}")
    router.add_api_route(
        path + "/{id}", rename, methods=["PATCH"], name=f"rename_{path}"
    )
    router.add_api_route(
        path + "/{id}/items",
        add_item,
        methods=["POST"],
        status_code=201,
        name=f"add_{path}_item",
    )
    router.add_api_route(
        path + "/{id}/items/{item_id}",
        delete_item,
        methods=["DELETE"],
        status_code=204,
        name=f"delete_{path}_item",
    )


add_container_routes(
    "/journeys", SearchJourney, JourneyItem, JourneyItemInput, "journey_id"
)
add_container_routes(
    "/workspaces", Workspace, WorkspaceItem, WorkspaceItemInput, "workspace_id"
)
