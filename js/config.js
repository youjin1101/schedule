/** 고정 멤버 목록. 회원가입/로그인은 없다. */
const MEMBERS = ['대빵', '코드', '누피', '가나디', '만두', '두들'];

/**
 * 하루 5개 시간대.
 * 24시~02시, 02시~04시는 실제로는 다음 날 새벽이지만
 * 선택한 날짜의 "그날 밤"으로 저장·표시한다.
 */
const TIME_SLOTS = [
  { id: 0, label: '18시~20시', shortLabel: '18–20', bannerHour: '18시' },
  { id: 1, label: '20시~22시', shortLabel: '20–22', bannerHour: '20시' },
  { id: 2, label: '22시~24시', shortLabel: '22–24', bannerHour: '22시' },
  { id: 3, label: '24시~02시', shortLabel: '24–02', bannerHour: '24시' },
  { id: 4, label: '02시~04시', shortLabel: '02–04', bannerHour: '02시' },
];

/** 디스코드 초대 링크. 나중에 여기만 바꾸면 된다. */
const DISCORD_URL = 'https://discord.gg/shtr2W4rC';

const WIKI_URL = 'https://ko.stardewvalleywiki.com/';
