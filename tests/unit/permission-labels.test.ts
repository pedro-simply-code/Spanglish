import { describe, expect, it } from "vitest";
import { permissions } from "@/lib/auth-roles";
import en from "@/i18n/messages/shell.en.json";
import es from "@/i18n/messages/shell.es.json";

/** Settings → Roles & access shows a label for every permission (same key rule as the page). */
const key = (permission: string) => permission.replace(/[:_-]([a-z])/g, (_, letter: string) => letter.toUpperCase());

describe("permission labels", () => {
  for (const [locale, messages] of [["en", en], ["es", es]] as const) {
    it(`has a ${locale} label for every permission`, () => {
      const labels = (messages as { shell?: { permissions: Record<string, string> }; permissions?: Record<string, string> });
      const table = labels.shell?.permissions ?? labels.permissions ?? {};
      expect(permissions.filter((permission) => !table[key(permission)])).toEqual([]);
    });
  }
});
