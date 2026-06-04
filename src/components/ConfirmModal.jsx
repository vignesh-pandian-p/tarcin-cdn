"use client" // BUG FIX: Required for Zustand state subscription
import DeleteIcon from '@mui/icons-material/Delete';
import WarningIcon from '@mui/icons-material/Warning';

import React, { useState, useEffect } from 'react'
import { useConfirmStore } from '../stores/useConfirmStore'


const ConfirmModal = () => {
    const { isOpen, title, message, confirmText, cancelText, isDanger, typeToConfirmString, confirm, cancel } = useConfirmStore()
    const [inputValue, setInputValue] = useState('')

    useEffect(() => {
        if (isOpen) {
            setInputValue('')
        }
    }, [isOpen])

    if (!isOpen) return null

    const isConfirmDisabled = typeToConfirmString ? inputValue !== typeToConfirmString : false

    return (
        <div className="fm-modal-overlay" style={{ zIndex: 9999 }} onClick={cancel}>
            <div 
                className="fm-modal" 
                style={{ width: '400px', padding: '0', overflow: 'hidden' }} 
                onClick={(e) => e.stopPropagation()}
            >
                <div style={{ padding: '24px 24px 12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                        <div style={{ 
                            width: '40px', 
                            height: '40px', 
                            borderRadius: '10px', 
                            background: isDanger ? '#fee2e2' : '#f0f6ff', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center',
                            color: isDanger ? '#dc2626' : '#247bff'
                        }}>
                            {isDanger ? <DeleteIcon sx={{ fontSize: 20 }} /> : <WarningIcon sx={{ fontSize: 20 }} />}
                        </div>
                        <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#111827' }}>{title}</h3>
                    </div>
                    
                    <p style={{ margin: 0, fontSize: '14px', color: '#4b5563', lineHeight: '1.5' }}>
                        {message}
                    </p>

                    {typeToConfirmString && (
                        <div style={{ marginTop: '16px' }}>
                            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#374151', marginBottom: '8px' }}>
                                Type <strong>{typeToConfirmString}</strong> to confirm:
                            </label>
                            <input 
                                type="text"
                                value={inputValue}
                                onChange={(e) => setInputValue(e.target.value)}
                                placeholder={typeToConfirmString}
                                style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '6px',
                                    fontSize: '14px',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>
                    )}
                </div>

                <div style={{ 
                    padding: '16px 24px', 
                    background: '#f9fafb', 
                    display: 'flex', 
                    justifyContent: 'flex-end', 
                    gap: '12px',
                    borderTop: '1px solid #f3f4f6' 
                }}>
                    <button 
                        className="fm-btn fm-btn-ghost" 
                        onClick={cancel}
                        style={{ border: '1px solid #e5e7eb', background: '#fff' }}
                    >
                        {cancelText}
                    </button>
                    <button 
                        className="fm-btn" 
                        onClick={confirm}
                        disabled={isConfirmDisabled}
                        style={{ 
                            background: isDanger ? (isConfirmDisabled ? '#fca5a5' : '#dc2626') : (isConfirmDisabled ? '#93c5fd' : '#247bff'), 
                            color: '#fff', 
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                            padding: '8px 20px',
                            fontWeight: 600,
                            cursor: isConfirmDisabled ? 'not-allowed' : 'pointer'
                        }}
                    >
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default ConfirmModal