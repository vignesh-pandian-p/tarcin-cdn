import { create } from 'zustand'

export const useConfirmStore = create((set) => ({
    isOpen: false,
    title: 'Confirm Action',
    message: 'Are you sure you want to proceed?',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    isDanger: false,
    typeToConfirmString: null,
    resolve: null,

    
    ask: ({ title, message, confirmText, cancelText, isDanger, typeToConfirmString }) => {
        return new Promise((resolve) => {
            set({
                isOpen: true,
                title: title || 'Confirm Action',
                message: message || 'Are you sure you want to proceed?',
                confirmText: confirmText || 'Confirm',
                cancelText: cancelText || 'Cancel',
                isDanger: isDanger || false,
                typeToConfirmString: typeToConfirmString || null,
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