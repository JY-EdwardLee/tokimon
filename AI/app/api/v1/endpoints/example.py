from fastapi import APIRouter, HTTPException
from typing import List, Optional
from pydantic import BaseModel

router = APIRouter()

class Item(BaseModel):
    name: str
    description: Optional[str] = None
    price: float
    tax: Optional[float] = None

# 예시 데이터
fake_items_db = [{"item_name": "Foo"}, {"item_name": "Bar"}, {"item_name": "Baz"}]

@router.get("/items/")
async def read_items(skip: int = 0, limit: int = 10):
    return fake_items_db[skip : skip + limit]

@router.get("/items/{item_id}")
async def read_item(item_id: int, q: Optional[str] = None):
    if item_id >= len(fake_items_db):
        raise HTTPException(status_code=404, detail="Item not found")
    return {"item": fake_items_db[item_id], "q": q}

@router.post("/items/")
async def create_item(item: Item):
    return {"item_name": item.name, "price": item.price}