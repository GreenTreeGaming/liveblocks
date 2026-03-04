import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getUserFromToken } from "@/lib/getUser";

export async function GET(req: Request) {
    const user = await getUserFromToken();
    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const dbUser = await prisma.user.findUnique({
            where: { id: user.userId }
        });

        if (!dbUser) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        const sharedAccess = await prisma.sharedCanvas.findMany({
            where: {
                userEmail: dbUser.email.toLowerCase().trim()
            },
            include: {
                canvas: {
                    include: {
                        workspace: {
                            include: {
                                owner: true
                            }
                        }
                    }
                }
            }
        });

        const canvases = sharedAccess.map((sa: any) => ({
            ...sa.canvas,
            ownerName: sa.canvas.workspace.owner.name,
            ownerEmail: sa.canvas.workspace.owner.email
        }));

        return NextResponse.json(canvases);
    } catch (err) {
        console.error("GET SHARED CANVASES ERROR:", err);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
