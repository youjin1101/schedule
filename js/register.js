const registerState = {
  today: getSeoulToday(),
  year: 0,
  month: 0,
  member: '',
  step: 1,
  selectedDates: new Set(),
  dateSlots: {},
  availabilityByMonth: {},
  schedule: null,
  openCards: new Set(),
};

function initRegisterMonth() {
  const { year, month } = parseDateKey(registerState.today);
  registerState.year = year;
  registerState.month = month;
}

function showStep(step) {
  registerState.step = step;
  [1, 2, 3].forEach((n) => {
    document.getElementById(`step-${n}`).classList.toggle('is-active', n === step);
  });
  const calendarWrap = document.getElementById('calendar-wrap');
  const step2Actions = document.getElementById('step-2-actions');
  const countLine = document.getElementById('selected-count');
  const hint = document.querySelector('#calendar-wrap .hint');
  calendarWrap.hidden = step === 3;
  step2Actions.hidden = step !== 2;
  countLine.hidden = step !== 2;
  if (hint) hint.hidden = step !== 2;
  renderRegisterCalendar();
}

function currentMonthAvailability() {
  return registerState.availabilityByMonth[toMonthKey(registerState.year, registerState.month)] || {};
}

function registeredDatesForMember() {
  const set = new Set();
  const monthMap = currentMonthAvailability();
  Object.entries(monthMap).forEach(([date, dayMap]) => {
    if (dayMap && Object.prototype.hasOwnProperty.call(dayMap, registerState.member)) {
      set.add(date);
    }
  });
  return set;
}

async function ensureMonthLoaded(monthKey) {
  if (registerState.availabilityByMonth[monthKey]) {
    return registerState.availabilityByMonth[monthKey];
  }
  const data = await fetchAvailability(monthKey);
  registerState.availabilityByMonth[monthKey] = data;
  return data;
}

function renderRegisterCalendar() {
  const calendar = document.getElementById('calendar');
  renderCalendar(calendar, {
    year: registerState.year,
    month: registerState.month,
    today: registerState.today,
    availability: currentMonthAvailability(),
    schedule: registerState.schedule,
    mode: 'register',
    selectedDates: registerState.selectedDates,
    registeredDates: registeredDatesForMember(),
    disabled: !registerState.member,
    onPrev: () => changeRegisterMonth(-1),
    onNext: () => changeRegisterMonth(1),
    onDateClick: toggleDate,
  });
}

async function changeRegisterMonth(delta) {
  const next = shiftMonth(registerState.year, registerState.month, delta);
  registerState.year = next.year;
  registerState.month = next.month;
  try {
    await ensureMonthLoaded(toMonthKey(registerState.year, registerState.month));
  } catch (err) {
    showToast(err.message || '가능 일정을 불러오지 못했어요', true);
  }
  renderRegisterCalendar();
}

function updateSelectedCount() {
  const count = registerState.selectedDates.size;
  document.getElementById('selected-count').textContent = `선택한 날짜 ${count}일`;
  document.getElementById('to-step-3').disabled = count === 0;
}

function toggleDate(dateKey) {
  if (!registerState.member) return;
  if (dateKey < registerState.today) return;
  if (registerState.selectedDates.has(dateKey)) {
    registerState.selectedDates.delete(dateKey);
  } else {
    registerState.selectedDates.add(dateKey);
  }
  updateSelectedCount();
  renderRegisterCalendar();
}

function sortedSelectedDates() {
  return Array.from(registerState.selectedDates).sort();
}

function existingSlots(dateKey) {
  const monthKey = dateKey.slice(0, 7);
  const dayMap = (registerState.availabilityByMonth[monthKey] || {})[dateKey];
  if (!dayMap || !Object.prototype.hasOwnProperty.call(dayMap, registerState.member)) {
    return [];
  }
  return Array.isArray(dayMap[registerState.member]) ? [...dayMap[registerState.member]] : [];
}

async function prepareStep3() {
  const dates = sortedSelectedDates();
  const months = [...new Set(dates.map((date) => date.slice(0, 7)))];
  try {
    await Promise.all(months.map((month) => ensureMonthLoaded(month)));
  } catch (err) {
    showToast(err.message || '기존 등록 내용을 불러오지 못했어요', true);
    return;
  }

  dates.forEach((date) => {
    if (!registerState.dateSlots[date]) {
      registerState.dateSlots[date] = existingSlots(date);
    }
  });
  if (registerState.openCards.size === 0 && dates[0]) {
    registerState.openCards.add(dates[0]);
  }
  Object.keys(registerState.dateSlots).forEach((date) => {
    if (!registerState.selectedDates.has(date)) delete registerState.dateSlots[date];
  });

  renderBulkChips();
  renderDateCards();
  showStep(3);
}

function chipButton(slot, pressed, onToggle) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'chip';
  btn.textContent = TIME_SLOTS[slot].label;
  btn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
  btn.setAttribute('aria-label', TIME_SLOTS[slot].label);
  btn.addEventListener('click', () => onToggle(slot));
  return btn;
}

function renderBulkChips() {
  const wrap = document.getElementById('bulk-chips');
  wrap.innerHTML = '';
  const dates = sortedSelectedDates();
  TIME_SLOTS.forEach((slot) => {
    const allOn = dates.length > 0 && dates.every((date) => (registerState.dateSlots[date] || []).includes(slot.id));
    wrap.appendChild(
      chipButton(slot.id, allOn, () => {
        const nextOn = !allOn;
        dates.forEach((date) => {
          const set = new Set(registerState.dateSlots[date] || []);
          if (nextOn) set.add(slot.id);
          else set.delete(slot.id);
          registerState.dateSlots[date] = Array.from(set).sort((a, b) => a - b);
        });
        renderBulkChips();
        renderDateCards();
      })
    );
  });
}

function applyAllSlots(all) {
  sortedSelectedDates().forEach((date) => {
    registerState.dateSlots[date] = all ? [0, 1, 2, 3, 4] : [];
  });
  renderBulkChips();
  renderDateCards();
}

function renderDateCards() {
  const wrap = document.getElementById('date-cards');
  wrap.innerHTML = '';
  sortedSelectedDates().forEach((date) => {
    const isOpen = registerState.openCards.has(date);
    const card = document.createElement('article');
    card.className = `date-card${isOpen ? ' is-open' : ''}`;

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'date-card-toggle';
    toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    toggle.innerHTML = `<span class="date-card-title">${formatMonthDay(date)}</span><span class="date-card-summary">${slotLabelList(registerState.dateSlots[date])}</span>`;
    toggle.addEventListener('click', () => {
      const open = card.classList.toggle('is-open');
      if (open) registerState.openCards.add(date);
      else registerState.openCards.delete(date);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    const body = document.createElement('div');
    body.className = 'date-card-body';

    const chips = document.createElement('div');
    chips.className = 'chip-row';
    TIME_SLOTS.forEach((slot) => {
      const pressed = (registerState.dateSlots[date] || []).includes(slot.id);
      chips.appendChild(
        chipButton(slot.id, pressed, () => {
          const set = new Set(registerState.dateSlots[date] || []);
          if (set.has(slot.id)) set.delete(slot.id);
          else set.add(slot.id);
          registerState.dateSlots[date] = Array.from(set).sort((a, b) => a - b);
          renderBulkChips();
          renderDateCards();
        })
      );
    });

    const actions = document.createElement('div');
    actions.className = 'action-row';
    actions.style.marginTop = '10px';

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'btn';
    allBtn.textContent = '전체 시간대 가능';
    allBtn.addEventListener('click', () => {
      registerState.dateSlots[date] = [0, 1, 2, 3, 4];
      renderBulkChips();
      renderDateCards();
    });

    const noneBtn = document.createElement('button');
    noneBtn.type = 'button';
    noneBtn.className = 'btn';
    noneBtn.textContent = '전체 불가능';
    noneBtn.addEventListener('click', () => {
      registerState.dateSlots[date] = [];
      renderBulkChips();
      renderDateCards();
    });

    actions.append(allBtn, noneBtn);
    body.append(chips, actions);
    card.append(toggle, body);
    wrap.appendChild(card);
  });
}

function openConfirmModal() {
  const modal = document.getElementById('confirm-modal');
  const title = document.getElementById('confirm-title');
  const summary = document.getElementById('confirm-summary');
  const password = document.getElementById('confirm-password');
  const error = document.getElementById('confirm-error');

  title.textContent = `${registerState.member}님, 게임 참여 가능 시간 등록합니다!`;
  summary.innerHTML = '';
  sortedSelectedDates().forEach((date) => {
    const li = document.createElement('li');
    li.textContent = `${formatMonthDay(date)} · ${slotLabelList(registerState.dateSlots[date])}`;
    summary.appendChild(li);
  });
  password.value = '';
  error.textContent = '';
  openModal(modal);
  password.focus();
}

function closeConfirmModal() {
  const modal = document.getElementById('confirm-modal');
  document.getElementById('confirm-password').value = '';
  document.getElementById('confirm-error').textContent = '';
  closeModal(modal);
}

async function submitRegister() {
  const okBtn = document.getElementById('confirm-ok');
  const cancelBtn = document.getElementById('confirm-cancel');
  const passwordInput = document.getElementById('confirm-password');
  const error = document.getElementById('confirm-error');
  const password = passwordInput.value;

  setButtonBusy(okBtn, true);
  cancelBtn.disabled = true;
  error.textContent = '';

  try {
    await postAvailability({
      password,
      member: registerState.member,
      entries: sortedSelectedDates().map((date) => ({
        date,
        slots: registerState.dateSlots[date] || [],
      })),
    });
    sessionStorage.setItem('starcal-saved', '1');
    window.location.href = 'index.html';
  } catch (err) {
    if (err.status === 401) {
      error.textContent = '비밀번호가 달라요';
      passwordInput.value = '';
      passwordInput.focus();
    } else {
      showToast(err.message || '저장하지 못했어요', true);
    }
  } finally {
    setButtonBusy(okBtn, false, '좋아요');
    cancelBtn.disabled = false;
  }
}

async function onMemberChange() {
  const select = document.getElementById('member-select');
  registerState.member = select.value;
  registerState.selectedDates = new Set();
  registerState.dateSlots = {};
  registerState.openCards = new Set();
  updateSelectedCount();

  if (!registerState.member) {
    renderRegisterCalendar();
    showStep(1);
    return;
  }

  try {
    await ensureMonthLoaded(toMonthKey(registerState.year, registerState.month));
  } catch (err) {
    showToast(err.message || '가능 일정을 불러오지 못했어요', true);
  }
  renderRegisterCalendar();
  showStep(2);
}

async function initRegister() {
  initLayout();
  initRegisterMonth();

  const select = document.getElementById('member-select');
  MEMBERS.forEach((member) => {
    const option = document.createElement('option');
    option.value = member;
    option.textContent = member;
    select.appendChild(option);
  });

  try {
    registerState.schedule = await fetchSchedule();
  } catch {
    registerState.schedule = null;
  }

  updateSelectedCount();
  showStep(1);

  select.addEventListener('change', onMemberChange);
  document.getElementById('to-step-1').addEventListener('click', () => showStep(1));
  document.getElementById('to-step-2').addEventListener('click', () => showStep(2));
  document.getElementById('to-step-3').addEventListener('click', prepareStep3);
  document.getElementById('bulk-all').addEventListener('click', () => applyAllSlots(true));
  document.getElementById('bulk-none').addEventListener('click', () => applyAllSlots(false));
  document.getElementById('open-confirm').addEventListener('click', openConfirmModal);
  document.getElementById('confirm-cancel').addEventListener('click', closeConfirmModal);
  document.getElementById('confirm-ok').addEventListener('click', submitRegister);
}

initRegister();
