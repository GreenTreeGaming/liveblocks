import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getUserFromToken } from "@/lib/getUser";

export async function POST(req: Request) {
    const user = await getUserFromToken();

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name } = await req.json();

    const workspace = await prisma.workspace.create({
        data: {
            name,
            ownerId: user.userId,
        },
    });

    return NextResponse.json(workspace);
}

export async function GET() {
    const user = await getUserFromToken();

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const workspaces = await prisma.workspace.findMany({
        where: { ownerId: user.userId },
    });

    return NextResponse.json(workspaces);
}

export async function PATCH(req: Request) {
    const user = await getUserFromToken();

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, name } = await req.json();

    if (!id || !name?.trim()) {
        return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }

    // Ensure user owns the workspace
    const existing = await prisma.workspace.findUnique({
        where: { id },
    });

    if (!existing || existing.ownerId !== user.userId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updated = await prisma.workspace.update({
        where: { id },
        data: { name },
    });

    return NextResponse.json(updated);
}