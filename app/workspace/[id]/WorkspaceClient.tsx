"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function WorkspaceClient({
    workspaceId,
    workspaceName,
    userName,
    userEmail,
}: {
    workspaceId: string;
    workspaceName: string;
    userName: string;
    userEmail: string;
}) {
    const router = useRouter();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [canvases, setCanvases] = useState<any[]>([]);
    const [title, setTitle] = useState("");

    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingValue, setEditingValue] = useState("");

    async function fetchCanvases() {
        const res = await fetch(`/api/canvas?workspaceId=${workspaceId}`);
        if (!res.ok) return;

        const data = await res.json();
        setCanvases(data);
    }

    async function createCanvas() {
        await fetch("/api/canvas", {
            method: "POST",
            body: JSON.stringify({ title, workspaceId }),
        });

        setTitle("");
        fetchCanvases();
    }

    async function handleLogout() {
        const res = await fetch("/api/auth/logout", { method: "POST" });
        if (res.ok) {
            router.push("/");
        }
    }

    async function renameCanvas(id: string, newTitle: string) {
        if (!newTitle.trim()) return;

        // Optimistic UI
        setCanvases(prev =>
            prev.map(c => c.id === id ? { ...c, title: newTitle } : c)
        );

        await fetch("/api/canvas", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, title: newTitle.trim() }),
        });
    }

    useEffect(() => {
        const handleClickOutside = () => setIsMenuOpen(false);
        window.addEventListener("click", handleClickOutside);
        return () => window.removeEventListener("click", handleClickOutside);
    }, []);

    useEffect(() => {
        fetchCanvases();
    }, []);

    return (
        <div className="min-h-screen bg-neutral-950 text-white selection:bg-blue-500/30 pb-20">
            {/* Background Accents */}
            <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-purple-600/5 blur-[120px] -z-10 rounded-full" />

            <div className="max-w-7xl mx-auto px-6 pt-12">
                {/* Header */}
                <div className="flex justify-between items-end mb-16">
                    <div className="flex items-center gap-6">
                        <button
                            onClick={() => router.push("/dashboard")}
                            className="group flex items-center justify-center w-12 h-12 rounded-2xl bg-neutral-900/50 border border-white/5 hover:border-white/20 hover:bg-neutral-800/50 transition-all active:scale-95 shadow-2xl"
                            title="Back to Dashboard"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="20"
                                height="20"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="text-neutral-500 group-hover:text-white transition-colors"
                            >
                                <path d="m15 18-6-6 6-6" />
                            </svg>
                        </button>

                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <div className="w-6 h-6 rounded bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center font-bold text-xs uppercase text-white">L</div>
                                <span className="text-xs font-bold tracking-[0.2em] text-neutral-500 uppercase">Workspace</span>
                            </div>
                            <h1 className="text-4xl font-black tracking-tighter">
                                {workspaceName}
                            </h1>
                        </div>
                    </div>

                    <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <button
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                            className="flex items-center gap-3 bg-neutral-900/50 backdrop-blur-xl border border-white/5 px-4 py-2 rounded-2xl shadow-2xl hover:border-white/10 transition-all active:scale-95 cursor-pointer max-w-[240px]"
                        >
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-500 to-purple-500 flex items-center justify-center text-sm font-bold shadow-inner flex-shrink-0">
                                {userName[0].toUpperCase()}
                            </div>

                            <div className="flex flex-col text-left leading-tight hidden sm:flex truncate">
                                <span className="text-neutral-200 font-bold truncate">
                                    {userName}
                                </span>
                                <span className="text-neutral-500 text-[10px] font-mono uppercase tracking-wider">
                                    Personal Account
                                </span>
                            </div>
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className={`text-neutral-600 transition-transform duration-300 ${isMenuOpen ? "rotate-180 text-white" : ""}`}
                            >
                                <path d="m6 9 6 6 6-6" />
                            </svg>
                        </button>

                        {isMenuOpen && (
                            <div className="absolute right-0 mt-3 w-64 bg-neutral-900 border border-white/5 rounded-[2rem] shadow-2xl z-[1000] overflow-hidden py-2 animate-in fade-in slide-in-from-top-2 duration-300 backdrop-blur-3xl">
                                <div className="px-6 py-4 border-b border-white/5 mb-2">
                                    <p className="text-neutral-400 text-[10px] font-bold uppercase tracking-[0.2em] mb-1">Signed in as</p>
                                    <p className="text-white font-bold truncate">{userEmail}</p>
                                </div>
                                <button
                                    onClick={handleLogout}
                                    className="w-full text-left px-6 py-4 text-red-400 hover:bg-red-500/10 transition-colors flex items-center justify-between group"
                                >
                                    <span className="font-bold">Sign out</span>
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className="group-hover:translate-x-1 transition-transform"
                                    >
                                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                                        <polyline points="16 17 21 12 16 7" />
                                        <line x1="21" y1="12" x2="9" y2="12" />
                                    </svg>
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="grid grid-cols-12 gap-10">
                    {/* Left Side: Create */}
                    <div className="col-span-12 lg:col-span-4 space-y-6">
                        <div className="bg-neutral-900/40 backdrop-blur-sm border border-white/5 p-8 rounded-[2.5rem] shadow-sm">
                            <h2 className="text-xl font-bold mb-6">New Canvas</h2>
                            <div className="space-y-4">
                                <input
                                    className="w-full bg-black/40 border border-white/5 px-5 py-4 rounded-2xl text-white outline-none focus:ring-2 focus:ring-purple-500/50 transition-all placeholder:text-neutral-700 font-medium"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="Canvas name..."
                                />
                                <button
                                    onClick={createCanvas}
                                    className="w-full bg-white text-black py-4 rounded-2xl font-black text-lg hover:bg-neutral-200 transition-all active:scale-[0.98] shadow-xl shadow-white/5"
                                >
                                    Create
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Right Side: Canvas Grid */}
                    <div className="col-span-12 lg:col-span-8">
                        {canvases.length === 0 ? (
                            <div className="h-full min-h-[400px] flex flex-col items-center justify-center rounded-[3rem] border border-dashed border-white/10 bg-white/[0.02]">
                                <div className="w-16 h-16 rounded-3xl bg-neutral-900 border border-white/5 flex items-center justify-center text-3xl mb-6 grayscale">🎨</div>
                                <h3 className="text-2xl font-bold mb-2">The canvas is empty</h3>
                                <p className="text-neutral-500 text-center max-w-xs">Create a new canvas to start your next computation engine.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {canvases.map((canvas) => (
                                    <div
                                        key={canvas.id}
                                        onClick={() => router.push(`/canvas/${canvas.id}`)}
                                        className="group relative p-8 bg-neutral-900/50 border border-white/5 rounded-[2.5rem] cursor-pointer hover:bg-neutral-800/50 hover:border-white/20 transition-all duration-500 overflow-hidden"
                                    >
                                        <div className="absolute top-0 right-0 p-8 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <div className="w-10 h-10 rounded-full bg-white/5 border border-white/5 flex items-center justify-center text-neutral-400 group-hover:text-white transition-colors">
                                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m-7-7 7 7-7 7" /></svg>
                                            </div>
                                        </div>

                                        <div className="w-12 h-12 rounded-2xl bg-neutral-800 border border-white/5 flex items-center justify-center text-xl mb-6 group-hover:scale-110 group-hover:bg-purple-500/10 group-hover:border-purple-500/20 transition-all duration-500">
                                            🎨
                                        </div>

                                        {editingId === canvas.id ? (
                                            <input
                                                autoFocus
                                                value={editingValue}
                                                onChange={(e) => setEditingValue(e.target.value)}
                                                onClick={(e) => e.stopPropagation()}
                                                onBlur={() => {
                                                    renameCanvas(canvas.id, editingValue);
                                                    setEditingId(null);
                                                }}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                        renameCanvas(canvas.id, editingValue);
                                                        setEditingId(null);
                                                    }
                                                    if (e.key === "Escape") {
                                                        setEditingId(null);
                                                    }
                                                }}
                                                className="text-2xl font-black mb-2 bg-transparent border-b border-purple-500 outline-none text-white w-full"
                                            />
                                        ) : (
                                            <h3
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setEditingId(canvas.id);
                                                    setEditingValue(canvas.title);
                                                }}
                                                className="text-2xl font-black mb-2 group-hover:text-purple-400 transition-colors cursor-text"
                                            >
                                                {canvas.title}
                                            </h3>
                                        )}
                                        <div className="flex items-center gap-3">
                                            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 px-2 py-1 rounded bg-white/5 border border-white/5 truncate">Active Canvas</span>
                                            <p className="text-neutral-500 text-xs font-medium">
                                                Edited {new Date(canvas.createdAt).toLocaleDateString()}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}