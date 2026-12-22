(function () {
const Clarity = window.Clarity = window.Clarity || {};
function calculateSummary(attempts) {
  const completed = attempts.filter((item) => item.status === "completed");
  const totalQuestions = completed.reduce((sum, item) => sum + (item.total || 0), 0);
  const totalCorrect = completed.reduce((sum, item) => sum + (item.correct || 0), 0);
  const average = completed.length
    ? Math.round(completed.reduce((sum, item) => sum + (item.score || 0), 0) / completed.length)
    : 0;
  return {
    attempts: completed.length,
    average,
    totalQuestions,
    totalCorrect,
    accuracy: totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0
  };
}

function calculateTopicPerformance(attempts) {
  const topics = new Map();
  attempts.filter((item) => item.status === "completed").forEach((attempt) => {
    (attempt.review || []).forEach((record) => {
      const key = `${record.subject || "General"} — ${record.topic || "General"}`;
      const current = topics.get(key) || { name: key, correct: 0, total: 0 };
      current.total += 1;
      if (record.isCorrect) current.correct += 1;
      topics.set(key, current);
    });
  });
  return [...topics.values()]
    .map((topic) => ({ ...topic, accuracy: topic.total ? Math.round((topic.correct / topic.total) * 100) : 0 }))
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);
}

function getMistakes(attempts) {
  const mistakes = [];
  attempts.filter((item) => item.status === "completed").forEach((attempt) => {
    (attempt.review || []).filter((record) => !record.isCorrect).forEach((record) => {
      mistakes.push({ ...record, attemptId: attempt.id, attemptDate: attempt.date, attemptType: attempt.type });
    });
  });
  return mistakes.sort((a, b) => new Date(b.attemptDate) - new Date(a.attemptDate));
}

Clarity.Analytics = { calculateSummary, calculateTopicPerformance, getMistakes };
})();
