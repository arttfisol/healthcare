import { NextRequest, NextResponse } from "next/server";
import { getUserFromCookie } from "@/lib/auth";
import { canUpdatePatient } from "@/lib/permissions";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4050";

// GET /api/patients/:id
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const cookie = request.cookies.get("user");
  const user = cookie ? getUserFromCookie(`user=${cookie.value}`) : null;

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const response = await fetch(`${API_BASE_URL}/patients/${params.id}`);
  
  if (!response.ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const data = await response.json();
  return NextResponse.json(data);
}

// PUT /api/patients/:id
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const cookie = request.cookies.get("user");
  const user = cookie ? getUserFromCookie(`user=${cookie.value}`) : null;

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canUpdatePatient(user)) {
    return NextResponse.json(
      { error: "Forbidden: Only admin and clinician can update patients" },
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

  const response = await fetch(`${API_BASE_URL}/patients/${params.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  return NextResponse.json(data);
}

