import { NextRequest, NextResponse } from "next/server";
import { getUserFromCookie } from "@/lib/auth";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4050";

// GET /api/staffs
export async function GET(request: NextRequest) {
  const cookie = request.cookies.get("user");
  const user = cookie ? getUserFromCookie(`user=${cookie.value}`) : null;

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const queryString = searchParams.toString();
  const url = `${API_BASE_URL}/staffs${queryString ? `?${queryString}` : ""}`;

  const response = await fetch(url);
  const data = await response.json();

  return NextResponse.json(data);
}

