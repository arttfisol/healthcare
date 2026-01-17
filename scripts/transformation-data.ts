import * as fs from 'fs';
import * as path from 'path';

interface Appointment {
  id: string;
  patientId: string;
  staffId: string;
  dateTime: string;
  status: string;
  reason: string;
  notes: string;
}

interface TransformedAppointment {
  id: string;
  patientId: string;
  staffId: string;
  startTime: string;
  endTime: string;
  status: string;
  reason: string;
  notes: string;
}

interface OriginalData {
  staffs: any[];
  patients: any[];
  appointments: Appointment[];
}

interface TransformedData {
  staffs: any[];
  patients: any[];
  appointments: TransformedAppointment[];
}

// Read the original data
const originalPath = path.join(__dirname, '..', 'db-original.json');
const outputPath = path.join(__dirname, '..', 'db.json');

const rawData = fs.readFileSync(originalPath, 'utf-8');
const originalData: OriginalData = JSON.parse(rawData);

// Transform appointments
const transformedAppointments: TransformedAppointment[] = originalData.appointments.map((apt) => {
  const originalDate = new Date(apt.dateTime);
  const adjustedDate = new Date(originalDate.getTime() - 7 * 60 * 60 * 1000); // change timezone
  const endDate = new Date(adjustedDate.getTime() + 15 * 60 * 1000); // assume 15 minutes duration
  
  return {
    id: apt.id,
    patientId: apt.patientId,
    staffId: apt.staffId,
    startTime: adjustedDate.toISOString(),
    endTime: endDate.toISOString(),
    status: apt.status,
    reason: apt.reason,
    notes: apt.notes,
  };
});

// Create the transformed data
const transformedData: TransformedData = {
  staffs: originalData.staffs,
  patients: originalData.patients,
  appointments: transformedAppointments,
};

// Write to db.json
fs.writeFileSync(outputPath, JSON.stringify(transformedData, null, 2), 'utf-8');

console.log('Data transformation completed!');

