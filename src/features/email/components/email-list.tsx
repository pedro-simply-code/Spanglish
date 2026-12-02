"use client";

import List from "@mui/material/List";
import { Scrollbar } from "@/components/custom-scroll/scrollbar";
import { EmailListItem } from "@/features/email/components/email-list-item";
import type { Email } from "@/features/email/types";

type EmailListProps = {
  emails: Email[];
  activeId: string | null;
  activeThreadId: string | null;
  onSelect: (emailId: string) => void;
  onCheckedChange: (emailId: string, checked: boolean) => void;
  onStar?: (emailId: string) => void;
  onImportant?: (emailId: string) => void;
  onDelete?: (emailId: string) => void;
};

export function EmailList({
  emails,
  activeId,
  activeThreadId,
  onSelect,
  onCheckedChange,
  onStar,
  onImportant,
  onDelete,
}: EmailListProps) {
  return (
    <List>
      <Scrollbar
        sx={{
          height: { lg: "calc(100vh - 100px)", md: "100vh" },
          maxHeight: "800px",
        }}
      >
        {emails.map((email) => (
          <EmailListItem
            key={email.threadId}
            email={email}
            isSelected={
              activeThreadId ? email.threadId === activeThreadId : email.id === activeId
            }
            onSelect={() => onSelect(email.id)}
            onCheckedChange={(checked) => onCheckedChange(email.id, checked)}
            onStar={onStar ? () => onStar(email.id) : undefined}
            onImportant={onImportant ? () => onImportant(email.id) : undefined}
            onDelete={onDelete ? () => onDelete(email.id) : undefined}
          />
        ))}
      </Scrollbar>
    </List>
  );
}
