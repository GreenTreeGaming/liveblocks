import { redirect } from "next/navigation";
import { getUserFromToken } from "@/lib/getUser";
import { prisma } from "@/lib/prisma";
import DashboardClient from "./DashboardClient";

export default async function Dashboard() {
    const user = await getUserFromToken();

    if (!user) {
        redirect("/");
    }

    const dbUser = await prisma.user.findUnique({
        where: { id: user.userId },
    });

    if (!dbUser) {
        redirect("/");
    }

    return (
        <DashboardClient
            userName={dbUser.name || "User"}
            userEmail={dbUser.email}
        />
    );
}