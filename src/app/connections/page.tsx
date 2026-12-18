import { dashboardPage } from "../home/dashboard";
export const metadata = { title: "Connections — Calira" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  return dashboardPage("connections", (await searchParams).notice);
}
