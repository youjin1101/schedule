const { getRedis, SCHEDULE_KEY, parseStoredJson } = require('./_lib/redis');
const {
  json,
  readBody,
  requirePassword,
  isValidDate,
  isValidSlot,
  handleApiError,
} = require('./_lib/auth');

function normalizeSchedule(raw) {
  const parsed = parseStoredJson(raw);
  if (!parsed || typeof parsed !== 'object') return null;
  const slot = Number(parsed.slot);
  if (!isValidDate(parsed.date) || !isValidSlot(slot)) return null;
  return { date: parsed.date, slot };
}

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const redis = getRedis();
      const schedule = normalizeSchedule(await redis.get(SCHEDULE_KEY));
      return json(res, 200, schedule);
    }

    if (req.method === 'POST') {
      const body = readBody(req);
      requirePassword(body);

      const slot = Number(body.slot);
      if (!isValidDate(body.date)) {
        return json(res, 400, { error: '날짜 형식이 올바르지 않아요' });
      }
      if (!isValidSlot(slot)) {
        return json(res, 400, { error: '시간대 값이 올바르지 않아요' });
      }

      const redis = getRedis();
      // 다음 일정은 하나만 유지하고, 새로 선정하면 덮어쓴다.
      const schedule = { date: body.date, slot };
      await redis.set(SCHEDULE_KEY, JSON.stringify(schedule));
      return json(res, 200, schedule);
    }

    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { error: '허용되지 않은 요청이에요' });
  } catch (err) {
    return handleApiError(res, err);
  }
};
