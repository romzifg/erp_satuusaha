import { api } from '../api'

export interface LeaveBalance {
  id: number
  leaveType: string
  totalDays: number
  usedDays: number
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

export interface EligibleLeaveType extends LeaveTypeMaster {
  balance: { id: number; totalDays: number; usedDays: number; remainingDays: number } | null
}

export interface LeaveApproval {
  id: number
  approvalLevel: number
  approvalRole: string
  status: 'waiting' | 'pending' | 'approved' | 'rejected'
  notes: string | null
  actedAt: string | null
  approver?: { id: number; name: string } | null
}

export interface LeaveRequest {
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
  approvals: LeaveApproval[]
  type?: LeaveTypeMaster
}

export interface CreateLeaveDto {
  leaveType: string
  startDate: string
  endDate: string
  reason: string
}

export const leaveService = {
  async getMyLeaves(params?: {
    status?: string
    year?: number
    page?: number
    limit?: number
  }): Promise<{ data: LeaveRequest[]; meta: { totalPages: number } }> {
    const { data } = await api.get('/leaves', { params: { limit: 50, ...params } })
    return { data: data.data, meta: data.meta }
  },

  async getBalances(): Promise<LeaveBalance[]> {
    const { data } = await api.get('/leaves/balances')
    return data.data
  },

  async getEligibleTypes(year = new Date().getFullYear()): Promise<EligibleLeaveType[]> {
    const { data } = await api.get('/leave-types/eligible', { params: { year } })
    return data.data
  },

  async create(dto: CreateLeaveDto): Promise<LeaveRequest> {
    const { data } = await api.post('/leaves', dto)
    return data.data
  },

  async cancel(id: number): Promise<LeaveRequest> {
    const { data } = await api.delete(`/leaves/${id}`)
    return data.data
  },
}
