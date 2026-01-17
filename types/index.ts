export interface Staff {
  id: string;
  username: string;
  password: string;
  role: "admin" | "clinician" | "reception";
}

export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  gender: "male" | "female";
  dob: string;
  notes: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  staffId: string;
  startTime: string;
  endTime: string;
  status: "PENDING" | "SCHEDULED" | "COMPLETED" | "CANCELED";
  reason: string;
  notes: string;
  patient?: Patient;
  staff?: Staff;
}

export interface User {
  id: string;
  username: string;
  role: "admin" | "clinician" | "reception";
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
}

