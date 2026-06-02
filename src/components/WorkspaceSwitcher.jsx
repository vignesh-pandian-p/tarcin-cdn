"use client"
import GroupIcon from '@mui/icons-material/Group';
import WorkIcon from '@mui/icons-material/Work';
import SettingsIcon from '@mui/icons-material/Settings';
import CheckIcon from '@mui/icons-material/Check';
import AddIcon from '@mui/icons-material/Add';

import React, { useEffect, useState } from 'react'
import { useWorkspaceStore } from '../stores/useWorkspaceStore'
import { useExplorerStore } from '../stores/useExplorerStore'
import { useAuthStore } from '../stores/useAuthStore'

import toast from 'react-hot-toast'
// BUG FIX: Swapped to Next.js routing
import { useRouter } from 'next/navigation'

export default function WorkspaceSwitcher({ onOpenSettings }) {
    const workspaceStore = useWorkspaceStore()
    const explorerStore = useExplorerStore()
    const authStore = useAuthStore()
    const router = useRouter()

    const [showCreate, setShowCreate] = useState(false)
    const [newWsName, setNewWsName] = useState('')
    
    useEffect(() => {
        workspaceStore.fetchWorkspaces()
    }, [])

    const handleSelect = async (workspace) => {
        workspaceStore.setCurrentWorkspace(workspace)
        await explorerStore.navigateTo(null, null) 
        router.push('/dashboard')
    }

    const handleCreate = async () => {
        if (!newWsName.trim()) return
        try {
            const ws = await workspaceStore.createWorkspace(newWsName)
            toast.success("Workspace Created")
            setNewWsName('')
            setShowCreate(false)
            handleSelect(ws)
        } catch (err) {
            toast.error(err.response?.data?.message || "Failed to create workspace")
        }
    }

    const currentWorkspace = workspaceStore.currentWorkspace

    return (
        <div className="fm-sidebar-section">
            <span className="fm-sidebar-label">
                <GroupIcon sx={{ fontSize: 12 }} /> SHARED WORKSPACES
            </span>
            
            <div className="ws-list">
                {workspaceStore.workspaces.length === 0 ? (
                    <div className="ws-empty text-muted">No workspaces joined</div>
                ) : (
                    workspaceStore.workspaces.map(ws => (
                        <div 
                            key={ws._id} 
                            className={`fm-tree-item ${currentWorkspace?._id === ws._id ? 'active' : ''}`} 
                            onClick={() => handleSelect(ws)}
                            style={{ justifyContent: 'space-between', cursor: 'pointer' }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                                <WorkIcon sx={{ fontSize: 16 }} />
                                <span className="ws-name">{ws.name}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {currentWorkspace?._id === ws._id && (
                                    <button 
                                        className="fm-icon-btn" 
                                        onClick={(e) => { e.stopPropagation(); onOpenSettings(); }}
                                        title="Workspace Settings"
                                        style={{ width: '22px', height: '22px', color: 'var(--primary)', border: 'none', background: 'transparent' }}
                                    >
                                        <SettingsIcon sx={{ fontSize: 12 }} />
                                    </button>
                                )}
                                {currentWorkspace?._id === ws._id && <CheckIcon sx={{ fontSize: 12 }} />}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {showCreate ? (
                <div className="ws-create-form">
                    <input 
                        className="fm-modal-input ws-input" 
                        placeholder="Workspace Name" 
                        value={newWsName} 
                        onChange={(e) => setNewWsName(e.target.value)} 
                        autoFocus
                        onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                    />
                    <div className="ws-create-actions">
                        <button className="fm-btn fm-btn-primary fm-btn-sm" onClick={handleCreate}>Save</button>
                        <button className="fm-btn fm-btn-ghost fm-btn-sm" onClick={() => setShowCreate(false)}>Cancel</button>
                    </div>
                </div>
            ) : (
                <button className="join-ws-btn" onClick={() => setShowCreate(true)}>
                    <AddIcon sx={{ fontSize: 14 }} /> Create Workspace
                </button>
            )}
        </div>
    )
}