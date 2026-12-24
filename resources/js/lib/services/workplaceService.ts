import { api } from '../api'

export interface WorkplaceAnnouncement {
  id: number
  category: string
  title: string
  body: string
  publishedAt: string
}

export interface WorkplaceEvent {
  id: number
  title: string
  eventDate: string
  startTime: string | null
  endTime: string | null
  location: string | null
  eventType: 'company' | 'wellness' | 'holiday' | 'training'
}

export const workplaceService = {
  async getAnnouncements(): Promise<WorkplaceAnnouncement[]> {
    const { data } = await api.get('/workplace/announcements')
    return data.data
  },
  async getEvents(): Promise<WorkplaceEvent[]> {
    const { data } = await api.get('/workplace/events')
    return data.data
  },
}
