import { useLocation, useNavigate } from "react-router";

// Out of a session: back to where the learner was, unless the app was opened
// in it.
export function useLeave() {
  const navigate = useNavigate();
  const { key } = useLocation();
  // In its place, or the browser's Back would show the session again.
  return () =>
    void (key === "default"
      ? navigate("/vocabulary", { replace: true })
      : navigate(-1));
}
