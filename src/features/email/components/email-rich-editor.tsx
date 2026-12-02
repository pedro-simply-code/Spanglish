"use client";

import { useEffect, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import Link from "@tiptap/extension-link";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  IconBold,
  IconH1,
  IconH2,
  IconH3,
  IconItalic,
  IconLink,
  IconList,
  IconListNumbers,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";

type EmailRichEditorProps = {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  placeholder?: string;
  minHeight?: number;
};

export function EmailRichEditor({
  value,
  onChange,
  disabled,
  placeholder,
  minHeight = 200,
}: EmailRichEditorProps) {
  const t = useTranslations("apps");

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Link.configure({ openOnClick: false, HTMLAttributes: { rel: "noopener noreferrer" } }),
    ],
    content: value || "",
    onUpdate: ({ editor: active }) => onChange(active.getHTML()),
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [disabled, editor]);

  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if (value !== current) editor.commands.setContent(value || "", { emitUpdate: false });
  }, [editor, value]);

  if (!editor) {
    return (
      <Paper variant="outlined" sx={{ p: 2, minHeight }}>
        <Typography variant="body2" color="text.secondary">
          {placeholder}
        </Typography>
      </Paper>
    );
  }

  const addLink = () => {
    const url = window.prompt(t("email.compose.editorLinkPrompt"));
    if (!url?.trim()) return;
    const href = url.trim().startsWith("http") ? url.trim() : `https://${url.trim()}`;
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };

  const empty = editor.isEmpty;

  return (
    <Paper variant="outlined" sx={{ overflow: "hidden" }}>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          gap: 0.25,
          px: 0.5,
          py: 0.5,
          bgcolor: "action.hover",
        }}
      >
        <Tool label={t("email.compose.editorBold")} onClick={() => editor.chain().focus().toggleBold().run()} disabled={disabled}>
          <IconBold size={18} />
        </Tool>
        <Tool label={t("email.compose.editorItalic")} onClick={() => editor.chain().focus().toggleItalic().run()} disabled={disabled}>
          <IconItalic size={18} />
        </Tool>
        <Divider flexItem orientation="vertical" sx={{ mx: 0.5 }} />
        <Tool label={t("email.compose.editorH1")} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} disabled={disabled}>
          <IconH1 size={18} />
        </Tool>
        <Tool label={t("email.compose.editorH2")} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} disabled={disabled}>
          <IconH2 size={18} />
        </Tool>
        <Tool label={t("email.compose.editorH3")} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} disabled={disabled}>
          <IconH3 size={18} />
        </Tool>
        <Divider flexItem orientation="vertical" sx={{ mx: 0.5 }} />
        <Tool
          label={t("email.compose.editorBullets")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          disabled={disabled}
        >
          <IconList size={18} />
        </Tool>
        <Tool
          label={t("email.compose.editorNumbers")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          disabled={disabled}
        >
          <IconListNumbers size={18} />
        </Tool>
        <Tool label={t("email.compose.editorLink")} onClick={addLink} disabled={disabled}>
          <IconLink size={18} />
        </Tool>
      </Box>
      <Box sx={{ position: "relative", px: 2, py: 1.5 }}>
        {empty && placeholder ? (
          <Typography
            variant="body1"
            color="text.secondary"
            sx={{ position: "absolute", top: 12, left: 16, pointerEvents: "none" }}
          >
            {placeholder}
          </Typography>
        ) : null}
        <Box
          sx={{
            "& .tiptap": {
              minHeight,
              outline: "none",
              "& h1": { fontSize: "1.5rem", m: "0 0 0.5rem" },
              "& h2": { fontSize: "1.25rem", m: "0 0 0.5rem" },
              "& h3": { fontSize: "1.1rem", m: "0 0 0.5rem" },
              "& p": { m: "0 0 0.5rem" },
              "& ul, & ol": { pl: 3, my: 0.5 },
              "& a": { color: "primary.main", textDecoration: "underline" },
            },
          }}
        >
          <EditorContent editor={editor} />
        </Box>
      </Box>
    </Paper>
  );
}

function Tool({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Tooltip title={label}>
      <span>
        <IconButton
          size="small"
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClick}
        >
          {children}
        </IconButton>
      </span>
    </Tooltip>
  );
}