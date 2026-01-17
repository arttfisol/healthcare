# Healthcare Management System

A modern healthcare management system built with Next.js, TypeScript, and Tailwind CSS with comprehensive role-based access control and API security.

## Features

### Core Features
- **Authentication**: Cookie-based login system with role-based access control
- **Patient Management**: Create, view, search, and update patients with validation
- **Appointment Management**: Create, view, filter, and manage appointments with time conflict detection
- **API Layer Protection**: Secure Next.js API routes with permission checks
- **Real-time Validation**: Client-side and server-side validation for data integrity
- **Time Conflict Prevention**: Automatic detection of scheduling conflicts for clinicians

### Role-based Permissions

#### Admin
- Full access to all features
- Create and edit patients
- Create and edit all appointment fields
- View all appointments

#### Clinician
- Create patients and appointments
- View only their own appointments (filtered automatically)
- Edit appointment status and reason only
- Cannot view or edit other clinicians' appointments

#### Receptionist
- View all appointments
- Edit appointment details: patient, staff, time, and notes
- Cannot edit appointment status or reason
- View all patients

## Getting Started

### Prerequisites

- Node.js 18+ installed
- npm or yarn package manager

### Installation

1. Clone the repository or navigate to the project directory

2. Install dependencies:
```bash
npm install
```

### Running the Application

1. Start the JSON Server (API backend) in one terminal:
```bash
npm run api
```
This will start the API server at `http://localhost:4050`

2. Start the Next.js development server in another terminal:
```bash
npm run dev
```
This will start the application at `http://localhost:3000`

3. Open your browser and navigate to `http://localhost:3000`



## Project Structure

```
healthcare/
├── app/                      # Next.js app directory
│   ├── (dashboard)/         # Protected dashboard routes
│   │   ├── appointments/    # Appointment pages
│   │   │   ├── [id]/       # Appointment detail/edit
│   │   │   ├── new/        # Create appointment
│   │   │   └── page.tsx    # Appointments list
│   │   ├── patients/        # Patient pages
│   │   │   ├── [id]/       # Patient detail/edit
│   │   │   ├── new/        # Create patient
│   │   │   └── page.tsx    # Patients list
│   │   └── layout.tsx      # Dashboard layout with sidebar
│   ├── api/                # API routes (Next.js API layer)
│   │   ├── appointments/   # Appointment API endpoints
│   │   │   ├── [id]/      # GET, PUT /api/appointments/:id
│   │   │   └── route.ts   # GET, POST /api/appointments
│   │   ├── patients/      # Patient API endpoints
│   │   │   ├── [id]/      # GET, PUT /api/patients/:id
│   │   │   └── route.ts   # GET, POST /api/patients
│   │   └── staffs/        # Staff API endpoints
│   │       └── route.ts   # GET /api/staffs
│   ├── login/             # Login page
│   ├── globals.css        # Global styles
│   └── layout.tsx         # Root layout
├── components/            # React components
│   ├── DatePicker.tsx    # Custom date picker component
│   └── Sidebar.tsx       # Sidebar navigation
├── lib/                  # Utility libraries
│   ├── api.ts           # Client-side API functions
│   ├── auth.ts          # Authentication utilities
│   ├── permissions.ts   # Permission helper functions
│   └── utils.ts         # Helper functions
├── types/               # TypeScript type definitions
│   └── index.ts
├── middleware.ts        # Next.js middleware for auth
├── db.json             # JSON Server database
└── package.json        # Dependencies and scripts
```

## Pages

### Login (`/login`)
- Username and password input
- Forget password link (mock)
- Authentication via API

### Patients (`/patients`)
- List all patients with pagination (10 per page)
- Search by first name
- Create new patient (Admin/Clinician only)
- View patient details and appointment history
- Edit patient information with validation:
  - First name: 3-50 characters (required)
  - Last name: 3-50 characters (required)
  - Gender and date of birth (required)

### Appointments (`/appointments`)
- List all appointments with pagination (10 per page)
- Filter by:
  - Status (ALL, PENDING, SCHEDULED, COMPLETED, CANCELED)
  - Date range with date picker (default: today to +30 days)
  - Clinician (Admin/Reception only; Clinicians see only their own)
- Line chart showing appointment count per day
- Create new appointment (Admin/Clinician only) with:
  - Patient search with autocomplete
  - Clinician selection (clinicians only)
  - Date and time slots (9:00-16:00, 15-minute intervals)
  - **Time conflict detection**: Prevents scheduling appointments that overlap with existing PENDING/SCHEDULED appointments
  - **Past time prevention**: Cannot select time slots in the past for today's date
  - Notes field (max 500 characters)
- View and edit appointment details with:
  - **Role-based field permissions**:
    - Admin: Can edit all fields
    - Clinician: Can edit status and reason only
    - Reception: Can edit patient, staff, time, and notes only
  - **Real-time conflict checking**: Automatically validates time conflicts when changing clinician, date, time, or status
  - **Smart validation**: Only checks conflicts for PENDING/SCHEDULED appointments; COMPLETED/CANCELED appointments skip conflict checks

## API Architecture

### JSON Server (Backend Database)
Base URL: `http://localhost:4050`

Direct access to the database:
- `GET /staffs?username=...&password=...` - Authentication
- `GET /patients` - Raw patient data
- `GET /appointments` - Raw appointment data
- `GET /staffs?role=...` - Staff data by role

### Next.js API Routes (Protected Layer)
Base URL: `http://localhost:3000/api`

All API routes are protected with authentication and role-based permissions:

#### Patients API
- `GET /api/patients` - List patients (authenticated users only)
- `GET /api/patients/:id` - Get patient details (authenticated users only)
- `POST /api/patients` - Create patient
  - **Permission**: Admin, Clinician only
  - **Validation**: firstName and lastName must be 3-50 characters
- `PUT /api/patients/:id` - Update patient
  - **Permission**: Admin, Clinician only
  - **Validation**: firstName and lastName must be 3-50 characters

#### Appointments API
- `GET /api/appointments` - List appointments
  - **Filter**: Clinicians automatically see only their own appointments
  - **Permission**: All authenticated users
- `GET /api/appointments/:id` - Get appointment details
  - **Permission**: All authenticated users
  - **Filter**: Clinicians can only view their own appointments
- `POST /api/appointments` - Create appointment
  - **Permission**: Admin, Clinician only
  - **Validation**: 
    - Reason and notes must not exceed 500 characters
    - Time conflict check for PENDING/SCHEDULED appointments
- `PUT /api/appointments/:id` - Update appointment
  - **Permission**: All authenticated users (field-level permissions apply)
  - **Field Permissions**:
    - Admin: Can update all fields
    - Clinician: Can update status and reason only (own appointments only)
    - Reception: Can update patientId, staffId, startTime, endTime, and notes
  - **Validation**:
    - Reason and notes must not exceed 500 characters
    - Time conflict check for PENDING/SCHEDULED appointments
    - Filtered updates based on user role

#### Staffs API
- `GET /api/staffs` - List staff (authenticated users only)
  - Used for dropdown selections in appointment forms

## Key Features Details

### Data Validation
- **Patient Names**: 3-50 characters (enforced on both client and server)
- **Appointment Notes/Reason**: 0-500 characters with character counter
- **Date of Birth**: Must be in the past (patient creation)
- **Appointment Times**: Must be in 15-minute intervals between 9:00 AM and 4:00 PM

### Time Conflict Detection
- Automatically checks for scheduling conflicts when:
  - Creating a new appointment
  - Editing an existing appointment (time, clinician, or status change)
  - Changing appointment status to PENDING or SCHEDULED
- **Conflict Rules**:
  - Only checks against appointments with status PENDING or SCHEDULED
  - COMPLETED and CANCELED appointments do not cause conflicts
  - Cannot create/update to have overlapping time slots for the same clinician
  - Real-time validation with 100ms debounce for immediate feedback
- **Smart Prevention**:
  - Past time slots are automatically filtered out for today's date
  - End time must be after start time

### Security Features
- **Authentication Middleware**: Protects all dashboard routes
- **API Layer Protection**: All API endpoints validate user authentication
- **Role-based Authorization**: Server-side permission checks on create/update operations
- **Field-level Permissions**: Backend filters allowed fields based on user role
- **Cookie-based Sessions**: Secure session management with 24-hour expiry

## Technologies Used

- **Next.js 15** - React framework with App Router
- **TypeScript** - Type safety and better developer experience
- **Tailwind CSS** - Utility-first CSS framework
- **JSON Server** - Mock REST API backend
- **date-fns** - Modern date utility library
- **Cookie-based Authentication** - Lightweight session management
- **Next.js Middleware** - Route protection and authentication
- **Next.js API Routes** - Secure backend API layer

## Development

To build for production:
```bash
npm run build
npm start
```

To run linting:
```bash
npm run lint
```

