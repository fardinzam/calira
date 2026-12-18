export const appNames = {
  gmail: "Gmail",
  calendar: "Google Calendar",
  sheets: "Google Sheets",
  filter: "Filter",
};
type Key = keyof typeof appNames;

// Only operation names can enter a new editor through a template URL.
export function templateSteps(value: unknown): Key[] | undefined {
  if (typeof value !== "string" || !value) return;
  const steps = value.split(",");
  if (new Set(steps).size !== steps.length) return;
  if (
    !steps.every(
      (key, index): key is Key =>
        Object.hasOwn(appNames, key) && (key !== "filter" || index === 0),
    )
  )
    return;
  return steps;
}

export function templatePath(apps: string[]) {
  const keys = Object.keys(appNames) as Key[];
  return apps
    .slice(1)
    .map((app) => keys.find((k) => appNames[k] === app))
    .join(",");
}
