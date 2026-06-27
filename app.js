const STORAGE_KEY = "mes_heures_v1";

let current = new Date();
let selectedDate = new Date();

const els = {
  monthTitle: document.getElementById("monthTitle"),
  monthTotal: document.getElementById("monthTotal"),
  calendar: document.getElementById("calendar"),
  selectedDateTitle: document.getElementById("selectedDateTitle"),
  dayTotal: document.getElementById("dayTotal"),
  startTime: document.getElementById("startTime"),
  endTime: document.getElementById("endTime"),
  breakTime: document.getElementById("breakTime"),
  note: document.getElementById("note"),
  saveBtn: document.getElementById("saveBtn"),
  clearBtn: document.getElementById("clearBtn"),
  prevMonth: document.getElementById("prevMonth"),
  nextMonth: document.getElementById("nextMonth"),
  todayBtn: document.getElementById("todayBtn"),
  summaryMonth: document.getElementById("summaryMonth"),
  summaryDays: document.getElementById("summaryDays"),
  exportCsv: document.getElementById("exportCsv"),
};

function loadData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function dateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseMinutes(time) {
  if (!time) return 0;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToHours(mins) {
  if (!mins || mins <= 0) return "0h00";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h${pad(m)}`;
}

function calculateDay(entry) {
  if (!entry || !entry.start || !entry.end) return 0;

  const start = parseMinutes(entry.start);
  let end = parseMinutes(entry.end);
  const pause = parseMinutes(entry.break || "00:00");

  // Si la fin est après minuit, exemple 22:00 -> 02:00
  if (end < start) end += 24 * 60;

  return Math.max(0, end - start - pause);
}

function monthName(date) {
  return date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
}

function dayLabel(date) {
  return date.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function getMonthEntries(year, monthIndex) {
  const data = loadData();
  const prefix = `${year}-${pad(monthIndex + 1)}-`;
  return Object.entries(data).filter(([key]) => key.startsWith(prefix));
}

function getMonthTotal(year, monthIndex) {
  return getMonthEntries(year, monthIndex)
    .reduce((sum, [, entry]) => sum + calculateDay(entry), 0);
}

function renderCalendar() {
  const data = loadData();
  const year = current.getFullYear();
  const month = current.getMonth();
  const todayKey = dateKey(new Date());
  const selectedKey = dateKey(selectedDate);

  els.monthTitle.textContent = monthName(current);
  const total = getMonthTotal(year, month);
  els.monthTotal.textContent = `${minutesToHours(total)} ce mois`;
  els.summaryMonth.textContent = minutesToHours(total);
  els.summaryDays.textContent = getMonthEntries(year, month).filter(([, e]) => calculateDay(e) > 0).length;

  els.calendar.innerHTML = "";

  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // JS: dimanche = 0. Nous on veut lundi = 0.
  const startOffset = (first.getDay() + 6) % 7;

  for (let i = 0; i < startOffset; i++) {
    const empty = document.createElement("button");
    empty.className = "day empty";
    empty.disabled = true;
    els.calendar.appendChild(empty);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    const key = dateKey(date);
    const entry = data[key];
    const mins = calculateDay(entry);

    const btn = document.createElement("button");
    btn.className = "day";
    if (key === todayKey) btn.classList.add("today");
    if (key === selectedKey) btn.classList.add("selected");
    if (mins > 0) btn.classList.add("has-data");

    btn.innerHTML = `
      <span class="day-number">${d}</span>
      <span class="day-hours">${mins > 0 ? minutesToHours(mins) : ""}</span>
    `;

    btn.addEventListener("click", () => {
      selectedDate = date;
      renderAll();
    });

    els.calendar.appendChild(btn);
  }
}

function renderEditor() {
  const data = loadData();
  const key = dateKey(selectedDate);
  const entry = data[key] || {};

  els.selectedDateTitle.textContent = dayLabel(selectedDate);
  els.startTime.value = entry.start || "06:30";
  els.endTime.value = entry.end || "15:00";
  els.breakTime.value = entry.break || "00:30";
  els.note.value = entry.note || "";
  els.dayTotal.textContent = minutesToHours(calculateDay(entry));
}

function renderAll() {
  renderCalendar();
  renderEditor();
}

function saveSelectedDay() {
  const data = loadData();
  const key = dateKey(selectedDate);

  const entry = {
    start: els.startTime.value,
    end: els.endTime.value,
    break: els.breakTime.value || "00:00",
    note: els.note.value.trim()
  };

  if (!entry.start && !entry.end && !entry.note) {
    delete data[key];
  } else {
    data[key] = entry;
  }

  saveData(data);
  renderAll();
}

function clearSelectedDay() {
  const data = loadData();
  delete data[dateKey(selectedDate)];
  saveData(data);
  renderAll();
}

function exportMonthCsv() {
  const year = current.getFullYear();
  const month = current.getMonth();
  const data = loadData();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const rows = [
    ["Date", "Début", "Fin", "Pause", "Total", "Note"]
  ];

  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    const key = dateKey(date);
    const entry = data[key] || {};
    const total = minutesToHours(calculateDay(entry));

    if (entry.start || entry.end || entry.note) {
      rows.push([
        key,
        entry.start || "",
        entry.end || "",
        entry.break || "",
        total,
        entry.note || ""
      ]);
    }
  }

  rows.push([]);
  rows.push(["Total mois", "", "", "", minutesToHours(getMonthTotal(year, month)), ""]);

  const csv = rows
    .map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(";"))
    .join("\n");

  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `heures-${year}-${pad(month + 1)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

els.saveBtn.addEventListener("click", saveSelectedDay);
els.clearBtn.addEventListener("click", clearSelectedDay);

[els.startTime, els.endTime, els.breakTime, els.note].forEach(input => {
  input.addEventListener("change", saveSelectedDay);
  input.addEventListener("blur", saveSelectedDay);
});

els.prevMonth.addEventListener("click", () => {
  current = new Date(current.getFullYear(), current.getMonth() - 1, 1);
  selectedDate = new Date(current.getFullYear(), current.getMonth(), 1);
  renderAll();
});

els.nextMonth.addEventListener("click", () => {
  current = new Date(current.getFullYear(), current.getMonth() + 1, 1);
  selectedDate = new Date(current.getFullYear(), current.getMonth(), 1);
  renderAll();
});

els.todayBtn.addEventListener("click", () => {
  current = new Date();
  selectedDate = new Date();
  renderAll();
});

els.exportCsv.addEventListener("click", exportMonthCsv);

renderAll();

// Mode hors ligne officiel pour iPhone / PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(() => console.log('Mode hors ligne activé'))
      .catch(err => console.log('Mode hors ligne non activé', err));
  });
}
