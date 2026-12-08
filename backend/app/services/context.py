from collections import OrderedDict
from time import monotonic
from secrets import token_urlsafe
from threading import RLock
from fastapi import HTTPException


class SearchContextStore:
    """Bounded single-process TTL store. Replace with Redis for multiple workers."""

    def __init__(self, max_entries=500, ttl_seconds=1800):
        self.entries = OrderedDict()
        self.max_entries = max_entries
        self.ttl = ttl_seconds
        self.lock = RLock()

    def put(self, query, results, user_id):
        with self.lock:
            for key in list(self.entries):
                if self.entries[key]["expires"] < monotonic():
                    self.entries.pop(key)
            while len(self.entries) >= self.max_entries:
                self.entries.popitem(last=False)
            key = token_urlsafe(32)
            self.entries[key] = {
                "query": query,
                "results": results,
                "user_id": user_id,
                "expires": monotonic() + self.ttl,
                "messages": [],
            }
            return key

    def get(self, key, user_id):
        with self.lock:
            entry = self.entries.get(key)
            if (
                not entry
                or entry["expires"] < monotonic()
                or entry["user_id"] != user_id
            ):
                raise HTTPException(
                    404, "Search context expired. Run your search again."
                )
            return dict(entry, messages=list(entry["messages"]))

    def append(self, key, question, answer):
        with self.lock:
            if key in self.entries:
                self.entries[key]["messages"] = (
                    self.entries[key]["messages"]
                    + [{"question": question, "answer": answer}]
                )[-6:]

    def clear_user(self, user_id):
        with self.lock:
            for key in list(self.entries):
                if self.entries[key]["user_id"] == user_id:
                    del self.entries[key]


contexts = SearchContextStore()
