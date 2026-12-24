import { api } from '../api'
import { attendanceService, type AttendanceRecord } from './attendanceService'

export interface LeaveBalance {
    id: number
    leaveType: string
    totalDays: number
    usedDays: number
}

export interface LeaveRequest {
    id: number
    leaveType: string
    startDate: string
    endDate: string
    totalDays: number
    status: 'pending' | 'approved' | 'rejected' | 'cancelled'
    type?: { code: string; name: string }
}

export interface EligibleLeaveType {
    code: string
    name: string
    requiresQuota: boolean
    alwaysAvailable: boolean
    balance: { totalDays: number; usedDays: number; remainingDays: number } | null
}

export interface DashboardData {
    attendance: AttendanceRecord[]
    leaves: LeaveRequest[]
    balances: LeaveBalance[]
    todayRecord: AttendanceRecord | null
    eligibleTypes: EligibleLeaveType[]
}

export const dashboardService = {
    async getDashboardData(): Promise<DashboardData> {
        const month = new Date().toISOString().slice(0, 7)

        const [attendanceRes, leavesRes, balancesRes, eligibleTypesRes, todayRecord] = await Promise.all([
            api.get('/attendance/history', { params: { month, limit: 30 } }),
            api.get('/leaves', { params: { limit: 5 } }),
            api.get('/leaves/balances'),
            api.get('/leave-types/eligible'),
            attendanceService.getToday(),
        ])

        return {
            attendance: attendanceRes.data.data,
            leaves: leavesRes.data.data,
            balances: balancesRes.data.data,
            todayRecord,
            eligibleTypes: eligibleTypesRes.data.data,
        }
    },
}
