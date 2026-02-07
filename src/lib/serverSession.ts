import { getServerSession } from "next-auth/next";

import { authOptions } from "@/lib/auth";

export async function getServerAuthSession() {
  return getServerSession(authOptions);
}

export async function requireServerAuthSession() {
  const session = await getServerAuthSession();
  if (!session?.user?.email) {
    throw new Error("Unauthorized");
  }
  return session;
}

