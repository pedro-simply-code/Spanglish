"use client";

import { useRouter } from "next/navigation";
import { useCallback, useLayoutEffect, useRef, useState, useTransition } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Divider from "@mui/material/Divider";
import { useTranslations } from "next-intl";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import {
  markAcademyChatReadAction,
  sendAcademyChatMessageAction,
} from "@/features/chats/actions";
import { ChatContent } from "@/features/chats/components/chat-content";
import { ChatMsgSent } from "@/features/chats/components/chat-msg-sent";
import { ChatSidebar } from "@/features/chats/components/chat-sidebar";
import type { Chat, ChatMessage } from "@/features/chats/types";
import { useAcademyRealtime } from "@/features/realtime";
import type { AcademyRealtimeMessage } from "@/features/realtime";
import { useAppToast } from "@/lib/use-app-toast";

type ChatsOverviewProps = {
  initialChats: Chat[];
  initialActiveChatId: string;
};

function sortChats(rows: Chat[]) {
  return [...rows].sort((a, b) => {
    const aTime = a.lastMessageAt?.getTime() ?? 0;
    const bTime = b.lastMessageAt?.getTime() ?? 0;
    if (aTime !== bTime) return bTime - aTime;
    return a.name.localeCompare(b.name);
  });
}

export function ChatsOverview({ initialChats, initialActiveChatId }: ChatsOverviewProps) {
  const t = useTranslations("apps");
  const router = useRouter();
  const { showError } = useAppToast();
  const [search, setSearch] = useState("");
  const [chats, setChats] = useState(initialChats);
  const [activeChatId, setActiveChatId] = useState(initialActiveChatId);
  const activeChatIdRef = useRef(activeChatId);
  const [isMobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showInsideSidebar, setShowInsideSidebar] = useState(true);
  const [pending, startTransition] = useTransition();

  // Realtime callbacks read the open chat from this ref; update it after each render.
  useLayoutEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  // New data from the server (a refresh) replaces the local copies.
  const [seenChats, setSeenChats] = useState(initialChats);
  if (seenChats !== initialChats) {
    setSeenChats(initialChats);
    setChats(initialChats);
  }
  const [seenActiveChatId, setSeenActiveChatId] = useState(initialActiveChatId);
  if (seenActiveChatId !== initialActiveChatId) {
    setSeenActiveChatId(initialActiveChatId);
    setActiveChatId(initialActiveChatId);
  }

  const applyRealtimeMessages = useCallback((messages: AcademyRealtimeMessage[]) => {
    setChats((current) => {
      let touched = false;
      const next = [...current];

      for (const row of messages) {
        if (!row.isChat) continue;
        const idx = next.findIndex((chat) => chat.id === row.peerUserId);
        if (idx < 0) continue;

        const chat = next[idx]!;
        const already = chat.messages.some((message) => message.id === row.id);
        const activeId = activeChatIdRef.current;
        const entry: ChatMessage = {
          id: row.id,
          createdAt: new Date(row.createdAt),
          msg: row.body ?? row.excerpt,
          senderId: row.inbound ? row.peerUserId : "me",
          type: "text",
          attachment: [],
        };

        next[idx] = {
          ...chat,
          excerpt: row.excerpt,
          recent: row.inbound && activeId !== row.peerUserId,
          lastMessageAt: new Date(row.createdAt),
          messages: activeId === row.peerUserId && !already ? [...chat.messages, entry] : chat.messages,
        };
        touched = true;
      }

      return touched ? sortChats(next) : current;
    });
  }, []);

  useAcademyRealtime({ onMessages: applyRealtimeMessages });

  const activeChat = chats.find((chat) => chat.id === activeChatId);
  const filteredChats = chats.filter((chat) =>
    chat.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const selectChat = (chatId: string) => {
    setMobileSidebarOpen(false);
    setActiveChatId(chatId);
    startTransition(async () => {
      await markAcademyChatReadAction(chatId);
      router.push(`/apps/chats?u=${encodeURIComponent(chatId)}`);
    });
  };

  const handleSend = (text: string) => {
    if (!activeChat) return;
    const peerId = activeChat.id;
    startTransition(async () => {
      const result = await sendAcademyChatMessageAction(peerId, text);
      if (!result.ok) {
        showError({ message: result.message });
        return;
      }
      const body = text.trim();
      if (result.messageId) {
        const entry: ChatMessage = {
          id: result.messageId,
          createdAt: new Date(),
          msg: body,
          senderId: "me",
          type: "text",
          attachment: [],
        };
        setChats((current) => {
          const next = current.map((chat) =>
            chat.id !== peerId
              ? chat
              : {
                  ...chat,
                  excerpt: body.length > 120 ? `${body.slice(0, 117)}…` : body,
                  lastMessageAt: new Date(),
                  messages: [...chat.messages, entry],
                },
          );
          return sortChats(next);
        });
      }
    });
  };

  return (
    <Box>
      <Alert severity="info" sx={{ m: 2, mb: 0 }}>
        {t("chat.liveNotice")}
      </Alert>
      <Breadcrumb
        title={t("chat.breadcrumb.title")}
        subtitle={t("chat.breadcrumb.subtitleLive")}
      />

      {!chats.length ? (
        <Alert severity="warning" sx={{ m: 2 }}>
          {t("chat.emptyContacts")}
        </Alert>
      ) : null}

      <Card elevation={9} sx={{ display: "flex", p: 0, overflow: "hidden" }}>
        <ChatSidebar
          isMobileSidebarOpen={isMobileSidebarOpen}
          onSidebarClose={() => setMobileSidebarOpen(false)}
          chats={filteredChats}
          activeChatId={activeChatId}
          search={search}
          onSearchChange={setSearch}
          onSelectChat={selectChat}
        />

        <Box flexGrow={1} minWidth={0}>
          <ChatContent
            chat={activeChat}
            showInsideSidebar={showInsideSidebar}
            onToggleInsideSidebar={() => setShowInsideSidebar((value) => !value)}
            onToggleChatSidebar={() => setMobileSidebarOpen(true)}
          />
          <Divider />
          <ChatMsgSent onSend={handleSend} disabled={!activeChat || pending} />
        </Box>
      </Card>
    </Box>
  );
}