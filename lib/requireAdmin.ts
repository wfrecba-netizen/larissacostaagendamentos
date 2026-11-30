import { NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, isValidAdminToken } from "@/lib/auth";

/** Devolve true se a requisição tem um cookie de admin válido. */
export async function isAdminRequest(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  return isValidAdminToken(token);
}
