"""The project's public signing keys, fetched from its JWKS address and kept in memory.

PyJWT's own client neither limits the time of a fetch nor waits after a failed one, so anyone sending unknown key ids
could keep the server fetching and its requests queued.
"""

import json
import logging
import math
import threading
import time
from collections.abc import Callable

import httpx2
import jwt

log = logging.getLogger("app")

FRESH = 300  # after this many seconds a key is refreshed, without making its request wait
KEEP = 600  # and after this many it is not used: Supabase asks not to keep keys longer than 10 minutes
COOLDOWN = 30  # no new fetch this soon after the last one began, whether it worked or not
TIME_LIMIT = 5.0  # the longest any request waits for a fetch
MAX_BYTES = 100_000


class KeysUnavailable(Exception):
    """There is no usable key set: our fault or Supabase's, never the learner's."""


def download(url: str) -> bytes:
    started = time.monotonic()
    body = bytearray()
    with httpx2.Client(timeout=TIME_LIMIT) as client, client.stream("GET", url) as response:
        if response.status_code != 200:
            raise KeysUnavailable
        # The client's timeout is per read, so a slow drip needs its own end.
        for chunk in response.iter_bytes():
            body += chunk
            if len(body) > MAX_BYTES or time.monotonic() - started > TIME_LIMIT:
                raise KeysUnavailable
    return bytes(body)


def parse(body: bytes) -> dict[str, jwt.PyJWK]:
    keys = jwt.PyJWKSet.from_dict(json.loads(body)).keys
    found = {key.key_id: key for key in keys if key.key_id and key.public_key_use in (None, "sig")}
    if not found:
        raise KeysUnavailable
    return found


class KeySet:
    def __init__(
        self,
        url: str,
        fetch: Callable[[str], bytes] = download,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.url = url
        self._fetch = fetch
        self._clock = clock
        self._lock = threading.Lock()
        self._keys: dict[str, jwt.PyJWK] = {}
        self._got = -math.inf  # when the keys above arrived
        self._tried = -math.inf  # when the last fetch began
        self._done = threading.Event()

    def get(self, kid: str) -> jwt.PyJWK | None:
        """The key of this id, or None if a good key set does not hold it."""
        with self._lock:
            now = self._clock()
            known = self._keys.get(kid) if now - self._got < KEEP else None
            if known and now - self._got < FRESH:
                return known
            if now - self._tried >= COOLDOWN:
                self._tried = now
                self._done = threading.Event()
                threading.Thread(target=self._refresh, args=(now, self._done), daemon=True).start()
            done, tried = self._done, self._tried
        if known:
            return known
        done.wait(max(0.0, tried + TIME_LIMIT - self._clock()))
        with self._lock:
            key = self._keys.get(kid) if self._clock() - self._got < KEEP else None
            # The last fetch has not brought a good set, so we cannot say that the id is wrong.
            if key is None and self._got < self._tried:
                raise KeysUnavailable
            return key

    def _refresh(self, began: float, done: threading.Event) -> None:
        try:
            keys = parse(self._fetch(self.url))
            with self._lock:
                if began == self._tried:  # a fetch that hung past a newer one is out of date
                    self._keys, self._got = keys, self._clock()
        except Exception as exc:
            log.warning("key set not fetched: %s", type(exc).__name__)
        finally:
            done.set()
