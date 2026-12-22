(function () {
const Clarity = window.Clarity = window.Clarity || {};
const LEVELS = ["easy", "medium", "hard"];
const LETTERS = ["A", "B", "C", "D"];

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function levelIndex(level) {
  return Math.max(0, LEVELS.indexOf(level));
}

function makeReviewRecord(question, selectedIndex) {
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

function resultHTML(attempt, title) {
  const rows = attempt.review.map((item, index) => `
    <article class="review-item ${item.isCorrect ? "correct-review" : "wrong-review"}">
      <div class="review-question">${index + 1}. ${escapeHTML(item.question)}</div>
      <div class="review-answer"><strong>Your answer:</strong> ${escapeHTML(item.selectedAnswer)}<br><strong>Correct answer:</strong> ${escapeHTML(item.correctAnswer)}</div>
      <div class="mistake-explanation">${escapeHTML(item.explanation)}</div>
    </article>`).join("");

  return `
    <div class="panel result-panel">
      <div class="result-hero">
        <div class="result-symbol">${attempt.score >= 70 ? "✓" : "↗"}</div>
        <div class="eyebrow">${title}</div>
        <h2>Session completed</h2>
        <div class="result-score">${attempt.score}%</div>
        <div class="result-caption">You answered ${attempt.correct} of ${attempt.total} questions correctly.</div>
      </div>
      <div class="result-metrics">
        <div class="result-metric"><strong>${attempt.correct}</strong><span>Correct</span></div>
        <div class="result-metric"><strong>${attempt.total - attempt.correct}</strong><span>Incorrect</span></div>
        <div class="result-metric"><strong>${formatDuration(attempt.durationSeconds)}</strong><span>Time used</span></div>
      </div>
      <div class="panel-heading"><div><h2>Answer review</h2><p>Read the explanations and revisit any missed concepts.</p></div></div>
      <div class="review-list">${rows}</div>
      <div class="question-actions"><span class="session-hint">Your result has been saved in attempt history.</span><button class="button button-primary" data-result-action="new-session">Back to setup</button></div>
    </div>`;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function formatDuration(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(safe / 60);
  const remaining = safe % 60;
  return `${minutes}m ${remaining}s`;
}

function startPractice(config, mount, onComplete) {
  const basePool = config.questions.filter((question) =>
    (config.subject === "all" || question.subject === config.subject) &&
    (config.topic === "all" || question.topic === config.topic) &&
    (config.difficulty === "adaptive" || question.difficulty === config.difficulty)
  );

  if (basePool.length < 1) {
    mount.innerHTML = '<div class="panel empty-state"><strong>No questions found</strong>Choose a different subject, topic, or difficulty.</div>';
    return;
  }

  const total = Math.min(config.count, basePool.length);
  const asked = new Set();
  const records = [];
  let currentQuestion = null;
  let answered = false;
  let correctStreak = 0;
  let wrongStreak = 0;
  let currentLevel = config.difficulty === "adaptive" ? "medium" : config.difficulty;
  let questionStartedAt = Date.now();
  const sessionStartedAt = Date.now();

  function chooseNextQuestion() {
    let pool = basePool.filter((question) => !asked.has(question.id));
    if (config.difficulty === "adaptive") {
      const sameLevel = pool.filter((question) => question.difficulty === currentLevel);
      if (sameLevel.length) pool = sameLevel;
    }
    if (!pool.length) pool = basePool.filter((question) => !asked.has(question.id));
    return shuffle(pool)[0] || null;
  }

  function renderQuestion() {
    currentQuestion = chooseNextQuestion();
    if (!currentQuestion) {
      finish();
      return;
    }
    asked.add(currentQuestion.id);
    answered = false;
    questionStartedAt = Date.now();
    const position = records.length + 1;
    const progress = Math.round(((position - 1) / total) * 100);
    const currentLevelLabel = config.difficulty === "adaptive" ? `<span class="pill">Adaptive · ${escapeHTML(currentQuestion.difficulty)}</span>` : `<span class="pill">${escapeHTML(currentQuestion.difficulty)}</span>`;

    mount.innerHTML = `
      <div class="session-layout">
        <div class="panel question-panel">
          <div class="session-topline"><span class="question-counter">QUESTION ${position} OF ${total}</span><div class="progress-track"><div class="progress-fill" style="width:${progress}%"></div></div><span class="question-counter">${progress}%</span></div>
          <div class="question-topic"><span class="pill">${escapeHTML(currentQuestion.subject)}</span><span class="pill">${escapeHTML(currentQuestion.topic)}</span>${currentLevelLabel}</div>
          <h2 class="question-title">${escapeHTML(currentQuestion.question)}</h2>
          <div class="option-list">${currentQuestion.options.map((option, index) => `<button class="option-button" data-choice="${index}"><span class="option-letter">${LETTERS[index]}</span><span>${escapeHTML(option)}</span></button>`).join("")}</div>
          <div id="practiceFeedback"></div>
          <div class="question-actions"><span class="session-hint">Choose the best answer. You will see feedback immediately.</span><div class="action-right"><button class="button button-primary" id="practiceNext" disabled>${position === total ? "Finish session" : "Next question →"}</button></div></div>
        </div>
        <aside class="session-sidebar">
          <div class="panel side-panel"><h3>Session progress</h3><p>Work through the set at a steady pace.</p><div class="timer-card"><div><div class="eyebrow">ANSWERED</div><div class="timer-value">${records.length}/${total}</div></div><span class="stat-icon">◉</span></div></div>
          <div class="panel side-panel"><h3>Adaptive practice</h3><p>${config.difficulty === "adaptive" ? "The next question can become easier or harder based on your recent answers." : "You are practicing at a fixed difficulty level."}</p><div class="session-hint">${config.difficulty === "adaptive" ? "3 correct in a row: move up. 2 incorrect in a row: move down." : "Review each explanation before moving on."}</div></div>
        </aside>
      </div>`;

    mount.querySelectorAll("[data-choice]").forEach((button) => button.addEventListener("click", () => selectAnswer(Number(button.dataset.choice))));
    mount.querySelector("#practiceNext").addEventListener("click", () => {
      if (!answered) return;
      if (records.length >= total) finish();
      else renderQuestion();
    });
  }

  function selectAnswer(selectedIndex) {
    if (answered) return;
    answered = true;
    const isCorrect = selectedIndex === currentQuestion.correctIndex;
    const responseTime = Math.round((Date.now() - questionStartedAt) / 1000);
    const record = makeReviewRecord(currentQuestion, selectedIndex);
    record.responseSeconds = responseTime;
    records.push(record);

    if (isCorrect) {
      correctStreak += 1;
      wrongStreak = 0;
      if (config.difficulty === "adaptive" && correctStreak >= 3) {
        currentLevel = LEVELS[Math.min(2, levelIndex(currentLevel) + 1)];
        correctStreak = 0;
      }
    } else {
      wrongStreak += 1;
      correctStreak = 0;
      if (config.difficulty === "adaptive" && wrongStreak >= 2) {
        currentLevel = LEVELS[Math.max(0, levelIndex(currentLevel) - 1)];
        wrongStreak = 0;
      }
    }

    mount.querySelectorAll("[data-choice]").forEach((button) => {
      const index = Number(button.dataset.choice);
      button.disabled = true;
      if (index === currentQuestion.correctIndex) button.classList.add("correct");
      else if (index === selectedIndex && !isCorrect) button.classList.add("incorrect");
      else if (index === selectedIndex) button.classList.add("selected");
    });
    const feedback = mount.querySelector("#practiceFeedback");
    feedback.innerHTML = `<div class="feedback-box ${isCorrect ? "good" : "bad"}"><strong>${isCorrect ? "Correct answer" : "Not quite. Review the correct answer."}</strong>${escapeHTML(currentQuestion.explanation || "No explanation was provided for this question.")}</div>`;
    const nextButton = mount.querySelector("#practiceNext");
    nextButton.disabled = false;
    nextButton.textContent = records.length >= total ? "Finish session" : "Next question →";
    const answeredValue = mount.querySelector(".timer-value");
    if (answeredValue) answeredValue.textContent = `${records.length}/${total}`;
    const progressFill = mount.querySelector(".progress-fill");
    if (progressFill) progressFill.style.width = `${Math.round((records.length / total) * 100)}%`;
    mount.querySelector(".question-counter").textContent = `QUESTION ${records.length} OF ${total}`;
  }

  function finish() {
    const durationSeconds = Math.round((Date.now() - sessionStartedAt) / 1000);
    const correct = records.filter((record) => record.isCorrect).length;
    const attempt = {
      id: `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: "practice",
      status: "completed",
      date: new Date().toISOString(),
      subject: config.subject === "all" ? "Mixed subjects" : config.subject,
      total: records.length,
      correct,
      score: records.length ? Math.round((correct / records.length) * 100) : 0,
      durationSeconds,
      review: records
    };
    Clarity.Storage.saveAttempt(attempt);
    mount.innerHTML = resultHTML(attempt, "PRACTICE REPORT");
    mount.querySelector("[data-result-action]").addEventListener("click", () => onComplete(attempt));
  }

  renderQuestion();
}

Clarity.startPractice = startPractice;
})();
