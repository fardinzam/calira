import { dashboardPage } from "./dashboard";
export const metadata = { title: "Home — Calira" };
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; notice?: string }>;
}) {
  const { view, notice } = await searchParams;
  return dashboardPage(
    view === "connections" || view === "favorites" || view === "templates"
      ? view
      : "home",
    notice,
  );
}
