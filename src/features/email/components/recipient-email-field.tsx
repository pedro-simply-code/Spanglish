"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Autocomplete, { createFilterOptions } from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import FormHelperText from "@mui/material/FormHelperText";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import {
  listClassContactRecipientsAction,
  searchMessageRecipientsAction,
  verifyMessageRecipientAction,
} from "@/features/email/actions";
import type { MessageRecipient } from "@/server/messages/recipients";

type RecipientEmailFieldProps = {
  id?: string;
  value: MessageRecipient[];
  onChange: (recipients: MessageRecipient[]) => void;
  onValidityChange?: (valid: boolean | null) => void;
  disabled?: boolean;
};

const filter = createFilterOptions<MessageRecipient>();

function dedupeRecipients(items: MessageRecipient[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.email.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function RecipientEmailField({
  id = "compose-to",
  value,
  onChange,
  onValidityChange,
  disabled,
}: RecipientEmailFieldProps) {
  const t = useTranslations("apps");
  const [classContacts, setClassContacts] = useState<MessageRecipient[]>([]);
  const [searchOptions, setSearchOptions] = useState<MessageRecipient[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [resolveError, setResolveError] = useState(false);

  const roleLabels: Record<MessageRecipient["role"], string> = {
    student: t("email.roles.student"),
    teacher: t("email.roles.teacher"),
    manager: t("email.roles.manager"),
    admin: t("email.roles.admin"),
  };

  const trimmedInput = inputValue.trim();

  const classContactsTitle = useMemo(() => {
    if (classContacts.length === 0) return null;
    const teacherCount = classContacts.filter((c) => c.role === "teacher").length;
    const studentCount = classContacts.filter((c) => c.role === "student").length;
    if (studentCount === 0 || teacherCount === classContacts.length) {
      return t("email.compose.classTeachers");
    }
    if (teacherCount === 0) {
      return t("email.compose.classStudents");
    }
    return t("email.compose.classContacts");
  }, [classContacts, t]);

  const selectedEmails = useMemo(
    () => new Set(value.map((r) => r.email.toLowerCase())),
    [value],
  );

  const dropdownOptions = useMemo(() => {
    const activeSearchOptions = trimmedInput ? searchOptions : [];
    const merged = trimmedInput
      ? [...activeSearchOptions, ...classContacts]
      : classContacts.length
        ? classContacts
        : activeSearchOptions;
    return dedupeRecipients(merged).filter((option) => !selectedEmails.has(option.email.toLowerCase()));
  }, [classContacts, searchOptions, selectedEmails, trimmedInput]);

  useEffect(() => {
    void listClassContactRecipientsAction().then(setClassContacts);
  }, []);

  useEffect(() => {
    if (value.length === 0) {
      onValidityChange?.(null);
      return;
    }
    onValidityChange?.(true);
  }, [value, onValidityChange]);

  useEffect(() => {
    if (trimmedInput.length < 1) return;

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const matches = await searchMessageRecipientsAction(trimmedInput);
        setSearchOptions(matches);
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [trimmedInput]);

  const toggleClassContact = useCallback(
    (contact: MessageRecipient) => {
      const key = contact.email.toLowerCase();
      if (selectedEmails.has(key)) {
        onChange(value.filter((r) => r.email.toLowerCase() !== key));
        return;
      }
      onChange(dedupeRecipients([...value, contact]));
      setResolveError(false);
    },
    [onChange, selectedEmails, value],
  );

  const resolveSelection = useCallback(
    async (next: (MessageRecipient | string)[]) => {
      const resolved: MessageRecipient[] = [];
      let unknown = false;

      for (const item of next) {
        if (typeof item === "object" && item !== null && "email" in item) {
          resolved.push(item);
          continue;
        }
        const email = String(item).trim();
        if (!email.includes("@")) {
          unknown = true;
          continue;
        }
        const check = await verifyMessageRecipientAction(email);
        if (check.found && check.recipient) resolved.push(check.recipient);
        else unknown = true;
      }

      setResolveError(unknown);
      onChange(dedupeRecipients(resolved));
    },
    [onChange],
  );

  return (
    <Box>
      {classContacts.length > 0 ? (
        <Box sx={{ mt: 1, mb: 1.5 }}>
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.75 }}>
            {classContactsTitle}
          </Typography>
          <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75}>
            {classContacts.map((contact) => {
              const selected = selectedEmails.has(contact.email.toLowerCase());
              return (
                <Chip
                  key={contact.email}
                  size="small"
                  label={contact.name}
                  variant={selected ? "filled" : "outlined"}
                  color={selected ? "primary" : "default"}
                  disabled={disabled}
                  onClick={() => toggleClassContact(contact)}
                  title={contact.email}
                />
              );
            })}
          </Stack>
        </Box>
      ) : null}

      <Autocomplete
        multiple
        freeSolo
        disableCloseOnSelect
        filterOptions={(items, state) => filter(items, state)}
        options={dropdownOptions}
        loading={loading}
        disabled={disabled}
        inputValue={inputValue}
        value={value}
        onInputChange={(_, newValue) => setInputValue(newValue)}
        onChange={(_, newValue) => {
          void resolveSelection(newValue);
          setInputValue("");
        }}
        getOptionLabel={(option) =>
          typeof option === "string" ? option : `${option.name} <${option.email}>`
        }
        isOptionEqualToValue={(a, b) => a.email.toLowerCase() === b.email.toLowerCase()}
        filterSelectedOptions
        renderOption={(props, option) => {
          const { key, ...optionProps } = props;
          return (
            <Box component="li" key={key} {...optionProps}>
              <Box>
                <Typography variant="subtitle2">{option.name}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {option.email}
                </Typography>
              </Box>
              <Chip
                size="small"
                label={roleLabels[option.role]}
                sx={{ ml: "auto" }}
                variant="outlined"
              />
            </Box>
          );
        }}
        renderTags={(tagValue, getTagProps) =>
          tagValue.map((option, index) => {
            const { key, ...chipProps } = getTagProps({ index });
            return (
              <Chip
                key={key}
                {...chipProps}
                size="small"
                label={`${option.name} · ${roleLabels[option.role]}`}
                title={option.email}
              />
            );
          })
        }
        renderInput={(params) => (
          <TextField
            {...params}
            id={id}
            size="small"
            disabled={disabled}
            placeholder={t("email.compose.toPlaceholder")}
          />
        )}
      />
      {resolveError ? (
        <FormHelperText error>{t("email.compose.recipientUnknown")}</FormHelperText>
      ) : value.length > 0 ? (
        <FormHelperText>
          {t("email.compose.recipientCount", { count: value.length })}
        </FormHelperText>
      ) : (
        <FormHelperText>{t("email.compose.recipientHintMany")}</FormHelperText>
      )}
    </Box>
  );
}