from collections import OrderedDict, deque
from time import monotonic
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse
from app.config.settings import get_settings


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Per-process IP limiter. Deploy a shared Redis/gateway limiter before scaling."""

    def __init__(self, app):
        super().__init__(app)
        self.buckets = OrderedDict()

    async def dispatch(self, request, call_next):
        if request.url.path in ("/health", "/ready") or request.method == "OPTIONS":
            return await call_next(request)
        settings = get_settings()
        auth = request.url.path in ("/auth/login", "/auth/register")
        key = (request.client.host if request.client else "unknown", auth)
        now = monotonic()
        bucket = self.buckets.setdefault(key, deque())
        self.buckets.move_to_end(key)
        while len(self.buckets) > 10000:
            self.buckets.popitem(last=False)
        while bucket and bucket[0] < now - 60:
            bucket.popleft()
        limit = (
            settings.auth_rate_limit_per_minute
            if auth
            else settings.rate_limit_per_minute
        )
        if len(bucket) >= limit:
            return JSONResponse(
                {"detail": "Too many requests. Try again in a minute."},
                status_code=429,
                headers={"Retry-After": "60"},
            )
        bucket.append(now)
        return await call_next(request)
