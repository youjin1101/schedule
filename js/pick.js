const pickState = {
  today: getSeoulToday(),
  year: 0,
  month: 0,
  availability: {},
  schedule: null,
  selectedDate: '',
  selectedSlot: null,
};

function initPickMonth() {
  const { year, month } = parseDateKey(pickState.today);
  pickState.year = year;
  pickState.month = month;
}

function renderPickCalendar() {
  renderCalendar(document.getElementById('calendar'), {
    year: pickState.year,
    month: pickState.month,
    today: pickState.today,
    availability: pickState.availability,
    schedule: pickState.schedule,
    mode: 'pick',
    onPrev: () => changePickMonth(-1),
    onNext: () => changePickMonth(1),
    onDateClick: showSlotsForDate,
  });
}

async function loadPickMonth() {
  const monthKey = toMonthKey(pickState.year, pickState.month);
  try {
    pickState.availability = await fetchAvailability(monthKey);
  } catch (err) {
    pickState.availability = {};
    showToast(err.message || '가능 일정을 불러오지 못했어요', true);
  }
  renderPickCalendar();
}

async function changePickMonth(delta) {
  const next = shiftMonth(pickState.year, pickState.month, delta);
  pickState.year = next.year;
  pickState.month = next.month;
  pickState.selectedDate = '';
  document.getElementById('slot-panel').hidden = true;
  await loadPickMonth();
}

function showSlotsForDate(dateKey) {
  pickState.selectedDate = dateKey;
  const dayMap = pickState.availability[dateKey] || {};
  const panel = document.getElementById('slot-panel');
  const title = document.getElementById('slot-panel-title');
  const list = document.getElementById('slot-list');

  title.textContent = `${formatMonthDay(dateKey)} 시간대`;
  list.innerHTML = '';

  TIME_SLOTS.forEach((slot) => {
    const names = slotAvailableNames(dayMap, slot.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'slot-item';
    btn.setAttribute('aria-label', `${slot.label}, ${names.length}명 가능`);
    btn.innerHTML = `
      <strong>${slot.label}</strong>
      <span class="slot-meta">${names.length}명 · ${names.join(', ') || '가능한 멤버 없음'}</span>
    `;
    btn.addEventListener('click', () => openPickConfirm(dateKey, slot.id));
    list.appendChild(btn);
  });

  panel.hidden = false;
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function openPickConfirm(dateKey, slot) {
  pickState.selectedDate = dateKey;
  pickState.selectedSlot = slot;
  const modal = document.getElementById('confirm-modal');
  const title = document.getElementById('confirm-title');
  const password = document.getElementById('confirm-password');
  const error = document.getElementById('confirm-error');
  title.textContent = `${formatMonthDay(dateKey)} ${TIME_SLOTS[slot].bannerHour}로 다음 스듀 일정을 정할까요?`;
  password.value = '';
  error.textContent = '';
  openModal(modal);
  password.focus();
}

function closePickConfirm() {
  document.getElementById('confirm-password').value = '';
  document.getElementById('confirm-error').textContent = '';
  closeModal(document.getElementById('confirm-modal'));
}

async function submitPick() {
  const okBtn = document.getElementById('confirm-ok');
  const cancelBtn = document.getElementById('confirm-cancel');
  const passwordInput = document.getElementById('confirm-password');
  const error = document.getElementById('confirm-error');

  setButtonBusy(okBtn, true);
  cancelBtn.disabled = true;
  error.textContent = '';

  try {
    const saved = await postSchedule({
      password: passwordInput.value,
      date: pickState.selectedDate,
      slot: pickState.selectedSlot,
    });
    pickState.schedule = saved;
    document.getElementById('next-banner').textContent = formatBannerText(saved);
    closePickConfirm();
    renderPickCalendar();
    showToast('다음 스듀 일정을 저장했어요');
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

async function initPick() {
  initLayout();
  initPickMonth();

  try {
    pickState.schedule = await fetchSchedule();
    document.getElementById('next-banner').textContent = formatBannerText(pickState.schedule);
  } catch {
    pickState.schedule = null;
  }

  await loadPickMonth();

  document.getElementById('confirm-cancel').addEventListener('click', closePickConfirm);
  document.getElementById('confirm-ok').addEventListener('click', submitPick);
}

initPick();
