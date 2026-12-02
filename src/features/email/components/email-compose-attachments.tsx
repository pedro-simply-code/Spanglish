"use client";

import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import FormHelperText from "@mui/material/FormHelperText";
import Stack from "@mui/material/Stack";
import { IconPaperclip, IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { uploadMessageAttachmentAction } from "@/features/email/actions";
import type { AcademyMessageAttachmentMeta } from "@/server/db/schema";

type EmailComposeAttachmentsProps = {
  value: AcademyMessageAttachmentMeta[];
  onChange: (files: AcademyMessageAttachmentMeta[]) => void;
  disabled?: boolean;
  maxFiles?: number;
};

export function EmailComposeAttachments({
  value,
  onChange,
  disabled,
  maxFiles = 5,
}: EmailComposeAttachmentsProps) {
  const t = useTranslations("apps");
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickFiles = () => inputRef.current?.click();

  const onFilesSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const list = event.target.files;
    event.target.value = "";
    if (!list?.length) return;

    const remaining = maxFiles - value.length;
    if (remaining <= 0) {
      setError(t("email.compose.attachmentsMax"));
      return;
    }

    setUploading(true);
    setError(null);

    const next = [...value];
    for (const file of Array.from(list).slice(0, remaining)) {
      const formData = new FormData();
      formData.set("file", file);
      const result = await uploadMessageAttachmentAction(formData);
      if (!result.ok) {
        setError(result.message);
        break;
      }
      next.push({
        key: result.key,
        fileName: result.fileName,
        contentType: result.contentType,
        sizeBytes: result.sizeBytes,
      });
    }

    onChange(next);
    setUploading(false);
  };

  const remove = (key: string) => onChange(value.filter((file) => file.key !== key));

  return (
    <Box sx={{ mt: 1 }}>
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple
        disabled={disabled || uploading}
        onChange={onFilesSelected}
      />
      <Button
        size="small"
        variant="outlined"
        startIcon={<IconPaperclip size={16} />}
        disabled={disabled || uploading || value.length >= maxFiles}
        onClick={pickFiles}
      >
        {uploading ? t("email.compose.attachmentsUploading") : t("email.compose.attachFiles")}
      </Button>
      {value.length > 0 ? (
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75} sx={{ mt: 1 }}>
          {value.map((file) => (
            <Chip
              key={file.key}
              size="small"
              label={file.fileName}
              onDelete={disabled ? undefined : () => remove(file.key)}
              deleteIcon={<IconX size={14} />}
            />
          ))}
        </Stack>
      ) : null}
      {error ? <FormHelperText error>{error}</FormHelperText> : null}
      <FormHelperText>{t("email.compose.attachmentsHelp")}</FormHelperText>
    </Box>
  );
}