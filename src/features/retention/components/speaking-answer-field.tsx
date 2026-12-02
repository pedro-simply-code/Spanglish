"use client";

import { useRef, useState } from "react";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { IconMicrophone, IconPlayerStop } from "@tabler/icons-react";
import { useTranslations } from "next-intl";

type SpeakingAnswerFieldProps = {
  disabled?: boolean;
  audioKey: string | null;
  onAudioKey: (key: string | null) => void;
};

export function SpeakingAnswerField({ disabled, audioKey, onAudioKey }: SpeakingAnswerFieldProps) {
  const t = useTranslations("student.learn.runner");
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setUploading(true);
        try {
          const form = new FormData();
          form.append("file", blob, "speaking.webm");
          const response = await fetch("/api/assignment-audio", { method: "POST", body: form });
          const payload = (await response.json()) as { key?: string; message?: string };
          if (!response.ok || !payload.key) {
            setError(payload.message ?? t("speakingUploadFailed"));
            return;
          }
          onAudioKey(payload.key);
        } catch {
          setError(t("speakingUploadFailed"));
        } finally {
          setUploading(false);
        }
      };
      mediaRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError(t("speakingMicDenied"));
    }
  };

  const stop = () => {
    mediaRef.current?.stop();
    setRecording(false);
  };

  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        {!recording ? (
          <Button
            variant="outlined"
            size="small"
            disabled={disabled || uploading}
            startIcon={<IconMicrophone size={16} />}
            onClick={() => void start()}
          >
            {audioKey ? t("speakingReRecord") : t("speakingRecord")}
          </Button>
        ) : (
          <Button
            variant="contained"
            color="error"
            size="small"
            disabled={disabled}
            startIcon={<IconPlayerStop size={16} />}
            onClick={stop}
          >
            {t("speakingStop")}
          </Button>
        )}
        {audioKey ? (
          <audio controls src={`/api/assignment-audio?key=${encodeURIComponent(audioKey)}`} style={{ maxWidth: 280 }} />
        ) : null}
      </Stack>
      {uploading ? (
        <Typography variant="caption" color="text.secondary">
          {t("speakingUploading")}
        </Typography>
      ) : null}
      {error ? (
        <Typography variant="caption" color="error">
          {error}
        </Typography>
      ) : null}
    </Stack>
  );
}