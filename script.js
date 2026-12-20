// =============================================
// 설정
// =============================================
const MAX_ROUNDS = 10;
const ADMIN_PASSWORD = "11111111"; // 반드시 원하는 비밀번호로 변경하세요.
const RANKING_KEY = "milliSecondRanking_v1";

const stage = document.getElementById("stage");
const stageTitle = document.getElementById("stageTitle");
const stageDescription = document.getElementById("stageDescription");
const resultValue = document.getElementById("resultValue");
const officialBtn = document.getElementById("officialBtn");
const practiceBtn = document.getElementById("practiceBtn");
const statusMessage = document.getElementById("statusMessage");

let state = "ready"; // ready | wait | go | result
let mode = null; // official | practice
let startTime = 0;
let waitTimer = null;
let frameId = null;
let officialRecords = [];
let participant = null;
let officialSessionStarted = false;

// =============================================
// localStorage 안전 처리
// =============================================
function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.error("저장된 데이터를 읽지 못했습니다:", error);
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("데이터 저장에 실패했습니다:", error);
    setStatus("브라우저 저장 공간에 기록을 저장하지 못했습니다.", "warning");
    return false;
  }
}

// =============================================
// 공통 UI
// =============================================
function setStatus(message, type = "") {
  statusMessage.textContent = message;
  statusMessage.className = "status" + (type ? " " + type : "");
}

function showStage(title, description, className = "") {
  stage.className = "stage" + (className ? " " + className : "");
  stageTitle.textContent = title;
  stageDescription.textContent = description;
}

function setButtonsDisabled(disabled) {
  officialBtn.disabled = disabled;
  practiceBtn.disabled = disabled;
}

function updateOfficialButton() {
  if (officialRecords.length >= MAX_ROUNDS) {
    officialBtn.textContent = "새 공식 측정 시작";
  } else if (officialRecords.length > 0) {
    officialBtn.textContent = `공식 측정 계속 · ${officialRecords.length + 1}/${MAX_ROUNDS}회`;
  } else {
    officialBtn.textContent = "공식 측정 시작 · 10회";
  }
}

function updateProgress() {
  const count = officialRecords.length;
  document.getElementById("progressCount").textContent = `${count} / ${MAX_ROUNDS}회`;
  document.getElementById("progressFill").style.width = `${count / MAX_ROUNDS * 100}%`;
}

// =============================================
// 공식 측정
// =============================================
function startOfficial() {
  if (state === "wait" || state === "go") return;

  // 10회를 완료한 뒤에는 새 참가자의 측정을 시작합니다.
  if (officialRecords.length >= MAX_ROUNDS) {
    officialRecords = [];
    participant = null;
    officialSessionStarted = false;
    renderSessionHistory();
    updateStats();
    updateProgress();
    resultValue.textContent = "---";
  }

  if (!officialSessionStarted) {
    const studentId = document.getElementById("studentId").value.trim();
    const studentName = document.getElementById("studentName").value.trim();

    if (!studentId || !studentName) {
      setStatus("공식 측정을 시작하려면 학번과 이름을 모두 입력하세요.", "warning");
      document.getElementById(!studentId ? "studentId" : "studentName").focus();
      return;
    }

    participant = { studentId, studentName };
    officialSessionStarted = true;
  }

  mode = "official";
  document.getElementById("progressLabel").textContent = "공식 측정 진행";
  setStatus(`공식 측정 ${officialRecords.length + 1}/${MAX_ROUNDS}회차입니다. 초록색 신호를 기다리세요.`);
  beginRound();
}

// =============================================
// 연습 측정
// =============================================
function startPractice() {
  if (state === "wait" || state === "go") return;

  mode = "practice";
  document.getElementById("progressLabel").textContent = "연습 측정 · 기록 미반영";
  setStatus("연습 측정입니다. 결과는 공식 기록과 랭킹에 저장되지 않습니다.");
  beginRound();
}

// =============================================
// 한 회차 시작
// =============================================
function beginRound() {
  clearTimeout(waitTimer);
  if (frameId !== null) cancelAnimationFrame(frameId);

  state = "wait";
  resultValue.textContent = "---";
  showStage("WAIT...", "초록색으로 바뀔 때까지 기다리세요.", "wait");
  setButtonsDisabled(true);

  const delay = 1800 + Math.random() * 3200;

  waitTimer = setTimeout(() => {
    // 브라우저가 다음 화면 프레임을 준비할 때 신호를 표시합니다.
    frameId = requestAnimationFrame(() => {
      showStage("CLICK NOW!", "지금 바로 클릭하세요!", "go");
      // 입력 측정도 performance.now() 기준으로 통일합니다.
      startTime = performance.now();
      state = "go";
    });
  }, delay);
}

// =============================================
// 클릭 입력 및 시간 계산
// =============================================
function handleReaction() {
  if (state === "wait") {
    clearTimeout(waitTimer);
    if (frameId !== null) cancelAnimationFrame(frameId);

    state = "ready";
    showStage("TOO EARLY!", "초록색 신호가 나타난 뒤에 클릭해야 합니다.");
    setButtonsDisabled(false);
    updateOfficialButton();
    setStatus("너무 일찍 클릭했습니다. 다시 시도하세요.", "warning");
    return;
  }

  if (state !== "go") return;

  // 모든 브라우저에서 동일한 시간 API로 경과 시간을 계산합니다.
  const inputTime = performance.now();
  const reactionTime = inputTime - startTime;

  if (!Number.isFinite(reactionTime) || reactionTime < 0) {
    state = "ready";
    showStage("다시 시도", "시간 측정값을 확인할 수 없습니다.");
    setButtonsDisabled(false);
    setStatus("이번 입력은 유효하지 않아 기록하지 않았습니다.", "warning");
    return;
  }

  state = "result";
  showStage("SUCCESS!", mode === "practice" ? "연습 측정 완료 · 공식 기록에는 반영되지 않습니다." : "공식 측정 완료");
  resultValue.textContent = reactionTime.toFixed(2);
  setButtonsDisabled(false);

  if (mode === "practice") {
    setStatus(`연습 결과: ${reactionTime.toFixed(2)}ms · 공식 기록과 랭킹에는 저장되지 않았습니다.`, "success");
  } else {
    officialRecords.push(reactionTime);
    renderSessionHistory();
    updateStats();
    updateProgress();

    if (officialRecords.length < MAX_ROUNDS) {
      setStatus(`${officialRecords.length}회 측정 완료. 공식 측정 버튼을 눌러 다음 회차를 진행하세요.`, "success");
    } else {
      completeOfficialSession();
    }
  }

  updateOfficialButton();
}

// =============================================
// 공식 측정 완료 및 TOP 3 반영
// =============================================
function completeOfficialSession() {
  const average = officialRecords.reduce((sum, value) => sum + value, 0) / officialRecords.length;
  const best = Math.min(...officialRecords);
  const sorted = [...officialRecords].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = (sorted[mid - 1] + sorted[mid]) / 2;

  const leaderboard = readStorage(RANKING_KEY, []);
  const existingIndex = leaderboard.findIndex(item => item.studentId === participant.studentId);
  const candidate = {
    studentId: participant.studentId,
    studentName: participant.studentName,
    average,
    date: new Date().toLocaleString("ko-KR")
  };

  if (existingIndex >= 0) {
    // 같은 학번은 더 빠른 평균 기록만 갱신합니다.
    if (average < leaderboard[existingIndex].average) {
      leaderboard[existingIndex] = candidate;
    }
  } else {
    leaderboard.push(candidate);
  }

  leaderboard.sort((a, b) => a.average - b.average);
  const topThree = leaderboard.slice(0, 3);
  const saved = writeStorage(RANKING_KEY, topThree);

  renderRanking();
  updateStats();
  officialSessionStarted = false;

  const rank = topThree.findIndex(item => item.studentId === participant.studentId);
  const rankText = rank >= 0
    ? `현재 ${rank + 1}위에 등록되었습니다!`
    : "이번 평균 기록은 TOP 3에 들지 못했습니다.";

  setStatus(`10회 완료 · 평균 ${average.toFixed(2)}ms · 최고 ${best.toFixed(2)}ms · 중앙값 ${median.toFixed(2)}ms. ${saved ? rankText : "랭킹 저장에 실패했습니다."}`, saved && rank >= 0 ? "success" : "warning");
  showStage("10 / 10 COMPLETE", "공식 측정이 끝났습니다. 평균 기록으로 순위를 확인하세요.", "done");
}

// =============================================
// 이번 측정 기록 / 통계
// =============================================
function renderSessionHistory() {
  const body = document.getElementById("sessionHistory");
  body.replaceChildren();

  if (officialRecords.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 3;
    cell.className = "empty";
    cell.textContent = "아직 공식 측정 기록이 없습니다.";
    row.appendChild(cell);
    body.appendChild(row);
    return;
  }

  officialRecords.forEach((value, index) => {
    const row = document.createElement("tr");
    [String(index + 1), `${value.toFixed(2)}ms`, "공식"].forEach(text => {
      const cell = document.createElement("td");
      cell.textContent = text;
      row.appendChild(cell);
    });
    body.appendChild(row);
  });
}

function updateStats() {
  const averageEl = document.getElementById("averageValue");
  const bestEl = document.getElementById("bestValue");
  const medianEl = document.getElementById("medianValue");
  const countEl = document.getElementById("countValue");

  if (officialRecords.length === 0) {
    averageEl.textContent = "---";
    bestEl.textContent = "---";
    medianEl.textContent = "---";
    countEl.textContent = "0회";
    return;
  }

  const sorted = [...officialRecords].sort((a, b) => a - b);
  const average = officialRecords.reduce((sum, value) => sum + value, 0) / officialRecords.length;
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;

  averageEl.textContent = `${average.toFixed(2)}ms`;
  bestEl.textContent = `${sorted[0].toFixed(2)}ms`;
  medianEl.textContent = `${median.toFixed(2)}ms`;
  countEl.textContent = `${officialRecords.length}회`;
}

// =============================================
// TOP 3 렌더링
// =============================================
function renderRanking() {
  const body = document.getElementById("rankingBody");
  const ranking = readStorage(RANKING_KEY, [])
    .filter(item => item && typeof item.average === "number")
    .sort((a, b) => a.average - b.average)
    .slice(0, 3);

  body.replaceChildren();

  if (ranking.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 3;
    cell.className = "empty";
    cell.textContent = "등록된 랭킹이 없습니다.";
    row.appendChild(cell);
    body.appendChild(row);
    return;
  }

  ranking.forEach((item, index) => {
    const row = document.createElement("tr");
    const rankCell = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = "rank-number " + ["first", "second", "third"][index];
    badge.textContent = String(index + 1);
    rankCell.appendChild(badge);

    const personCell = document.createElement("td");
    personCell.textContent = `${item.studentName} · ${item.studentId}`;

    const scoreCell = document.createElement("td");
    scoreCell.textContent = `${item.average.toFixed(2)}ms`;

    row.append(rankCell, personCell, scoreCell);
    body.appendChild(row);
  });
}

// =============================================
// 비밀번호 확인 후 전체 랭킹 삭제
// =============================================
function deleteAllRanking() {
  const passwordInput = document.getElementById("adminPassword");

  if (passwordInput.value !== ADMIN_PASSWORD) {
    setStatus("관리자 비밀번호가 올바르지 않습니다.", "warning");
    passwordInput.value = "";
    passwordInput.focus();
    return;
  }

  const confirmed = confirm("저장된 TOP 3 랭킹을 모두 삭제할까요? 이 작업은 되돌릴 수 없습니다.");
  if (!confirmed) return;

  try {
    clearTimeout(waitTimer);
    if (frameId !== null) cancelAnimationFrame(frameId);
    localStorage.removeItem(RANKING_KEY);

    // 진행 중인 공식 측정 기록도 함께 초기화합니다.
    officialRecords = [];
    participant = null;
    officialSessionStarted = false;
    mode = null;
    state = "ready";
    resultValue.textContent = "---";
    showStage("READY?", "공식 측정 또는 연습 측정을 선택하세요.");
    setButtonsDisabled(false);
    updateOfficialButton();
    updateStats();
    updateProgress();
    renderSessionHistory();
    renderRanking();

    passwordInput.value = "";
    setStatus("저장된 랭킹과 현재 측정 기록을 모두 삭제했습니다.", "success");
  } catch (error) {
    setStatus("기록 삭제에 실패했습니다.", "warning");
  }
}

// =============================================
// 이벤트 연결
// =============================================
officialBtn.addEventListener("click", startOfficial);
practiceBtn.addEventListener("click", startPractice);
document.getElementById("resetSessionBtn").addEventListener("click", () => {
  if (state === "wait" || state === "go") {
    clearTimeout(waitTimer);
    if (frameId !== null) cancelAnimationFrame(frameId);
  }
  state = "ready";
  mode = null;
  officialRecords = [];
  participant = null;
  officialSessionStarted = false;
  resultValue.textContent = "---";
  showStage("READY?", "공식 측정 또는 연습 측정을 선택하세요.");
  setButtonsDisabled(false);
  updateOfficialButton();
  updateStats();
  updateProgress();
  renderSessionHistory();
  setStatus("현재 측정을 초기화했습니다. 저장된 TOP 3 랭킹은 유지됩니다.");
});

document.getElementById("deleteRankingBtn").addEventListener("click", deleteAllRanking);

// 포인터 입력을 우선 처리합니다. state 전환으로 중복 입력을 방지합니다.
stage.addEventListener("pointerdown", event => {
  if (event.isPrimary === false) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;
  handleReaction();
});

// 일부 브라우저나 입력 환경에서 pointer 이벤트가 전달되지 않을 때의 대체 처리.
// pointerdown이 먼저 처리됐다면 state가 바뀌어 이 이벤트는 무시됩니다.
stage.addEventListener("click", () => {
  handleReaction();
});

document.addEventListener("keydown", event => {
  if (event.code !== "Space" && event.code !== "Enter") return;
  if (event.repeat) return;
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
  if (state === "wait" || state === "go") {
    event.preventDefault();
    handleReaction();
  }
});

// 첫 화면 데이터 불러오기
renderRanking();
updateStats();
updateProgress();
updateOfficialButton();
