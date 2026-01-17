import { Staff, Patient, Appointment } from "@/types";

// Use Next.js API routes for protected operations
const API_BASE_URL = "/api";
// Keep json-server URL for direct operations (login, related data)
const JSON_SERVER_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4050";

export async function login(username: string, password: string): Promise<Staff | null> {
  // Login still uses json-server directly since there's no session yet
  const response = await fetch(`${JSON_SERVER_URL}/staffs?username=${username}&password=${password}`);
  const data = await response.json();
  return data.length > 0 ? data[0] : null;
}

// Patients API
export async function getPatients(
  page: number = 1,
  limit: number = 10,
  search: string = ""
): Promise<{ data: Patient[]; total: number }> {
  let url = `${API_BASE_URL}/patients`;
  if (search) {
    url += `?firstName_like=${search}`;
  }
  
  const response = await fetch(url);
  const allData = await response.json();
  
  // Sort by id DESC (largest first)
  const sortedData = allData.sort((a: Patient, b: Patient) => parseInt(b.id) - parseInt(a.id));
  
  // Calculate pagination
  const total = sortedData.length;
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;
  const paginatedData = sortedData.slice(startIndex, endIndex);
  
  return { data: paginatedData, total };
}

export async function getPatient(id: string): Promise<Patient | null> {
  const response = await fetch(`${API_BASE_URL}/patients/${id}`);
  if (!response.ok) return null;
  return response.json();
}

export async function createPatient(patient: Omit<Patient, "id">): Promise<Patient> {
  const response = await fetch(`${API_BASE_URL}/patients`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patient),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to create patient");
  }
  
  return response.json();
}

export async function updatePatient(id: string, patient: Patient): Promise<Patient> {
  const response = await fetch(`${API_BASE_URL}/patients/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patient),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to update patient");
  }
  
  return response.json();
}

// Staff API
export async function getStaffs(role?: string): Promise<Staff[]> {
  let url = `${API_BASE_URL}/staffs`;
  if (role) {
    url += `?role=${role}`;
  }
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error("Failed to fetch staffs");
  }
  
  const data = await response.json();
  
  // Sort by id ASC (smallest first)
  return data.sort((a: Staff, b: Staff) => parseInt(a.id) - parseInt(b.id));
}

// Appointments API
export async function getAppointments(params: {
  page?: number;
  limit?: number;
  status?: string;
  startDate?: string;
  endDate?: string;
  staffId?: string;
}): Promise<{ data: Appointment[]; total: number }> {
  const { page = 1, limit = 10, status, startDate, endDate, staffId } = params;
  
  // Build URL without pagination parameters
  let url = `${API_BASE_URL}/appointments?`;
  
  if (status && status !== "ALL") {
    url += `&status=${status}`;
  }
  if (startDate) {
    url += `&startTime_gte=${startDate}`;
  }
  if (endDate) {
    url += `&startTime_lte=${endDate}`;
  }
  if (staffId) {
    url += `&staffId=${staffId}`;
  }
  
  // Fetch all appointments matching the filters
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error("Failed to fetch appointments");
  }
  
  const allAppointments = await response.json();
  
  // Sort by id DESC (largest first)
  const sortedAppointments = allAppointments.sort((a: any, b: any) => 
    parseInt(b.id) - parseInt(a.id)
  );
  
  // Calculate pagination
  const total = sortedAppointments.length;
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;
  const paginatedAppointments = sortedAppointments.slice(startIndex, endIndex);
  
  // Get unique patient IDs and staff IDs from paginated appointments only
  const patientIds = [...new Set(paginatedAppointments.map((apt: any) => apt.patientId))];
  const staffIds = [...new Set(paginatedAppointments.map((apt: any) => apt.staffId))];
  
  // Fetch related data from json-server directly (for display purposes)
  const patientsResponse = await fetch(`${JSON_SERVER_URL}/patients?${patientIds.map(id => `id=${id}`).join('&')}`);
  const patients = await patientsResponse.json();
  const patientsMap = new Map(patients.map((p: Patient) => [p.id, p]));
  
  const staffsResponse = await fetch(`${JSON_SERVER_URL}/staffs?${staffIds.map(id => `id=${id}`).join('&')}`);
  const staffs = await staffsResponse.json();
  const staffsMap = new Map(staffs.map((s: Staff) => [s.id, s]));
  
  // Join data
  const data = paginatedAppointments.map((apt: Appointment) => ({
    ...apt,
    patient: patientsMap.get(apt.patientId),
    staff: staffsMap.get(apt.staffId),
  }));
  
  return { data, total };
}

export async function getAppointmentsForGraph(params: {
  status?: string;
  startDate?: string;
  endDate?: string;
  staffId?: string;
}): Promise<Appointment[]> {
  const { status, startDate, endDate, staffId } = params;
  
  let url = `${API_BASE_URL}/appointments?`;
  
  if (status && status !== "ALL") {
    url += `&status=${status}`;
  }
  if (startDate) {
    url += `&startTime_gte=${startDate}`;
  }
  if (endDate) {
    url += `&startTime_lte=${endDate}`;
  }
  if (staffId) {
    url += `&staffId=${staffId}`;
  }
  
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error("Failed to fetch appointments for graph");
  }
  
  const data = await response.json();
  
  return data;
}

export async function getAppointment(id: string): Promise<Appointment | null> {
  const response = await fetch(`${API_BASE_URL}/appointments/${id}`);
  if (!response.ok) return null;
  const appointment = await response.json();
  
  // Manually fetch related data from json-server
  const [patientResponse, staffResponse] = await Promise.all([
    fetch(`${JSON_SERVER_URL}/patients/${appointment.patientId}`),
    fetch(`${JSON_SERVER_URL}/staffs/${appointment.staffId}`),
  ]);
  
  const patient = patientResponse.ok ? await patientResponse.json() : null;
  const staff = staffResponse.ok ? await staffResponse.json() : null;
  
  return {
    ...appointment,
    patient,
    staff,
  };
}

export async function getAppointmentsByPatient(patientId: string): Promise<Appointment[]> {
  // Use json-server directly for patient detail page (less critical)
  const response = await fetch(`${JSON_SERVER_URL}/appointments?patientId=${patientId}`);
  const appointments = await response.json();
  
  // Manually fetch staff data
  const staffsResponse = await fetch(`${JSON_SERVER_URL}/staffs`);
  const staffs = await staffsResponse.json();
  const staffsMap = new Map(staffs.map((s: Staff) => [s.id, s]));
  
  const data = appointments.map((apt: Appointment) => ({
    ...apt,
    staff: staffsMap.get(apt.staffId),
  }));
  
  return data.sort((a: Appointment, b: Appointment) => parseInt(b.id) - parseInt(a.id));
}

export async function createAppointment(appointment: Omit<Appointment, "id">): Promise<Appointment> {
  const response = await fetch(`${API_BASE_URL}/appointments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(appointment),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to create appointment");
  }
  
  return response.json();
}

export async function updateAppointment(id: string, appointment: Appointment): Promise<Appointment> {
  const response = await fetch(`${API_BASE_URL}/appointments/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(appointment),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to update appointment");
  }
  
  return response.json();
}

