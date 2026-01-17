import { format } from "date-fns";

export function formatDate(dateString: string, formatStr: string = "MM/dd/yyyy"): string {
  return format(new Date(dateString), formatStr);
}

export function formatDateTime(dateString: string): string {
  return format(new Date(dateString), "MM/dd/yyyy HH:mm");
}

export function formatDateTimeRange(startDateString: string, endDateString: string): string {
  const startDate = new Date(startDateString);
  const endDate = new Date(endDateString);
  
  // Format: "Jan 16, 2026 11:00 - 15:00"
  const datePart = format(startDate, "MMM d, yyyy");
  const startTimePart = format(startDate, "HH:mm");
  const endTimePart = format(endDate, "HH:mm");
  
  return `${datePart} ${startTimePart} - ${endTimePart}`;
}

export function generateTimeSlots(start: number, end: number, interval: number = 15): string[] {
  const slots: string[] = [];
  for (let hour = start; hour < end; hour++) {
    for (let minute = 0; minute < 60; minute += interval) {
      const timeStr = `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
      slots.push(timeStr);
    }
  }
  // Add the end hour with 00 minutes
  slots.push(`${end.toString().padStart(2, "0")}:00`);
  return slots;
}

export function getInitials(text: string): string {
  return text.charAt(0).toUpperCase();
}

