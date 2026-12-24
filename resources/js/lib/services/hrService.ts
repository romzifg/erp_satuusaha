import { api } from '../api'

// ─── Types ────────────────────────────────────────────────────────────────────
export interface HRUser {
    id: number
    name: string
    email: string
    role: 'USER' | 'HR'
    avatarUrl: string | null
    phone: string | null
    joinDate: string | null
    isActive: boolean
    division: { id: number; name: string } | null
    position: { id: number; name: string } | null
}

export interface HRLeave {
    id: number
    userId: number
    leaveType: string
    startDate: string
    endDate: string
    totalDays: number
    reason: string
    status: 'pending' | 'approved' | 'rejected' | 'cancelled'
    submittedAt: string
    currentApprovalLevel: number
    user?: HRUser
    approvals?: HRApproval[]
    type?: LeaveTypeMaster
}

export interface LeaveTypeMaster {
    code: string
    name: string
    description: string | null
    requiresQuota: boolean
    alwaysAvailable: boolean
    isPaid: boolean
    isSystem: boolean
    isActive: boolean
}

export interface EmployeeLeaveQuota extends LeaveTypeMaster {
    balance: { id: number; totalDays: number; usedDays: number; remainingDays: number } | null
}

export interface HRApproval {
    id: number
    approvalLevel: number
    approvalRole: string
    status: 'waiting' | 'pending' | 'approved' | 'rejected'
    notes: string | null
    actedAt: string | null
    approver?: { id: number; name: string } | null
}

export interface HRAttendance {
    id: number
    date: string
    clockInTime: string | null
    clockOutTime: string | null
    workType: 'WFO' | 'WFA' | null
    status: 'present' | 'absent' | 'late' | 'leave'
    workDurationMinutes: number | null
    isWithinRadius: boolean | null
    user?: HRUser
}

export interface Division {
    id: number
    name: string
    description: string | null
    isActive: boolean
    positions?: Position[]
}

export interface Position {
    id: number
    name: string
    divisionId: number
    isActive: boolean
    division?: { id: number; name: string }
}

export interface OfficeLocation {
    id: number
    name: string
    latitude: number
    longitude: number
    radiusMeters: number
    isActive: boolean
}

export interface ApprovalLevel {
    levelOrder: number
    roleLabel: string
    approverUserId?: number | null
}

export interface ReportSummary {
    totalUsers: number
    presentToday: number
    absentToday: number
    wfaToday: number
    pendingLeaves: number
    divisions: number
}

export interface AttendanceReport {
    summary: {
        total: number
        present: number
        absent: number
        late: number
        wfo: number
        wfa: number
        attendanceRate: number
    }
    byDivision: {
        divisionId: number
        divisionName: string
        total: number
        present: number
        attendanceRate: number
    }[]
}

export interface LeaveReport {
    summary: { total: number; approved: number; pending: number; rejected: number }
    byType: { type: string; count: number; totalDays: number }[]
}

// ─── HR Service ───────────────────────────────────────────────────────────────
export const hrService = {
    // Dashboard
    async getSummary(): Promise<ReportSummary> {
        const { data } = await api.get('/reports/summary')
        return data.data
    },

    async getTodayAttendance(): Promise<HRAttendance[]> {
        const today = new Date().toISOString().slice(0, 10)
        const { data } = await api.get('/attendance/hr', {
            params: { date: today, limit: 100 },
        })
        return data.data
    },

    async getPendingLeaves(limit = 5): Promise<HRLeave[]> {
        const { data } = await api.get('/leaves/hr', {
            params: { status: 'pending', limit },
        })
        return data.data
    },

    // Users
    async getUsers(params?: { search?: string; divisionId?: number; page?: number; limit?: number }) {
        const { data } = await api.get('/users', { params: { limit: 50, ...params } })
        return { data: data.data as HRUser[], meta: data.meta }
    },

    async createUser(dto: {
        name: string; email: string; password: string
        role?: string; divisionId?: number; positionId?: number; phone?: string
    }): Promise<HRUser> {
        const { data } = await api.post('/users', dto)
        return data.data
    },

    async updateUser(id: number, dto: Partial<HRUser>): Promise<HRUser> {
        const { data } = await api.put(`/users/${id}`, dto)
        return data.data
    },

    async deactivateUser(id: number): Promise<void> {
        await api.delete(`/users/${id}`)
    },

    // Leaves
    async getLeaves(params?: { status?: string; page?: number; limit?: number }) {
        const { data } = await api.get('/leaves/hr', { params: { limit: 30, ...params } })
        return { data: data.data as HRLeave[], meta: data.meta }
    },

    async approveLeave(id: number, notes?: string): Promise<HRLeave> {
        const { data } = await api.post(`/leaves/hr/${id}/approve`, { notes })
        return data.data
    },

    async rejectLeave(id: number, notes?: string): Promise<HRLeave> {
        const { data } = await api.post(`/leaves/hr/${id}/reject`, { notes })
        return data.data
    },

    async getLeaveTypes(): Promise<LeaveTypeMaster[]> {
        const { data } = await api.get('/leave-types/hr')
        return data.data
    },

    async createLeaveType(dto: { code?: string; name: string; description?: string; requiresQuota: boolean; isPaid: boolean }): Promise<LeaveTypeMaster> {
        const { data } = await api.post('/leave-types/hr', dto)
        return data.data
    },

    async updateLeaveType(code: string, dto: Partial<LeaveTypeMaster>): Promise<LeaveTypeMaster> {
        const { data } = await api.put(`/leave-types/hr/${code}`, dto)
        return data.data
    },

    async archiveLeaveType(code: string): Promise<void> {
        await api.delete(`/leave-types/hr/${code}`)
    },

    async getEmployeeLeaveQuotas(userId: number, year: number): Promise<EmployeeLeaveQuota[]> {
        const { data } = await api.get(`/leave-types/hr/users/${userId}/quotas`, { params: { year } })
        return data.data
    },

    async setEmployeeLeaveQuota(userId: number, code: string, year: number, totalDays: number): Promise<void> {
        await api.put(`/leave-types/hr/users/${userId}/quotas/${code}`, { year, totalDays })
    },

    // Attendance
    async getAttendance(params?: {
        page?: number; limit?: number
        month?: string; status?: string; divisionId?: number
    }) {
        const { data } = await api.get('/attendance/hr', { params: { limit: 30, ...params } })
        return { data: data.data as HRAttendance[], meta: data.meta }
    },

    // Divisions
    async getDivisions(): Promise<Division[]> {
        const { data } = await api.get('/divisions')
        return data.data
    },

    async createDivision(dto: { name: string; description?: string }): Promise<Division> {
        const { data } = await api.post('/divisions', dto)
        return data.data
    },

    async updateDivision(id: number, dto: { name?: string; description?: string }): Promise<Division> {
        const { data } = await api.put(`/divisions/${id}`, dto)
        return data.data
    },

    async deleteDivision(id: number): Promise<void> {
        await api.delete(`/divisions/${id}`)
    },

    // Positions
    async getPositions(divisionId?: number): Promise<Position[]> {
        const { data } = await api.get('/positions', {
            params: divisionId ? { divisionId } : undefined,
        })
        return data.data
    },

    async createPosition(dto: { name: string; divisionId: number }): Promise<Position> {
        const { data } = await api.post('/positions', dto)
        return data.data
    },

    async updatePosition(id: number, dto: { name?: string; divisionId?: number }): Promise<Position> {
        const { data } = await api.put(`/positions/${id}`, dto)
        return data.data
    },

    async deletePosition(id: number): Promise<void> {
        await api.delete(`/positions/${id}`)
    },

    // Locations
    async getLocations(): Promise<OfficeLocation[]> {
        const { data } = await api.get('/locations/all')
        return data.data
    },

    async createLocation(dto: {
        name: string; latitude: number; longitude: number; radiusMeters: number
    }): Promise<OfficeLocation> {
        const { data } = await api.post('/locations', dto)
        return data.data
    },

    async updateLocation(id: number, dto: Partial<OfficeLocation>): Promise<OfficeLocation> {
        const { data } = await api.put(`/locations/${id}`, dto)
        return data.data
    },

    async deleteLocation(id: number): Promise<void> {
        await api.delete(`/locations/${id}`)
    },

    // Approvals
    async getApprovalConfigs(): Promise<(Division & { approvalConfigs: ApprovalLevel[] })[]> {
        const { data } = await api.get('/approvals')
        return data.data
    },

    async updateApprovalConfig(divisionId: number, levels: ApprovalLevel[]): Promise<void> {
        await api.put(`/approvals/${divisionId}`, { levels })
    },

    // Reports
    async getAttendanceReport(params: { month?: string; divisionId?: number }): Promise<AttendanceReport> {
        const { data } = await api.get('/reports/attendance', { params })
        return data.data
    },

    async getLeaveReport(params: { month?: string; divisionId?: number }): Promise<LeaveReport> {
        const { data } = await api.get('/reports/leave', { params })
        return data.data
    },
}
