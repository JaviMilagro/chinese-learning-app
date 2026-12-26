-- Quiz results keep the questions asked, so that a later quiz can put first those the learner has not had
-- (docs/contracts/app.md, Retest list and results). A result stored before has none, and so has a mock. The table's
-- rights cover the new column as they cover the others.
alter table public.test_results
  add column asked text[],
  add constraint test_results_asked_check check (octet_length(asked::text) <= 100000),
  add constraint test_results_asked_quiz_check check (mode = 'quiz' or asked is null);
