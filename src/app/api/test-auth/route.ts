import { auth } from "@/auth";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    console.log("Test auth endpoint called");
    const session = await auth();
    
    const result = {
      success: true,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
      hasSession: !!session,
      hasUser: !!session?.user,
      userId: session?.user?.id || null,
      userEmail: session?.user?.email || null,
      userName: session?.user?.name || null,
      sessionKeys: session ? Object.keys(session) : [],
      userKeys: session?.user ? Object.keys(session.user) : [],
    };
    
    console.log("Test auth result:", result);
    return NextResponse.json(result);
  } catch (error) {
    console.error("Test auth error:", error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
      errorType: error?.constructor?.name || "Unknown",
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
    }, { status: 500 });
  }
}
