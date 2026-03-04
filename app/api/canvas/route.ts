import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getUserFromToken } from "@/lib/getUser";

export async function POST(req: Request) {
    const user = await getUserFromToken();
    if (!user)
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { title, workspaceId } = await req.json();

    const canvas = await prisma.canvas.create({
        data: {
            title,
            workspaceId,
        },
    });

    return NextResponse.json(canvas);
}

export async function GET(req: Request) {
    const user = await getUserFromToken();
    if (!user)
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const workspaceId = searchParams.get("workspaceId");

    if (!workspaceId)
        return NextResponse.json({ error: "Missing workspaceId" }, { status: 400 });

    const canvases = await prisma.canvas.findMany({
        where: { workspaceId },
    });

    return NextResponse.json(canvases);
}

export async function PATCH(req: Request) {
    const user = await getUserFromToken();

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, title } = await req.json();

    if (!id || !title?.trim()) {
        return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }

    // Ensure canvas belongs to user via workspace
    const existing = await prisma.canvas.findUnique({
        where: { id },
        include: { workspace: true },
    });

    if (!existing || existing.workspace.ownerId !== user.userId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updated = await prisma.canvas.update({
        where: { id },
        data: { title: title.trim() },
    });

    return NextResponse.json(updated);
}