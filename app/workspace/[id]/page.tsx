import { redirect } from "next/navigation";
import { getUserFromToken } from "@/lib/getUser";
import { prisma } from "@/lib/prisma";
import WorkspaceClient from "./WorkspaceClient";

export default async function WorkspacePage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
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

    const { id } = await params; // ← THIS IS THE FIX

    if (!id) {
        redirect("/dashboard");
    }

    const workspace = await prisma.workspace.findUnique({
        where: { id },
    });

    if (!workspace || workspace.ownerId !== user.userId) {
        redirect("/dashboard");
    }

    return <WorkspaceClient workspaceId={workspace.id} workspaceName={workspace.name} userName={dbUser.name || "User"} userEmail={dbUser.email} />;
}