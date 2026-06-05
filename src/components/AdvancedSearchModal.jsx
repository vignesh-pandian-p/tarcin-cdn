"use client"
import React, { useState } from 'react';
import CloseIcon from '@mui/icons-material/Close';

const DEFAULT_VALUES = {
    query: '',
    type: 'Any',
    location: 'Anywhere',
    dateModified: 'Any time',
    contentQuery: '',
};

const AdvancedSearchModal = ({ isOpen, onClose, onSearch, initialValues = DEFAULT_VALUES }) => {
    const resolvedInitialValues = { ...DEFAULT_VALUES, ...initialValues };
    const [type, setType] = useState(resolvedInitialValues.type);
    const [fileName, setFileName] = useState(resolvedInitialValues.query);
    const [location, setLocation] = useState(resolvedInitialValues.location);
    const [dateModified, setDateModified] = useState(resolvedInitialValues.dateModified);
    const [contentQuery, setContentQuery] = useState(resolvedInitialValues.contentQuery);

    if (!isOpen) return null;

    const handleSearch = () => {
        onSearch({
            query: fileName,
            type,
            location,
            dateModified,
            contentQuery,
        });
        onClose();
    };

    const handleReset = () => {
        setType(DEFAULT_VALUES.type);
        setFileName(DEFAULT_VALUES.query);
        setLocation(DEFAULT_VALUES.location);
        setDateModified(DEFAULT_VALUES.dateModified);
        setContentQuery(DEFAULT_VALUES.contentQuery);
    };

    const inputStyle = {
        flex: 1,
        padding: '10px 14px',
        borderRadius: '8px',
        border: '1.5px solid #cbd5e1',
        fontSize: '14px',
        outline: 'none',
        color: '#0f172a',
        background: '#fff',
        transition: 'border-color 0.15s',
        fontWeight: 500,
    };

    const labelStyle = {
        width: '120px',
        fontSize: '14px',
        fontWeight: 600,
        color: '#475569',
        textAlign: 'right',
    };

    return (
        <div className="tcdn-modal-overlay" style={{ zIndex: 99999 }} onClick={onClose}>
            <div
                style={{
                    width: '640px',
                    maxWidth: 'calc(100vw - 32px)',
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
                <div style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', background: '#f8fafc' }}>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#1e293b' }}>Advanced Search</h3>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex', padding: '4px', borderRadius: '50%', transition: 'background 0.15s' }} onMouseEnter={e => e.currentTarget.style.background = '#e2e8f0'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                        <CloseIcon sx={{ fontSize: 18 }} />
                    </button>
                </div>

                <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                        <label style={labelStyle}>By Location</label>
                        <select
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            style={inputStyle}
                            onFocus={e => e.target.style.borderColor = '#2563eb'}
                            onBlur={e => e.target.style.borderColor = '#cbd5e1'}
                        >
                            <option value="Anywhere">Anywhere</option>
                            <option value="Trash">Trash</option>
                            <option value="Favourites">Favourites</option>
                        </select>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                        <label style={labelStyle}>Filename</label>
                        <input
                            type="text"
                            value={fileName}
                            onChange={(e) => setFileName(e.target.value)}
                            placeholder="Search by file or folder name"
                            style={inputStyle}
                            onFocus={e => e.target.style.borderColor = '#2563eb'}
                            onBlur={e => e.target.style.borderColor = '#cbd5e1'}
                            onKeyDown={e => e.key === 'Enter' && handleSearch()}
                        />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                        <label style={labelStyle}>Words in file</label>
                        <input
                            type="text"
                            value={contentQuery}
                            onChange={(e) => setContentQuery(e.target.value)}
                            placeholder="Search text inside searchable files"
                            style={inputStyle}
                            onFocus={e => e.target.style.borderColor = '#2563eb'}
                            onBlur={e => e.target.style.borderColor = '#cbd5e1'}
                            onKeyDown={e => e.key === 'Enter' && handleSearch()}
                        />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                        <label style={labelStyle}>Date modified</label>
                        <select
                            value={dateModified}
                            onChange={(e) => setDateModified(e.target.value)}
                            style={inputStyle}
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

                    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                        <label style={labelStyle}>File type</label>
                        <select
                            value={type}
                            onChange={(e) => setType(e.target.value)}
                            style={inputStyle}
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
                </div>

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
