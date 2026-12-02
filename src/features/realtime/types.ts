export type AcademyRealtimeMessage = {
  id: string;
  threadId: string;
  peerUserId: string;
  createdAt: string;
  excerpt: string;
  inbound: boolean;
  body?: string;
  isChat: boolean;
};