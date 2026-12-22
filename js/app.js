(function () {
const Clarity = window.Clarity = window.Clarity || {};
if (!Clarity.Auth || !Clarity.Auth.getCurrentUser()) return;
let questions = Clarity.Storage.getQuestions();
let activeView = "dashboard";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function showToast(message) {
  const region = $("#toastRegion");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  region.append(toast);
  window.setTimeout(() => toast.remove(), 2800);
}

function showView(viewName) {
  const target = $(`#view-${viewName}`);
  if (!target) return;
  activeView = viewName;
  $$(".view").forEach((view) => view.classList.toggle("active", view === target));
  $$(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === viewName));
  const navItem = $(`.nav-item[data-view="${viewName}"]`);
  $("#pageTitle").textContent = navItem ? navItem.textContent.trim() : viewName;
  $("#sidebar").classList.remove("open");
  if (viewName === "dashboard") renderDashboard();
  if (viewName === "question-bank") renderQuestionBank();
  if (viewName === "analytics") renderAnalytics();
  if (viewName === "history") renderHistory();
  if (viewName === "mistakes") renderMistakes();
}

function subjectList() {
  return [...new Set(questions.map((question) => question.subject).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function topicList(subject = "all") {
  const source = subject === "all" ? questions : questions.filter((question) => question.subject === subject);
  return [...new Set(source.map((question) => question.topic).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function countPool(subject = "all", topic = "all", difficulty = "all") {
  return questions.filter((question) =>
    (subject === "all" || question.subject === subject) &&
    (topic === "all" || question.topic === topic) &&
    (difficulty === "all" || difficulty === "adaptive" || question.difficulty === difficulty)
  ).length;
}

function selectOptions(values, selected = "all", allLabel = "All subjects") {
  return `<option value="all">${allLabel}</option>${values.map((value) => `<option value="${escapeHTML(value)}" ${value === selected ? "selected" : ""}>${escapeHTML(value)}</option>`).join("")}`;
}

function renderPracticeSetup() {
  const subjects = subjectList();
  const host = $("#practiceSetup");
  host.hidden = false;
  $("#practiceWorkspace").innerHTML = "";
  $("#practiceWorkspace").hidden = true;
  host.innerHTML = `
    <div class="setup-title">Configure your practice session</div>
    <p class="setup-description">Choose what to study. Adaptive mode adjusts question difficulty as you answer.</p>
    <form id="practiceConfig">
      <div class="setup-grid">
        <div class="field"><label for="practiceSubject">Subject</label><select id="practiceSubject">${selectOptions(subjects)}</select></div>
        <div class="field"><label for="practiceTopic">Topic</label><select id="practiceTopic">${selectOptions(topicList(), "all", "All topics")}</select></div>
        <div class="field"><label for="practiceDifficulty">Difficulty</label><select id="practiceDifficulty"><option value="adaptive">Adaptive difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select><span class="field-hint">Adaptive starts at medium. Three consecutive correct answers move up; two consecutive incorrect answers move down.</span></div>
        <div class="field"><label for="practiceCount">Number of questions</label><select id="practiceCount"><option value="5">5 questions</option><option value="10" selected>10 questions</option><option value="15">15 questions</option><option value="20">20 questions</option></select><span class="field-hint" id="practiceAvailable">Available questions: ${countPool()}</span></div>
      </div>
      <div class="setup-actions"><button class="button button-primary" type="submit">Start practice session →</button><span class="fine-print">Instant feedback · Explanations · Saved progress</span></div>
    </form>`;

  $("#practiceSubject").addEventListener("change", (event) => {
    const topics = topicList(event.target.value);
    $("#practiceTopic").innerHTML = selectOptions(topics, "all", "All topics");
    updatePracticeAvailable();
  });
  $("#practiceTopic").addEventListener("change", updatePracticeAvailable);
  $("#practiceDifficulty").addEventListener("change", updatePracticeAvailable);
  $("#practiceConfig").addEventListener("submit", (event) => {
    event.preventDefault();
    const subject = $("#practiceSubject").value;
    const topic = $("#practiceTopic").value;
    const difficulty = $("#practiceDifficulty").value;
    const count = Number($("#practiceCount").value);
    const available = countPool(subject, topic, difficulty === "adaptive" ? "all" : difficulty);
    if (!available) return showToast("No questions match these settings.");
    if (count > available) showToast(`Only ${available} matching question(s) are available. The session will use those.`);
    host.hidden = true;
    const workspace = $("#practiceWorkspace");
    workspace.hidden = false;
    Clarity.startPractice({ questions, subject, topic, difficulty, count }, workspace, () => {
      host.hidden = false;
      workspace.hidden = true;
      workspace.innerHTML = "";
      renderPracticeSetup();
    });
  });
  function updatePracticeAvailable() {
    const subject = $("#practiceSubject").value;
    const topic = $("#practiceTopic").value;
    const difficulty = $("#practiceDifficulty").value;
    const available = countPool(subject, topic, difficulty === "adaptive" ? "all" : difficulty);
    $("#practiceAvailable").textContent = `Available questions: ${available}`;
  }
}

function renderExamSetup() {
  const host = $("#examSetup");
  host.hidden = false;
  $("#examWorkspace").innerHTML = "";
  $("#examWorkspace").hidden = true;
  host.innerHTML = `
    <div class="setup-title">Configure your examination</div>
    <p class="setup-description">This mode uses a fixed question set. Answers and explanations are revealed after submission.</p>
    <form id="examConfig">
      <div class="setup-grid">
        <div class="field"><label for="examSubject">Subject</label><select id="examSubject">${selectOptions(subjectList())}</select><span class="field-hint" id="examAvailable">Available questions: ${countPool()}</span></div>
        <div class="field"><label for="examCount">Number of questions</label><select id="examCount"><option value="5">5 questions</option><option value="10" selected>10 questions</option><option value="15">15 questions</option><option value="20">20 questions</option></select></div>
        <div class="field"><label for="examDuration">Time limit</label><select id="examDuration"><option value="5">5 minutes</option><option value="10">10 minutes</option><option value="15" selected>15 minutes</option><option value="20">20 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option></select></div>
        <div class="field"><label>Examination rules</label><div class="field-hint">You can move between questions, change answers, and mark questions for review. The exam auto-submits when time expires.</div></div>
      </div>
      <div class="setup-actions"><button class="button button-primary" type="submit">Begin examination →</button><span class="fine-print">Fixed question set · Countdown timer · Automatic scoring</span></div>
    </form>`;
  $("#examSubject").addEventListener("change", () => {
    $("#examAvailable").textContent = `Available questions: ${countPool($("#examSubject").value)}`;
  });
  $("#examConfig").addEventListener("submit", (event) => {
    event.preventDefault();
    const subject = $("#examSubject").value;
    const count = Number($("#examCount").value);
    const durationMinutes = Number($("#examDuration").value);
    const available = countPool(subject);
    if (!available) return showToast("There are no questions for this subject.");
    if (count > available) showToast(`Only ${available} question(s) are available. The exam will use those.`);
    if (!window.confirm(`Start a ${Math.min(count, available)}-question examination with a ${durationMinutes}-minute timer?`)) return;
    host.hidden = true;
    const workspace = $("#examWorkspace");
    workspace.hidden = false;
    Clarity.startExam({ questions, subject, count, durationMinutes }, workspace, () => {
      host.hidden = false;
      workspace.hidden = true;
      workspace.innerHTML = "";
      renderExamSetup();
    });
  });
}

function renderDashboard() {
  const attempts = Clarity.Storage.getAttempts().filter((item) => item.status === "completed");
  const summary = Clarity.Analytics.calculateSummary(attempts);
  const latest = attempts[0];
  $("#dashboardStats").innerHTML = `
    <article class="stat-card"><div class="stat-top"><span>Completed attempts</span><span class="stat-icon">▤</span></div><div class="stat-value">${summary.attempts}</div><div class="stat-foot">Practice sessions and exams</div></article>
    <article class="stat-card"><div class="stat-top"><span>Average score</span><span class="stat-icon">％</span></div><div class="stat-value">${summary.average}%</div><div class="stat-foot">Across completed attempts</div></article>
    <article class="stat-card"><div class="stat-top"><span>Questions answered</span><span class="stat-icon">◉</span></div><div class="stat-value">${summary.totalQuestions}</div><div class="stat-foot">${summary.totalCorrect} correct answers</div></article>
    <article class="stat-card"><div class="stat-top"><span>Overall accuracy</span><span class="stat-icon">⌁</span></div><div class="stat-value">${summary.accuracy}%</div><div class="stat-foot">Correct answers / all answers</div></article>`;

  const chartAttempts = attempts.slice(0, 7).reverse();
  $("#dashboardChart").innerHTML = chartAttempts.length ? chartAttempts.map((attempt, index) => `
    <div class="chart-column"><span class="chart-score">${attempt.score}%</span><div class="chart-bar-wrap"><div class="chart-bar" style="height:${Math.max(3, attempt.score)}%"></div></div><span class="chart-label">${index + 1}</span></div>`).join("") : '<div class="chart-empty">Complete your first practice session or exam to see your score trend.</div>';

  const topics = Clarity.Analytics.calculateTopicPerformance(attempts).filter((topic) => topic.total >= 2).slice(0, 4);
  $("#focusAreas").innerHTML = topics.length ? topics.map((topic) => `
    <div class="focus-item"><div class="focus-head"><strong>${escapeHTML(topic.name)}</strong><span>${topic.accuracy}% accuracy</span></div><div class="mini-track"><div class="mini-fill" style="width:${topic.accuracy}%"></div></div></div>`).join("") : '<div class="empty-state">Your focus areas will appear after you answer questions across multiple topics.</div>';

  $("#recentActivity").innerHTML = attempts.length ? attempts.slice(0, 4).map((attempt) => `
    <div class="activity-row"><div><div class="activity-name">${escapeHTML(attempt.subject || "Mixed subjects")}</div><div class="activity-meta">${formatDate(attempt.date)} · ${attempt.total} questions</div></div><span class="pill ${attempt.type}">${escapeHTML(attempt.type)}</span><div class="activity-score">${attempt.score}%</div></div>`).join("") : '<div class="empty-state"><strong>No activity yet</strong>Your completed sessions will appear here.</div>';
  if (latest) $("#recentActivity").setAttribute("aria-label", `Latest score ${latest.score} percent`);
}

function renderQuestionBank(searchTerm = "") {
  const host = $("#questionBankPanel");
  const normalized = searchTerm.trim().toLowerCase();
  const filtered = questions.filter((question) => [question.subject, question.topic, question.question, question.difficulty].join(" ").toLowerCase().includes(normalized));
  host.innerHTML = `
    <div class="panel-heading"><div><h2>All questions <span class="pill">${questions.length}</span></h2><p>Questions are stored in this browser's local storage.</p></div><button class="button button-ghost button-small" id="resetQuestionBank">Restore starter bank</button></div>
    <div class="bank-toolbar"><input class="search-input" id="questionSearch" type="search" placeholder="Search subject, topic, or question..." value="${escapeHTML(searchTerm)}"><span class="fine-print">${filtered.length} result(s)</span></div>
    <div class="bank-table-wrap"><table class="data-table"><thead><tr><th>Question</th><th>Subject / topic</th><th>Difficulty</th><th>Actions</th></tr></thead><tbody>
      ${filtered.length ? filtered.map((question) => `<tr><td class="table-primary">${escapeHTML(truncate(question.question, 68))}</td><td>${escapeHTML(question.subject)}<br><span class="table-muted">${escapeHTML(question.topic)}</span></td><td><span class="pill">${escapeHTML(question.difficulty)}</span></td><td><div class="table-actions"><button class="table-action" data-edit-question="${escapeHTML(question.id)}">Edit</button><button class="table-action delete" data-delete-question="${escapeHTML(question.id)}">Delete</button></div></td></tr>`).join("") : '<tr><td colspan="4"><div class="empty-state">No matching questions.</div></td></tr>'}
    </tbody></table></div>`;
  $("#questionSearch").addEventListener("input", (event) => {
    const value = event.target.value;
    const cursorPosition = event.target.selectionStart ?? value.length;
    renderQuestionBank(value);
    const replacementInput = $("#questionSearch");
    replacementInput.focus();
    replacementInput.setSelectionRange(cursorPosition, cursorPosition);
  });
  $("#resetQuestionBank").addEventListener("click", () => {
    if (!window.confirm("Restore the original starter questions? This will replace your current question bank.")) return;
    questions = Clarity.Storage.resetQuestions();
    renderQuestionBank();
    renderPracticeSetup();
    renderExamSetup();
    showToast("Starter question bank restored.");
  });
  $$('[data-edit-question]', host).forEach((button) => button.addEventListener("click", () => openQuestionModal(button.dataset.editQuestion)));
  $$('[data-delete-question]', host).forEach((button) => button.addEventListener("click", () => {
    const question = questions.find((item) => item.id === button.dataset.deleteQuestion);
    if (!question || !window.confirm("Delete this question from the question bank?")) return;
    questions = questions.filter((item) => item.id !== question.id);
    Clarity.Storage.saveQuestions(questions);
    renderQuestionBank(searchTerm);
    renderPracticeSetup();
    renderExamSetup();
    showToast("Question deleted.");
  }));
}

function openQuestionModal(questionId = null) {
  const modal = $("#modalBackdrop");
  const form = $("#questionForm");
  form.reset();
  $("#questionId").value = "";
  $("#modalTitle").textContent = questionId ? "Edit question" : "Add a question";
  const question = questionId ? questions.find((item) => item.id === questionId) : null;
  if (question) {
    $("#questionId").value = question.id;
    $("#questionSubject").value = question.subject;
    $("#questionTopic").value = question.topic;
    $("#questionDifficulty").value = question.difficulty;
    $("#questionText").value = question.question;
    question.options.forEach((option, index) => { $(`#option${["A", "B", "C", "D"][index]}`).value = option; });
    $("#correctAnswer").value = String(question.correctIndex);
    $("#questionExplanation").value = question.explanation || "";
  }
  modal.hidden = false;
  $("#questionSubject").focus();
}

function closeQuestionModal() {
  $("#modalBackdrop").hidden = true;
}

function saveQuestionFromForm(event) {
  event.preventDefault();
  const options = ["A", "B", "C", "D"].map((letter) => $(`#option${letter}`).value.trim());
  if (options.some((option) => !option)) return showToast("Fill in all four answer options.");
  if (new Set(options.map((option) => option.toLowerCase())).size !== 4) return showToast("Each answer option must be different.");
  const existingId = $("#questionId").value;
  const question = {
    id: existingId || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    subject: $("#questionSubject").value.trim(),
    topic: $("#questionTopic").value.trim(),
    difficulty: $("#questionDifficulty").value,
    question: $("#questionText").value.trim(),
    options,
    correctIndex: Number($("#correctAnswer").value),
    explanation: $("#questionExplanation").value.trim() || "Review the correct answer and the underlying concept."
  };
  if (!question.subject || !question.topic || !question.question) return showToast("Complete the subject, topic, and question fields.");
  if (existingId) questions = questions.map((item) => item.id === existingId ? question : item);
  else questions.push(question);
  if (!Clarity.Storage.saveQuestions(questions)) return showToast("Could not save. Browser storage may be full or disabled.");
  closeQuestionModal();
  renderQuestionBank();
  renderPracticeSetup();
  renderExamSetup();
  showToast(existingId ? "Question updated." : "Question added.");
}

function renderAnalytics() {
  const attempts = Clarity.Storage.getAttempts().filter((item) => item.status === "completed");
  const summary = Clarity.Analytics.calculateSummary(attempts);
  const topics = Clarity.Analytics.calculateTopicPerformance(attempts);
  $("#analyticsContent").innerHTML = `
    <div class="analytics-grid">
      <article class="panel analytics-stat"><span>Average score</span><strong>${summary.average}%</strong><span>Across ${summary.attempts} completed attempts</span></article>
      <article class="panel analytics-stat"><span>Overall accuracy</span><strong>${summary.accuracy}%</strong><span>${summary.totalCorrect} correct / ${summary.totalQuestions} attempted</span></article>
      <article class="panel analytics-stat"><span>Questions in bank</span><strong>${questions.length}</strong><span>${subjectList().length} subject area(s)</span></article>
    </div>
    <div class="panel"><div class="panel-heading"><div><h2>Topic performance</h2><p>Lowest accuracy appears first. At least one attempt is enough to display a topic.</p></div></div>
      ${topics.length ? topics.map((topic) => `<div class="topic-row"><div class="topic-name">${escapeHTML(topic.name)}</div><div class="mini-track"><div class="mini-fill" style="width:${topic.accuracy}%; background:${topic.accuracy < 50 ? "#d97980" : topic.accuracy < 75 ? "#dfb16a" : "#6bb99d"}"></div></div><div class="topic-percent">${topic.accuracy}%</div></div>`).join("") : '<div class="empty-state"><strong>Not enough data yet</strong>Complete a practice session or examination to see topic-level performance.</div>'}
    </div>`;
}

function renderHistory() {
  const attempts = Clarity.Storage.getAttempts().filter((item) => item.status === "completed");
  const host = $("#historyContent");
  host.innerHTML = `<div class="panel-heading"><div><h2>Completed attempts <span class="pill">${attempts.length}</span></h2><p>Most recent attempts are listed first.</p></div></div>
    ${attempts.length ? `<div class="bank-table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Type</th><th>Subject</th><th>Score</th><th>Questions</th><th>Action</th></tr></thead><tbody>${attempts.map((attempt) => `<tr><td>${formatDate(attempt.date)}</td><td><span class="pill ${attempt.type}">${escapeHTML(attempt.type)}</span></td><td class="table-primary">${escapeHTML(attempt.subject)}</td><td class="table-primary">${attempt.score}%</td><td>${attempt.correct}/${attempt.total}</td><td><button class="table-action delete" data-delete-attempt="${escapeHTML(attempt.id)}">Delete</button></td></tr>`).join("")}</tbody></table></div>` : '<div class="empty-state"><strong>No completed attempts</strong>Your practice and exam results will be saved here.</div>'}`;
  $$('[data-delete-attempt]', host).forEach((button) => button.addEventListener("click", () => {
    if (!window.confirm("Delete this attempt from your history?")) return;
    Clarity.Storage.deleteAttempt(button.dataset.deleteAttempt);
    renderHistory();
    showToast("Attempt deleted.");
  }));
}

function renderMistakes() {
  const mistakes = Clarity.Analytics.getMistakes(Clarity.Storage.getAttempts());
  $("#mistakesContent").innerHTML = `<div class="panel-heading"><div><h2>Questions to revisit <span class="pill">${mistakes.length}</span></h2><p>Every incorrect or unanswered response is recorded here.</p></div></div>
    ${mistakes.length ? `<div class="review-list">${mistakes.map((item, index) => `<article class="review-item wrong-review"><div class="review-question">${index + 1}. ${escapeHTML(item.question)}</div><div class="review-answer"><strong>Subject:</strong> ${escapeHTML(item.subject)} · <strong>Topic:</strong> ${escapeHTML(item.topic)} · <strong>Difficulty:</strong> ${escapeHTML(item.difficulty)}<br><strong>Your answer:</strong> ${escapeHTML(item.selectedAnswer)}<br><strong>Correct answer:</strong> ${escapeHTML(item.correctAnswer)}</div><div class="mistake-explanation">${escapeHTML(item.explanation)}</div><div class="activity-meta">Recorded ${formatDate(item.attemptDate)} · ${escapeHTML(item.attemptType)}</div></article>`).join("")}</div>` : '<div class="empty-state"><strong>Your notebook is empty</strong>Incorrect answers from completed sessions will appear here, together with their explanations.</div>'}`;
}

function formatDate(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(date);
}

function truncate(value, maxLength) {
  const text = String(value || "");
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function initialize() {
  const today = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date());
  $("#todayLabel").textContent = today;
  $$(".nav-item").forEach((button) => button.addEventListener("click", () => showView(button.dataset.view)));
  $$('[data-go]').forEach((button) => button.addEventListener("click", () => {
    const target = button.dataset.go;
    showView(target);
    if (target === "practice") renderPracticeSetup();
    if (target === "exam") renderExamSetup();
  }));
  $("#mobileMenu").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
  $("#addQuestionButton").addEventListener("click", () => openQuestionModal());
  $("#closeModal").addEventListener("click", closeQuestionModal);
  $("#cancelQuestion").addEventListener("click", closeQuestionModal);
  $("#modalBackdrop").addEventListener("click", (event) => { if (event.target === $("#modalBackdrop")) closeQuestionModal(); });
  $("#questionForm").addEventListener("submit", saveQuestionFromForm);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !$("#modalBackdrop").hidden) closeQuestionModal(); });

  renderDashboard();
  renderPracticeSetup();
  renderExamSetup();

  const activeExam = Clarity.Storage.getActiveExam();
  if (activeExam) {
    if (window.confirm("A saved examination was found. Resume it? The original timer will continue.")) {
      showView("exam");
      $("#examSetup").hidden = true;
      $("#examWorkspace").hidden = false;
      Clarity.startExam({}, $("#examWorkspace"), () => {
        $("#examSetup").hidden = false;
        $("#examWorkspace").hidden = true;
        $("#examWorkspace").innerHTML = "";
        renderExamSetup();
      }, activeExam);
    } else {
      Clarity.Storage.saveActiveExam(null);
    }
  }
}

initialize();

})();
