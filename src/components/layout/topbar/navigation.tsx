"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Button from "@mui/material/Button";
import { useTranslations } from "next-intl";
import type { RoleCode } from "@/lib/auth-roles";

export function Navigation({ activeRole }: { activeRole: RoleCode }) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const toolbarApps = [
    { title: t("topbar.apps.calendar"), href: "/apps/calendar" },
    { title: t("topbar.apps.email"), href: "/apps/email" },
    { title: t("topbar.apps.chat"), href: "/apps/chats" },
  ] as const;

  return (
    <>
      {toolbarApps
        .filter((item) => {
          if (activeRole === "admin") return item.href === "/apps/email";
          if (activeRole === "manager") {
            return item.href === "/apps/email" || item.href === "/apps/chats";
          }
          return true;
        })
        .map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Button
              key={item.title}
              color="inherit"
              variant="text"
              component={Link}
              href={item.href}
              aria-current={active ? "page" : undefined}
              sx={
                active
                  ? {
                      bgcolor: "primary.main",
                      color: "#fff",
                      "&:hover": {
                        bgcolor: "primary.main",
                        color: "#fff",
                      },
                    }
                  : { color: "text.secondary" }
              }
            >
              {item.title}
            </Button>
          );
        })}
    </>
  );
}
