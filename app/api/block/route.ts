import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getUserFromToken } from "@/lib/getUser";

export async function POST(req: Request) {
    const user = await getUserFromToken();
    if (!user)
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { canvasId, type, x, y, width, height, data, content } = await req.json();

    const block = await prisma.block.create({
        data: {
            canvasId,
            type,
            x,
            y,
            width,
            height,
            content: content || "",
            data: data || {},
        },
    });

    return NextResponse.json(block);
}

export async function GET(req: Request) {
    const user = await getUserFromToken();
    if (!user)
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const canvasId = searchParams.get("canvasId");

    if (!canvasId)
        return NextResponse.json({ error: "Missing canvasId" }, { status: 400 });

    const blocks = await prisma.block.findMany({
        where: { canvasId },
    });

    return NextResponse.json(blocks);
}

export async function PATCH(req: Request) {
    const user = await getUserFromToken();
    if (!user)
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const { id, ...data } = await req.json();
        console.log("PATCH BLOCK ID:", id, "DATA:", JSON.stringify(data));

        const updated = await prisma.block.update({
            where: { id },
            data,
        });

        console.log("PATCH SUCCESS:", updated.id);
        return NextResponse.json(updated);
    } catch (err) {
        console.error("PATCH ERROR:", err);
        return NextResponse.json({ error: "Failed to update block" }, { status: 500 });
    }
}

export async function DELETE(req: Request) {
    const user = await getUserFromToken();
    if (!user)
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await req.json();

    await prisma.block.delete({
        where: { id },
    });

    return NextResponse.json({ success: true });
}