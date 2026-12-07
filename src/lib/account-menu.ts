import type { Role } from "@/hooks/use-auth";

/** Presentation only; database policies continue to enforce permissions. */
export function accountMenu(roles: readonly Role[]) {
  if (roles.includes("admin")) return "staff";
  if (roles.includes("buyer")) return "buyer";
  if (roles.includes("farmer")) return "farmer";
  return "staff";
}