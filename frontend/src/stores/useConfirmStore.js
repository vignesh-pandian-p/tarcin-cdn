import { create } from 'zustand'

export const useConfirmStore = create((set) => ({
    isOpen: false,
    title: 'Confirm Action',
    message: 'Are you sure you want to proceed?',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    isDanger: false,
    resolve: null,

    /**
     * Shows the confirmation modal and returns a promise that resolves to true (confirm) or false (cancel)
     */
    ask: ({ title, message, confirmText, cancelText, isDanger }) => {
        return new Promise((resolve) => {
            set({
                isOpen: true,
                title: title || 'Confirm Action',
                message: message || 'Are you sure you want to proceed?',
                confirmText: confirmText || 'Confirm',
                cancelText: cancelText || 'Cancel',
                isDanger: isDanger || false,
                resolve
            })
        })
    },

    confirm: () => {
        const { resolve } = useConfirmStore.getState()
        if (resolve) resolve(true)
        set({ isOpen: false, resolve: null })
    },

    cancel: () => {
        const { resolve } = useConfirmStore.getState()
        if (resolve) resolve(false)
        set({ isOpen: false, resolve: null })
    }
}))
