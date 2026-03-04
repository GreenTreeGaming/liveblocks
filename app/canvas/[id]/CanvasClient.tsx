"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";

interface Block {
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    type: string;
    zIndex?: number;
    content?: string;
    data: any;
}

interface Connection {
    id: string;
    fromBlockId: string;
    toBlockId: string;
    canvasId: string;
}

const GRID_SIZE = 20;

function snap(value: number) {
    return Math.round(value / GRID_SIZE) * GRID_SIZE;
}

function blockCenter(block: Block) {
    return { x: block.x + block.width / 2, y: block.y + block.height / 2 };
}

function getUserColor(email: string = "") {
    const colors = [
        "linear-gradient(to top right, #3b82f6, #2563eb)", // Blue
        "linear-gradient(to top right, #8b5cf6, #7c3aed)", // Purple
        "linear-gradient(to top right, #ec4899, #db2777)", // Pink
        "linear-gradient(to top right, #f59e0b, #d97706)", // Amber
        "linear-gradient(to top right, #10b981, #059669)", // Emerald
        "linear-gradient(to top right, #ef4444, #dc2626)", // Red
    ];

    const safeEmail = typeof email === 'string' ? email : "anonymous";
    let hash = 0;
    for (let i = 0; i < safeEmail.length; i++) {
        hash = safeEmail.charCodeAt(i) + ((hash << 5) - hash);
    }

    return colors[Math.abs(hash) % colors.length];
}

// Returns the closest point on a block's border toward a target point
function blockEdgePoint(block: Block, toward: { x: number; y: number }) {
    const cx = block.x + block.width / 2;
    const cy = block.y + block.height / 2;
    const dx = toward.x - cx;
    const dy = toward.y - cy;
    if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return { x: cx, y: cy };
    const scaleX = dx !== 0 ? (block.width / 2) / Math.abs(dx) : Infinity;
    const scaleY = dy !== 0 ? (block.height / 2) / Math.abs(dy) : Infinity;
    const s = Math.min(scaleX, scaleY);
    return { x: cx + dx * s, y: cy + dy * s };
}

// Cubic bezier path between two points with nice organic curve
function cubicBezierPath(x1: number, y1: number, x2: number, y2: number) {
    const dx = x2 - x1;
    const dist = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
    const curve = Math.min(dist * 0.45, 140);
    const sign = dx >= 0 ? 1 : -1;
    const cx1 = x1 + sign * curve;
    const cy1 = y1;
    const cx2 = x2 - sign * curve;
    const cy2 = y2;
    return `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
}

function ArrowHead({ x, y, from, isSelected }: { x: number; y: number; from: { x: number; y: number }; isSelected: boolean }) {
    const angle = Math.atan2(y - from.y, x - from.x) * (180 / Math.PI);
    return (
        <g transform={`translate(${x},${y}) rotate(${angle})`} style={{ pointerEvents: "none" }}>
            <polygon points="-10,-5 0,0 -10,5" fill={isSelected ? "#60a5fa" : "#6b7280"} style={{ transition: "fill 0.15s" }} />
        </g>
    );
}

export default function CanvasClient({
    canvasId,
    workspaceId,
    title,
    userName,
    userEmail
}: {
    canvasId: string,
    workspaceId: string,
    title?: string,
    userName: string,
    userEmail: string
}) {
    const router = useRouter();
    const containerRef = useRef<HTMLDivElement>(null);
    const [isExiting, setIsExiting] = useState(false);

    const ydocRef = useRef<Y.Doc | null>(null);
    const providerRef = useRef<WebsocketProvider | null>(null);
    const yBlocksRef = useRef<Y.Map<any> | null>(null);
    const lastCursorUpdateRef = useRef(0);

    const [blocks, setBlocks] = useState<Block[]>([]);
    const [connections, setConnections] = useState<Connection[]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);

    // Drag/Move state
    const [draggingIds, setDraggingIds] = useState<string[]>([]);
    const [dragStartPos, setDragStartPos] = useState({ x: 0, y: 0 });
    const [initialBlockPositions, setInitialBlockPositions] = useState<{ [id: string]: { x: number; y: number } }>({});
    const [hasMoved, setHasMoved] = useState(false);

    const [resizing, setResizing] = useState<{
        id: string;
        corner: "tl" | "tr" | "bl" | "br";
        startMouse: { x: number; y: number };
        startBlock: { x: number; y: number; width: number; height: number };
    } | null>(null);

    // Editing state
    const [editingId, setEditingId] = useState<string | null>(null);
    const pendingContentRef = useRef<{ [id: string]: string }>({});

    const [remoteCursors, setRemoteCursors] = useState<any[]>([]);
    const [remoteSelections, setRemoteSelections] = useState<any[]>([]);

    // Connect mode: press C or click button, then click source → target
    const [connectMode, setConnectMode] = useState(false);
    const [connectFromId, setConnectFromId] = useState<string | null>(null);

    // Drawing connection by dragging from a port dot
    const [drawingConnection, setDrawingConnection] = useState<{
        fromBlockId: string;
        mouseX: number;
        mouseY: number;
    } | null>(null);

    // Selection box
    const [selectionBox, setSelectionBox] = useState<{ startX: number; startY: number; currentX: number; currentY: number } | null>(null);

    const [scale, setScale] = useState(1);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const [handMode, setHandMode] = useState(false);

    // Sharing state
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [shareEmail, setShareEmail] = useState("");
    const [accessList, setAccessList] = useState<any[]>([]);
    const [isSharing, setIsSharing] = useState(false);

    // Live Presence State
    const [activeUsers, setActiveUsers] = useState<any[]>([]);

    /* ================= TRANSLATION ================= */

    const screenToCanvas = (clientX: number, clientY: number) => {
        const rect = containerRef.current!.getBoundingClientRect();
        return {
            x: (clientX - rect.left - pan.x) / scale,
            y: (clientY - rect.top - pan.y) / scale,
        };
    };

    const bringToFront = (ids: string[]) => {
        setBlocks((prev) => {
            const maxZ = Math.max(0, ...prev.map((b) => b.zIndex || 0));
            let off = 1;
            return prev.map((b) => ids.includes(b.id) ? { ...b, zIndex: maxZ + off++ } : b);
        });
    };



    useEffect(() => {
        const ydoc = new Y.Doc();

        const WS_URL = process.env.NEXT_PUBLIC_WS_URL!

        const provider = new WebsocketProvider(
            WS_URL,
            canvasId,
            ydoc
        );

        // Presence / Awareness Setup
        const awareness = provider.awareness;
        awareness.setLocalState({
            user: {
                name: userName,
                email: userEmail,
                color: getUserColor(userEmail),
                initials: userName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
            }
        });

        const updateAwareness = () => {
            const states = Array.from(awareness.getStates().values());

            const selections = states
                .filter((s: any) => s.selection)
                .map((s: any) => ({
                    ids: s.selection,
                    user: s.user
                }));

            const users = states
                .filter((s: any) => s.user)
                .map((s: any) => s.user);

            const cursors = states
                .filter((s: any) => s.cursor)
                .map((s: any) => ({
                    ...s.cursor,
                    user: s.user
                }));

            setActiveUsers(users);
            setRemoteCursors(cursors);
            setRemoteSelections(selections);
        };

        awareness.on("change", updateAwareness);
        updateAwareness();

        const yBlocks = ydoc.getMap("blocks");

        ydocRef.current = ydoc;
        providerRef.current = provider;
        yBlocksRef.current = yBlocks;

        return () => {
            provider.destroy();
            ydoc.destroy();
        };
    }, [canvasId]);


    useEffect(() => {
        const yBlocks = yBlocksRef.current;
        if (!yBlocks) return;

        const updateBlocks = () => {
            const arr: Block[] = [];

            yBlocks.forEach((value: Block) => {
                arr.push(value);
            });

            setBlocks(arr);
        };

        yBlocks.observe(updateBlocks);

        // initial load
        updateBlocks();

        return () => {
            yBlocks.unobserve(updateBlocks);
        };
    }, []);




    const fetchAccessList = useCallback(async () => {
        try {
            const res = await fetch(`/api/canvas/share?canvasId=${canvasId}`);
            if (res.ok) setAccessList(await res.json());
        } catch (err) { console.error(err); }
    }, [canvasId]);

    async function shareCanvas() {
        if (!shareEmail.trim() || isSharing) return;
        setIsSharing(true);
        try {
            const res = await fetch("/api/canvas/share", {
                method: "POST",
                body: JSON.stringify({ canvasId, userEmail: shareEmail.trim() }),
            });
            if (res.ok) {
                setShareEmail("");
                fetchAccessList();
            }
        } catch (err) { console.error(err); }
        finally { setIsSharing(false); }
    }

    async function removeAccess(accessId: string) {
        try {
            const res = await fetch("/api/canvas/share", {
                method: "DELETE",
                body: JSON.stringify({ id: accessId }),
            });
            if (res.ok) fetchAccessList();
        } catch (err) { console.error(err); }
    }

    /* ================= API ================= */

    const fetchBlocks = useCallback(async (): Promise<Block[] | undefined> => {
        try {
            const res = await fetch(`/api/block?canvasId=${canvasId}`);
            if (!res.ok) return;

            const data = await res.json();
            setBlocks(data);
            return data;

        } catch (err) {
            console.error(err);
        }
    }, [canvasId]);

    const fetchConnections = useCallback(async () => {
        try {
            const res = await fetch(`/api/connection?canvasId=${canvasId}`);
            if (!res.ok) return;
            setConnections(await res.json());
        } catch (err) { console.error(err); }
    }, [canvasId]);

    async function addBlock() {
        const x = snap(100 + Math.random() * 50);
        const y = snap(100 + Math.random() * 50);
        const res = await fetch("/api/block", {
            method: "POST",
            body: JSON.stringify({ canvasId, type: "text", x, y, width: 250, height: 150, content: "Double click to edit...", data: {} }),
        });
        if (res.ok) {
            const newBlock = await res.json();
            // setBlocks(prev => [...prev, newBlock]);
            yBlocksRef.current?.set(newBlock.id, newBlock);
            setSelectedIds([newBlock.id]);
        }
    }

    async function updateBlock(id: string, data: Partial<Block>) {
        await fetch("/api/block", { method: "PATCH", body: JSON.stringify({ id, ...data }) });
    }

    async function deleteSelected() {
        const toDelete = [...selectedIds];

        setSelectedIds([]);

        // realtime delete
        for (const id of toDelete) {
            yBlocksRef.current?.delete(id);
        }

        // remove connections locally
        setConnections(prev =>
            prev.filter(c =>
                !toDelete.includes(c.fromBlockId) &&
                !toDelete.includes(c.toBlockId)
            )
        );

        // persist delete to DB
        for (const id of toDelete) {
            try {
                await fetch("/api/block", {
                    method: "DELETE",
                    body: JSON.stringify({ id }),
                });
            } catch (err) {
                console.error("Failed to delete block", err);
            }
        }
    }

    async function deleteConnection(id: string) {
        setConnections(prev => prev.filter(c => c.id !== id));
        setSelectedConnectionId(null);
        await fetch("/api/connection", { method: "DELETE", body: JSON.stringify({ id }) });
    }

    async function createConnection(fromBlockId: string, toBlockId: string) {
        if (fromBlockId === toBlockId) return;
        if (connections.some(c => c.fromBlockId === fromBlockId && c.toBlockId === toBlockId)) return;
        const res = await fetch("/api/connection", {
            method: "POST",
            body: JSON.stringify({ canvasId, fromBlockId, toBlockId }),
        });
        if (res.ok) {
            const conn = await res.json();
            setConnections(prev => [...prev, conn]);
        }
    }

    async function exitCanvas() {
        setIsExiting(true);
        try {
            // Save current editing block if any
            if (editingId) {
                const finalContent = pendingContentRef.current[editingId] ?? blocks.find(b => b.id === editingId)?.content ?? "";
                await updateBlock(editingId, { content: finalContent });
            }
            // Navigate back
            router.push(`/workspace/${workspaceId}`);
        } catch (err) {
            console.error("Save failed during exit", err);
            setIsExiting(false);
        }
    }

    /* ================= DRAG LOGIC ================= */

    function handleBlockMouseDown(e: React.MouseEvent, block: Block) {
        if (editingId === block.id) return;
        e.stopPropagation();
        if (e.button !== 0) return;

        // In connect mode: first click = source, second = target
        if (connectMode) {
            if (!connectFromId) {
                const center = blockCenter(block);
                setConnectFromId(block.id);
                setDrawingConnection({
                    fromBlockId: block.id,
                    mouseX: center.x,
                    mouseY: center.y
                });
            } else {
                createConnection(connectFromId, block.id);
                setConnectFromId(null);
                setConnectMode(false);
                setDrawingConnection(null);
            }
            return;
        }

        if (editingId && editingId !== block.id) {
            const ta = document.activeElement as HTMLTextAreaElement;
            if (ta?.tagName === "TEXTAREA") ta.blur();
        }

        setSelectedConnectionId(null);

        const pos = screenToCanvas(e.clientX, e.clientY);
        let nextSelected = [...selectedIds];
        if (e.shiftKey) {
            nextSelected = nextSelected.includes(block.id)
                ? nextSelected.filter(id => id !== block.id)
                : [...nextSelected, block.id];
        } else if (!nextSelected.includes(block.id)) {
            nextSelected = [block.id];
        }

        providerRef.current?.awareness.setLocalStateField("selection", nextSelected);

        setSelectedIds(nextSelected);
        bringToFront(nextSelected);
        setDraggingIds(nextSelected);
        setDragStartPos(pos);
        setHasMoved(false);

        const initialPos: { [id: string]: { x: number; y: number } } = {};
        blocks.forEach(b => { if (nextSelected.includes(b.id)) initialPos[b.id] = { x: b.x, y: b.y }; });
        setInitialBlockPositions(initialPos);
    }

    function handlePortMouseDown(e: React.MouseEvent, block: Block) {
        e.stopPropagation();
        e.preventDefault();
        const pos = screenToCanvas(e.clientX, e.clientY);
        setDrawingConnection({ fromBlockId: block.id, mouseX: pos.x, mouseY: pos.y });
    }

    function updateBlockRealtime(id: string, data: Partial<Block>) {
        const yBlocks = yBlocksRef.current;
        if (!yBlocks) return;

        const block = yBlocks.get(id);
        if (!block) return;

        yBlocks.set(id, {
            ...block,
            ...data
        });
    }

    function handleCanvasMouseDown(e: React.MouseEvent) {
        if (editingId) {
            const ta = document.activeElement as HTMLTextAreaElement;
            if (ta?.tagName === "TEXTAREA") ta.blur();
        }

        if (connectMode) {
            setConnectMode(false);
            setConnectFromId(null);
            return;
        }

        setSelectedConnectionId(null);
        if (!e.shiftKey) {
            setSelectedIds([]);
            providerRef.current?.awareness.setLocalStateField("selection", []);
        }

        if (e.button === 1 || (e.button === 0 && (e.altKey || handMode))) {
            setIsPanning(true);
            return;
        }

        if (e.button === 0 && !handMode) {
            const pos = screenToCanvas(e.clientX, e.clientY);
            setSelectionBox({ startX: pos.x, startY: pos.y, currentX: pos.x, currentY: pos.y });
        }
    }

    function handleMouseMove(e: React.MouseEvent) {
        const pos = screenToCanvas(e.clientX, e.clientY);

        if (isPanning) {
            setPan(prev => ({ x: prev.x + e.movementX, y: prev.y + e.movementY }));
            return;
        }

        if (drawingConnection) {
            setDrawingConnection(prev => prev ? { ...prev, mouseX: pos.x, mouseY: pos.y } : null);
            return;
        }

        const provider = providerRef.current;
        if (provider) {
            const now = Date.now();

            // limit updates to ~60fps
            if (now - lastCursorUpdateRef.current > 16) {
                lastCursorUpdateRef.current = now;

                provider.awareness.setLocalStateField("cursor", {
                    x: pos.x,
                    y: pos.y
                });
            }
        }

        if (resizing) {
            const pos = screenToCanvas(e.clientX, e.clientY);
            const dx = pos.x - resizing.startMouse.x;
            const dy = pos.y - resizing.startMouse.y;

            setBlocks(prev =>
                prev.map(b => {
                    if (b.id !== resizing.id) return b;

                    let { x, y, width, height } = resizing.startBlock;

                    const MIN_WIDTH = 250;
                    const MIN_HEIGHT = 150;

                    if (resizing.corner.includes("r")) {
                        width = Math.max(MIN_WIDTH, snap(resizing.startBlock.width + dx));
                    }
                    if (resizing.corner.includes("l")) {
                        const newWidth = Math.max(MIN_WIDTH, snap(resizing.startBlock.width - dx));
                        x = snap(resizing.startBlock.x + (resizing.startBlock.width - newWidth));
                        width = newWidth;
                    }
                    if (resizing.corner.includes("b")) {
                        height = Math.max(MIN_HEIGHT, snap(resizing.startBlock.height + dy));
                    }
                    if (resizing.corner.includes("t")) {
                        const newHeight = Math.max(MIN_HEIGHT, snap(resizing.startBlock.height - dy));
                        y = snap(resizing.startBlock.y + (resizing.startBlock.height - newHeight));
                        height = newHeight;
                    }

                    return { ...b, x, y, width, height };
                })
            );

            return;
        }

        if (draggingIds.length > 0) {
            const dx = pos.x - dragStartPos.x;
            const dy = pos.y - dragStartPos.y;
            if (!hasMoved && (Math.abs(dx) > 5 / scale || Math.abs(dy) > 5 / scale)) setHasMoved(true);
            if (hasMoved) {
                setBlocks(prev => prev.map(b => {
                    if (draggingIds.includes(b.id) && initialBlockPositions[b.id]) {
                        return { ...b, x: snap(initialBlockPositions[b.id]!.x + dx), y: snap(initialBlockPositions[b.id]!.y + dy) };
                    }
                    return b;
                }));
            }
        }

        if (selectionBox) {
            setSelectionBox(prev => prev ? { ...prev, currentX: pos.x, currentY: pos.y } : null);
        }
    }

    async function handleMouseUp(e: React.MouseEvent) {
        // Finish drawing connection
        if (drawingConnection) {
            const pos = screenToCanvas(e.clientX, e.clientY);
            const target = blocks.find(b =>
                b.id !== drawingConnection.fromBlockId &&
                pos.x >= b.x && pos.x <= b.x + b.width &&
                pos.y >= b.y && pos.y <= b.y + b.height
            );
            if (target) await createConnection(drawingConnection.fromBlockId, target.id);
            setDrawingConnection(null);
            return;
        }

        if (hasMoved && draggingIds.length > 0) {
            for (const id of draggingIds) {
                const b = blocks.find(x => x.id === id);

                if (b) {
                    updateBlockRealtime(id, { x: b.x, y: b.y });
                    await updateBlock(id, { x: b.x, y: b.y });
                }
            }
        }

        if (resizing) {
            const block = blocks.find(b => b.id === resizing.id);
            if (block) {
                await updateBlock(block.id, {
                    x: block.x,
                    y: block.y,
                    width: block.width,
                    height: block.height,
                });

                updateBlockRealtime(block.id, {
                    x: block.x,
                    y: block.y,
                    width: block.width,
                    height: block.height,
                });
            }
            setResizing(null);
            return;
        }

        if (selectionBox) {
            const x1 = Math.min(selectionBox.startX, selectionBox.currentX);
            const y1 = Math.min(selectionBox.startY, selectionBox.currentY);
            const x2 = Math.max(selectionBox.startX, selectionBox.currentX);
            const y2 = Math.max(selectionBox.startY, selectionBox.currentY);
            const selected = blocks
                .filter(b =>
                    x1 < b.x + b.width &&
                    x2 > b.x &&
                    y1 < b.y + b.height &&
                    y2 > b.y + b.height
                )
                .map(b => b.id);

            const unique = [...new Set(selected)];

            setSelectedIds(unique);
            providerRef.current?.awareness.setLocalStateField("selection", unique);
        }

        setDraggingIds([]);
        setSelectionBox(null);
        setIsPanning(false);
        setHasMoved(false);
    }

    /* ================= ZOOM ================= */
    const zoomIn = useCallback(() => setScale(s => Math.min(s + 0.1, 4)), []);
    const zoomOut = useCallback(() => setScale(s => Math.max(s - 0.1, 0.2)), []);

    function handleWheel(e: React.WheelEvent) {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const newScale = Math.min(Math.max(scale + (-e.deltaY * 0.01), 0.2), 4);
            setScale(newScale);
        } else {
            setPan(prev => ({ x: prev.x - e.deltaX, y: prev.y - e.deltaY }));
        }
    }

    /* ================= KEYBOARD ================= */

    useEffect(() => {
        function handleKey(e: KeyboardEvent) {
            if (editingId) return;
            const tag = document.activeElement?.tagName;
            if (tag === "INPUT" || tag === "TEXTAREA") return;

            if (e.key === "c" || e.key === "C") {
                setConnectMode(prev => !prev);
                setHandMode(false);
                setConnectFromId(null);
            }
            if (e.key === "h" || e.key === "H") {
                setHandMode(prev => !prev);
                setConnectMode(false);
                setConnectFromId(null);
            }
            if (e.key === "Escape") {
                setConnectMode(false);
                setHandMode(false);
                setConnectFromId(null);
                setDrawingConnection(null);
            }
            if (e.key === "Delete" || e.key === "Backspace") {
                if (selectedConnectionId) deleteConnection(selectedConnectionId);
                else if (selectedIds.length > 0) deleteSelected();
            }
        }
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [selectedIds, blocks, editingId, selectedConnectionId, connectMode, connections]);

    useEffect(() => {
        fetchBlocks().then((initialBlocks) => {
            const yBlocks = yBlocksRef.current;
            if (!yBlocks) return;

            initialBlocks?.forEach((b: Block) => {
                if (!yBlocks.has(b.id)) {
                    yBlocks.set(b.id, b);
                }
            });
        });

        fetchConnections();
    }, [fetchBlocks, fetchConnections]);

    /* ================= SVG CONNECTIONS ================= */

    function renderConnections() {
        const blockMap = new Map(blocks.map(b => [b.id, b]));
        return connections.map((conn) => {
            const from = blockMap.get(conn.fromBlockId);
            const to = blockMap.get(conn.toBlockId);
            if (!from || !to) return null;

            const toCenter = blockCenter(to);
            const fromCenter = blockCenter(from);
            const start = blockEdgePoint(from, toCenter);
            const end = blockEdgePoint(to, fromCenter);
            const path = cubicBezierPath(start.x, start.y, end.x, end.y);
            const isSelected = selectedConnectionId === conn.id;
            const mx = (start.x + end.x) / 2;
            const my = (start.y + end.y) / 2;

            return (
                <g key={conn.id}>
                    {/* Wide invisible hit area */}
                    <path
                        d={path}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={20}
                        style={{ cursor: "pointer", pointerEvents: "all" }}
                        onMouseDown={(e) => {
                            e.stopPropagation();
                            setSelectedConnectionId(conn.id);
                            setSelectedIds([]);
                            setConnectMode(false);
                            setConnectFromId(null);
                        }}
                    />
                    {/* Visible line */}
                    <path
                        d={path}
                        fill="none"
                        stroke={isSelected ? "#60a5fa" : "#374151"}
                        strokeWidth={isSelected ? 2.5 : 1.5}
                        style={{ pointerEvents: "none", transition: "stroke 0.15s" }}
                    />
                    {/* Arrow at end */}
                    <ArrowHead x={end.x} y={end.y} from={start} isSelected={isSelected} />

                    {/* Delete button when selected */}
                    {isSelected && (
                        <g
                            transform={`translate(${mx},${my})`}
                            style={{ cursor: "pointer", pointerEvents: "all" }}
                            onMouseDown={(e) => {
                                e.stopPropagation();
                                deleteConnection(conn.id);
                            }}
                        >
                            <circle r={11} fill="#111827" stroke="#ef4444" strokeWidth={1.5} />
                            <line x1={-4} y1={-4} x2={4} y2={4} stroke="#ef4444" strokeWidth={1.5} strokeLinecap="round" />
                            <line x1={4} y1={-4} x2={-4} y2={4} stroke="#ef4444" strokeWidth={1.5} strokeLinecap="round" />
                        </g>
                    )}
                </g>
            );
        });
    }

    function renderDrawingConnection() {
        if (!drawingConnection) return null;
        const from = blocks.find(b => b.id === drawingConnection.fromBlockId);
        if (!from) return null;
        const toward = { x: drawingConnection.mouseX, y: drawingConnection.mouseY };
        const start = blockEdgePoint(from, toward);
        const path = cubicBezierPath(start.x, start.y, toward.x, toward.y);
        return (
            <path d={path} fill="none" stroke="#60a5fa" strokeWidth={2} strokeDasharray="6 3" style={{ pointerEvents: "none" }} />
        );
    }

    const MAX_VISIBLE_USERS = 3;
    const visibleUsers = activeUsers.slice(0, MAX_VISIBLE_USERS);
    const extraCount = activeUsers.length - MAX_VISIBLE_USERS;

    /* ================= RENDER ================= */

    return (
        <div
            ref={containerRef}
            className={`h-screen w-full relative overflow-hidden bg-neutral-950 text-white selection:bg-blue-500/30 select-none ${isPanning ? "cursor-grabbing" : handMode ? "cursor-grab" : "cursor-crosshair"}`}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onWheel={handleWheel}
            onContextMenu={(e) => e.preventDefault()}
        >
            {/* INFINITE BACKGROUND GRADIENTS */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-blue-600/5 blur-[120px] rounded-full -translate-y-1/2 translate-x-1/2" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-purple-600/5 blur-[120px] rounded-full translate-y-1/3 -translate-x-1/4" />
            </div>

            {/* DOT GRID */}
            <div
                className="absolute inset-0 pointer-events-none opacity-20"
                style={{
                    backgroundImage: `radial-gradient(circle, #fff 1px, transparent 1px)`,
                    backgroundSize: `${GRID_SIZE * scale}px ${GRID_SIZE * scale}px`,
                    backgroundPosition: `${pan.x}px ${pan.y}px`,
                }}
            />

            {/* TOP NAVIGATION OVERLAY */}
            <div className="absolute top-8 inset-x-8 z-[100] flex justify-between items-start pointer-events-none">
                <div className="flex items-center gap-6 pointer-events-auto" onMouseDown={(e) => e.stopPropagation()}>
                    <button
                        onClick={(e) => { e.stopPropagation(); exitCanvas(); }}
                        disabled={isExiting}
                        className="group flex items-center justify-center w-12 h-12 rounded-2xl bg-neutral-900/80 backdrop-blur-xl border border-white/10 hover:border-white/20 transition-all active:scale-95 shadow-2xl"
                    >
                        {isExiting ? (
                            <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                        ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-neutral-400 group-hover:text-white transition-colors"><path d="m15 18-6-6 6-6" /></svg>
                        )}
                    </button>

                    <div className="flex flex-col">
                        <div className="flex items-center gap-2 mb-1">
                            <div className="w-5 h-5 rounded bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center font-bold text-[10px] uppercase text-white">L</div>
                            <span className="text-[10px] font-bold tracking-[0.2em] text-neutral-500 uppercase">Engine</span>
                        </div>
                        <h1 className="text-xl font-black tracking-tighter">{title || "Untitled Canvas"}</h1>
                    </div>
                </div>

                <div className="flex items-center gap-3 pointer-events-auto bg-neutral-900/50 backdrop-blur-xl border border-white/5 p-1.5 rounded-2xl shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
                    <div className="flex -space-x-2 px-3">
                        {visibleUsers.map((user, i) => (
                            <div
                                key={user.email + i}
                                className="w-8 h-8 rounded-lg border-2 border-neutral-950 flex items-center justify-center text-[10px] font-black shadow-lg relative group overflow-hidden"
                                style={{ background: user.color || getUserColor(user.email) }}
                                title={user.name}
                            >
                                {user.initials}

                                <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-1 bg-black text-white text-[10px] rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                                    {user.name}
                                </div>
                            </div>
                        ))}

                        {extraCount > 0 && (
                            <div
                                className="w-8 h-8 rounded-lg border-2 border-neutral-900 bg-neutral-800 flex items-center justify-center text-[10px] font-black text-white shadow-lg"
                                title={`${extraCount} more users`}
                            >
                                +{extraCount}
                            </div>
                        )}
                    </div>
                    <div className="h-6 w-px bg-white/10 mx-1" />
                    <button
                        onClick={(e) => { e.stopPropagation(); setIsShareModalOpen(true); }}
                        className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all shadow-lg active:scale-95 pointer-events-auto"
                    >
                        Share
                    </button>
                </div>
            </div>

            {/* FLOATING ACTION TOOLBAR (Bottom Center) */}
            <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-[100] pointer-events-auto flex items-center gap-2 bg-neutral-900/80 backdrop-blur-2xl border border-white/10 p-2 rounded-[2rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] animate-in slide-in-from-bottom-4 duration-500" onMouseDown={(e) => e.stopPropagation()}>
                <button
                    onClick={(e) => { e.stopPropagation(); addBlock(); }}
                    className="flex items-center gap-2 bg-white text-black px-5 py-3 rounded-2xl hover:bg-neutral-200 transition-all active:scale-95 group"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="group-hover:rotate-90 transition-transform duration-300"><path d="M5 12h14m-7-7v14" /></svg>
                    <span className="font-black text-sm uppercase tracking-tight">Block</span>
                </button>

                <div className="w-px h-8 bg-white/10 mx-1" />

                <button
                    onClick={(e) => { e.stopPropagation(); setConnectMode(p => !p); setHandMode(false); setConnectFromId(null); }}
                    className={`flex items-center justify-center w-12 h-12 rounded-2xl transition-all active:scale-90 group relative ${connectMode
                        ? "bg-blue-500 text-white shadow-[0_0_20px_rgba(59,130,246,0.5)]"
                        : "text-neutral-500 hover:bg-white/5 hover:text-white"}`}
                    title="Connect mode (C)"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
                    {connectMode && <div className="absolute -top-1 -right-1 w-3 h-3 bg-white rounded-full border-2 border-blue-500 animate-pulse" />}
                </button>

                <button
                    onClick={(e) => { e.stopPropagation(); setHandMode(p => !p); setConnectMode(false); }}
                    className={`flex items-center justify-center w-12 h-12 rounded-2xl transition-all active:scale-90 group relative ${handMode
                        ? "bg-blue-500 text-white shadow-[0_0_20px_rgba(59,130,246,0.5)]"
                        : "text-neutral-500 hover:bg-white/5 hover:text-white"}`}
                    title="Hand Tool (H)"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" /><path d="m14 10 0 1V5a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" /><path d="m10 10.5-.5-1a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0l.5 6a7 7 0 0 0 7 7h1a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v3" /></svg>
                    {handMode && <div className="absolute -top-1 -right-1 w-3 h-3 bg-white rounded-full border-2 border-blue-500 animate-pulse" />}
                </button>

                {selectedIds.length > 0 && (
                    <>
                        <div className="w-px h-8 bg-white/10 mx-1" />
                        <button
                            onClick={(e) => { e.stopPropagation(); deleteSelected(); }}
                            className="flex items-center justify-center w-12 h-12 rounded-2xl text-red-400 hover:bg-red-500/10 transition-all active:scale-90"
                            title={`Delete selected (${selectedIds.length})`}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18m-2 0v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><path d="M10 11v6m4-6v6" /></svg>
                        </button>
                    </>
                )}
            </div>

            {/* STATUS & INFO (Bottom Corners) */}
            <div className="absolute bottom-10 left-10 z-[100] flex items-center gap-4 bg-neutral-900/50 backdrop-blur-xl border border-white/5 p-2 rounded-2xl shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-2">
                    <button
                        onClick={(e) => { e.stopPropagation(); zoomOut(); }}
                        className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition-all active:scale-90"
                        title="Zoom Out"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /></svg>
                    </button>

                    <div className="flex flex-col items-center min-w-[40px]">
                        <span className="text-[10px] font-black font-mono text-neutral-300 uppercase tracking-widest">{Math.round(scale * 100)}%</span>
                        <div className="w-12 h-1 bg-white/10 rounded-full overflow-hidden mt-1">
                            <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${(scale / 4) * 100}%` }} />
                        </div>
                    </div>

                    <button
                        onClick={(e) => { e.stopPropagation(); zoomIn(); }}
                        className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition-all active:scale-90"
                        title="Zoom In"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m-7-7v14" /></svg>
                    </button>
                </div>

                <div className="h-6 w-px bg-white/10 mx-1" />

                {connectMode && (
                    <div className="flex items-center gap-2 text-blue-400 px-2">
                        <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                        <span className="text-[10px] font-black uppercase tracking-widest">Connect Active</span>
                    </div>
                )}
            </div>

            <div className="absolute bottom-10 right-10 z-[100] group">
                <div className="bg-neutral-900/50 backdrop-blur-xl border border-white/5 p-4 rounded-3xl opacity-0 translate-y-4 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 shadow-2xl space-y-2 mb-4">
                    <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1">Controller Hints</p>
                    <div className="flex items-center justify-between gap-12 font-mono text-[10px]"><span className="text-neutral-600">NEW BLOCK</span><span className="text-white font-bold">ALT + CLICK</span></div>
                    <div className="flex items-center justify-between gap-12 font-mono text-[10px]"><span className="text-neutral-600">CONNECT</span><span className="text-white font-bold">C</span></div>
                    <div className="flex items-center justify-between gap-12 font-mono text-[10px]"><span className="text-neutral-600">DELETE</span><span className="text-white font-bold">DEL / BKSP</span></div>
                    <div className="flex items-center justify-between gap-12 font-mono text-[10px]"><span className="text-neutral-600">HAND TOOL</span><span className="text-white font-bold">H</span></div>
                    <div className="flex items-center justify-between gap-12 font-mono text-[10px]"><span className="text-neutral-600">PAN</span><span className="text-white font-bold">MOUSE MID / ALT</span></div>
                </div>
                <button className="flex items-center justify-center w-12 h-12 rounded-2xl bg-neutral-900/50 backdrop-blur-xl border border-white/5 text-neutral-500 hover:text-white transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></svg>
                </button>
            </div>

            {/* CANVAS CONTENT LAYER */}
            <div
                style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`, transformOrigin: "0 0" }}
                className="will-change-transform"
            >
                {/* BLOCKS */}
                {blocks.map((block) => {
                    const isSelected = selectedIds.includes(block.id);
                    const isDragging = draggingIds.includes(block.id) && hasMoved;
                    const isEditing = editingId === block.id;
                    const remoteSelection = remoteSelections.find(sel => sel.user?.email !== userEmail && sel.ids.includes(block.id));
                    const remoteColor = remoteSelection ? (remoteSelection.user.color || getUserColor(remoteSelection.user.email)) : null;
                    const isConnectSource = connectFromId === block.id;
                    const isPotentialTarget = drawingConnection &&
                        drawingConnection.fromBlockId !== block.id &&
                        drawingConnection.mouseX >= block.x && drawingConnection.mouseX <= block.x + block.width &&
                        drawingConnection.mouseY >= block.y && drawingConnection.mouseY <= block.y + block.height;

                    return (
                        <div
                            key={block.id}
                            onMouseDown={(e) => handleBlockMouseDown(e, block)}
                            onDoubleClick={(e) => {
                                if (connectMode) return;
                                e.stopPropagation();
                                setEditingId(block.id);
                                setSelectedIds([block.id]);
                            }}
                            className={`absolute rounded-[2.5rem] border-2 shadow-2xl ${isDragging ? "opacity-60 scale-95" : "opacity-100 transition-all duration-300 ease-out"}
                                ${isConnectSource || isPotentialTarget
                                    ? "border-blue-400 bg-neutral-800 ring-[12px] ring-blue-500/10"
                                    : isEditing
                                        ? "border-blue-500/50 bg-neutral-900/90 backdrop-blur-3xl ring-[16px] ring-blue-500/5"
                                        : isSelected
                                            ? "border-blue-500 bg-neutral-900/80 backdrop-blur-xl ring-[12px] ring-blue-500/10"
                                            : "border-white/5 bg-neutral-900/60 backdrop-blur-md hover:border-white/20"
                                }`}
                            style={{
                                left: block.x,
                                top: block.y,
                                width: block.width,
                                height: block.height,
                                zIndex: (isSelected || isEditing) ? 1000 : (block.zIndex || 1),
                                cursor: connectMode ? "pointer" : isEditing ? "text" : isSelected ? "grabbing" : "grab",
                                opacity: isDragging ? 0.6 : 1,
                                scale: isDragging ? "0.95" : "1",
                                ...(remoteSelection && !isSelected && !isEditing && {
                                    borderImageSource: remoteColor,
                                    borderImageSlice: 1,
                                    boxShadow: `0 0 0 4px ${remoteColor.includes('gradient') ? 'rgba(139, 92, 246, 0.2)' : remoteColor}, 0 0 20px -5px ${remoteColor.includes('gradient') ? 'rgba(139, 92, 246, 0.4)' : remoteColor}`
                                })
                            }}
                        >
                            {/* BLOCK EMBELLISHMENTS */}
                            <div className="absolute top-6 left-8 flex items-center gap-3 pointer-events-none">
                                <div
                                    className={`w-2 h-2 rounded-full transition-all duration-500 ${isSelected ? "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]" : remoteSelection ? "" : "bg-neutral-600"}`}
                                    style={remoteSelection && !isSelected ? { background: remoteColor, boxShadow: `0 0 8px ${remoteColor.includes('gradient') ? 'rgba(139, 92, 246, 0.8)' : remoteColor}` } : {}}
                                />
                                <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${isSelected ? "text-blue-400" : remoteSelection ? "" : "text-neutral-500"}`} style={remoteSelection && !isSelected ? { color: 'white', opacity: 0.8 } : {}}>
                                    {remoteSelection ? remoteSelection.user.name.split(" ")[0] : `B-${block.id.slice(0, 4)}`}
                                </span>
                            </div>


                            <div className="pt-14 pb-8 px-8 h-full w-full">
                                {isEditing ? (
                                    <textarea
                                        autoFocus
                                        className="w-full h-full bg-transparent text-white outline-none resize-none overflow-hidden text-base leading-relaxed font-medium placeholder:text-neutral-700"
                                        defaultValue={block.content || ""}
                                        placeholder="Begin computing..."
                                        onMouseDown={(e) => e.stopPropagation()}
                                        onChange={(e) => {
                                            const newContent = e.target.value;
                                            pendingContentRef.current[block.id] = newContent;

                                            setBlocks(prev =>
                                                prev.map(b => {
                                                    if (b.id !== block.id) return b;

                                                    // --- Auto height calculation ---
                                                    const temp = document.createElement("textarea");
                                                    temp.style.position = "absolute";
                                                    temp.style.visibility = "hidden";
                                                    temp.style.pointerEvents = "none";
                                                    temp.style.width = `${b.width - 64}px`; // subtract padding (px-8 left + right)
                                                    temp.style.fontSize = "16px";
                                                    temp.style.lineHeight = "1.5";
                                                    temp.style.fontFamily = "inherit";
                                                    temp.value = newContent;

                                                    document.body.appendChild(temp);
                                                    const measuredHeight = temp.scrollHeight;
                                                    document.body.removeChild(temp);

                                                    const MIN_HEIGHT = 150;

                                                    const calculatedHeight = snap(measuredHeight + 120);
                                                    // +120 = header + padding buffer

                                                    updateBlockRealtime(block.id, {
                                                        content: newContent
                                                    });

                                                    return {
                                                        ...b,
                                                        content: newContent,
                                                        height: Math.max(b.height, MIN_HEIGHT, calculatedHeight),
                                                    };
                                                })
                                            );
                                        }}
                                        onBlur={async () => {
                                            const finalContent = pendingContentRef.current[block.id] ?? block.content ?? "";
                                            delete pendingContentRef.current[block.id];
                                            setEditingId(null);
                                            try { await updateBlock(block.id, { content: finalContent }); }
                                            catch (err) { console.error("Failed to save content", err); }
                                        }}
                                    />
                                ) : (
                                    <div className="w-full h-full text-neutral-300 text-base font-medium whitespace-pre-wrap break-words leading-relaxed overflow-hidden scrollbar-hide">
                                        {block.content || "Empty block..."}
                                    </div>
                                )}
                            </div>

                            {/* PORT DOT (Modernized) */}
                            {!connectMode && !isEditing && (
                                <div
                                    onMouseDown={(e) => handlePortMouseDown(e, block)}
                                    className={`absolute -right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center group/port cursor-crosshair z-20 ${isSelected ? "opacity-100" : "opacity-0 hover:opacity-100 transition-opacity"}`}
                                >
                                    <div className="w-3 h-3 rounded-full bg-neutral-900 border-2 border-neutral-600 group-hover/port:bg-blue-500 group-hover/port:border-white group-hover/port:scale-125 transition-all shadow-xl" />
                                    {/* Pulse effect */}
                                    <div className="absolute inset-0 rounded-full border border-blue-500 scale-100 opacity-0 group-hover/port:animate-ping group-hover/port:opacity-20" />
                                </div>
                            )}

                            {/* RESIZE HANDLES */}
                            {isSelected && !isEditing && !connectMode && (
                                <>
                                    {["tl", "tr", "bl", "br"].map((corner) => (
                                        <div
                                            key={corner}
                                            onMouseDown={(e) => {
                                                e.stopPropagation();
                                                const pos = screenToCanvas(e.clientX, e.clientY);
                                                setResizing({
                                                    id: block.id,
                                                    corner: corner as any,
                                                    startMouse: pos,
                                                    startBlock: {
                                                        x: block.x,
                                                        y: block.y,
                                                        width: block.width,
                                                        height: block.height,
                                                    },
                                                });
                                            }}
                                            className={`absolute w-3 h-3 bg-blue-500 rounded-full shadow-[0_0_8px_rgba(59,130,246,1)] cursor-nwse-resize
                    ${corner === "tl" ? "-top-1 -left-1" : ""}
                    ${corner === "tr" ? "-top-1 -right-1" : ""}
                    ${corner === "bl" ? "-bottom-1 -left-1" : ""}
                    ${corner === "br" ? "-bottom-1 -right-1" : ""}
                `}
                                        />
                                    ))}
                                </>
                            )}
                        </div>
                    );
                })}

                {/* SELECTION BOX */}
                {selectionBox && (
                    <div
                        className="absolute border-2 border-blue-500 bg-blue-500/5 backdrop-blur-[2px] rounded-lg pointer-events-none z-[999]"
                        style={{
                            left: Math.min(selectionBox.startX, selectionBox.currentX),
                            top: Math.min(selectionBox.startY, selectionBox.currentY),
                            width: Math.abs(selectionBox.currentX - selectionBox.startX),
                            height: Math.abs(selectionBox.currentY - selectionBox.startY),
                        }}
                    />
                )}
            </div>

            {/* SVG CONNECTION LAYER */}
            <svg className="absolute top-0 left-0 pointer-events-none w-full h-full" style={{ zIndex: 50 }}>
                <defs>
                    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                        <feGaussianBlur stdDeviation="5" result="blur" />
                        <feComposite in="SourceGraphic" in2="blur" operator="over" />
                    </filter>
                    <linearGradient id="connGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.8" />
                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.8" />
                    </linearGradient>
                </defs>
                <g transform={`translate(${pan.x}, ${pan.y}) scale(${scale})`}>
                    {renderConnections()}
                    {renderDrawingConnection()}
                </g>
            </svg>

            {/* SHARE MODAL */}
            {isShareModalOpen && (
                <div className="fixed inset-0 z-[2000] flex items-center justify-center p-6" onMouseDown={(e) => e.stopPropagation()}>
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto" onClick={() => setIsShareModalOpen(false)} />

                    <div className="relative w-full max-w-md bg-neutral-900 border border-white/10 rounded-[2.5rem] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 pointer-events-auto">
                        <div className="p-8">
                            <div className="flex items-center justify-between mb-8">
                                <div>
                                    <h2 className="text-2xl font-black text-white">Share Canvas</h2>
                                    <p className="text-neutral-500 text-sm mt-1">Invite others to collaborate</p>
                                </div>
                                <button onClick={() => setIsShareModalOpen(false)} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-neutral-500 hover:text-white transition-colors">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                                </button>
                            </div>

                            <div className="space-y-6">
                                <div className="flex gap-2">
                                    <input
                                        autoFocus
                                        value={shareEmail}
                                        onChange={(e) => setShareEmail(e.target.value)}
                                        onKeyDown={(e) => e.key === "Enter" && shareCanvas()}
                                        placeholder="user@example.com"
                                        className="flex-1 bg-black/40 border border-white/5 rounded-2xl px-5 py-3 outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-sm"
                                    />
                                    <button
                                        disabled={isSharing || !shareEmail.trim()}
                                        onClick={shareCanvas}
                                        className={`px-6 py-3 rounded-2xl font-bold transition-all active:scale-95 ${shareEmail.trim() ? "bg-white text-black hover:bg-neutral-200" : "bg-white/5 text-neutral-600 cursor-not-allowed"}`}
                                    >
                                        {isSharing ? "..." : "Invite"}
                                    </button>
                                </div>

                                <div className="space-y-4">
                                    <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-600">People with access</h3>

                                    <div className="max-h-[200px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                                        {accessList.length === 0 ? (
                                            <div className="text-neutral-600 text-xs italic py-4">No one invited yet</div>
                                        ) : (
                                            accessList.map((access) => (
                                                <div key={access.id} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5 group">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center text-[10px] font-bold text-blue-400">
                                                            {access.userEmail[0].toUpperCase()}
                                                        </div>
                                                        <span className="text-sm font-medium text-neutral-300 truncate max-w-[180px]">{access.userEmail}</span>
                                                    </div>
                                                    <button
                                                        onClick={() => removeAccess(access.id)}
                                                        className="opacity-0 group-hover:opacity-100 p-2 text-neutral-600 hover:text-red-400 transition-all transform hover:scale-110"
                                                        title="Remove access"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" /></svg>
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 bg-black/20 border-t border-white/5 flex items-center justify-center">
                            <p className="text-[10px] text-neutral-600 font-medium lowercase tracking-wider">anyone invited can view and edit in realtime</p>
                        </div>
                    </div>
                </div>
            )}

            {remoteCursors.map((cursor, i) => {
                if (!cursor.user || cursor.user.email === userEmail) return null;

                const userColor = cursor.user.color || getUserColor(cursor.user.email);

                return (
                    <div
                        key={cursor.user.email + i}
                        className="absolute pointer-events-none z-[2000]"
                        style={{
                            left: cursor.x * scale + pan.x,
                            top: cursor.y * scale + pan.y
                        }}
                    >
                        <div
                            className="px-2 py-1 text-[10px] font-bold rounded text-white whitespace-nowrap shadow-xl"
                            style={{ background: userColor }}
                        >
                            {cursor.user.name}
                        </div>

                        <div
                            className="w-3 h-3 -mt-1.5 ml-1 rotate-45 shadow-sm"
                            style={{ background: userColor }}
                        />
                    </div>
                );
            })}
        </div>
    );
}