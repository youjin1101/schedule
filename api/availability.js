const {
  getRedis,
  availabilityKey,
  parseStoredJson,
} = require('./_lib/redis');
const {
  json,
  readBody,
  requirePassword,
  isValidMember,
  isValidDate,
  isValidMonth,
  normalizeSlots,
  handleApiError,
} = require('./_lib/auth');

function monthOf(date) {
  return date.slice(0, 7);
}

function normalizeDayMap(raw) {
  const parsed = parseStoredJson(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const day = {};
  for (const [member, slots] of Object.entries(parsed)) {
    const normalized = normalizeSlots(slots);
    if (normalized) day[member] = normalized;
  }
  return day;
}

async function readMonth(redis, month) {
  const hash = (await redis.hgetall(availabilityKey(month))) || {};
  const result = {};
  for (const [date, value] of Object.entries(hash)) {
    if (!isValidDate(date) || monthOf(date) !== month) continue;
    result[date] = normalizeDayMap(value);
  }
  return result;
}

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const month = String((req.query && req.query.month) || '');
      if (!isValidMonth(month)) {
        return json(res, 400, { error: 'month는 YYYY-MM 형식이어야 해요' });
      }
      const redis = getRedis();
      const data = await readMonth(redis, month);
      return json(res, 200, data);
    }

    if (req.method === 'POST') {
      const body = readBody(req);
      requirePassword(body);

      const member = body.member;
      if (!isValidMember(member)) {
        return json(res, 400, { error: '멤버 이름이 올바르지 않아요' });
      }

      const entries = body.entries;
      if (!Array.isArray(entries) || entries.length === 0) {
        return json(res, 400, { error: '등록할 날짜가 없어요' });
      }
      if (entries.length > 62) {
        return json(res, 400, { error: '한 번에 등록할 수 있는 날짜가 너무 많아요' });
      }

      const seen = new Set();
      const prepared = [];
      for (const entry of entries) {
        if (!entry || !isValidDate(entry.date)) {
          return json(res, 400, { error: '날짜 형식이 올바르지 않아요' });
        }
        if (seen.has(entry.date)) {
          return json(res, 400, { error: '같은 날짜가 중복되어 있어요' });
        }
        seen.add(entry.date);
        const slots = normalizeSlots(entry.slots);
        if (!slots) {
          return json(res, 400, { error: '시간대 값이 올바르지 않아요' });
        }
        prepared.push({ date: entry.date, slots });
      }

      const redis = getRedis();
      // 같은 멤버·같은 날짜는 기존 값을 덮어쓴다. 빈 배열은 그날 전체 불가로 저장한다.
      for (const entry of prepared) {
        const key = availabilityKey(monthOf(entry.date));
        const current = normalizeDayMap(await redis.hget(key, entry.date));
        current[member] = entry.slots;
        await redis.hset(key, { [entry.date]: JSON.stringify(current) });
      }

      return json(res, 200, { ok: true });
    }

    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { error: '허용되지 않은 요청이에요' });
  } catch (err) {
    return handleApiError(res, err);
  }
};
