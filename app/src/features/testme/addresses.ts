// The screens of a quiz. The address names its questions, in order.

const quiz = (params: Record<string, string>) =>
  `/test/quiz?${new URLSearchParams(params).toString()}`;

export const quizAddress = (level: number, ids: readonly string[]) =>
  quiz({ level: String(level), q: ids.join(",") });

export const resultsAddress = (level: number) =>
  `/test/quiz/results?level=${String(level)}`;
