// The settings that change what the app shows (app/.env.example). A mistyped one
// would be read as not set, so vite.config.ts refuses to build with it.

const ALLOWED = {
  VITE_SIGN_IN: ["google", "email", "password"],
  VITE_AI_PROVIDER: ["anthropic", "deepseek"],
  VITE_SERVER_SLEEPS: ["true"],
};

const known = (name: keyof typeof ALLOWED, word: string) =>
  ALLOWED[name].includes(word.trim().toLowerCase());

export function checkBuildSettings(env: Record<string, string | undefined>) {
  const ways = env.VITE_SIGN_IN ?? "";
  if (ways !== "" && !ways.split(",").every((w) => known("VITE_SIGN_IN", w)))
    throw new Error(
      'VITE_SIGN_IN may only name "google", "email" and "password", with commas between, or be empty.',
    );
  const provider = env.VITE_AI_PROVIDER ?? "";
  if (provider !== "" && !known("VITE_AI_PROVIDER", provider))
    throw new Error(
      'VITE_AI_PROVIDER may only be "anthropic" or "deepseek", or be empty.',
    );
  const sleeps = env.VITE_SERVER_SLEEPS ?? "";
  if (sleeps !== "" && !known("VITE_SERVER_SLEEPS", sleeps))
    throw new Error('VITE_SERVER_SLEEPS may only be "true", or be empty.');
}
