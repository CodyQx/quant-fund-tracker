import time
from threading import Lock


class TTLCache:
    """Simple in-memory TTL cache."""

    def __init__(self, default_ttl: int = 600):
        self._cache: dict[str, tuple[float, any]] = {}
        self._lock = Lock()
        self._default_ttl = default_ttl

    def get(self, key: str):
        with self._lock:
            entry = self._cache.get(key)
            if entry is None:
                return None
            expires_at, value = entry
            if time.time() > expires_at:
                del self._cache[key]
                return None
            return value

    def set(self, key: str, value, ttl: int = None):
        ttl = ttl if ttl is not None else self._default_ttl
        with self._lock:
            self._cache[key] = (time.time() + ttl, value)

    def delete(self, key: str):
        with self._lock:
            self._cache.pop(key, None)

    def clear(self):
        with self._lock:
            self._cache.clear()


# Global cache instances
fund_cache = TTLCache(default_ttl=3600)    # 1 hour for NAV data
search_cache = TTLCache(default_ttl=86400)  # 24 hours for search results
estimate_cache = TTLCache(default_ttl=600)  # 10 min for real-time estimates
