import { expect, test } from "@playwright/test";
import { chooseDeck, keepHand, signUpVia, uniqueName } from "./board";
import { E2E_DISCONNECT_GRACE_SECONDS } from "./write-worker-config";

const graceMs = E2E_DISCONNECT_GRACE_SECONDS * 1000;

test("opponent disconnect countdown leads to a real Disconnect Win after server grace", async ({
  browser,
}) => {
  test.setTimeout(45_000 + graceMs);
  const a = await browser.newContext();
  const b = await browser.newContext();
  try {
    const alice = await a.newPage();
    const bob = await b.newPage();
    for (const [page, faction] of [
      [alice, "swarm"],
      [bob, "court"],
    ] as const) {
      await signUpVia(page, uniqueName(faction));
    }
    await alice.reload();
    await chooseDeck(alice, "Swarm Starter");
    await alice.getByRole("button", { name: "Create Room" }).click();
    await expect(alice).toHaveURL(/\/r\/[2-9A-Z]{6}$/);
    await expect(alice.getByText("You chose Swarm Starter", { exact: false })).toBeVisible();
    await bob.goto(alice.url());
    await bob.getByRole("button", { name: /Court Starter/ }).click();
    await expect(alice.getByTestId("board")).toBeVisible();
    await keepHand(alice);
    await keepHand(bob);
    await b.close();
    await expect(
      alice.getByRole("status").filter({ hasText: "Your opponent disconnected." }),
    ).toContainText(/claim a Disconnect Win in \d+s/);
    await expect(alice.getByRole("button", { name: "Claim win" })).toBeVisible({
      timeout: graceMs + 5_000,
    });
    await alice.getByRole("button", { name: "Claim win" }).click();
    await expect(alice.getByTestId("result")).toHaveText("You won the Match");
    await expect(
      alice.getByText("You won because your opponent stayed disconnected."),
    ).toBeVisible();
    await alice.getByRole("button", { name: "Leave" }).click();
    await expect(alice.getByTestId("record-wins")).toHaveText("1");
    await expect(alice.getByTestId("record-losses")).toHaveText("0");
    await expect(alice.getByTestId("win-rate")).toHaveText("Win rate 100%");
  } finally {
    await a.close();
    await b.close();
  }
});

test("a dropped connection blocks play while automatic retry recovers the current view", async ({
  browser,
}) => {
  const a = await browser.newContext();
  const b = await browser.newContext();
  try {
    await a.addInitScript(() => {
      const Original = window.WebSocket;
      window.WebSocket = class extends Original {
        constructor(url: string | URL, protocols?: string | string[]) {
          super(url, protocols);
          (window as unknown as { testSocket: WebSocket }).testSocket = this;
        }
      };
    });
    const alice = await a.newPage();
    const bob = await b.newPage();
    for (const [page, faction] of [
      [alice, "swarm"],
      [bob, "court"],
    ] as const) {
      await signUpVia(page, uniqueName(faction));
    }
    await alice.reload();
    await chooseDeck(alice, "Swarm Starter");
    await alice.getByRole("button", { name: "Create Room" }).click();
    await expect(alice).toHaveURL(/\/r\/[2-9A-Z]{6}$/);
    await expect(alice.getByText("You chose Swarm Starter", { exact: false })).toBeVisible();
    await bob.goto(alice.url());
    await bob.getByRole("button", { name: /Court Starter/ }).click();
    await expect(alice.getByTestId("board")).toBeVisible();
    await a.setOffline(true);
    await alice.evaluate(() => (window as unknown as { testSocket: WebSocket }).testSocket.close());
    await expect(
      alice.getByRole("status", { name: "" }).filter({ hasText: "Reconnecting…" }),
    ).toBeVisible();
    await expect(alice.getByTestId("board").locator("xpath=ancestor::*[@inert]")).toHaveCount(1);
    await a.setOffline(false);
    await expect(alice.locator(".reconnecting-overlay")).toHaveCount(0, { timeout: 15_000 });
    await expect(alice.getByTestId("board")).toBeVisible();
    await expect(bob.getByText("Your opponent disconnected.", { exact: false })).toHaveCount(0);
  } finally {
    await a.close();
    await b.close();
  }
});
