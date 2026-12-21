import { redirect } from "next/navigation";

export default function AdminEntryPage() {
  redirect("/connexion?next=/admin");
}
