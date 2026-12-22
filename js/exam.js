(function () {
const Clarity = window.Clarity = window.Clarity || {};
const LETTERS = ["A", "B", "C", "D"];
let timerHandle = null;

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function formatDuration(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  return `${Math.floor(safe / 60)}m ${safe % 60}s`;
}

function buildReview(question, selectedIndex) {
  const isCorrect = selectedIndex === question.correctIndex;
  return {
    questionId: question.id,
    subject: question.subject,
    topic: question.topic,
    difficulty: question.difficulty,
    question: question.question,
    options: [...question.options],
    selectedIndex,
    correctIndex: question.correctIndex,
    selectedAnswer: selectedIndex === null ? "Not answered" : question.options[selectedIndex],
    correctAnswer: question.options[question.correctIndex],
    explanation: question.explanation || "No explanation was provided for this question.",
    isCorrect
  };
}

function makeResultHTML(attempt) {
  const rows = attempt.review.map((item, index) => `
    <article class="review-item ${item.isCorrect ? "correct-review" : "wrong-review"}">
      <div class="review-question">${index + 1}. ${escapeHTML(item.question)}</div>
      <div class="review-answer"><strong>Your answer:</strong> ${escapeHTML(item.selectedAnswer)}<br><strong>Correct answer:</strong> ${escapeHTML(item.correctAnswer)}</div>
      <div class="mistake-explanation">${escapeHTML(item.explanation)}</div>
    </article>`).join("");
  return `<div class="panel result-panel">
    <div class="result-hero"><div class="result-symbol">✓</div><div class="eyebrow">EXAMINATION REPORT</div><h2>Examination submitted</h2><div class="result-score">${attempt.score}%</div><div class="result-caption">You answered ${attempt.correct} of ${attempt.total} questions correctly.</div></div>
    <div class="result-metrics"><div class="result-metric"><strong>${attempt.correct}</strong><span>Correct</span></div><div class="result-metric"><strong>${attempt.total - attempt.correct}</strong><span>Incorrect / unanswered</span></div><div class="result-metric"><strong>${formatDuration(attempt.durationSeconds)}</strong><span>Time used</span></div></div>
    <div class="panel-heading"><div><h2>Answer review</h2><p>Review your responses and read the explanations.</p></div></div><div class="review-list">${rows}</div>
    <div class="question-actions"><span class="session-hint">The examination result has been saved.</span><button class="button button-primary" data-result-action="new-session">Back to setup</button></div>
  </div>`;
}

function stopExamTimer() {
  if (timerHandle) clearInterval(timerHandle);
  timerHandle = null;
}

function startExam(config, mount, onComplete, savedExam = null) {
  stopExamTimer();
  const exam = savedExam || {
    id: `exam-${Date.now()}`,
    subject: config.subject,
    questions: shuffle(config.questions.filter((question) => config.subject === "all" || question.subject === config.subject)).slice(0, config.count),
    answers: [],
    flagged: [],
    currentIndex: 0,
    startedAt: Date.now(),
    deadline: Date.now() + config.durationMinutes * 60 * 1000,
    durationMinutes: config.durationMinutes
  };
  if (!Array.isArray(exam.answers)) exam.answers = [];
  if (!Array.isArray(exam.flagged)) exam.flagged = [];
  while (exam.answers.length < exam.questions.length) exam.answers.push(null);
  while (exam.flagged.length < exam.questions.length) exam.flagged.push(false);
  if (!exam.questions.length) {
    mount.innerHTML = '<div class="panel empty-state"><strong>No questions available</strong>Add questions to the bank before starting an examination.</div>';
    return;
  }
  Clarity.Storage.saveActiveExam(exam);

  function persist() {
    Clarity.Storage.saveActiveExam(exam);
  }

  function render() {
    const index = Math.min(Math.max(0, exam.currentIndex), exam.questions.length - 1);
    exam.currentIndex = index;
    const question = exam.questions[index];
    const answer = exam.answers[index];
    const progress = Math.round((exam.answers.filter((value) => value !== null).length / exam.questions.length) * 100);
    const numberButtons = exam.questions.map((item, number) => {
      const classes = ["number-button"];
      if (number === index) classes.push("current");
      else if (exam.answers[number] !== null) classes.push("answered");
      if (exam.flagged[number]) classes.push("review");
      return `<button class="${classes.join(" ")}" data-jump="${number}" aria-label="Go to question ${number + 1}">${number + 1}</button>`;
    }).join("");

    mount.innerHTML = `<div class="session-layout">
      <div class="panel question-panel">
        <div class="session-topline"><span class="question-counter">QUESTION ${index + 1} OF ${exam.questions.length}</span><div class="progress-track"><div class="progress-fill" style="width:${progress}%"></div></div><span class="question-counter">${progress}%</span></div>
        <div class="question-topic"><span class="pill">${escapeHTML(question.subject)}</span><span class="pill">${escapeHTML(question.topic)}</span><span class="pill">${escapeHTML(question.difficulty)}</span></div>
        <h2 class="question-title">${escapeHTML(question.question)}</h2>
        <div class="option-list">${question.options.map((option, optionIndex) => `<button class="option-button ${answer === optionIndex ? "selected" : ""}" data-choice="${optionIndex}"><span class="option-letter">${LETTERS[optionIndex]}</span><span>${escapeHTML(option)}</span></button>`).join("")}</div>
        <div class="question-actions"><button class="button button-ghost" id="examPrevious" ${index === 0 ? "disabled" : ""}>← Previous</button><div class="action-right"><button class="button button-ghost" id="examFlag">${exam.flagged[index] ? "Remove review mark" : "⚑ Mark for review"}</button><button class="button button-primary" id="examNext">${index === exam.questions.length - 1 ? "Review & submit →" : "Next question →"}</button></div></div>
      </div>
      <aside class="session-sidebar">
        <div class="panel side-panel"><div class="timer-card"><div><div class="eyebrow">TIME REMAINING</div><div class="timer-value" id="examTimer">--:--</div></div><span class="stat-icon">◷</span></div><p class="session-hint">The exam submits automatically when the timer reaches zero.</p></div>
        <div class="panel side-panel"><h3>Question navigator</h3><p>Select a question to move directly to it.</p><div class="session-number-grid">${numberButtons}</div><div class="legend"><span><i class="answered-key"></i>Answered</span><span><i class="review-key"></i>Review</span><span><i></i>Unanswered</span></div><div class="setup-actions"><span class="fine-print">${exam.answers.filter((value) => value !== null).length} of ${exam.questions.length} answered</span><button class="button button-primary button-small" id="examSubmit">Submit exam</button></div></div>
      </aside>
    </div>`;

    mount.querySelectorAll("[data-choice]").forEach((button) => button.addEventListener("click", () => {
      exam.answers[index] = Number(button.dataset.choice);
      persist();
      render();
    }));
    mount.querySelectorAll("[data-jump]").forEach((button) => button.addEventListener("click", () => {
      exam.currentIndex = Number(button.dataset.jump);
      persist();
      render();
    }));
    mount.querySelector("#examPrevious").addEventListener("click", () => {
      exam.currentIndex = Math.max(0, index - 1);
      persist(); render();
    });
    mount.querySelector("#examNext").addEventListener("click", () => {
      if (index === exam.questions.length - 1) {
        const unanswered = exam.answers.filter((value) => value === null).length;
        const marked = exam.flagged.filter(Boolean).length;
        const message = `Submit this examination? ${unanswered} unanswered question(s), ${marked} marked for review.`;
        if (window.confirm(message)) finish("submitted");
      } else {
        exam.currentIndex = index + 1;
        persist(); render();
      }
    });
    mount.querySelector("#examFlag").addEventListener("click", () => {
      exam.flagged[index] = !exam.flagged[index];
      persist(); render();
    });
    mount.querySelector("#examSubmit").addEventListener("click", () => {
      const unanswered = exam.answers.filter((value) => value === null).length;
      const marked = exam.flagged.filter(Boolean).length;
      if (window.confirm(`Submit this examination? ${unanswered} unanswered question(s), ${marked} marked for review.`)) finish("submitted");
    });
  }

  function updateTimer() {
    const remaining = Math.max(0, Math.ceil((exam.deadline - Date.now()) / 1000));
    const timerElement = mount.querySelector("#examTimer");
    if (timerElement) {
      const minutes = Math.floor(remaining / 60);
      const seconds = remaining % 60;
      timerElement.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
      timerElement.classList.toggle("warning", remaining <= 60);
    }
    if (remaining <= 0) finish("time-expired");
  }

  function finish(reason) {
    if (!mount.querySelector("#examTimer")) return;
    stopExamTimer();
    const review = exam.questions.map((question, index) => buildReview(question, exam.answers[index] ?? null));
    const correct = review.filter((record) => record.isCorrect).length;
    const durationSeconds = Math.max(0, Math.min(exam.durationMinutes * 60, Math.round((Date.now() - exam.startedAt) / 1000)));
    const attempt = {
      id: exam.id,
      type: "exam",
      status: "completed",
      date: new Date().toISOString(),
      subject: exam.subject === "all" ? "Mixed subjects" : exam.subject,
      total: review.length,
      correct,
      score: review.length ? Math.round((correct / review.length) * 100) : 0,
      durationSeconds,
      submissionReason: reason,
      review
    };
    Clarity.Storage.saveAttempt(attempt);
    Clarity.Storage.saveActiveExam(null);
    mount.innerHTML = makeResultHTML(attempt);
    mount.querySelector("[data-result-action]").addEventListener("click", () => onComplete(attempt));
  }

  render();
  updateTimer();
  timerHandle = setInterval(updateTimer, 1000);
}

Clarity.stopExamTimer = stopExamTimer;
Clarity.startExam = startExam;
})();
