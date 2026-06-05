import { create } from 'zustand'
import api from '../api/axios'

export const useNotificationStore = create((set, get) => ({
  notifications: [],
  loading: false,

  fetchNotifications: async () => {
    set({ loading: true })
    try {
      const res = await api.get('/notifications')
      set({ notifications: res.data.notifications || [], loading: false })
    } catch (err) {
      console.error('Failed to fetch notifications', err)
      set({ loading: false })
    }
  },

  markAsRead: async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`)
      set(state => ({
        notifications: state.notifications.map(n => 
          n._id === id ? { ...n, read: true } : n
        )
      }))
    } catch (err) {
      console.error('Failed to mark as read', err)
    }
  },

  markAllAsRead: async () => {
    try {
      await api.patch('/notifications/read-all')
      set(state => ({
        notifications: state.notifications.map(n => ({ ...n, read: true }))
      }))
    } catch (err) {
      console.error('Failed to mark all as read', err)
    }
  },

  deleteNotification: async (id) => {
    try {
      await api.delete(`/notifications/${id}`)
      set(state => ({
        notifications: state.notifications.filter(n => n._id !== id)
      }))
    } catch (err) {
      console.error('Failed to delete notification', err)
    }
  },

  updateNotification: (id, updates) => {
    set(state => ({
      notifications: state.notifications.map(n => 
        n._id === id ? { ...n, ...updates } : n
      )
    }))
  },

  addNotification: (notification) => {
    set(state => ({
      notifications: [notification, ...state.notifications]
    }))
  },
}))
