import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it } from "vitest";
import { AuthProvider } from "../auth/AuthContext";
import { HomePage } from "./HomePage";

it("offers Find a Match, then a Room row to create one or join by code", () => {
  const router = createMemoryRouter([
    {
      path: "/",
      element: (
        <AuthProvider>
          <HomePage />
        </AuthProvider>
      ),
    },
  ]);
  const html = renderToStaticMarkup(<RouterProvider router={router} />);
  expect(html).toContain("Card Duel");
  expect(html.indexOf("Find a Match")).toBeLessThan(html.indexOf("Create Room"));
  expect(html.indexOf("Create Room")).toBeLessThan(html.indexOf("Room code"));
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Find a Match</);
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Join Room</);
  const length = html.match(/<input[^>]*aria-label="Turn Timer length in seconds"[^>]*>/)?.[0];
  expect(length).toContain('disabled=""');
  expect(length).toContain('maxLength="3"');
  expect(length).toContain('value="120"');
});
