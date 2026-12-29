// The folder of the mock's made-up papers, from app/. playwright.config.ts gives
// it to the server, and a spec that must know what papers the server has reads
// it from here.
export const PAPERS = "e2e/exams";
// The same for HSK Speaking's made-up sets.
export const SETS = "e2e/speaking";
// The same for the games' made-up files, which the unit tests read too.
export const GAMES = "e2e/games";
