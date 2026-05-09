import redis
import json
import os

redis_client = redis.Redis(
    host=os.getenv("REDIS_HOST", "redis"),  # 👈 AQUI
    port=6379,
    decode_responses=True
)

def cache_get(key: str):
    data = redis_client.get(key)
    return json.loads(data) if data else None

def cache_set(key: str, value, ttl=60):
    redis_client.setex(key, ttl, json.dumps(value))