"use client"
import React, { useState } from 'react';
import CloseIcon from '@mui/icons-material/Close';

const AdvancedSearchModal = ({ isOpen, onClose, onSearch }) => {
    const [type, setType] = useState('Any');
    const [itemName, setItemName] = useState('');
    const [location, setLocation] = useState('Anywhere');
    const [dateModified, setDateModified] = useState('Any time');

    if (!isOpen) return null;

    const handleSearch = () => {
        onSearch({
            query: itemName,
            type: type,
            location: location,
            dateModified: dateModified
        });
        onClose();
    };

    const handleReset = () => {
        setType('Any');
        setItemName('');
        setLocation('Anywhere');
        setDateModified('Any time');
    };

    return (
        <div className="tcdn-modal-overlay" style={{ zIndex: 99999 }} onClick={onClose}>
            <div 
                style={{ 
                    width: '600px', 
                    background: '#fff', 
                    borderRadius: '16px', 
                    boxShadow: '0 24px 60px rgba(15,23,42,0.15)', 
                    border: '1px solid #e2e8f0',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    fontFamily: 'inherit',
                    position: 'relative'
                }} 
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', background: '#f8fafc' }}>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#1e293b' }}>Advanced Search</h3>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex', padding: '4px', borderRadius: '50%', transition: 'background 0.15s' }} onMouseEnter={e => e.currentTarget.style.background = '#e2e8f0'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                        <CloseIcon sx={{ fontSize: 18 }} />
                    </button>
                </div>

                {/* Body */}
                <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {/* Type */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                        <label style={{ width: '100px', fontSize: '14px', fontWeight: 600, color: '#475569', textAlign: 'right' }}>Type</label>
                        <select 
                            value={type} 
                            onChange={(e) => setType(e.target.value)}
                            style={{ flex: 1, padding: '10px 14px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '14px', outline: 'none', color: '#0f172a', background: '#fff', transition: 'border-color 0.15s', cursor: 'pointer', fontWeight: 500 }}
                            onFocus={e => e.target.style.borderColor = '#2563eb'}
                            onBlur={e => e.target.style.borderColor = '#cbd5e1'}
                        >
                            <option value="Any">Any</option>
                            <option value="Folders">Folders</option>
                            <option value="Images">Images</option>
                            <option value="Videos">Videos</option>
                            <option value="Audio">Audio</option>
                            <option value="Documents">Documents</option>
                            <option value="Code">Code</option>
                            <option value="Binaries">Binaries</option>
                        </select>
                    </div>

                    {/* Item Name */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                        <label style={{ width: '100px', fontSize: '14px', fontWeight: 600, color: '#475569', textAlign: 'right' }}>Item name</label>
                        <input 
                            type="text" 
                            value={itemName} 
                            onChange={(e) => setItemName(e.target.value)}
                            placeholder="Enter words found in the file name"
                            style={{ flex: 1, padding: '10px 14px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '14px', outline: 'none', color: '#0f172a', transition: 'border-color 0.15s', fontWeight: 500 }}
                            onFocus={e => e.target.style.borderColor = '#2563eb'}
                            onBlur={e => e.target.style.borderColor = '#cbd5e1'}
                        />
                    </div>

                    {/* Location */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                        <label style={{ width: '100px', fontSize: '14px', fontWeight: 600, color: '#475569', textAlign: 'right' }}>Location</label>
                        <select 
                            value={location} 
                            onChange={(e) => setLocation(e.target.value)}
                            style={{ flex: 1, padding: '10px 14px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '14px', outline: 'none', color: '#0f172a', background: '#fff', transition: 'border-color 0.15s', cursor: 'pointer', fontWeight: 500 }}
                            onFocus={e => e.target.style.borderColor = '#2563eb'}
                            onBlur={e => e.target.style.borderColor = '#cbd5e1'}
                        >
                            <option value="Anywhere">Anywhere</option>
                            <option value="In bin">In bin</option>
                            <option value="Favourites">Favourites</option>
                        </select>
                    </div>

                    {/* Date Modified */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                        <label style={{ width: '100px', fontSize: '14px', fontWeight: 600, color: '#475569', textAlign: 'right' }}>Date modified</label>
                        <select 
                            value={dateModified} 
                            onChange={(e) => setDateModified(e.target.value)}
                            style={{ flex: 1, padding: '10px 14px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '14px', outline: 'none', color: '#0f172a', background: '#fff', transition: 'border-color 0.15s', cursor: 'pointer', fontWeight: 500 }}
                            onFocus={e => e.target.style.borderColor = '#2563eb'}
                            onBlur={e => e.target.style.borderColor = '#cbd5e1'}
                        >
                            <option value="Any time">Any time</option>
                            <option value="Today">Today</option>
                            <option value="Last 7 days">Last 7 days</option>
                            <option value="Last 30 days">Last 30 days</option>
                            <option value="This year">This year</option>
                        </select>
                    </div>
                </div>

                {/* Footer */}
                <div style={{ 
                    padding: '16px 24px', 
                    background: '#f8fafc', 
                    display: 'flex', 
                    justifyContent: 'flex-end', 
                    alignItems: 'center',
                    gap: '12px',
                    borderTop: '1px solid #f1f5f9' 
                }}>
                    <button 
                        onClick={handleReset}
                        style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '14px', fontWeight: 600, cursor: 'pointer', padding: '8px 16px', borderRadius: '8px' }}
                        onMouseEnter={e => { e.currentTarget.style.background = '#e2e8f0'; e.currentTarget.style.color = '#334155' }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = '#64748b' }}
                    >
                        Reset
                    </button>
                    <button 
                        onClick={handleSearch}
                        style={{ background: '#2563eb', color: '#fff', padding: '10px 24px', borderRadius: '24px', fontSize: '14px', fontWeight: 700, border: 'none', cursor: 'pointer', transition: 'background 0.2s', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)' }}
                        onMouseEnter={e => e.currentTarget.style.background = '#1d4ed8'}
                        onMouseLeave={e => e.currentTarget.style.background = '#2563eb'}
                    >
                        Search
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AdvancedSearchModal;
