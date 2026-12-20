const crypto = require('crypto');

const MEMBERS = ['대빵', '코드', '누피', '가나디', '만두', '두들'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function readBody(req) {
  if (req.body == null || req.body === '') return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      const err = new Error('요청 본문을 읽을 수 없어요');
      err.statusCode = 400;
      throw err;
    }
  }
  if (typeof req.body === 'object') return req.body;
  return {};
}

/**
 * 길이가 달라도 timingSafeEqual을 쓸 수 있게 SHA-256 다이제스트를 비교한다.
 * 원문 비밀번호는 로그에 남기지 않는다.
 */
function verifyPassword(input) {
  const expected = process.env.APP_PASSWORD;
  if (!expected) {
    const err = new Error('서버 비밀번호가 설정되지 않았어요');
    err.statusCode = 500;
    throw err;
  }
  const given = input == null ? '' : String(input);
  const left = crypto.createHash('sha256').update(given, 'utf8').digest();
  const right = crypto.createHash('sha256').update(String(expected), 'utf8').digest();
  return crypto.timingSafeEqual(left, right);
}

function requirePassword(body) {
  if (!verifyPassword(body && body.password)) {
    const err = new Error('비밀번호가 달라요');
    err.statusCode = 401;
    throw err;
  }
}

function isValidMember(name) {
  return MEMBERS.includes(name);
}

function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function isValidMonth(value) {
  if (typeof value !== 'string' || !MONTH_RE.test(value)) return false;
  const month = Number(value.slice(5, 7));
  return month >= 1 && month <= 12;
}

function isValidSlot(slot) {
  return Number.isInteger(slot) && slot >= 0 && slot <= 4;
}

/** 시간대 배열을 0~4 정수만 남기고 중복을 제거한다. 빈 배열은 그날 전체 불가. */
function normalizeSlots(slots) {
  if (!Array.isArray(slots)) return null;
  const unique = [];
  for (const raw of slots) {
    const slot = Number(raw);
    if (!isValidSlot(slot)) return null;
    if (!unique.includes(slot)) unique.push(slot);
  }
  unique.sort((a, b) => a - b);
  return unique;
}

function handleApiError(res, err) {
  const status = err && err.statusCode ? err.statusCode : 500;
  const message =
    status === 500
      ? err && err.message && err.message.includes('환경변수')
        ? err.message
        : '서버에서 처리하지 못했어요'
      : err.message || '요청을 처리하지 못했어요';
  if (status === 500) {
    console.error(err);
  }
  json(res, status, { error: message });
}

module.exports = {
  MEMBERS,
  json,
  readBody,
  verifyPassword,
  requirePassword,
  isValidMember,
  isValidDate,
  isValidMonth,
  isValidSlot,
  normalizeSlots,
  handleApiError,
};
