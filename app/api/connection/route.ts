import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getUserFromToken } from "@/lib/getUser";

export async function POST(req: Request) {
    const user = await getUserFromToken();
    if (!user)
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { canvasId, fromBlockId, toBlockId } = await req.json();

    if (!canvasId || !fromBlockId || !toBlockId) {
        return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    try {
        const connection = await prisma.connection.create({
            data: {
                canvasId,
                fromBlockId,
                toBlockId,
            },
        });

        return NextResponse.json(connection);
    } catch (err) {
        console.error("CREATE CONNECTION ERROR:", err);
        return NextResponse.json({ error: "Failed to create connection" }, { status: 500 });
    }
}

export async function GET(req: Request) {
    const user = await getUserFromToken();
    if (!user)
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const canvasId = searchParams.get("canvasId");

    if (!canvasId)
        return NextResponse.json({ error: "Missing canvasId" }, { status: 400 });

    try {
        const connections = await prisma.connection.findMany({
            where: { canvasId },
        });

        return NextResponse.json(connections);
    } catch (err) {
        console.error("GET CONNECTIONS ERROR:", err);
        return NextResponse.json({ error: "Failed to fetch connections" }, { status: 500 });
    }
}

export async function DELETE(req: Request) {
    const user = await getUserFromToken();
    if (!user)
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await req.json();

    if (!id) {
        return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    try {
        await prisma.connection.delete({
            where: { id },
        });

        return NextResponse.json({ success: true });
    } catch (err) {
        console.error("DELETE CONNECTION ERROR:", err);
        return NextResponse.json({ error: "Failed to delete connection" }, { status: 500 });
    }
}
