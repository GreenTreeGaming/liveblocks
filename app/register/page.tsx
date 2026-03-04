"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function RegisterPage() {
    const router = useRouter();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    async function register() {
        setIsLoading(true);
        try {
            const res = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email, password }),
            });

            if (res.ok) {
                router.push("/dashboard");
            } else {
                const data = await res.json();
                alert(data.error || "Registration failed");
            }
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <div className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center p-6 relative overflow-hidden">
            {/* Background Glows */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-purple-600/10 blur-[120px] -z-10 rounded-full" />

            <Link href="/" className="mb-12 flex items-center gap-2 group transition-transform hover:scale-105">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center font-bold text-2xl shadow-lg group-hover:shadow-purple-500/20">L</div>
                <span className="text-2xl font-bold tracking-tighter">Liveblocks</span>
            </Link>

            <div className="w-full max-w-md">
                <div className="bg-neutral-900/50 backdrop-blur-2xl border border-white/10 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden group">
                    {/* Subtle inner highlight */}
                    <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

                    <div className="mb-8 text-center">
                        <h1 className="text-3xl font-bold mb-2">Create Account</h1>
                        <p className="text-neutral-500 text-sm">Join the next generation of computation</p>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-neutral-400 ml-1 uppercase tracking-widest">Full Name</label>
                            <input
                                className="w-full bg-black/40 border border-white/5 px-5 py-4 rounded-2xl text-white outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 transition-all placeholder:text-neutral-700"
                                placeholder="John Doe"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-neutral-400 ml-1 uppercase tracking-widest">Email Address</label>
                            <input
                                className="w-full bg-black/40 border border-white/5 px-5 py-4 rounded-2xl text-white outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 transition-all placeholder:text-neutral-700"
                                placeholder="name@company.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-neutral-400 ml-1 uppercase tracking-widest">Password</label>
                            <input
                                type="password"
                                className="w-full bg-black/40 border border-white/5 px-5 py-4 rounded-2xl text-white outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 transition-all placeholder:text-neutral-700"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                            />
                        </div>

                        <button
                            disabled={isLoading}
                            onClick={register}
                            className="w-full bg-white text-black py-4 rounded-2xl font-black text-lg mt-4 hover:bg-neutral-200 transition-all active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center gap-2 shadow-xl shadow-white/5"
                        >
                            {isLoading ? (
                                <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                            ) : (
                                "Claim Your Space"
                            )}
                        </button>
                    </div>

                    <div className="mt-10 pt-8 border-t border-white/5 text-center">
                        <p className="text-neutral-500 text-sm">
                            Already part of the future?{" "}
                            <Link href="/login" className="text-white font-bold hover:underline underline-offset-4">
                                Sign in
                            </Link>
                        </p>
                    </div>
                </div>

                <div className="mt-8 flex justify-center gap-6">
                    <Link href="#" className="text-xs text-neutral-600 hover:text-neutral-400 transition-colors">Privacy Policy</Link>
                    <Link href="#" className="text-xs text-neutral-600 hover:text-neutral-400 transition-colors">Terms of Service</Link>
                    <Link href="#" className="text-xs text-neutral-600 hover:text-neutral-400 transition-colors">Help Center</Link>
                </div>
            </div>
        </div>
    );
}