import { redirect } from "next/navigation";

export default function EventInviteRedirectPage() {
  redirect("/perfil?origem=convite");
}
