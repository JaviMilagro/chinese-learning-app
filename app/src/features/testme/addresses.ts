// The screens of a quiz. The address names its questions, in order.

export const quizAddress = (level: number, ids: readonly string[]) => {
  const params = new URLSearchParams({
    level: String(level),
    q: ids.join(","),
  });
  return `/test/quiz?${params.toString()}`;
};

export const resultsAddress = (level: number) =>
  `/test/quiz/results?level=${String(level)}`;
