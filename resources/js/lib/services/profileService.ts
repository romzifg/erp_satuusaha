import { api } from '../api'
import type { User } from '@/types'

export interface UpdateProfileDto {
    name?: string
    phone?: string
}

export interface ChangePasswordDto {
    currentPassword: string
    newPassword: string
}

export const profileService = {
    async updateProfile(userId: number, dto: UpdateProfileDto): Promise<User> {
        const { data } = await api.put(`/users/${userId}`, dto)
        return data.data
    },

    async changePassword(userId: number, dto: ChangePasswordDto): Promise<void> {
        await api.post(`/users/${userId}/reset-password`, {
            newPassword: dto.newPassword, currentPassword:dto.currentPassword,
        })
    },
}