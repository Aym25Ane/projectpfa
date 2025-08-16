import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    hasToken: !!process.env.UPLOADTHING_TOKEN,
    tokenLength: process.env.UPLOADTHING_TOKEN?.length || 0,
    envFiles: process.env.NODE_ENV
  });
}
