import { redirect } from "next/navigation";

// Checking a proof arrives together with making one, so both live on one page for now.
export default function VerifyPage() {
  redirect("/proof");
}
