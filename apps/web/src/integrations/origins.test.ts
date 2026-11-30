import { describe, expect, it } from "vitest";
import { allowedOrigins } from "../../../../supabase/functions/_shared/origins.ts";

describe("allowedOrigins (CORS for the server functions)", () => {
  it("allows an app hosted under a path by its origin (GitHub Pages)", () => {
    expect(allowedOrigins("https://remtron970.github.io/life-tracker")).toEqual(["https://remtron970.github.io"]);
  });
  it("handles several addresses, trailing slashes, ports and blanks", () => {
    expect(allowedOrigins(" https://lt.vercel.app/ , http://localhost:5173, ,https://lt.vercel.app")).toEqual(["https://lt.vercel.app", "http://localhost:5173"]);
  });
  it("keeps a value that isn't a full URL as written (minus trailing slash)", () => {
    expect(allowedOrigins("example.com/")).toEqual(["example.com"]);
  });
});
