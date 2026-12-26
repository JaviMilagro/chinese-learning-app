// What is wrong with a typed name. The field points at it by its id.

import { MAX_NAME_LENGTH } from "../../lib/profile";

export const NameError = ({
  id,
  className,
}: {
  id: string;
  className: string | undefined;
}) => (
  <p id={id} role="alert" className={className}>
    Enter 1–{MAX_NAME_LENGTH} characters for your display name.
  </p>
);
