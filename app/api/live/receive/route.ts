import { NextRequest, NextResponse } from "next/server";
import { getSession, getCallbacks } from "@/lib/serverLiveManager";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { sessionId } = body;

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId required" }, { status: 400 });
    }

    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const callbacks = getCallbacks(sessionId);
    if (!callbacks?.onMessage) {
      return NextResponse.json({ message: null, waiting: true });
    }

    return new Promise((resolve) => {
      let resolved = false;
      
      const tempOnMessage = (message: unknown) => {
        if (resolved) return;
        resolved = true;
        resolve(NextResponse.json({ message }));
      };

      setTimeout(() => {
        if (resolved) return;
        resolved = true;
        resolve(NextResponse.json({ message: null, timeout: true }));
      }, 30000);
    });
  } catch (error) {
    console.error("Receive error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to receive" },
      { status: 500 }
    );
  }
}