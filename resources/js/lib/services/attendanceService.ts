import { api } from '../api'

export interface ClockInDto {
    workType: 'WFO' | 'WFA'
    lat?: number
    lng?: number
}

export interface AttendanceRecord {
    id: number
    userId: number
    date: string
    clockInTime: string | null
    clockOutTime: string | null
    clockInLat: number | null
    clockInLng: number | null
    workType: 'WFO' | 'WFA' | null
    status: 'present' | 'absent' | 'late' | 'leave'
    isWithinRadius: boolean | null
    workDurationMinutes: number | null
    officeLocation: { id: number; name: string } | null
    clockInPhoto: string | null
    clockOutPhoto: string | null
}

export interface PaginatedResponse<T> {
    data: T[]
    meta: { page: number; limit: number; total: number; totalPages: number }
}

export const attendanceService = {
    async getToday(): Promise<AttendanceRecord | null> {
        const { data } = await api.get('/attendance/today')
        return data.data
    },

    async clockIn(formData: FormData): Promise<AttendanceRecord> {
        const { data } = await api.post('/attendance/clock-in', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
        return data.data
    },

    async clockOut(formData: FormData): Promise<AttendanceRecord> {
        const { data } = await api.post('/attendance/clock-out', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
        return data.data
    },

    async getHistory(params: {
        page?: number
        limit?: number
        month?: string
        status?: string
    }): Promise<PaginatedResponse<AttendanceRecord>> {
        const { data } = await api.get('/attendance/history', { params })
        return { data: data.data, meta: data.meta }
    },

    async getLocations(): Promise<any[]> {
        const { data } = await api.get('/locations')
        return data.data
    },
}