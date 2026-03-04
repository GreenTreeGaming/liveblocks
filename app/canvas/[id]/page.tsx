import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/getUser";
import CanvasClient from "./CanvasClient";

export default async function CanvasPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const user = await getUserFromToken();
    if (!user) redirect("/");

    const { id } = await params;

    const canvas = await prisma.canvas.findUnique({
        where: { id },
        include: {
            workspace: true,
        },
    });

    if (!canvas) redirect("/dashboard");

    // Verify ownership or shared access
    const dbUser = await prisma.user.findUnique({ where: { id: user.userId } });
    if (!dbUser) redirect("/");

    const hasSharedAccess = await prisma.sharedCanvas.findFirst({
        where: {
            canvasId: id,
            userEmail: dbUser.email.toLowerCase().trim()
        }
    });

    if (canvas.workspace.ownerId !== user.userId && !hasSharedAccess) {
        redirect("/dashboard");
    }

    return <CanvasClient canvasId={canvas.id} workspaceId={canvas.workspaceId} title={canvas.title} userName={dbUser.name || "User"} userEmail={dbUser.email} />;
}