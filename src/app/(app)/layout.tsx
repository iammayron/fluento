import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SessionUserProvider } from "@/components/providers/SessionUser";

/** Everything under (app) needs a signed-in user; their name, email and photo go to the client for the user menu. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = (await auth())?.user;
  if (!user) redirect("/login");
  return (
    <SessionUserProvider user={{ name: user.name ?? "", email: user.email ?? "", image: user.image ?? null }}>{children}</SessionUserProvider>
  );
}
