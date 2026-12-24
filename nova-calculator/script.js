// Explicit calculator state keeps expressions safe; arithmetic never uses eval().
const screen = document.querySelector('#screen');
const expression = document.querySelector('#expression');
const keypad = document.querySelector('.keypad');
const panel = document.querySelector('#historyPanel');
const scrim = document.querySelector('#scrim');
const historyList = document.querySelector('#historyList');
const emptyState = document.querySelector('#historyEmpty');
const historyCount = document.querySelector('#historyCount');
const panelCount = document.querySelector('#panelCount');
const toast = document.querySelector('#toast');
const HISTORY_KEY = 'nova-calculator-history-v1';
const THEME_KEY = 'nova-calculator-theme-v1';
const MAX_HISTORY = 40;
let displayValue = '0', storedValue = null, pendingOperator = null;
let replaceDisplay = false, justCalculated = false, errorState = false, toastTimer;
let calculations = loadHistory();

function formatNumber(number) {
  if (!Number.isFinite(number)) return 'Error';
  const rounded = Number(number.toPrecision(12));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}
function setExpression(value = '') { expression.textContent = value || '\u00a0'; }
function render() {
  screen.textContent = displayValue;
  if (storedValue !== null && pendingOperator) expression.textContent = `${formatNumber(storedValue)} ${pendingOperator}`;
  renderHistory();
}
function clearAll() {
  displayValue = '0'; storedValue = null; pendingOperator = null;
  replaceDisplay = false; justCalculated = false; errorState = false;
  setExpression(); render();
}
function inputDigit(digit) {
  if (errorState || replaceDisplay || justCalculated) {
    displayValue = digit; replaceDisplay = false; justCalculated = false; errorState = false;
  } else if (displayValue === '0') displayValue = digit;
  else if (displayValue.replace('-', '').replace('.', '').length < 15) displayValue += digit;
  render();
}
function inputDecimal() {
  if (errorState || replaceDisplay || justCalculated) {
    displayValue = '0.'; replaceDisplay = false; justCalculated = false; errorState = false;
  } else if (!displayValue.includes('.')) displayValue += '.';
  render();
}
function calculate(left, operator, right) {
  switch (operator) {
    case '+': return left + right;
    case '−': return left - right;
    case '×': return left * right;
    case '÷': return right === 0 ? null : left / right;
    default: return right;
  }
}
function setResult(value) {
  if (value === null || !Number.isFinite(value)) {
    displayValue = value === null ? 'Cannot divide by zero' : 'Number too large';
    errorState = true; storedValue = null; pendingOperator = null;
    return false;
  }
  displayValue = formatNumber(value);
  return true;
}
function chooseOperator(operator) {
  if (errorState) return;
  const current = Number(displayValue);
  if (pendingOperator && storedValue !== null && !replaceDisplay) {
    const result = calculate(storedValue, pendingOperator, current);
    if (!setResult(result)) { setExpression(); render(); return; }
    storedValue = Number(displayValue);
  } else storedValue = current;
  pendingOperator = operator; replaceDisplay = true; justCalculated = false;
  render();
}
function equals() {
  if (errorState || pendingOperator === null || storedValue === null || replaceDisplay) return;
  const left = storedValue, right = Number(displayValue), operator = pendingOperator;
  if (!setResult(calculate(left, operator, right))) { setExpression(); render(); return; }
  const shownExpression = `${formatNumber(left)} ${operator} ${formatNumber(right)}`;
  const shownResult = displayValue;
  addHistory(shownExpression, shownResult);
  setExpression(`${shownExpression} =`);
  storedValue = null; pendingOperator = null; replaceDisplay = true; justCalculated = true;
  render();
}
function percent() {
  if (errorState) return;
  if (setResult(Number(displayValue) / 100)) { replaceDisplay = false; justCalculated = false; }
  render();
}
function toggleSign() {
  if (errorState || displayValue === '0') return;
  displayValue = displayValue.startsWith('-') ? displayValue.slice(1) : `-${displayValue}`;
  render();
}
function deleteLast() {
  if (errorState || replaceDisplay || justCalculated) {
    displayValue = '0'; errorState = false; replaceDisplay = false; justCalculated = false;
  } else {
    displayValue = displayValue.slice(0, -1);
    if (displayValue === '' || displayValue === '-') displayValue = '0';
  }
  render();
}
function handleAction(action) {
  switch (action) {
    case 'clear': clearAll(); break;
    case 'delete': deleteLast(); break;
    case 'decimal': inputDecimal(); break;
    case 'percent': percent(); break;
    case 'sign': toggleSign(); break;
    case 'equals': equals(); break;
  }
}

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter((item) => item && typeof item.expression === 'string' && typeof item.result === 'string').slice(0, MAX_HISTORY) : [];
  } catch { return []; }
}
function persistHistory() {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(calculations)); }
  catch { showToast('Could not save history on this device'); }
}
function addHistory(shownExpression, result) {
  calculations.unshift({ expression: shownExpression, result, time: Date.now() });
  calculations = calculations.slice(0, MAX_HISTORY);
  persistHistory();
}
function formatTime(timestamp) {
  return timestamp ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(timestamp)) : '';
}
function renderHistory() {
  historyList.replaceChildren();
  calculations.forEach((item) => {
    const row = document.createElement('article'); row.className = 'history-item';
    const detail = document.createElement('div'); detail.className = 'history-detail';
    const exp = document.createElement('div'); exp.className = 'history-expression'; exp.textContent = item.expression;
    const result = document.createElement('div'); result.className = 'history-result'; result.textContent = `= ${item.result}`;
    const time = document.createElement('time'); time.className = 'history-time'; time.textContent = formatTime(item.time);
    detail.append(exp, result); row.append(detail, time);
    row.addEventListener('click', () => {
      displayValue = item.result; storedValue = null; pendingOperator = null;
      replaceDisplay = true; justCalculated = false; errorState = false;
      setExpression(item.expression); render(); closeHistoryPanel();
    });
    row.setAttribute('role', 'button'); row.setAttribute('tabindex', '0');
    row.setAttribute('aria-label', `${item.expression} equals ${item.result}. Load result.`);
    row.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); row.click(); } });
    historyList.append(row);
  });
  const count = calculations.length;
  historyCount.textContent = String(count);
  panelCount.textContent = `${count} ${count === 1 ? 'ITEM' : 'ITEMS'}`;
  emptyState.classList.toggle('visible', count === 0);
  historyList.hidden = count === 0;
}

function openHistoryPanel() {
  panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false'); panel.inert = false;
  scrim.hidden = false; requestAnimationFrame(() => scrim.classList.add('visible'));
  document.querySelector('#historyToggle').setAttribute('aria-expanded', 'true');
  document.querySelector('#closeHistory').focus();
}
function closeHistoryPanel() {
  panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); panel.inert = true;
  scrim.classList.remove('visible');
  document.querySelector('#historyToggle').setAttribute('aria-expanded', 'false');
  document.querySelector('#historyToggle').focus();
  window.setTimeout(() => { if (!panel.classList.contains('open')) scrim.hidden = true; }, 350);
}
function showToast(message) {
  toast.textContent = message; toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 1900);
}
async function copyResult() {
  if (errorState) { showToast('There is no result to copy'); return; }
  try {
    await navigator.clipboard.writeText(displayValue);
    showToast('Result copied to clipboard');
  } catch {
    const temporary = document.createElement('textarea');
    temporary.value = displayValue; temporary.style.position = 'fixed'; temporary.style.opacity = '0';
    document.body.append(temporary); temporary.select();
    const copied = document.execCommand('copy'); temporary.remove();
    showToast(copied ? 'Result copied to clipboard' : 'Clipboard access is unavailable');
  }
}
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('#themeToggle').setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* Theme still changes for this visit. */ }
}

keypad.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.digit !== undefined) inputDigit(button.dataset.digit);
  else if (button.dataset.operator) chooseOperator(button.dataset.operator);
  else if (button.dataset.action) handleAction(button.dataset.action);
});
document.addEventListener('keydown', (event) => {
  if (panel.classList.contains('open') && event.key === 'Escape') { closeHistoryPanel(); return; }
  if (/^[0-9]$/.test(event.key)) inputDigit(event.key);
  else if (event.key === '.' || event.key === ',') inputDecimal();
  else if (event.key === '+') chooseOperator('+');
  else if (event.key === '-') chooseOperator('−');
  else if (event.key === '*') chooseOperator('×');
  else if (event.key === '/') { event.preventDefault(); chooseOperator('÷'); }
  else if (event.key === '%') percent();
  else if (event.key === 'Enter' || event.key === '=') { event.preventDefault(); equals(); }
  else if (event.key === 'Backspace') deleteLast();
  else if (event.key === 'Escape' || event.key === 'Delete') clearAll();
});
document.querySelector('#historyToggle').addEventListener('click', openHistoryPanel);
document.querySelector('#closeHistory').addEventListener('click', closeHistoryPanel);
scrim.addEventListener('click', closeHistoryPanel);
document.querySelector('#clearHistory').addEventListener('click', () => {
  calculations = []; persistHistory(); renderHistory(); showToast('Calculation history cleared');
});
document.querySelector('#copyButton').addEventListener('click', copyResult);
document.querySelector('#themeToggle').addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});

let savedTheme = 'dark';
try { savedTheme = localStorage.getItem(THEME_KEY) || 'dark'; } catch { /* Use dark mode if storage is unavailable. */ }
applyTheme(savedTheme === 'light' ? 'light' : 'dark');
render();

