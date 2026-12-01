import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/** Everything under (app) needs a signed-in user. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!(await auth())?.user) redirect("/login");
  return children;
}
