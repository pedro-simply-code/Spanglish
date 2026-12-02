"use client";

import Button from "@mui/material/Button";

type ProgressPrintButtonProps = {
  label: string;
};

export function ProgressPrintButton({ label }: ProgressPrintButtonProps) {
  return (
    <Button
      variant="contained"
      sx={{ mt: 4, "@media print": { display: "none" } }}
      onClick={() => window.print()}
    >
      {label}
    </Button>
  );
}