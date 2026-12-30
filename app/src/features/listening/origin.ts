// Where the learner started a clip from, kept in the history entry: it decides
// which clip comes next (docs/listening.md §3).
export interface Origin {
  review?: boolean;
  // A topic's address name.
  topic?: string | undefined;
}
