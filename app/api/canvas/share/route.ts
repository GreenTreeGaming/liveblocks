import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getUserFromToken } from "@/lib/getUser";

export async function POST(req: Request) {
    const user = await getUserFromToken();
    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { canvasId, userEmail } = await req.json();

        if (!canvasId || !userEmail) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const canvas = await prisma.canvas.findUnique({
            where: { id: canvasId },
            include: { workspace: true }
        });

        if (!canvas || canvas.workspace.ownerId !== user.userId) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const access = await prisma.sharedCanvas.upsert({
            where: {
                canvasId_userEmail: {
                    canvasId,
                    userEmail: userEmail.toLowerCase().trim()
                }
            },
            update: {},
            create: {
                canvasId,
                userEmail: userEmail.toLowerCase().trim()
            }
        });

        return NextResponse.json(access);
    } catch (err) {
        console.error("SHARE ERROR:", err);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function GET(req: Request) {
    const user = await getUserFromToken();
    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const canvasId = searchParams.get("canvasId");

    if (!canvasId) {
        return NextResponse.json({ error: "Missing canvasId" }, { status: 400 });
    }

    try {
        const accessList = await prisma.sharedCanvas.findMany({
            where: { canvasId }
        });

        return NextResponse.json(accessList);
    } catch (err) {
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function DELETE(req: Request) {
    const user = await getUserFromToken();
    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { id } = await req.json();

        const access = await prisma.sharedCanvas.findUnique({
            where: { id },
            include: { canvas: { include: { workspace: true } } }
        });

        if (!access || access.canvas.workspace.ownerId !== user.userId) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        await prisma.sharedCanvas.delete({
            where: { id }
        });

        return NextResponse.json({ success: true });
    } catch (err) {
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
