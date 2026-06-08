import { create } from 'zustand'

export const useClipboardStore = create((set) => ({
  clipboard: null, // { action: 'copy', type: 'asset', items: [AssetData...] }
  
  setClipboard: (action, type, items) => {
    // support old format where items is a single item
    const arrayItems = Array.isArray(items) ? items : [items];
    set({ clipboard: { action, type, items: arrayItems } });
  },
  clearClipboard: () => set({ clipboard: null }),
}))
