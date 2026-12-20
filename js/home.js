const homeState = {
  today: getSeoulToday(),
  year: 0,
  month: 0,
  availability: {},
  schedule: null,
};

function currentMonthFromToday() {
  const { year, month } = parseDateKey(homeState.today);
  homeState.year = year;
  homeState.month = month;
}

function renderHomeCalendar() {
  renderCalendar(document.getElementById('calendar'), {
    year: homeState.year,
    month: homeState.month,
    today: homeState.today,
    availability: homeState.availability,
    schedule: homeState.schedule,
    mode: 'home',
    onPrev: () => changeHomeMonth(-1),
    onNext: () => changeHomeMonth(1),
    onBadgeClick: openDaySheet,
  });
}

async function loadHomeMonth() {
  const monthKey = toMonthKey(homeState.year, homeState.month);
  try {
    homeState.availability = await fetchAvailability(monthKey);
  } catch (err) {
    homeState.availability = {};
    showToast(err.message || '가능 일정을 불러오지 못했어요', true);
  }
  renderHomeCalendar();
}

async function changeHomeMonth(delta) {
  const next = shiftMonth(homeState.year, homeState.month, delta);
  homeState.year = next.year;
  homeState.month = next.month;
  await loadHomeMonth();
}

function openDaySheet(dateKey, dayMap) {
  const sheet = document.getElementById('detail-sheet');
  const title = document.getElementById('sheet-title');
  const body = document.getElementById('sheet-body');
  title.textContent = `${formatMonthDay(dateKey)} 상세`;
  body.innerHTML = '';

  const list = document.createElement('div');
  list.className = 'slot-list';

  TIME_SLOTS.forEach((slot) => {
    const names = slotAvailableNames(dayMap, slot.id);
    const item = document.createElement('div');
    item.className = 'slot-item is-static';

    const heading = document.createElement('strong');
    heading.textContent = `${slot.label} · ${names.length}명 가능`;
    item.appendChild(heading);

    const groups = { ok: [], no: [], none: [] };
    MEMBERS.forEach((member) => {
      groups[getMemberStatus(dayMap, member, slot.id)].push(member);
    });

    const status = document.createElement('div');
    status.className = 'status-groups';
    status.innerHTML = `
      <div class="status-ok">가능: ${groups.ok.join(', ') || '없음'}</div>
      <div class="status-no">불가: ${groups.no.join(', ') || '없음'}</div>
      <div class="status-none">미등록: ${groups.none.join(', ') || '없음'}</div>
    `;
    item.appendChild(status);
    list.appendChild(item);
  });

  body.appendChild(list);
  openSheet(sheet);
}

async function initHome() {
  initLayout();
  currentMonthFromToday();
  document.getElementById('sheet-close').addEventListener('click', () => {
    closeSheet(document.getElementById('detail-sheet'));
  });

  try {
    homeState.schedule = await fetchSchedule();
    document.getElementById('next-banner').textContent = formatBannerText(homeState.schedule);
  } catch {
    homeState.schedule = null;
  }

  await loadHomeMonth();

  if (sessionStorage.getItem('starcal-saved') === '1') {
    sessionStorage.removeItem('starcal-saved');
    showToast('가능 시간을 등록했어요');
  }
}

initHome();
