import { useState, useEffect, useCallback } from 'react';
import { useExplorerStore } from '../stores/useExplorerStore';

export function useMarqueeSelection(containerRef) {
    const explorerStore = useExplorerStore();
    const [selectionBox, setSelectionBox] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    
    // Store the initial selection state when drag starts (for ctrl/shift additive)
    const [initialSelection, setInitialSelection] = useState([]);

    const handleMouseDown = useCallback((e) => {
        // Only trigger on left click
        if (e.button !== 0) return;
        
        // Don't trigger if clicking on an item, button, or context menu
        if (e.target.closest('.tcdn-folder-card, .tcdn-file-card, .tcdn-ctx-menu, button, a, input, .tcdn-sidebar, .tcdn-topbar')) {
            // If clicking an item without modifiers, and it's not already selected, we might want to clear selection.
            // But usually standard click on an item selects it. We can handle that in the item's own onClick.
            return;
        }

        // Start drag
        setIsDragging(true);
        setSelectionBox({
            startX: e.clientX,
            startY: e.clientY,
            currentX: e.clientX,
            currentY: e.clientY
        });
        
        if (e.ctrlKey || e.metaKey || e.shiftKey) {
            setInitialSelection(useExplorerStore.getState().selectedIds);
        } else {
            useExplorerStore.getState().clearSelectedIds();
            setInitialSelection([]);
        }

        if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
            document.activeElement.blur();
        }

        e.preventDefault(); // Prevent text selection
    }, []);

    const handleMouseMove = useCallback((e) => {
        if (!isDragging || !selectionBox) return;

        setSelectionBox(prev => ({
            ...prev,
            currentX: e.clientX,
            currentY: e.clientY
        }));

        // Calculate box rect
        const left = Math.min(selectionBox.startX, e.clientX);
        const top = Math.min(selectionBox.startY, e.clientY);
        const width = Math.abs(selectionBox.startX - e.clientX);
        const height = Math.abs(selectionBox.startY - e.clientY);
        
        const selectionRect = { left, top, right: left + width, bottom: top + height };

        // Find intersecting items
        const newSelectedIds = [...initialSelection];
        const elements = document.querySelectorAll('.tcdn-folder-card, .tcdn-file-card');
        
        elements.forEach(el => {
            const id = el.getAttribute('data-id');
            if (!id) return;

            const rect = el.getBoundingClientRect();
            const intersects = !(
                rect.right < selectionRect.left || 
                rect.left > selectionRect.right || 
                rect.bottom < selectionRect.top || 
                rect.top > selectionRect.bottom
            );

            if (intersects && !newSelectedIds.includes(id)) {
                newSelectedIds.push(id);
            }
        });

        useExplorerStore.getState().setSelectedIds(newSelectedIds);
    }, [isDragging, selectionBox, initialSelection]);

    const handleMouseUp = useCallback(() => {
        setIsDragging(false);
        setSelectionBox(null);
    }, []);

    useEffect(() => {
        if (isDragging) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        } else {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        }

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, handleMouseMove, handleMouseUp]);

    // Handle clicks outside to clear selection (if not dragging)
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (isDragging) return;
            // If click is outside any item, clear selection
            if (!e.target.closest('.tcdn-folder-card, .tcdn-file-card, .tcdn-ctx-menu, button, a, input, .tcdn-sidebar, .tcdn-topbar')) {
                useExplorerStore.getState().clearSelectedIds();
            }
        };
        
        const container = containerRef.current;
        if (container) {
            container.addEventListener('mousedown', handleClickOutside);
            return () => container.removeEventListener('mousedown', handleClickOutside);
        }
    }, [isDragging, containerRef]);

    return { selectionBox, isDragging, handleMouseDown };
}
