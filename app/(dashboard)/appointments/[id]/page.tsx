"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { getAppointment, updateAppointment, getPatients, getStaffs } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { Appointment, User, Patient, Staff } from "@/types";
import { formatDateTime, formatDateTimeRange, generateTimeSlots } from "@/lib/utils";
import DatePicker from "@/components/DatePicker";

export default function AppointmentDetailPage() {
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [patients, setPatients] = useState<Patient[]>([]);
  const [staffs, setStaffs] = useState<Staff[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [staffSearch, setStaffSearch] = useState("");
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [showStaffDropdown, setShowStaffDropdown] = useState(false);
  const [timeConflictError, setTimeConflictError] = useState("");
  
  const patientDropdownRef = useRef<HTMLDivElement>(null);
  const staffDropdownRef = useRef<HTMLDivElement>(null);

  const [editData, setEditData] = useState({
    patientId: "",
    staffId: "",
    date: "",
    startTime: "",
    endTime: "",
    status: "PENDING" as "PENDING" | "SCHEDULED" | "COMPLETED" | "CANCELED",
    reason: "",
    notes: "",
  });

  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const startTimeSlots = generateTimeSlots(9, 15, 15).concat(["15:45"]);
  const endTimeSlots = generateTimeSlots(9, 16, 15).filter((time) => time >= "09:15");

  // Filter out past time slots if selected date is today
  const getAvailableStartTimeSlots = () => {
    if (!editData.date) return startTimeSlots;
    
    const selectedDate = new Date(editData.date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    selectedDate.setHours(0, 0, 0, 0);
    
    // If selected date is today, filter out past time slots
    if (selectedDate.getTime() === today.getTime()) {
      const now = new Date();
      const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      return startTimeSlots.filter(time => time > currentTime);
    }
    
    return startTimeSlots;
  };

  const getAvailableEndTimeSlots = () => {
    let slots = endTimeSlots;
    
    // Filter based on start time
    if (editData.startTime) {
      slots = slots.filter((time) => time > editData.startTime);
    }
    
    // If selected date is today, filter out past time slots
    if (editData.date) {
      const selectedDate = new Date(editData.date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      selectedDate.setHours(0, 0, 0, 0);
      
      if (selectedDate.getTime() === today.getTime()) {
        const now = new Date();
        const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        slots = slots.filter(time => time > currentTime);
      }
    }
    
    return slots;
  };

  useEffect(() => {
    const currentUser = getUser();
    setUser(currentUser);
    loadData();
    loadStaffs();
  }, [id]);

  useEffect(() => {
    if (patientSearch && isEditing) {
      const timer = setTimeout(() => {
        loadPatients(patientSearch);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [patientSearch]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (patientDropdownRef.current && !patientDropdownRef.current.contains(event.target as Node)) {
        setShowPatientDropdown(false);
      }
      if (staffDropdownRef.current && !staffDropdownRef.current.contains(event.target as Node)) {
        setShowStaffDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Auto-check time conflict when entering edit mode or when staffId, date, time, or status changes
  useEffect(() => {
    // Only check if editing and have all required fields
    if (isEditing && editData.staffId && editData.date && editData.startTime && editData.endTime) {
      // Only check if status is PENDING or SCHEDULED (active appointments)
      if (editData.status === "PENDING" || editData.status === "SCHEDULED") {
        // Check immediately when entering edit mode, or debounce for subsequent changes
        const timer = setTimeout(() => {
          checkTimeConflict();
        }, 100); // Reduced debounce time for quicker feedback
        return () => clearTimeout(timer);
      } else {
        // Clear error if status is not active
        setTimeConflictError("");
      }
    } else if (!isEditing) {
      // Clear error when exiting edit mode
      setTimeConflictError("");
    }
  }, [isEditing, editData.staffId, editData.date, editData.startTime, editData.endTime, editData.status]);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getAppointment(id);
      setAppointment(data);
      if (data) {
        const startDateTime = new Date(data.startTime);
        const endDateTime = new Date(data.endTime);
        const date = startDateTime.toISOString().split("T")[0];
        const startTimeStr = startDateTime.toTimeString().slice(0, 5);
        const endTimeStr = endDateTime.toTimeString().slice(0, 5);

        setEditData({
          patientId: data.patientId,
          staffId: data.staffId,
          date,
          startTime: startTimeStr,
          endTime: endTimeStr,
          status: data.status,
          reason: data.reason,
          notes: data.notes,
        });

        if (data.patient) {
          setPatientSearch(`${data.patient.firstName} ${data.patient.lastName}`);
        }
        if (data.staff) {
          setStaffSearch(data.staff.username);
        }
      }
    } catch (error) {
      console.error("Error loading appointment:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadPatients = async (search: string) => {
    try {
      const { data } = await getPatients(1, 50, search);
      setPatients(data);
    } catch (error) {
      console.error("Error loading patients:", error);
    }
  };

  const loadStaffs = async () => {
    try {
      const data = await getStaffs("clinician");
      setStaffs(data);
    } catch (error) {
      console.error("Error loading staffs:", error);
    }
  };

  const checkTimeConflict = async () => {
    // Reset error
    setTimeConflictError("");

    if (!user) {
      return true;
    }

    // No need to check if appointment status is COMPLETED or CANCELED
    if (editData.status === "COMPLETED" || editData.status === "CANCELED") {
      return true; // No conflict check needed for inactive appointments
    }

    // Check if all required fields are filled
    if (!editData.staffId || !editData.date || !editData.startTime || !editData.endTime) {
      return true; // No conflict if fields not complete
    }

    // Note: All roles should check for conflicts when status is PENDING/SCHEDULED
    // - Admin & Reception: can change time, so must check
    // - Clinician: cannot change time, but can change status (e.g., COMPLETED → SCHEDULED)
    //   so must check if the existing time conflicts with other appointments

    try {
      // Create datetime strings for the selected appointment
      const selectedStart = new Date(`${editData.date}T${editData.startTime}:00`);
      const selectedEnd = new Date(`${editData.date}T${editData.endTime}:00`);

      // Fetch appointments for the selected clinician on the selected date
      const startOfDay = new Date(editData.date);
      startOfDay.setHours(0, 0, 0, 0);
      
      const endOfDay = new Date(editData.date);
      endOfDay.setHours(23, 59, 59, 999);

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4050"}/appointments?staffId=${editData.staffId}&startTime_gte=${startOfDay.toISOString()}&startTime_lte=${endOfDay.toISOString()}`
      );
      const existingAppointments = await response.json();

      // Filter only PENDING and SCHEDULED appointments (exclude current appointment)
      const activeAppointments = existingAppointments.filter(
        (apt: any) => 
          apt.id !== id && // Exclude current appointment being edited
          (apt.status === "PENDING" || apt.status === "SCHEDULED") // Only active appointments
      );

      // Check for overlap
      for (const apt of activeAppointments) {
        const aptStart = new Date(apt.startTime);
        const aptEnd = new Date(apt.endTime);

        // Two time ranges overlap if: startA < endB AND endA > startB
        if (selectedStart < aptEnd && selectedEnd > aptStart) {
          const staff = staffs.find(s => s.id === editData.staffId);
          const conflictTimeRange = `${aptStart.toTimeString().slice(0, 5)} - ${aptEnd.toTimeString().slice(0, 5)}`;
          setTimeConflictError(
            `Time conflict! ${staff?.username || "This clinician"} already has an appointment at ${conflictTimeRange} on this date.`
          );
          return false;
        }
      }

      return true; // No conflict
    } catch (error) {
      console.error("Error checking time conflict:", error);
      return true; // Allow submission if check fails
    }
  };

  const handleSave = async () => {
    if (!appointment || !user) return;

    // Validate reason and notes length
    if (editData.reason.length > 500) {
      setError("Reason must not exceed 500 characters");
      return;
    }

    if (editData.notes.length > 500) {
      setError("Notes must not exceed 500 characters");
      return;
    }

    // Check for time conflicts only if status is PENDING or SCHEDULED
    // (COMPLETED and CANCELED can be saved without conflict check)
    // All roles must check: Admin/Reception (can change time), Clinician (can change status)
    if (editData.status === "PENDING" || editData.status === "SCHEDULED") {
      const noConflict = await checkTimeConflict();
      if (!noConflict) {
        return; // Don't save if there's a conflict
      }
    }

    setSaving(true);
    setError("");

    try {
      const startDateTime = new Date(`${editData.date}T${editData.startTime}:00`).toISOString();
      const endDateTime = new Date(`${editData.date}T${editData.endTime}:00`).toISOString();

      let updatePayload: Appointment = { ...appointment };

      // Admin can edit all fields
      if (user.role === "admin") {
        updatePayload = {
          ...appointment,
          patientId: editData.patientId,
          staffId: editData.staffId,
          startTime: startDateTime,
          endTime: endDateTime,
          status: editData.status,
          reason: editData.reason,
          notes: editData.notes,
        };
      }
      // Clinician can edit status and reason
      else if (user.role === "clinician") {
        updatePayload = {
          ...appointment,
          status: editData.status,
          reason: editData.reason,
        };
      }
      // Receptionist can edit staffId, patientId, startTime, endTime, notes
      else if (user.role === "reception") {
        updatePayload = {
          ...appointment,
          patientId: editData.patientId,
          staffId: editData.staffId,
          startTime: startDateTime,
          endTime: endDateTime,
          notes: editData.notes,
        };
      }

      await updateAppointment(id, updatePayload);
      setIsEditing(false);
      loadData();
    } catch (err) {
      setError("Failed to update appointment. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const canEditField = (field: string) => {
    if (!user) return false;
    if (user.role === "admin") return true;
    if (user.role === "clinician") return ["status", "reason"].includes(field);
    if (user.role === "reception") return ["patientId", "staffId", "dateTime", "notes"].includes(field);
    return false;
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="p-8">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Appointment Not Found</h2>
          <button
            onClick={() => router.push("/appointments")}
            className="text-primary hover:text-primary-dark"
          >
            ← Back to Appointments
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
            onClick={() => router.push("/appointments")}
            className="mr-4 text-gray-600 hover:text-gray-800"
          >
            ← Back
          </button>
          <h1 className="text-3xl font-bold text-gray-800">Appointment Details</h1>
        </div>
        {!isEditing && (
          <button
            onClick={() => setIsEditing(true)}
            className="bg-primary hover:bg-primary-dark text-white px-6 py-2 rounded-lg transition"
          >
            Edit
          </button>
        )}
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        {isEditing ? (
          <div className="space-y-6">
            {/* Patient */}
            {canEditField("patientId") ? (
              <div className="relative" ref={patientDropdownRef}>
                <label className="block text-sm font-medium text-gray-700 mb-2">Patient</label>
                <input
                  type="text"
                  value={patientSearch}
                  onChange={(e) => {
                    setPatientSearch(e.target.value);
                    setShowPatientDropdown(true);
                  }}
                  onFocus={() => {
                    setShowPatientDropdown(true);
                    if (!patientSearch) loadPatients("");
                  }}
                  onBlur={() => {
                    // Reset to previous selection if no match
                    setTimeout(() => {
                      if (!showPatientDropdown) {
                        const currentPatient = patients.find(p => p.id === editData.patientId);
                        if (currentPatient) {
                          setPatientSearch(`${currentPatient.firstName} ${currentPatient.lastName}`);
                        } else if (appointment?.patient) {
                          setPatientSearch(`${appointment.patient.firstName} ${appointment.patient.lastName}`);
                        }
                      }
                    }, 200);
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                />
                {showPatientDropdown && patients.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {patients.map((patient) => (
                      <div
                        key={patient.id}
                        onClick={() => {
                          setEditData({ ...editData, patientId: patient.id });
                          setPatientSearch(`${patient.firstName} ${patient.lastName}`);
                          setShowPatientDropdown(false);
                        }}
                        className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                      >
                        {patient.firstName} {patient.lastName}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Patient</label>
                <p className="text-gray-900">
                  {appointment.patient
                    ? `${appointment.patient.firstName} ${appointment.patient.lastName}`
                    : "N/A"}
                </p>
              </div>
            )}

            {/* Staff */}
            {canEditField("staffId") ? (
              <div className="relative" ref={staffDropdownRef}>
                <label className="block text-sm font-medium text-gray-700 mb-2">Clinician</label>
                <input
                  type="text"
                  value={staffSearch}
                  onChange={(e) => {
                    setStaffSearch(e.target.value);
                    setShowStaffDropdown(true);
                  }}
                  onFocus={() => setShowStaffDropdown(true)}
                  onBlur={() => {
                    // Reset to previous selection if no match
                    setTimeout(() => {
                      if (!showStaffDropdown) {
                        const currentStaff = staffs.find(s => s.id === editData.staffId);
                        if (currentStaff) {
                          setStaffSearch(currentStaff.username);
                        } else if (appointment?.staff) {
                          setStaffSearch(appointment.staff.username);
                        }
                      }
                    }, 200);
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                />
                {showStaffDropdown && staffs.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {staffs
                      .filter((staff) =>
                        staff.username.toLowerCase().includes(staffSearch.toLowerCase())
                      )
                      .map((staff) => (
                        <div
                          key={staff.id}
                          onClick={() => {
                            setEditData({ ...editData, staffId: staff.id });
                            setStaffSearch(staff.username);
                            setShowStaffDropdown(false);
                            setTimeConflictError(""); // Clear error when staff changes
                          }}
                          className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                        >
                          {staff.username}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Clinician</label>
                <p className="text-gray-900">{appointment.staff?.username || "N/A"}</p>
              </div>
            )}

            {/* Date & Time */}
            {canEditField("dateTime") ? (
              <div className="grid grid-cols-3 gap-4">
                <DatePicker
                  value={editData.date}
                  onChange={(date) => {
                    setEditData({ ...editData, date });
                    setTimeConflictError(""); // Clear error when date changes
                  }}
                  label="Date"
                />
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Start Time
                  </label>
                  <select
                    value={editData.startTime}
                    onChange={(e) => {
                      setEditData({ ...editData, startTime: e.target.value });
                      setTimeConflictError(""); // Clear error when time changes
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                  >
                    {getAvailableStartTimeSlots().map((time) => (
                      <option key={time} value={time}>
                        {time}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">End Time</label>
                  <select
                    value={editData.endTime}
                    onChange={(e) => {
                      setEditData({ ...editData, endTime: e.target.value });
                      setTimeConflictError(""); // Clear error when time changes
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                  >
                    {getAvailableEndTimeSlots().map((time) => (
                      <option key={time} value={time}>
                        {time}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Date & Time</label>
              <p className="text-gray-900">{formatDateTimeRange(appointment.startTime, appointment.endTime)}</p>
            </div>
            )}

            {/* Time Conflict Error */}
            {timeConflictError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-600">{timeConflictError}</p>
              </div>
            )}

            {/* Status */}
            {canEditField("status") ? (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                <select
                  value={editData.status}
                  onChange={(e) =>
                    setEditData({
                      ...editData,
                      status: e.target.value as "PENDING" | "SCHEDULED" | "COMPLETED" | "CANCELED",
                    })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                >
                  <option value="PENDING">Pending</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELED">Canceled</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                <span
                  className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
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
              </div>
            )}

            {/* Reason */}
            {canEditField("reason") ? (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason (max 500 characters)
                </label>
                <input
                  type="text"
                  value={editData.reason}
                  onChange={(e) => setEditData({ ...editData, reason: e.target.value })}
                  maxLength={500}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                />
                <p className="text-sm text-gray-500 mt-1">
                  {editData.reason.length}/500 characters
                </p>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Reason</label>
                <p className="text-gray-900">{appointment.reason || "-"}</p>
              </div>
            )}

            {/* Notes */}
            {canEditField("notes") ? (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Notes (max 500 characters)
                </label>
                <textarea
                  value={editData.notes}
                  onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                  rows={4}
                  maxLength={500}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                />
                <p className="text-sm text-gray-500 mt-1">
                  {editData.notes.length}/500 characters
                </p>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                <p className="text-gray-900">{appointment.notes || "-"}</p>
              </div>
            )}

            {error && (
              <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">{error}</div>
            )}

            <div className="flex space-x-4">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 bg-primary hover:bg-primary-dark text-white font-semibold py-2 rounded-lg transition disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
              <button
                onClick={() => {
                  setIsEditing(false);
                  loadData();
                }}
                className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold py-2 rounded-lg transition"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Patient</label>
              <p className="text-gray-900 font-medium">
                {appointment.patient
                  ? `${appointment.patient.firstName} ${appointment.patient.lastName}`
                  : "N/A"}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Clinician</label>
              <p className="text-gray-900 font-medium">{appointment.staff?.username || "N/A"}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Date & Time</label>
              <p className="text-gray-900 font-medium">{formatDateTimeRange(appointment.startTime, appointment.endTime)}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
              <span
                className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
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
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">Reason</label>
              <p className="text-gray-900 font-medium">{appointment.reason || "-"}</p>
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
              <p className="text-gray-900 font-medium">{appointment.notes || "-"}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

