const { Redis } = require('@upstash/redis');

/** Upstash / Vercel KV 환경변수 이름을 모두 지원한다. */
function getRedisEnv() {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  return { url, token };
}

let cached = null;

function getRedis() {
  const { url, token } = getRedisEnv();
  if (!url || !token) {
    const err = new Error('Redis 환경변수가 설정되지 않았어요');
    err.statusCode = 500;
    throw err;
  }
  if (!cached) {
    cached = new Redis({ url, token });
  }
  return cached;
}

/** 월 단위 가용 일정 해시 키. 예: avail:2026-12 */
function availabilityKey(month) {
  return `avail:${month}`;
}

const SCHEDULE_KEY = 'schedule:next';

function parseStoredJson(value) {
  if (value == null) return null;
  if (typeof value === 'object') return value;
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

module.exports = {
  getRedis,
  getRedisEnv,
  availabilityKey,
  SCHEDULE_KEY,
  parseStoredJson,
};
