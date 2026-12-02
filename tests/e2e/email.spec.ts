import { expect, test } from "@playwright/test";
import { at, signIn } from "./helpers";

test("student can open academy email inbox", async ({ browser }) => {
  const student = await signIn(browser, at("student"));
  await student.goto("/apps/email");
  await expect(student.getByRole("button", { name: /compose|redactar/i })).toBeVisible();
});