import { redirect } from "next/navigation";

export default function MarkerAppScoringRedirectPage() {
  redirect("/mobile-preview?screen=scoring");
}
