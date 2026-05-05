import { NextRequest, NextResponse } from "next/server";
import { connectSession } from "@/lib/serverLiveManager";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { systemInstruction } = body;

    const session = await connectSession(systemInstruction);
    const sessionId = (session as unknown as { id?: string }).id;

    return NextResponse.json({ sessionId });
  } catch (error) {
    console.error("Live connect error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to connect" },
      { status: 500 }
    );
  }
}