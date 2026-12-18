import { requireOwner } from "@/auth";
import Workspace from "../home/workspace";
export default async function ActivityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Workspace view="runs" user={await requireOwner()}>
      {children}
    </Workspace>
  );
}
