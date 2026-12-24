import { create } from 'zustand'
import type { AttendanceRecord, LeaveRequest, Division, Position, ApprovalConfig, OfficeLocation, User } from '@/types'
import {
  MOCK_ATTENDANCE, MOCK_LEAVES, MOCK_DIVISIONS, MOCK_POSITIONS,
  MOCK_APPROVAL_CONFIGS, MOCK_OFFICE_LOCATIONS, MOCK_USERS,
} from '@/mock/data'

interface ClockState {
  isClockedIn: boolean
  clockInTime: Date | null
  clockInType: 'WFO' | 'WFA' | null
}

interface AppState extends ClockState {
  users: User[]
  attendance: AttendanceRecord[]
  leaves: LeaveRequest[]
  divisions: Division[]
  positions: Position[]
  approvalConfigs: ApprovalConfig[]
  officeLocations: OfficeLocation[]

  // Clock actions
  clockIn: (type: 'WFO' | 'WFA') => void
  clockOut: () => AttendanceRecord

  // Attendance
  addAttendance: (record: AttendanceRecord) => void

  // Leave
  addLeave: (leave: LeaveRequest) => void
  updateLeaveStatus: (id: number, status: 'approved' | 'rejected' | 'cancelled') => void

  // HR: Users
  addUser: (user: User) => void
  removeUser: (id: number) => void

  // HR: Division
  addDivision: (div: Division) => void
  updateDivision: (div: Division) => void
  removeDivision: (id: number) => void

  // HR: Position
  addPosition: (pos: Position) => void
  removePosition: (id: number) => void

  // HR: Office Location
  addLocation: (loc: OfficeLocation) => void
  updateLocation: (loc: OfficeLocation) => void
  removeLocation: (id: number) => void

  // HR: Approval Config
  updateApprovalConfig: (config: ApprovalConfig) => void
}

export const useAppStore = create<AppState>()((set, get) => ({
  isClockedIn: false,
  clockInTime: null,
  clockInType: null,

  users: import.meta.env.DEV ? [...MOCK_USERS] : [],
  attendance: [...MOCK_ATTENDANCE],
  leaves: [...MOCK_LEAVES],
  divisions: [...MOCK_DIVISIONS],
  positions: [...MOCK_POSITIONS],
  approvalConfigs: [...MOCK_APPROVAL_CONFIGS],
  officeLocations: [...MOCK_OFFICE_LOCATIONS],

  clockIn: (type) => set({ isClockedIn: true, clockInTime: new Date(), clockInType: type }),

  clockOut: () => {
    const { clockInTime, clockInType } = get()
    const now = new Date()
    const elapsed = clockInTime ? Math.floor((now.getTime() - clockInTime.getTime()) / 1000) : 0
    const h = Math.floor(elapsed / 3600)
    const m = Math.floor((elapsed % 3600) / 60)
    const record: AttendanceRecord = {
      id: Date.now(),
      userId: 0, // will be overridden by the component
      date: now.toISOString().slice(0, 10),
      clockIn: clockInTime?.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) ?? null,
      clockOut: now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      type: clockInType,
      status: 'present',
      workHours: `${h}j ${m}m`,
      isWithinRadius: clockInType === 'WFO',
    }
    set({ isClockedIn: false, clockInTime: null, clockInType: null })
    return record
  },

  addAttendance: (record) =>
    set((s) => ({ attendance: [record, ...s.attendance] })),

  addLeave: (leave) =>
    set((s) => ({ leaves: [leave, ...s.leaves] })),

  updateLeaveStatus: (id, status) =>
    set((s) => ({
      leaves: s.leaves.map((l) => (l.id === id ? { ...l, status } : l)),
    })),

  addUser: (user) => set((s) => ({ users: [...s.users, user] })),
  removeUser: (id) => set((s) => ({ users: s.users.filter((u) => u.id !== id) })),

  addDivision: (div) => set((s) => ({ divisions: [...s.divisions, div] })),
  updateDivision: (div) => set((s) => ({ divisions: s.divisions.map((d) => (d.id === div.id ? div : d)) })),
  removeDivision: (id) => set((s) => ({ divisions: s.divisions.filter((d) => d.id !== id) })),

  addPosition: (pos) => set((s) => ({ positions: [...s.positions, pos] })),
  removePosition: (id) => set((s) => ({ positions: s.positions.filter((p) => p.id !== id) })),

  addLocation: (loc) => set((s) => ({ officeLocations: [...s.officeLocations, loc] })),
  updateLocation: (loc) => set((s) => ({ officeLocations: s.officeLocations.map((l) => (l.id === loc.id ? loc : l)) })),
  removeLocation: (id) => set((s) => ({ officeLocations: s.officeLocations.filter((l) => l.id !== id) })),

  updateApprovalConfig: (config) =>
    set((s) => ({
      approvalConfigs: s.approvalConfigs.some((c) => c.divisionId === config.divisionId)
        ? s.approvalConfigs.map((c) => (c.divisionId === config.divisionId ? config : c))
        : [...s.approvalConfigs, config],
    })),
}))
