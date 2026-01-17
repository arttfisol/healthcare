import { User } from "@/types";

export function canCreatePatient(user: User | null): boolean {
  if (!user) return false;
  return user.role === "admin" || user.role === "clinician";
}

export function canUpdatePatient(user: User | null): boolean {
  if (!user) return false;
  return user.role === "admin" || user.role === "clinician";
}

export function canCreateAppointment(user: User | null): boolean {
  if (!user) return false;
  return user.role === "admin" || user.role === "clinician";
}

export function canUpdateAppointment(user: User | null): boolean {
  if (!user) return false;
  return ["admin", "clinician", "reception"].includes(user.role);
}

export function getUpdatableAppointmentFields(user: User | null): string[] {
  if (!user) return [];
  
  if (user.role === "admin") {
    return ["patientId", "staffId", "startTime", "endTime", "status", "reason", "notes"];
  }
  
  if (user.role === "clinician") {
    return ["status", "reason"];
  }
  
  if (user.role === "reception") {
    return ["patientId", "staffId", "startTime", "endTime", "notes"];
  }
  
  return [];
}

export function filterAppointmentUpdate(
  user: User | null,
  updates: Record<string, any>
): Record<string, any> {
  const allowedFields = getUpdatableAppointmentFields(user);
  const filtered: Record<string, any> = {};
  
  allowedFields.forEach((field) => {
    if (field in updates) {
      filtered[field] = updates[field];
    }
  });
  
  return filtered;
}

