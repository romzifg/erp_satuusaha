import type { User, Division, Position, ApprovalConfig, AttendanceRecord, LeaveRequest, OfficeLocation } from '@/types'

export const MOCK_USERS: User[] = [
  { id: 1, email: 'user@company.com', name: 'Budi Santoso', role: 'USER', division: { id: 1, name: 'Engineering' }, position: { id: 1, name: 'Frontend Developer' }, phone: '08123456789', joinDate: '2023-01-15', isActive: true, avatarUrl: null },
  { id: 2, email: 'hr@company.com', name: 'Siti Rahayu', role: 'HR', division: { id: 3, name: 'Human Resources' }, position: { id: 4, name: 'HR Manager' }, phone: '08234567890', joinDate: '2022-06-01', isActive: true, avatarUrl: null },
  { id: 3, email: 'dev@company.com', name: 'Ahmad Fauzi', role: 'USER', division: { id: 1, name: 'Engineering' }, position: { id: 2, name: 'Backend Developer' }, phone: '08345678901', joinDate: '2023-03-01', isActive: true, avatarUrl: null },
  { id: 4, email: 'mkt@company.com', name: 'Dewi Putri', role: 'USER', division: { id: 2, name: 'Marketing' }, position: { id: 3, name: 'Marketing Specialist' }, phone: '08456789012', joinDate: '2023-06-15', isActive: true, avatarUrl: null },
]

export const MOCK_DIVISIONS: Division[] = [
  { id: 1, name: 'Engineering', description: 'Software development team' },
  { id: 2, name: 'Marketing', description: 'Marketing & growth' },
  { id: 3, name: 'Human Resources', description: 'People & culture' },
  { id: 4, name: 'Finance', description: 'Finance & accounting' },
]

export const MOCK_POSITIONS: Position[] = [
  { id: 1, name: 'Frontend Developer', divisionId: 1 },
  { id: 2, name: 'Backend Developer', divisionId: 1 },
  { id: 3, name: 'Marketing Specialist', divisionId: 2 },
  { id: 4, name: 'HR Manager', divisionId: 3 },
  { id: 5, name: 'Finance Analyst', divisionId: 4 },
]

export const MOCK_APPROVAL_CONFIGS: ApprovalConfig[] = [
  { divisionId: 1, levels: [{ order: 1, label: 'responsible' }, { order: 2, label: 'manager' }, { order: 3, label: 'hr' }] },
  { divisionId: 2, levels: [{ order: 1, label: 'responsible' }, { order: 2, label: 'hr' }] },
  { divisionId: 3, levels: [{ order: 1, label: 'responsible' }] },
  { divisionId: 4, levels: [{ order: 1, label: 'responsible' }, { order: 2, label: 'manager' }, { order: 3, label: 'director' }, { order: 4, label: 'hr' }] },
]

export const MOCK_ATTENDANCE: AttendanceRecord[] = [
  { id: 1, userId: 1, date: '2026-02-28', clockIn: '08:02', clockOut: '17:05', type: 'WFO', status: 'present', workHours: '9j 3m', isWithinRadius: true },
  { id: 2, userId: 1, date: '2026-02-27', clockIn: '08:15', clockOut: '17:00', type: 'WFA', status: 'present', workHours: '8j 45m', isWithinRadius: null },
  { id: 3, userId: 1, date: '2026-02-26', clockIn: null,    clockOut: null,    type: null,  status: 'absent',  workHours: '-', isWithinRadius: null },
  { id: 4, userId: 1, date: '2026-02-25', clockIn: '08:00', clockOut: '17:10', type: 'WFO', status: 'present', workHours: '9j 10m', isWithinRadius: true },
  { id: 5, userId: 1, date: '2026-02-24', clockIn: '09:05', clockOut: '17:00', type: 'WFA', status: 'late',    workHours: '7j 55m', isWithinRadius: null },
  { id: 6, userId: 3, date: '2026-02-28', clockIn: '08:10', clockOut: '17:00', type: 'WFO', status: 'present', workHours: '8j 50m', isWithinRadius: true },
  { id: 7, userId: 4, date: '2026-02-28', clockIn: null,    clockOut: null,    type: null,  status: 'absent',  workHours: '-', isWithinRadius: null },
]

export const MOCK_LEAVES: LeaveRequest[] = [
  {
    id: 1, userId: 1, type: 'annual', startDate: '2026-03-10', endDate: '2026-03-12', totalDays: 3,
    reason: 'Liburan keluarga ke Bali', status: 'pending', submittedAt: '2026-03-01',
    approvals: [
      { order: 1, label: 'responsible', approverName: 'Ahmad Fauzi', status: 'pending', actedAt: null, notes: null },
      { order: 2, label: 'manager', approverName: 'Eng Manager', status: 'waiting', actedAt: null, notes: null },
      { order: 3, label: 'hr', approverName: 'Siti Rahayu', status: 'waiting', actedAt: null, notes: null },
    ],
  },
  {
    id: 2, userId: 1, type: 'sick', startDate: '2026-02-20', endDate: '2026-02-20', totalDays: 1,
    reason: 'Demam dan flu', status: 'approved', submittedAt: '2026-02-20',
    approvals: [
      { order: 1, label: 'responsible', approverName: 'Ahmad Fauzi', status: 'approved', actedAt: '2026-02-20', notes: 'Get well soon' },
    ],
  },
  {
    id: 3, userId: 3, type: 'annual', startDate: '2026-03-05', endDate: '2026-03-07', totalDays: 3,
    reason: 'Acara keluarga di kampung', status: 'pending', submittedAt: '2026-02-28',
    approvals: [
      { order: 1, label: 'responsible', approverName: 'Tech Lead', status: 'pending', actedAt: null, notes: null },
      { order: 2, label: 'manager', approverName: 'Eng Manager', status: 'waiting', actedAt: null, notes: null },
    ],
  },
]

export const MOCK_OFFICE_LOCATIONS: OfficeLocation[] = [
  { id: 1, name: 'Kantor Pusat Jakarta', lat: -6.2088, lng: 106.8456, radiusMeters: 100, isActive: true },
]
