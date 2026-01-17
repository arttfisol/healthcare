import { NextRequest, NextResponse } from "next/server";
import { getUserFromCookie } from "@/lib/auth";
import { canUpdateAppointment, filterAppointmentUpdate } from "@/lib/permissions";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4050";

// GET /api/appointments/:id
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const cookie = request.cookies.get("user");
  const user = cookie ? getUserFromCookie(`user=${cookie.value}`) : null;

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const response = await fetch(`${API_BASE_URL}/appointments/${params.id}`);
  
  if (!response.ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const appointment = await response.json();

  // Clinicians can only view their own appointments
  if (user.role === "clinician" && appointment.staffId !== user.id) {
    return NextResponse.json(
      { error: "Forbidden: You can only view your own appointments" },
      { status: 403 }
    );
  }

  return NextResponse.json(appointment);
}

// PUT /api/appointments/:id
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const cookie = request.cookies.get("user");
  const user = cookie ? getUserFromCookie(`user=${cookie.value}`) : null;

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canUpdateAppointment(user)) {
    return NextResponse.json(
      { error: "Forbidden: You don't have permission to update appointments" },
      { status: 403 }
    );
  }

  // Get current appointment first
  const currentResponse = await fetch(`${API_BASE_URL}/appointments/${params.id}`);
  if (!currentResponse.ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  
  const currentAppointment = await currentResponse.json();

  // Clinicians can only update their own appointments
  if (user.role === "clinician" && currentAppointment.staffId !== user.id) {
    return NextResponse.json(
      { error: "Forbidden: You can only update your own appointments" },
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

  // Filter updates based on role permissions
  const filteredUpdates = filterAppointmentUpdate(user, body);

  // Merge with current data to preserve fields user can't update
  const updatedAppointment = {
    ...currentAppointment,
    ...filteredUpdates,
  };

  const response = await fetch(`${API_BASE_URL}/appointments/${params.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updatedAppointment),
  });

  const data = await response.json();
  return NextResponse.json(data);
}

