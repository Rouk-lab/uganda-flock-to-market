import { describe, expect, it } from "vitest";
import { accountMenu } from "@/lib/account-menu";

describe("account menus", () => {
  it("keeps farmers on the farmer menu even with field or vet roles", () => {
    expect(accountMenu(["farmer"])).toBe("farmer");
    expect(accountMenu(["farmer", "vet", "field_officer"])).toBe("farmer");
  });
  it("preserves the existing buyer menu and admin exception", () => {
    expect(accountMenu(["buyer", "farmer"])).toBe("buyer");
    expect(accountMenu(["admin", "farmer"])).toBe("staff");
    expect(accountMenu(["vet", "field_officer"])).toBe("staff");
  });
});