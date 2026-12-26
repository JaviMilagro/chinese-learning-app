import { useNavigate } from "react-router";

// Out of a session: back to where the learner was, or to `fallback` if the app
// was opened in it.
export function useLeave(fallback: string) {
  const navigate = useNavigate();
  return () => {
    // The router's count of the screens behind this one. A session that took
    // another's place still has none.
    const behind = (window.history.state as { idx?: number } | null)?.idx;
    // In its place, or the browser's Back would show the session again.
    void (behind ? navigate(-1) : navigate(fallback, { replace: true }));
  };
}
