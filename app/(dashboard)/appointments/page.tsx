"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { getAppointments, getAppointmentsForGraph, getStaffs } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { Appointment, User, Staff } from "@/types";
import { formatDateTimeRange } from "@/lib/utils";
import { format, subDays, eachDayOfInterval, startOfMonth, endOfMonth, addMonths, subMonths, isSameMonth, isSameDay, getDay } from "date-fns";
import DatePicker from "@/components/DatePicker";

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [graphData, setGraphData] = useState<Appointment[]>([]);
  const [staffs, setStaffs] = useState<Staff[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("ALL");
  const [staffId, setStaffId] = useState("ALL");
  const [startDate, setStartDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [endDate, setEndDate] = useState(format(subDays(new Date(), -30), "yyyy-MM-dd"));
  const [tempStatus, setTempStatus] = useState("ALL");
  const [tempStaffId, setTempStaffId] = useState("ALL");
  const [tempStartDate, setTempStartDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [tempEndDate, setTempEndDate] = useState(format(subDays(new Date(), -30), "yyyy-MM-dd"));
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  
  const [staffSearch, setStaffSearch] = useState("All");
  const [showStaffDropdown, setShowStaffDropdown] = useState(false);
  const staffDropdownRef = useRef<HTMLDivElement>(null);
  
  // Tab state
  const [activeTab, setActiveTab] = useState<"monthly" | "list">("monthly");
  
  // Calendar states
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [calendarStatus, setCalendarStatus] = useState("ALL");
  const [calendarStaffId, setCalendarStaffId] = useState("ALL");
  const [calendarStaffSearch, setCalendarStaffSearch] = useState("All");
  const [showCalendarStaffDropdown, setShowCalendarStaffDropdown] = useState(false);
  const [calendarData, setCalendarData] = useState<Appointment[]>([]);
  const calendarStaffDropdownRef = useRef<HTMLDivElement>(null);
  
  const router = useRouter();

  const limit = 10;

  useEffect(() => {
    const currentUser = getUser();
    setUser(currentUser);
    loadStaffs();
    
    // Set staff search for clinician (both calendar and list)
    if (currentUser?.role === "clinician") {
      setCalendarStaffId(currentUser.id);
      setCalendarStaffSearch(currentUser.username);
      setTempStaffId(currentUser.id);
      setStaffSearch(currentUser.username);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (staffDropdownRef.current && !staffDropdownRef.current.contains(event.target as Node)) {
        setShowStaffDropdown(false);
      }
      if (calendarStaffDropdownRef.current && !calendarStaffDropdownRef.current.contains(event.target as Node)) {
        setShowCalendarStaffDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [page, status, staffId, startDate, endDate, user]);

  useEffect(() => {
    loadCalendarData();
  }, [calendarMonth, calendarStatus, calendarStaffId, user]);

  const handleSearch = () => {
    setStatus(tempStatus);
    setStaffId(tempStaffId);
    setStartDate(tempStartDate);
    setEndDate(tempEndDate);
    setPage(1);
  };

  const loadStaffs = async () => {
    try {
      const data = await getStaffs("clinician");
      setStaffs(data);
    } catch (error) {
      console.error("Error loading staffs:", error);
    }
  };

  const loadCalendarData = async () => {
    if (!user) return;
    
    try {
      const startOfMonthDate = startOfMonth(calendarMonth);
      const endOfMonthDate = endOfMonth(calendarMonth);
      
      const filter: any = {
        status: calendarStatus !== "ALL" ? calendarStatus : undefined,
        startDate: new Date(format(startOfMonthDate, "yyyy-MM-dd") + "T00:00:00+07:00").toISOString(),
        endDate: new Date(format(endOfMonthDate, "yyyy-MM-dd") + "T23:59:59+07:00").toISOString(),
        staffId: user.role === "clinician" ? user.id : (calendarStaffId !== "ALL" ? calendarStaffId : undefined),
      };

      const data = await getAppointmentsForGraph(filter);
      setCalendarData(data);
    } catch (error) {
      console.error("Error loading calendar data:", error);
    }
  };

  const loadAppointments = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const params = {
        page,
        limit,
        status: status !== "ALL" ? status : undefined,
        startDate: startDate ? new Date(startDate + "T00:00:00+07:00").toISOString() : undefined,
        endDate: endDate ? new Date(endDate + "T23:59:59+07:00").toISOString() : undefined,
        staffId: user.role === "clinician" ? user.id : (staffId !== "ALL" ? staffId : undefined),
      };

      const [appointmentData, graphDataResult] = await Promise.all([
        getAppointments(params),
        getAppointmentsForGraph({
          status: status !== "ALL" ? status : undefined,
          startDate: startDate ? new Date(startDate + "T00:00:00+07:00").toISOString() : undefined,
          endDate: endDate ? new Date(endDate + "T23:59:59+07:00").toISOString() : undefined,
          staffId: user.role === "clinician" ? user.id : (staffId !== "ALL" ? staffId : undefined),
        }),
      ]);

      setAppointments(appointmentData.data);
      setTotal(appointmentData.total);
      setGraphData(graphDataResult);
    } catch (error) {
      console.error("Error loading appointments:", error);
    } finally {
      setLoading(false);
    }
  };

  const totalPages = Math.ceil(total / limit);

  const canCreate = user && (user.role === "admin" || user.role === "clinician");

  // Calculate graph data points grouped by status
  const getGraphData = () => {
    if (!startDate || !endDate) return { dates: [], series: [] };
    
    // Create all dates in range
    const start = new Date(startDate);
    const end = new Date(endDate);
    const allDates = eachDayOfInterval({ start, end });
    
    // Determine which statuses to show
    const statusesToShow = status === "ALL" 
      ? ["PENDING", "SCHEDULED", "COMPLETED", "CANCELED"]
      : [status];
    
    // Count appointments per day per status
    const countsMap = new Map<string, Map<string, number>>();
    
    graphData.forEach((apt) => {
      const dateKey = format(new Date(apt.startTime), "yyyy-MM-dd");
      if (!countsMap.has(dateKey)) {
        countsMap.set(dateKey, new Map());
      }
      const statusMap = countsMap.get(dateKey)!;
      statusMap.set(apt.status, (statusMap.get(apt.status) || 0) + 1);
    });
    
    // Prepare dates
    const dates = allDates.map((dateObj) => ({
      dateKey: format(dateObj, "yyyy-MM-dd"),
      display: format(dateObj, "MMM d"),
      full: format(dateObj, "MMM dd, yyyy"),
    }));
    
    // Prepare series data for each status
    const series = statusesToShow.map((statusName) => {
      const data = allDates.map((dateObj) => {
        const dateKey = format(dateObj, "yyyy-MM-dd");
        const statusMap = countsMap.get(dateKey);
        return statusMap?.get(statusName) || 0;
      });
      
      return {
        status: statusName,
        data,
        color: getStatusColor(statusName),
      };
    });
    
    return { dates, series };
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "COMPLETED": return "#10b981"; // green-500
      case "SCHEDULED": return "#3b82f6"; // blue-500
      case "PENDING": return "#f59e0b";   // amber-500
      case "CANCELED": return "#ef4444";  // red-500
      default: return "#6b7280";          // gray-500
    }
  };

  const graphData2 = getGraphData();

  // Get calendar days
  const getCalendarDays = () => {
    const start = startOfMonth(calendarMonth);
    const end = endOfMonth(calendarMonth);
    const days = eachDayOfInterval({ start, end });
    
    // Get first day of month (0 = Sunday, 1 = Monday, etc.)
    const firstDayOfWeek = getDay(start);
    const emptyDays = Array(firstDayOfWeek).fill(null);
    
    return { emptyDays, days };
  };

  // Get colors for clinicians (consistent colors)
  const getClinicianColor = (staffId: string) => {
    const index = staffs.findIndex(s => s.id === staffId);
    const colors = [
      "bg-blue-100 text-blue-800",
      "bg-purple-100 text-purple-800",
      "bg-pink-100 text-pink-800",
      "bg-indigo-100 text-indigo-800",
      "bg-teal-100 text-teal-800",
      "bg-orange-100 text-orange-800",
      "bg-cyan-100 text-cyan-800",
      "bg-lime-100 text-lime-800",
    ];
    return colors[index >= 0 ? index % colors.length : 0];
  };

  // Get appointment counts by clinician for a specific date
  const getAppointmentCountsForDate = (date: Date) => {
    const dateKey = format(date, "yyyy-MM-dd");
    const countsMap = new Map<string, { count: number; name: string }>();
    
    calendarData.forEach((apt) => {
      const aptDate = format(new Date(apt.startTime), "yyyy-MM-dd");
      if (aptDate === dateKey) {
        // Use staff info from appointment
        const staffId = apt.staffId || apt.staff?.id;
        const staffName = apt.staff?.username || staffs.find(s => s.id === staffId)?.username || "Unknown";
        
        if (staffId) {
          const existing = countsMap.get(staffId);
          if (existing) {
            existing.count++;
          } else {
            countsMap.set(staffId, {
              count: 1,
              name: staffName,
            });
          }
        }
      }
    });
    
    return Array.from(countsMap.entries()).map(([staffId, data]) => ({
      staffId,
      name: data.name,
      count: data.count,
    }));
  };

  const { emptyDays, days } = getCalendarDays();

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Appointments</h1>
        {canCreate && (
          <button
            onClick={() => router.push("/appointments/new")}
            className="bg-primary hover:bg-primary-dark text-white px-6 py-2 rounded-lg transition"
          >
            + Create Appointment
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow mb-6">
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setActiveTab("monthly")}
            className={`flex-1 px-6 py-4 text-center font-medium transition ${
              activeTab === "monthly"
                ? "text-primary border-b-2 border-primary"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            📅 Monthly View
          </button>
          <button
            onClick={() => setActiveTab("list")}
            className={`flex-1 px-6 py-4 text-center font-medium transition ${
              activeTab === "list"
                ? "text-primary border-b-2 border-primary"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            📋 List View
          </button>
        </div>
      </div>

      {/* Monthly View */}
      {activeTab === "monthly" && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
        {/* Calendar Filters */}
        <div className="flex flex-wrap items-end gap-4 mb-6">
          <div className="flex-1 min-w-[140px]">
            <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
            <select
              value={calendarStatus}
              onChange={(e) => setCalendarStatus(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
            >
              <option value="ALL">All</option>
              <option value="PENDING">Pending</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELED">Canceled</option>
            </select>
          </div>

          <div className="flex-1 min-w-[140px] relative" ref={calendarStaffDropdownRef}>
            <label className="block text-sm font-medium text-gray-700 mb-2">Clinician</label>
            <input
              type="text"
              value={calendarStaffSearch}
              onChange={(e) => {
                if (user?.role !== "clinician") {
                  setCalendarStaffSearch(e.target.value);
                  setShowCalendarStaffDropdown(true);
                }
              }}
              onFocus={() => {
                if (user?.role !== "clinician") {
                  setShowCalendarStaffDropdown(true);
                }
              }}
              onBlur={() => {
                // Reset to previous selection if no match
                setTimeout(() => {
                  if (!showCalendarStaffDropdown) {
                    const currentStaff = staffs.find(s => s.id === calendarStaffId);
                    if (currentStaff) {
                      setCalendarStaffSearch(currentStaff.username);
                    } else if (calendarStaffId === "ALL") {
                      setCalendarStaffSearch("All");
                    }
                  }
                }, 200);
              }}
              placeholder="Search clinician..."
              disabled={user?.role === "clinician"}
              className={`w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none ${
                user?.role === "clinician" ? "bg-gray-100 cursor-not-allowed" : ""
              }`}
            />
            {showCalendarStaffDropdown && user?.role !== "clinician" && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                <div
                  onClick={() => {
                    setCalendarStaffId("ALL");
                    setCalendarStaffSearch("All");
                    setShowCalendarStaffDropdown(false);
                  }}
                  className="px-4 py-2 hover:bg-gray-100 cursor-pointer font-medium"
                >
                  All
                </div>
                {staffs
                  .filter((staff) =>
                    "all".includes(calendarStaffSearch.toLowerCase()) || 
                    staff.username.toLowerCase().includes(calendarStaffSearch.toLowerCase())
                  )
                  .map((staff) => (
                    <div
                      key={staff.id}
                      onClick={() => {
                        setCalendarStaffId(staff.id);
                        setCalendarStaffSearch(staff.username);
                        setShowCalendarStaffDropdown(false);
                      }}
                      className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                    >
                      {staff.username}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>

        {/* Calendar */}
        <div className="border border-gray-200 rounded-lg p-4 max-w-4xl mx-auto">
          {/* Month Navigation */}
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setCalendarMonth(subMonths(calendarMonth, 1))}
              className="p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            
            <h3 className="text-lg font-semibold text-gray-900">
              {format(calendarMonth, "MMMM yyyy")}
            </h3>
            
            <button
              onClick={() => setCalendarMonth(addMonths(calendarMonth, 1))}
              className="p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {/* Day Headers */}
          <div className="grid grid-cols-7 gap-1.5 mb-1.5">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div key={day} className="text-center text-xs font-medium text-gray-500 py-1.5">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Days */}
          <div className="grid grid-cols-7 gap-1.5">
            {emptyDays.map((_, index) => (
              <div key={`empty-${index}`} className="aspect-square" />
            ))}
            
            {days.map((day) => {
              const clinicianCounts = getAppointmentCountsForDate(day);
              const isToday = isSameDay(day, new Date());

              return (
                <div
                  key={day.toString()}
                  className={`h-20 border rounded p-1.5 text-xs ${
                    isToday ? "border-primary border-2" : "border-gray-200"
                  } ${!isSameMonth(day, calendarMonth) ? "opacity-50" : ""}`}
                >
                  <div className="font-medium text-gray-700 mb-0.5">
                    {format(day, "d")}
                  </div>
                  
                  {clinicianCounts.length > 0 && (
                    <div className="space-y-0.5">
                      {clinicianCounts.map((clinician) => (
                        <div
                          key={clinician.staffId}
                          className={`text-[10px] px-0.5 rounded truncate leading-tight ${getClinicianColor(clinician.staffId)}`}
                          title={`${clinician.name}: ${clinician.count}`}
                        >
                          {clinician.name.split(' ')[0]}: {clinician.count}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-3 pt-3 border-t border-gray-200">
            <p className="text-xs text-gray-600 text-center mb-2 font-medium">Clinicians</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {staffs
                .filter(staff => {
                  // Only show clinicians that have appointments in current month
                  return calendarData.some(apt => {
                    const aptStaffId = apt.staffId || apt.staff?.id;
                    return aptStaffId === staff.id;
                  });
                })
                .map((staff) => (
                  <div key={staff.id} className="flex items-center gap-1.5">
                    <div className={`w-3 h-3 rounded ${getClinicianColor(staff.id).split(' ')[0]}`}></div>
                    <span className="text-xs text-gray-600">{staff.username}</span>
                  </div>
                ))}
              {calendarData.length === 0 && (
                <span className="text-xs text-gray-400">No appointments</span>
              )}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* List View */}
      {activeTab === "list" && (
        <>
          {/* Filters */}
          <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[140px]">
            <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
            <select
              value={tempStatus}
              onChange={(e) => setTempStatus(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
            >
              <option value="ALL">All</option>
              <option value="PENDING">Pending</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELED">Canceled</option>
            </select>
          </div>

          {/* Clinician Filter */}
          <div className="flex-1 min-w-[140px] relative" ref={staffDropdownRef}>
            <label className="block text-sm font-medium text-gray-700 mb-2">Clinician</label>
            <input
              type="text"
              value={user?.role === "clinician" ? user.username : staffSearch}
              onChange={(e) => {
                if (user?.role !== "clinician") {
                  setStaffSearch(e.target.value);
                  setShowStaffDropdown(true);
                }
              }}
              onFocus={() => {
                if (user?.role !== "clinician") {
                  setShowStaffDropdown(true);
                }
              }}
              onBlur={() => {
                // Reset to previous selection if no match
                setTimeout(() => {
                  if (!showStaffDropdown) {
                    const currentStaff = staffs.find(s => s.id === tempStaffId);
                    if (currentStaff) {
                      setStaffSearch(currentStaff.username);
                    } else if (tempStaffId === "ALL") {
                      setStaffSearch("All");
                    }
                  }
                }, 200);
              }}
              placeholder="Search clinician..."
              disabled={user?.role === "clinician"}
              className={`w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none ${
                user?.role === "clinician" ? "bg-gray-100 cursor-not-allowed" : ""
              }`}
            />
            {showStaffDropdown && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                {/* All Option */}
                <div
                  onClick={() => {
                    setTempStaffId("ALL");
                    setStaffSearch("All");
                    setShowStaffDropdown(false);
                  }}
                  className="px-4 py-2 hover:bg-gray-100 cursor-pointer font-medium"
                >
                  All
                </div>
                
                {/* Staff List */}
                {staffs
                  .filter((staff) =>
                    "all".includes(staffSearch.toLowerCase()) || 
                    staff.username.toLowerCase().includes(staffSearch.toLowerCase())
                  )
                  .map((staff) => (
                    <div
                      key={staff.id}
                      onClick={() => {
                        setTempStaffId(staff.id);
                        setStaffSearch(staff.username);
                        setShowStaffDropdown(false);
                      }}
                      className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                    >
                      {staff.username}
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-[140px]">
            <DatePicker
              value={tempStartDate}
              onChange={(date) => setTempStartDate(date)}
              label="Start Date"
            />
          </div>
          <div className="flex-1 min-w-[140px]">
            <DatePicker
              value={tempEndDate}
              onChange={(date) => setTempEndDate(date)}
              label="End Date"
            />
          </div>
          <button
            onClick={handleSearch}
            className="px-6 py-2 bg-primary hover:bg-primary-dark text-white font-medium rounded-lg transition flex items-center justify-center space-x-2 whitespace-nowrap"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span className="text-sm">Search</span>
          </button>
        </div>
      </div>

      {/* Graph */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Appointment Statistic</h2>
          {graphData2.series.length > 1 && (
            <div className="flex items-center space-x-4">
              {graphData2.series.map((s) => (
                <div key={s.status} className="flex items-center space-x-2">
                  <div className="w-4 h-0.5" style={{ backgroundColor: s.color }} />
                  <span className="text-xs text-gray-600 capitalize">{s.status.toLowerCase()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="border border-gray-200 rounded-lg p-4">
          {graphData2.dates.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-gray-500">
              No data available
            </div>
          ) : (
            <>
              <div className="relative h-64">
                {/* SVG Line Chart */}
                <svg 
                  className="w-full h-full" 
                  viewBox="0 0 800 240" 
                  preserveAspectRatio="none"
                  onMouseMove={(e) => {
                    const svg = e.currentTarget;
                    const rect = svg.getBoundingClientRect();
                    const x = ((e.clientX - rect.left) / rect.width) * 800;
                    
                    // Find closest date
                    const pointsPerDate = graphData2.dates.length;
                    const closestIndex = Math.round((x / 800) * (pointsPerDate - 1));
                    
                    if (closestIndex >= 0 && closestIndex < graphData2.dates.length) {
                      const date = graphData2.dates[closestIndex];
                      const tooltip = document.getElementById("graph-tooltip");
                      
                      if (tooltip) {
                        const pointX = (closestIndex / (pointsPerDate - 1)) * 800;
                        tooltip.style.display = "block";
                        tooltip.style.left = `${(pointX / 800) * 100}%`;
                        tooltip.style.top = "0%";
                        
                        let tooltipContent = `<div class="bg-gray-800 text-white px-3 py-2 rounded shadow-lg text-sm whitespace-nowrap">
                          <div class="font-semibold mb-1">${date.full}</div>`;
                        
                        graphData2.series.forEach((s) => {
                          const count = s.data[closestIndex];
                          tooltipContent += `<div class="flex items-center justify-between space-x-3">
                            <span class="capitalize">${s.status.toLowerCase()}:</span>
                            <span class="font-medium">${count}</span>
                          </div>`;
                        });
                        
                        tooltipContent += `</div>`;
                        tooltip.innerHTML = tooltipContent;
                      }
                    }
                  }}
                  onMouseLeave={() => {
                    const tooltip = document.getElementById("graph-tooltip");
                    if (tooltip) tooltip.style.display = "none";
                  }}
                >
                  {/* Grid lines */}
                  <line x1="0" y1="0" x2="800" y2="0" stroke="#e5e7eb" strokeWidth="1" />
                  <line x1="0" y1="60" x2="800" y2="60" stroke="#e5e7eb" strokeWidth="1" />
                  <line x1="0" y1="120" x2="800" y2="120" stroke="#e5e7eb" strokeWidth="1" />
                  <line x1="0" y1="180" x2="800" y2="180" stroke="#e5e7eb" strokeWidth="1" />
                  <line x1="0" y1="240" x2="800" y2="240" stroke="#e5e7eb" strokeWidth="1" />
                  
                  {/* Line paths for each status */}
                  {graphData2.series.map((series) => {
                    const maxCount = Math.max(...graphData2.series.flatMap((s) => s.data), 1);
                    
                    return (
                      <polyline
                        key={series.status}
                        points={series.data.map((count, index) => {
                          const x = graphData2.dates.length > 1 
                            ? (index / (graphData2.dates.length - 1)) * 800
                            : 400;
                          const y = 240 - ((count / maxCount) * 220);
                          return `${x},${y}`;
                        }).join(" ")}
                        fill="none"
                        stroke={series.color}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    );
                  })}
                </svg>
                
                {/* Tooltip */}
                <div 
                  id="graph-tooltip" 
                  className="absolute pointer-events-none"
                  style={{ display: "none" }}
                />
              </div>
              
              {/* Labels - Outside graph container */}
              <div className="flex justify-between mt-3 px-2">
                {graphData2.dates.map((date, index) => {
                  const showLabel = graphData2.dates.length <= 10 || 
                                   index % Math.ceil(graphData2.dates.length / 8) === 0 || 
                                   index === graphData2.dates.length - 1;
                  return showLabel ? (
                    <div key={index} className="text-xs text-gray-600">
                      {date.display}
                    </div>
                  ) : <div key={index} />;
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Date & Time
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Patient
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Clinician
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Reason
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Notes
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-6 py-4 text-center text-gray-500">
                  Loading...
                </td>
              </tr>
            ) : appointments.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-4 text-center text-gray-500">
                  No appointments found
                </td>
              </tr>
            ) : (
              appointments.map((appointment) => (
                <tr
                  key={appointment.id}
                  onClick={() => router.push(`/appointments/${appointment.id}`)}
                  className="hover:bg-gray-50 cursor-pointer transition"
                >
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {formatDateTimeRange(appointment.startTime, appointment.endTime)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {appointment.patient
                      ? `${appointment.patient.firstName} ${appointment.patient.lastName}`
                      : "N/A"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {appointment.staff?.username || "N/A"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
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
                  <td className="px-6 py-4 text-sm text-gray-900">
                    {appointment.reason || "-"}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    {appointment.notes || "-"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center space-x-2 mt-6">
              <button
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
                className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Previous
              </button>
              <span className="px-4 py-2 text-gray-700">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage(page + 1)}
                disabled={page === totalPages}
                className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

