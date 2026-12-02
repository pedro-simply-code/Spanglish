# Product roadmap (Spanglish)

Living backlog aligned with the academy platform. Status: **done** (shipped in repo), **partial**, **planned**.

## Priorities (retention & operations)

| # | Initiative | Status | Notes / touchpoints |
| --- | --- | --- | --- |
| 1 | Notifications + class reminders | **partial → done** | Cron `src/server/notifications/scheduler.ts`, inbox feed in topbar, settings `notifyReminders` / push. Post-class recap + assignment due added in scheduler. |
| 2 | Message threads per class | **partial → done** | `academy_messages.session_id`, filter `?session=` on `/apps/email`, compose passes `sessionId`. |
| 3 | Vocabulary review tied to classes | **partial** | `class_vocabulary` → `student_words`, recap notices point to class page; spaced review in `src/features/retention/`. |
| 4 | No-show / teacher contingency | **partial → done** | Attendance in `src/server/teaching/attendance.ts`; auto-cancel + credit refund `src/server/classes/contingency.ts` (env `CLASS_TEACHER_NO_SHOW_MINUTES`). Substitute queue: **planned**. |
| 5 | Student AI chat in nav | **done** | Demo Luna chat at `/chat`; hidden from nav unless `STUDENT_AI_CHAT_NAV=true` (`.env.example`). |

## Live class experience

| Item | Status |
| --- | --- |
| Recording, transcript, classroom agent | **partial** — LiveKit, egress, `class_transcript_segments`, summaries |
| Unified classroom UX (board, moderated chat, captions) | **planned** — see `docs/live-classes.md` |
| Post-class summary email/push (“3 words + homework”) | **done** — `sendPostClassRecaps` in scheduler |

## Communication

| Item | Status |
| --- | --- |
| Unified notification center | **partial** — inbox + bell; transactional email/push via `deliverNotice` |
| Class-tied threads | **done** — session filter on email |
| Real class / teacher DM chat vs demo | **done (nav gate)** — enable chat nav when product-ready |
| WhatsApp/SMS opt-in | **planned** — consent + operational-only copy |

## Operations (manager/admin)

| Item | Status |
| --- | --- |
| Health dashboard (no-shows, late grading, missing recordings) | **partial** — `manager-home.ts`, teacher attendance |
| Light CRM (active / at-risk / dormant) | **planned** |
| Audit + fine roles | **partial** — `admin/audit`, expand credit/refund events |
| Financial reports (MRR, unused credits, payouts) | **partial** — `billing-report.ts`, teacher earnings |

## Monetization & growth

| Item | Status |
| --- | --- |
| Packages + soft-expiry credits / subscription | **partial** — Stripe packages |
| Referrals | **planned** |
| B2B teams | **planned** |
| Landing + checkout trial / placement test | **partial** — marketing routes, checkout |

## Technical quality

| Item | Status |
| --- | --- |
| Full PWA + web push | **partial** — manifest, `web-push.ts`, settings |
| Mobile API (`/api/v1/*`) | **partial** — see `docs/api.md` |
| Observability (Sentry, LiveKit join metrics) | **planned** |
| Critical E2E flows | **partial** |
| i18n + a11y (WCAG forms/calendar, transactional email locales) | **ongoing** |

## Next engineering slices (suggested)

1. Substitute teacher queue when `roomsNotOpened` fires (manager workflow, not auto-refund only).
2. Paired-class matching preferences (`student_pairs` + level/timezone before book).
3. `/notifications` page grouping by kind (class, message, assignment, billing).
4. Sentry + server/client error boundary wiring.
5. E2E: book → join → cancel → refund (Playwright).

For architecture conventions see [architecture.md](./architecture.md).