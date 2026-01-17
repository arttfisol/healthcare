import { NextRequest, NextResponse } from "next/server";
import { getUserFromCookie } from "@/lib/auth";
import { canCreatePatient } from "@/lib/permissions";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4050";

// GET /api/patients
export async function GET(request: NextRequest) {
  const cookie = request.cookies.get("user");
  const user = cookie ? getUserFromCookie(`user=${cookie.value}`) : null;

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Forward to json-server with query params
  const { searchParams } = new URL(request.url);
  const queryString = searchParams.toString();
  const url = `${API_BASE_URL}/patients${queryString ? `?${queryString}` : ""}`;

  const response = await fetch(url);
  const data = await response.json();

  return NextResponse.json(data);
}

// POST /api/patients
export async function POST(request: NextRequest) {
  const cookie = request.cookies.get("user");
  const user = cookie ? getUserFromCookie(`user=${cookie.value}`) : null;

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canCreatePatient(user)) {
    return NextResponse.json(
      { error: "Forbidden: Only admin and clinician can create patients" },
      { status: 403 }
    );
  }

  const body = await request.json();

  // Validate firstName and lastName
  if (!body.firstName || body.firstName.length < 3 || body.firstName.length > 50) {
    return NextResponse.json(
      { error: "First name must be between 3 and 50 characters" },
      { status: 400 }
    );
  }

  if (!body.lastName || body.lastName.length < 3 || body.lastName.length > 50) {
    return NextResponse.json(
      { error: "Last name must be between 3 and 50 characters" },
      { status: 400 }
    );
  }

  // Get all patients to calculate next ID
  const allResponse = await fetch(`${API_BASE_URL}/patients`);
  const allPatients = await allResponse.json();
  const nextId = (allPatients.length + 1).toString();

  const response = await fetch(`${API_BASE_URL}/patients`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, id: nextId }),
  });

  const data = await response.json();
  return NextResponse.json(data);
}

