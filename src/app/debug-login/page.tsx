import { redirect } from "next/navigation";

export default function DebugLoginRedirect() {
    redirect("/login");
}
