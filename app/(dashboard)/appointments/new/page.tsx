"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createAppointment, getPatients, getStaffs } from "@/lib/api";
import { Patient, Staff } from "@/types";
import { generateTimeSlots } from "@/lib/utils";
import DatePicker from "@/components/DatePicker";

export default function NewAppointmentPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [staffs, setStaffs] = useState<Staff[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [staffSearch, setStaffSearch] = useState("");
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [showStaffDropdown, setShowStaffDropdown] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [timeConflictError, setTimeConflictError] = useState("");
  
  const patientDropdownRef = useRef<HTMLDivElement>(null);
  const staffDropdownRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState({
    patientId: "",
    patientName: "",
    staffId: "",
    staffName: "",
    date: "",
    startTime: "",
    endTime: "",
    notes: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const startTimeSlots = generateTimeSlots(9, 15, 15).concat(["15:45"]);
  const endTimeSlots = generateTimeSlots(9, 16, 15).filter((time) => time >= "09:15");

  // Filter out past time slots if selected date is today
  const getAvailableStartTimeSlots = () => {
    if (!formData.date) return startTimeSlots;
    
    const selectedDate = new Date(formData.date);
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
    if (formData.startTime) {
      slots = slots.filter((time) => time > formData.startTime);
    }
    
    // If selected date is today, filter out past time slots
    if (formData.date) {
      const selectedDate = new Date(formData.date);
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
    loadStaffs();
  }, []);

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

  useEffect(() => {
    if (patientSearch) {
      const timer = setTimeout(() => {
        loadPatients(patientSearch);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [patientSearch]);

  // Auto-check time conflict when staffId, date, or time changes
  useEffect(() => {
    // Only check if all required fields are filled
    if (formData.staffId && formData.date && formData.startTime && formData.endTime) {
      // Debounce the check
      const timer = setTimeout(() => {
        checkTimeConflict();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [formData.staffId, formData.date, formData.startTime, formData.endTime]);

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

    // No need to check if appointment will be COMPLETED or CANCELED
    // (Create appointment is always PENDING by default, so we always check)

    // Check if all required fields are filled
    if (!formData.staffId || !formData.date || !formData.startTime || !formData.endTime) {
      return true; // No conflict if fields not complete
    }

    try {
      // Create datetime strings for the selected appointment
      const selectedStart = new Date(`${formData.date}T${formData.startTime}:00`);
      const selectedEnd = new Date(`${formData.date}T${formData.endTime}:00`);

      // Fetch appointments for the selected clinician on the selected date
      const startOfDay = new Date(formData.date);
      startOfDay.setHours(0, 0, 0, 0);
      
      const endOfDay = new Date(formData.date);
      endOfDay.setHours(23, 59, 59, 999);

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4050"}/appointments?staffId=${formData.staffId}&startTime_gte=${startOfDay.toISOString()}&startTime_lte=${endOfDay.toISOString()}`
      );
      const existingAppointments = await response.json();

      // Filter only PENDING and SCHEDULED appointments
      const activeAppointments = existingAppointments.filter(
        (apt: any) => apt.status === "PENDING" || apt.status === "SCHEDULED"
      );

      // Check for overlap
      for (const apt of activeAppointments) {
        const aptStart = new Date(apt.startTime);
        const aptEnd = new Date(apt.endTime);

        // Two time ranges overlap if: startA < endB AND endA > startB
        if (selectedStart < aptEnd && selectedEnd > aptStart) {
          const staff = staffs.find(s => s.id === formData.staffId);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (!formData.patientId || !formData.staffId || !formData.date || !formData.startTime || !formData.endTime) {
      setError("Please fill in all required fields");
      setLoading(false);
      return;
    }

    if (formData.endTime <= formData.startTime) {
      setError("End time must be after start time");
      setLoading(false);
      return;
    }

    // Validate notes length
    if (formData.notes.length > 500) {
      setError("Notes must not exceed 500 characters");
      setLoading(false);
      return;
    }

    // Check for time conflicts
    const noConflict = await checkTimeConflict();
    if (!noConflict) {
      setLoading(false);
      return; // Don't submit if there's a conflict
    }

    try {
      const startDateTime = new Date(`${formData.date}T${formData.startTime}:00`).toISOString();
      const endDateTime = new Date(`${formData.date}T${formData.endTime}:00`).toISOString();

      await createAppointment({
        patientId: formData.patientId,
        staffId: formData.staffId,
        startTime: startDateTime,
        endTime: endDateTime,
        status: "PENDING",
        reason: "",
        notes: formData.notes,
      });

      router.push("/appointments");
    } catch (err) {
      setError("Failed to create appointment. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8">
      <div className="max-w-3xl mx-auto">
        <button
          onClick={() => router.back()}
          className="mb-6 text-gray-600 hover:text-gray-800"
        >
          ← Back
        </button>

        <h1 className="text-3xl font-bold text-gray-800 text-center mb-6">Create New Appointment</h1>

        <div className="bg-white rounded-lg shadow p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Patient Search */}
            <div className="relative" ref={patientDropdownRef}>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Patient *
              </label>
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
                placeholder="Search patient by name..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              />
              {showPatientDropdown && patients.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                  {patients.map((patient) => (
                    <div
                      key={patient.id}
                      onClick={() => {
                        setFormData({
                          ...formData,
                          patientId: patient.id,
                          patientName: `${patient.firstName} ${patient.lastName}`,
                        });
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
              {formData.patientId && (
                <p className="text-sm text-green-600 mt-1">Selected: {formData.patientName}</p>
              )}
            </div>

            {/* Staff Search */}
            <div className="relative" ref={staffDropdownRef}>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Clinician *
              </label>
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
                      const currentStaff = staffs.find(s => s.id === formData.staffId);
                      if (currentStaff) {
                        setStaffSearch(currentStaff.username);
                      } else if (!formData.staffId) {
                        setStaffSearch("");
                      }
                    }
                  }, 200);
                }}
                placeholder="Search clinician by username..."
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
                          setFormData({
                            ...formData,
                            staffId: staff.id,
                            staffName: staff.username,
                          });
                          setStaffSearch(staff.username);
                          setShowStaffDropdown(false);
                          setTimeConflictError(""); // Clear error when clinician changes
                        }}
                        className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                      >
                        {staff.username}
                      </div>
                    ))}
                </div>
              )}
              {formData.staffId && (
                <p className="text-sm text-green-600 mt-1">Selected: {formData.staffName}</p>
              )}
            </div>

            {/* Date & Time Picker */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Date & Time *
              </label>
              <button
                type="button"
                onClick={() => setShowDatePicker(!showDatePicker)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg text-left focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              >
                {formData.date && formData.startTime && formData.endTime
                  ? `${formData.date} ${formData.startTime} - ${formData.endTime}`
                  : "Select date and time"}
              </button>

              {showDatePicker && (
                <div className="mt-2 p-4 border border-gray-300 rounded-lg bg-gray-50">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <DatePicker
                        value={formData.date}
                        onChange={(date) => {
                          setFormData({ ...formData, date });
                          setTimeConflictError(""); // Clear error when date changes
                        }}
                        label="Date"
                        minDate={new Date()}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Start Time
                      </label>
                      <select
                        value={formData.startTime}
                        onChange={(e) => {
                          setFormData({ ...formData, startTime: e.target.value });
                          setTimeConflictError(""); // Clear error when time changes
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                      >
                        <option value="">Select</option>
                        {getAvailableStartTimeSlots().map((time) => (
                          <option key={time} value={time}>
                            {time}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        End Time
                      </label>
                      <select
                        value={formData.endTime}
                        onChange={(e) => {
                          setFormData({ ...formData, endTime: e.target.value });
                          setTimeConflictError(""); // Clear error when time changes
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                      >
                        <option value="">Select</option>
                        {getAvailableEndTimeSlots().map((time) => (
                          <option key={time} value={time}>
                            {time}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDatePicker(false)}
                    className="mt-4 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark"
                  >
                    Done
                  </button>
                </div>
              )}

              {/* Time Conflict Error */}
              {timeConflictError && (
                <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-600">{timeConflictError}</p>
                </div>
              )}
            </div>

            {/* Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Notes (max 500 characters)
              </label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={4}
                maxLength={500}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              />
              <p className="text-sm text-gray-500 mt-1">
                {formData.notes.length}/500 characters
              </p>
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">{error}</div>
            )}

            <div className="flex space-x-4">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-primary hover:bg-primary-dark text-white font-semibold py-2 rounded-lg transition disabled:opacity-50"
              >
                {loading ? "Creating..." : "Create Appointment"}
              </button>
              <button
                type="button"
                onClick={() => router.back()}
                className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold py-2 rounded-lg transition"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

