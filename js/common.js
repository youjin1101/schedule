/** 한국 시간 기준 오늘 날짜를 YYYY-MM-DD로 반환한다. */
function getSeoulToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toDateKey(year, month, day) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function toMonthKey(year, month) {
  return `${year}-${pad2(month)}`;
}

function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return { year, month, day };
}

function formatMonthDay(dateKey) {
  const { month, day } = parseDateKey(dateKey);
  return `${month}월 ${day}일`;
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** 해당 월 1일의 요일. 0=일요일. 서울 정오를 써서 UTC 날짜가 밀리지 않게 한다. */
function weekdayOfFirst(year, month) {
  const key = toDateKey(year, month, 1);
  const utc = new Date(`${key}T12:00:00+09:00`);
  return utc.getUTCDay();
}

function shiftMonth(year, month, delta) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

/**
 * 시간대 종료 시각(한국 시간).
 * 슬롯 3·4는 다음 날 새벽이지만 선택한 날짜의 밤으로 본다.
 */
function getSlotEndMs(dateKey, slot) {
  const { year, month, day } = parseDateKey(dateKey);
  const endHour = [20, 22, 24, 26, 28][slot];
  return Date.UTC(year, month - 1, day, endHour - 9, 0, 0);
}

function isSchedulePast(schedule) {
  if (!schedule || !schedule.date || schedule.slot == null) return true;
  return Date.now() >= getSlotEndMs(schedule.date, Number(schedule.slot));
}

function formatBannerText(schedule) {
  if (!schedule || isSchedulePast(schedule)) {
    return '다음 스듀 일정 아직 미정';
  }
  const slot = TIME_SLOTS[Number(schedule.slot)];
  if (!slot) return '다음 스듀 일정 아직 미정';
  return `다음 스듀 일정 ${formatMonthDay(schedule.date)} ${slot.bannerHour}`;
}

/** 같은 시간대에 동시에 가능한 최대 인원 */
function maxConcurrent(dayMap) {
  if (!dayMap || typeof dayMap !== 'object') return 0;
  const counts = [0, 0, 0, 0, 0];
  Object.values(dayMap).forEach((slots) => {
    if (!Array.isArray(slots)) return;
    slots.forEach((slot) => {
      if (slot >= 0 && slot <= 4) counts[slot] += 1;
    });
  });
  return Math.max(...counts);
}

function getMemberStatus(dayMap, member, slot) {
  if (!dayMap || !Object.prototype.hasOwnProperty.call(dayMap, member)) {
    return 'none';
  }
  const slots = dayMap[member];
  if (Array.isArray(slots) && slots.includes(slot)) return 'ok';
  return 'no';
}

function slotAvailableNames(dayMap, slot) {
  return MEMBERS.filter((member) => getMemberStatus(dayMap, member, slot) === 'ok');
}

async function apiRequest(url, options) {
  const res = await fetch(url, options);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error((data && data.error) || '요청에 실패했어요');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function fetchAvailability(monthKey) {
  return apiRequest(`/api/availability?month=${encodeURIComponent(monthKey)}`);
}

function fetchSchedule() {
  return apiRequest('/api/schedule');
}

function postAvailability(payload) {
  return apiRequest('/api/availability', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

function postSchedule(payload) {
  return apiRequest('/api/schedule', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

let toastTimer = null;

function showToast(message, isError) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.toggle('is-error', Boolean(isError));
  toast.classList.add('is-open');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('is-open');
  }, 2400);
}

function setButtonBusy(button, busy, idleLabel) {
  if (!button) return;
  if (busy) {
    button.dataset.idleLabel = button.dataset.idleLabel || button.textContent;
    button.disabled = true;
    button.innerHTML = '<span class="loading-inline"><span class="spinner" aria-hidden="true"></span>처리 중</span>';
  } else {
    button.disabled = false;
    button.textContent = idleLabel || button.dataset.idleLabel || button.textContent;
  }
}

const focusState = {
  layer: null,
  lastFocus: null,
};

function getFocusable(root) {
  return Array.from(
    root.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => !el.hasAttribute('hidden') && el.getClientRects().length > 0);
}

function lockBody(locked) {
  document.body.classList.toggle('is-locked', locked);
}

function openLayer(layer) {
  const overlay = document.getElementById('layer-overlay');
  focusState.lastFocus = document.activeElement;
  focusState.layer = layer;
  layer.hidden = false;
  layer.classList.add('is-open');
  if (overlay) {
    overlay.hidden = false;
    overlay.classList.add('is-open');
  }
  lockBody(true);
  // 모달/시트 자체에 포커스를 두어 내용이 아래로 스크롤되지 않게 한다.
  if (typeof layer.focus === 'function') {
    layer.focus({ preventScroll: true });
  }
}

function closeLayer(layer) {
  const overlay = document.getElementById('layer-overlay');
  if (!layer) return;
  layer.classList.remove('is-open');
  layer.hidden = true;
  if (focusState.layer === layer) focusState.layer = null;
  const sidebarOpen = document.getElementById('sidebar')?.classList.contains('is-open');
  if (overlay && !sidebarOpen) {
    overlay.classList.remove('is-open');
    overlay.hidden = true;
  }
  if (!sidebarOpen) lockBody(false);
  if (focusState.lastFocus && typeof focusState.lastFocus.focus === 'function') {
    focusState.lastFocus.focus();
  }
}

function openModal(modal) {
  openLayer(modal);
}

function closeModal(modal) {
  closeLayer(modal);
}

function openSheet(sheet) {
  openLayer(sheet);
}

function closeSheet(sheet) {
  closeLayer(sheet);
}

function onGlobalKeydown(event) {
  const sidebar = document.getElementById('sidebar');
  if (event.key === 'Escape') {
    if (focusState.layer) {
      event.preventDefault();
      const layer = focusState.layer;
      if (layer.id === 'confirm-modal') {
        document.getElementById('confirm-cancel')?.click();
      } else if (layer.id === 'detail-sheet') {
        closeSheet(layer);
      } else {
        closeLayer(layer);
      }
      return;
    }
    if (sidebar?.classList.contains('is-open')) {
      closeSidebar();
    }
    return;
  }

  if (event.key !== 'Tab' || !focusState.layer) return;
  const nodes = getFocusable(focusState.layer);
  if (!nodes.length) {
    event.preventDefault();
    return;
  }
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function openSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('overlay');
  const menuBtn = document.getElementById('menu-btn');
  sidebar.classList.add('is-open');
  sidebar.setAttribute('aria-hidden', 'false');
  overlay.hidden = false;
  overlay.classList.add('is-open');
  menuBtn.setAttribute('aria-expanded', 'true');
  menuBtn.setAttribute('aria-label', '메뉴 닫기');
  lockBody(true);
  const firstLink = sidebar.querySelector('.sidebar-link');
  if (firstLink) firstLink.focus();
}

function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('overlay');
  const menuBtn = document.getElementById('menu-btn');
  sidebar.classList.remove('is-open');
  sidebar.setAttribute('aria-hidden', 'true');
  overlay.classList.remove('is-open');
  overlay.hidden = true;
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.setAttribute('aria-label', '메뉴 열기');
  if (!focusState.layer) lockBody(false);
  menuBtn.focus();
}

async function refreshBanner() {
  const banner = document.getElementById('next-banner');
  if (!banner) return null;
  try {
    const schedule = await fetchSchedule();
    banner.textContent = formatBannerText(schedule);
    return schedule;
  } catch (err) {
    banner.textContent = '다음 스듀 일정 아직 미정';
    return null;
  }
}

function initLayout() {
  const menuBtn = document.getElementById('menu-btn');
  const overlay = document.getElementById('overlay');
  const layerOverlay = document.getElementById('layer-overlay');
  const discord = document.getElementById('discord-link');
  const wiki = document.getElementById('wiki-link');

  if (discord) discord.href = DISCORD_URL;
  if (wiki) wiki.href = WIKI_URL;

  menuBtn?.addEventListener('click', () => {
    const sidebar = document.getElementById('sidebar');
    if (sidebar.classList.contains('is-open')) closeSidebar();
    else openSidebar();
  });
  overlay?.addEventListener('click', closeSidebar);
  layerOverlay?.addEventListener('click', () => {
    const layer = focusState.layer;
    if (!layer) return;
    if (layer.id === 'confirm-modal') {
      document.getElementById('confirm-cancel')?.click();
    } else if (layer.id === 'detail-sheet') {
      closeSheet(layer);
    } else {
      closeLayer(layer);
    }
  });
  document.addEventListener('keydown', onGlobalKeydown);
  refreshBanner();
}

/**
 * 세 페이지에서 재사용하는 월간 캘린더.
 * mode: home | register | pick
 */
function renderCalendar(container, options) {
  const {
    year,
    month,
    today,
    availability = {},
    schedule = null,
    mode = 'home',
    selectedDates = new Set(),
    registeredDates = new Set(),
    disabled = false,
    onPrev,
    onNext,
    onDateClick,
    onBadgeClick,
  } = options;

  container.classList.toggle('is-disabled', Boolean(disabled));
  container.innerHTML = '';

  const nav = document.createElement('div');
  nav.className = 'calendar-nav';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'icon-btn';
  prevBtn.setAttribute('aria-label', '이전 달');
  prevBtn.textContent = '‹';
  prevBtn.addEventListener('click', () => onPrev && onPrev());

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'icon-btn';
  nextBtn.setAttribute('aria-label', '다음 달');
  nextBtn.textContent = '›';
  nextBtn.addEventListener('click', () => onNext && onNext());

  const title = document.createElement('h2');
  title.className = 'calendar-month';
  title.textContent = `${year}년 ${month}월`;

  nav.append(prevBtn, title, nextBtn);

  const weekdays = document.createElement('div');
  weekdays.className = 'calendar-weekdays';
  ['일', '월', '화', '수', '목', '금', '토'].forEach((label) => {
    const span = document.createElement('span');
    span.textContent = label;
    weekdays.appendChild(span);
  });

  const grid = document.createElement('div');
  grid.className = 'calendar-grid';
  grid.setAttribute('role', 'grid');
  grid.setAttribute('aria-label', `${year}년 ${month}월 달력`);

  const firstWeekday = weekdayOfFirst(year, month);
  const totalDays = daysInMonth(year, month);

  for (let i = 0; i < firstWeekday; i += 1) {
    const empty = document.createElement('div');
    empty.className = 'day-cell is-empty';
    empty.setAttribute('aria-hidden', 'true');
    grid.appendChild(empty);
  }

  for (let day = 1; day <= totalDays; day += 1) {
    const dateKey = toDateKey(year, month, day);
    const dayMap = availability[dateKey] || null;
    const maxCount = maxConcurrent(dayMap);
    const isPast = dateKey < today;
    const isSelected = selectedDates.has(dateKey);
    const cell = document.createElement('div');
    cell.className = 'day-cell';
    cell.dataset.date = dateKey;
    cell.setAttribute('role', 'gridcell');

    if (dateKey === today) cell.classList.add('is-today');
    if (schedule && schedule.date === dateKey) cell.classList.add('is-scheduled');
    if (isSelected) cell.classList.add('is-selected');
    if (mode === 'register' && isPast) cell.classList.add('is-past');
    if (disabled) cell.classList.add('is-locked');

    if (schedule && schedule.date === dateKey) {
      const mark = document.createElement('span');
      mark.className = 'day-mark';
      mark.title = '선정된 일정';
      mark.setAttribute('aria-label', '선정된 일정');
      cell.appendChild(mark);
    }

    const num = document.createElement('span');
    num.className = 'day-num';
    num.textContent = String(day);
    cell.appendChild(num);

    if (mode === 'register' && registeredDates.has(dateKey)) {
      const dot = document.createElement('span');
      dot.className = 'reg-dot';
      dot.setAttribute('aria-label', '이미 등록한 날짜');
      cell.appendChild(dot);
    }

    if ((mode === 'home' || mode === 'pick') && maxCount > 0) {
      const badge = document.createElement('button');
      badge.type = 'button';
      badge.className = `badge badge-${maxCount}`;
      badge.textContent = `${maxCount}명`;
      badge.setAttribute('aria-label', `${formatMonthDay(dateKey)} 최대 ${maxCount}명 가능`);
      badge.addEventListener('click', (event) => {
        event.stopPropagation();
        if (mode === 'home' && onBadgeClick) onBadgeClick(dateKey, dayMap);
        if (mode === 'pick' && onDateClick) onDateClick(dateKey, dayMap);
      });
      cell.appendChild(badge);
    }

    const canClick =
      !disabled &&
      ((mode === 'register' && !isPast) || mode === 'pick' || (mode === 'home' && maxCount > 0));

    if (canClick) {
      cell.tabIndex = 0;
      cell.setAttribute(
        'aria-label',
        `${formatMonthDay(dateKey)}${isSelected ? ', 선택됨' : ''}`
      );
      const activate = () => {
        if (mode === 'home' && onBadgeClick) onBadgeClick(dateKey, dayMap);
        else if (onDateClick) onDateClick(dateKey, dayMap);
      };
      cell.addEventListener('click', activate);
      cell.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          activate();
        }
      });
    }

    grid.appendChild(cell);
  }

  container.append(nav, weekdays, grid);
}

function slotLabelList(slots) {
  if (!slots || slots.length === 0) return '전체 불가';
  return slots.map((slot) => TIME_SLOTS[slot].label).join(', ');
}
