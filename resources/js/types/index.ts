export type Role = 'USER' | 'HR'

export interface User {
  id: number
  email: string
  name: string
  role: Role
  division: { id: number; name: string } | null
  position: { id: number; name: string } | null
  phone: string | null
  joinDate: string | null
  isActive: boolean
  avatarUrl: string | null
}

// ─── Division & Position ──────────────────────────────────────────────────────
export interface Division {
  id: number
  name: string
  description?: string
}

export interface Position {
  id: number
  name: string
  divisionId: number
}

// ─── Approval Config ──────────────────────────────────────────────────────────
export interface ApprovalLevel {
  order: number
  label: string
}

export interface ApprovalConfig {
  divisionId: number
  levels: ApprovalLevel[]
}

// ─── Attendance ───────────────────────────────────────────────────────────────
export type WorkType = 'WFO' | 'WFA'
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave'

export interface AttendanceRecord {
  id: number
  userId: number
  date: string
  clockIn: string | null
  clockOut: string | null
  type: WorkType | null
  status: AttendanceStatus
  workHours: string
  isWithinRadius: boolean | null
}

// ─── Leave ────────────────────────────────────────────────────────────────────
export type LeaveType = 'annual' | 'sick' | 'emergency' | 'maternity' | 'paternity' | 'unpaid'
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'
export type ApprovalStatus = 'waiting' | 'pending' | 'approved' | 'rejected'

export interface LeaveApproval {
  order: number
  label: string
  approverName: string
  status: ApprovalStatus
  actedAt: string | null
  notes: string | null
}

export interface LeaveRequest {
  id: number
  userId: number
  type: LeaveType
  startDate: string
  endDate: string
  totalDays: number
  reason: string
  status: LeaveStatus
  submittedAt: string
  approvals: LeaveApproval[]
}

// ─── Office Location ──────────────────────────────────────────────────────────
export interface OfficeLocation {
  id: number
  name: string
  lat: number
  lng: number
  radiusMeters: number
  isActive: boolean
}
