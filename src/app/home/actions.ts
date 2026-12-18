"use server";
import { requireOwner } from "@/auth";
import { getDb } from "@/lib/db";
import { setConnection } from "@/lib/google/connections";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export async function changeConnection(data: FormData) {
  await requireOwner();
  const op = data.get("operation");
  let notice = "";
  try {
    if (op !== "connect" && op !== "disconnect")
      throw Error("Invalid operation");
    if (
      !(await setConnection(getDb(), String(data.get("app")), op === "connect"))
    )
      notice = "?notice=active";
  } catch {
    notice = "?notice=error";
  }
  revalidatePath("/connections");
  redirect("/connections" + notice);
}
