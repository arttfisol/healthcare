"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { getPatient, getAppointmentsByPatient, updatePatient } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { Patient, Appointment, User } from "@/types";
import { formatDate, formatDateTimeRange } from "@/lib/utils";
import DatePicker from "@/components/DatePicker";

export default function PatientDetailPage() {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [editData, setEditData] = useState({
    firstName: "",
    lastName: "",
    gender: "male" as "male" | "female",
    dob: "",
    notes: "",
  });
  
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  useEffect(() => {
    const currentUser = getUser();
    setUser(currentUser);
    loadData();
  }, [id]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [patientData, appointmentsData] = await Promise.all([
        getPatient(id),
        getAppointmentsByPatient(id),
      ]);
      setPatient(patientData);
      setAppointments(appointmentsData);
      
      if (patientData) {
        setEditData({
          firstName: patientData.firstName,
          lastName: patientData.lastName,
          gender: patientData.gender,
          dob: patientData.dob,
          notes: patientData.notes,
        });
      }
    } catch (error) {
      console.error("Error loading patient data:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (patient) {
      setEditData({
        firstName: patient.firstName,
        lastName: patient.lastName,
        gender: patient.gender,
        dob: patient.dob,
        notes: patient.notes,
      });
    }
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (!patient) return;
    
    if (!editData.firstName || !editData.lastName || !editData.dob) {
      alert("Please fill in all required fields");
      return;
    }

    // Validate firstName and lastName length
    if (editData.firstName.length < 3 || editData.firstName.length > 50) {
      alert("First name must be between 3 and 50 characters");
      return;
    }

    if (editData.lastName.length < 3 || editData.lastName.length > 50) {
      alert("Last name must be between 3 and 50 characters");
      return;
    }

    setSaving(true);
    try {
      const updatedPatient = await updatePatient(id, {
        ...patient,
        firstName: editData.firstName,
        lastName: editData.lastName,
        gender: editData.gender,
        dob: editData.dob,
        notes: editData.notes,
      });
      setPatient(updatedPatient);
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating patient:", error);
      alert("Failed to update patient");
    } finally {
      setSaving(false);
    }
  };

  const canEdit = user?.role === "admin" || user?.role === "clinician";

  if (!patient) {
    return (
      <div className="p-8">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Patient Not Found</h2>
          <button
            onClick={() => router.push("/patients")}
            className="text-primary hover:text-primary-dark"
          >
            ← Back to Patients
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <button
            onClick={() => router.push("/patients")}
            className="mr-4 text-gray-600 hover:text-gray-800"
          >
            ← Back
          </button>
          <h1 className="text-3xl font-bold text-gray-800">Patient Details</h1>
        </div>
        
        {canEdit && !isEditing && (
          <button
            onClick={handleEdit}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition"
          >
            Edit
          </button>
        )}
        
        {isEditing && (
          <div className="flex gap-2">
            <button
              onClick={handleCancelEdit}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
              disabled={saving}
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        )}
      </div>

      {/* Patient Information */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Personal Information</h2>
        
        {!isEditing ? (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-gray-600">ID</label>
              <p className="text-gray-900 font-medium">{patient.id}</p>
            </div>
            <div>
              <label className="text-sm text-gray-600">Full Name</label>
              <p className="text-gray-900 font-medium">
                {patient.firstName} {patient.lastName}
              </p>
            </div>
            <div>
              <label className="text-sm text-gray-600">Gender</label>
              <p className="text-gray-900 font-medium capitalize">{patient.gender}</p>
            </div>
            <div>
              <label className="text-sm text-gray-600">Date of Birth</label>
              <p className="text-gray-900 font-medium">{formatDate(patient.dob, "MMM d, yyyy")}</p>
            </div>
            <div className="col-span-2">
              <label className="text-sm text-gray-600">Notes</label>
              <p className="text-gray-900 font-medium">{patient.notes || "No notes"}</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-gray-600">ID</label>
              <p className="text-gray-900 font-medium">{patient.id}</p>
            </div>
            <div></div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                First Name * (3-50 characters)
              </label>
              <input
                type="text"
                value={editData.firstName}
                onChange={(e) => setEditData({ ...editData, firstName: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                minLength={3}
                maxLength={50}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Last Name * (3-50 characters)
              </label>
              <input
                type="text"
                value={editData.lastName}
                onChange={(e) => setEditData({ ...editData, lastName: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                minLength={3}
                maxLength={50}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Gender *
              </label>
              <select
                value={editData.gender}
                onChange={(e) => setEditData({ ...editData, gender: e.target.value as "male" | "female" })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div>
              <DatePicker
                value={editData.dob}
                onChange={(date) => setEditData({ ...editData, dob: date })}
                label="Date of Birth *"
                maxDate={new Date()}
              />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Notes
              </label>
              <textarea
                value={editData.notes}
                onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                rows={3}
              />
            </div>
          </div>
        )}
      </div>

      {/* Appointment History */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Appointment History</h2>
        {appointments.length === 0 ? (
          <p className="text-gray-500">No appointment history</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date & Time
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Clinician
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Reason
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Notes
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {appointments.map((appointment) => (
                  <tr
                    key={appointment.id}
                    onClick={() => router.push(`/appointments/${appointment.id}`)}
                    className="hover:bg-gray-50 cursor-pointer"
                  >
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {formatDateTimeRange(appointment.startTime, appointment.endTime)}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {appointment.staff?.username || "N/A"}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          appointment.status === "COMPLETED"
                            ? "bg-green-100 text-green-800"
                            : appointment.status === "SCHEDULED"
                            ? "bg-blue-100 text-blue-800"
                            : appointment.status === "PENDING"
                            ? "bg-yellow-100 text-yellow-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {appointment.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {appointment.reason || "-"}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {appointment.notes || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

