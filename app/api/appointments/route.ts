import { NextRequest, NextResponse } from "next/server";
import { getUserFromCookie } from "@/lib/auth";
import { canCreateAppointment } from "@/lib/permissions";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4050";

// GET /api/appointments
export async function GET(request: NextRequest) {
  const cookie = request.cookies.get("user");
  const user = cookie ? getUserFromCookie(`user=${cookie.value}`) : null;

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Forward to json-server with query params
  const { searchParams } = new URL(request.url);
  
  // If user is clinician, force filter by their staffId
  if (user.role === "clinician") {
    searchParams.set("staffId", user.id);
  }
  
  const queryString = searchParams.toString();
  const url = `${API_BASE_URL}/appointments${queryString ? `?${queryString}` : ""}`;

  const response = await fetch(url);
  const data = await response.json();

  return NextResponse.json(data);
}

// POST /api/appointments
export async function POST(request: NextRequest) {
  const cookie = request.cookies.get("user");
  const user = cookie ? getUserFromCookie(`user=${cookie.value}`) : null;

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canCreateAppointment(user)) {
    return NextResponse.json(
      { error: "Forbidden: Only admin and clinician can create appointments" },
      { status: 403 }
    );
  }

  const body = await request.json();

  // Validate reason and notes length
  if (body.reason && body.reason.length > 500) {
    return NextResponse.json(
      { error: "Reason must not exceed 500 characters" },
      { status: 400 }
    );
  }

  if (body.notes && body.notes.length > 500) {
    return NextResponse.json(
      { error: "Notes must not exceed 500 characters" },
      { status: 400 }
    );
  }

  // Get all appointments to calculate next ID
  const allResponse = await fetch(`${API_BASE_URL}/appointments`);
  const allAppointments = await allResponse.json();
  const nextId = (allAppointments.length + 1).toString();

  const response = await fetch(`${API_BASE_URL}/appointments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, id: nextId }),
  });

  const data = await response.json();
  return NextResponse.json(data);
}

