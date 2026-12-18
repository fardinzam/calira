import { dashboardPage } from "../home/dashboard";
export const metadata = { title: "Favorites — Calira" };
export default async function Page() {
  return dashboardPage("favorites");
}
