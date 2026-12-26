// The screens of a quiz. The address names its questions, in order.

const quiz = (level: number, ids: readonly string[], more = {}) => {
  const params = new URLSearchParams({
    level: String(level),
    ...more,
    q: ids.join(","),
  });
  return `/test/quiz?${params.toString()}`;
};

export const quizAddress = (level: number, ids: readonly string[]) =>
  quiz(level, ids);

export const retestAddress = (level: number, ids: readonly string[]) =>
  quiz(level, ids, { retest: "1" });

export const resultsAddress = (level: number) =>
  `/test/quiz/results?level=${String(level)}`;
