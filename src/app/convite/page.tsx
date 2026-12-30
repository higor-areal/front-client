import { redirect } from "next/navigation";

export default function InviteRedirectPage() {
  redirect("/perfil?origem=convite");
}
