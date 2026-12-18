import { requireOwner, signOut } from "@/auth";
import Sidebar from "./sidebar";

async function logout() {
  "use server";
  await requireOwner();
  await signOut({ redirectTo: "/login" });
}

export default function Workspace({
  view,
  user,
  children,
}: {
  view: string;
  user: Awaited<ReturnType<typeof requireOwner>>;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-white text-[#24251e] md:flex">
      <Sidebar view={view} user={user} logout={logout} />
      <div className="mx-auto w-full min-w-0 max-w-[1370px] px-4 py-7 sm:px-7 lg:px-10 lg:py-11">
        {children}
      </div>
    </div>
  );
}
