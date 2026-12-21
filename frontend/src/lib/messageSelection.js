import { createContext } from "react";

export const MessageSelection = createContext(null);

export function selectable(message) {
  return Boolean(
    message.id &&
    message.user?.id &&
    !message.deleted_at &&
    !message.deleted_for_me &&
    !message.error &&
    !["sending", "failed"].includes(message.status) &&
    ["regular", "reply"].includes(message.type),
  );
}
