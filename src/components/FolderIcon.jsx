import React from 'react'

const FolderIcon = ({ size = 48 }) => {
    return (
        <svg width={size} height={size * (40/48)} viewBox="0 0 48 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <linearGradient id="folderBack" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFB300" />
                    <stop offset="100%" stopColor="#F57F17" />
                </linearGradient>
                <linearGradient id="folderFront" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFD740" />
                    <stop offset="40%" stopColor="#FFCA28" />
                    <stop offset="100%" stopColor="#F9A825" />
                </linearGradient>
                <linearGradient id="folderHighlight" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.35)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                </linearGradient>
                <filter id="folderShadow" x="-10%" y="-10%" width="120%" height="130%">
                    <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="rgba(0,0,0,0.22)" />
                </filter>
            </defs>

            {/* Folder back / body */}
            <path
                d="M2 10 C2 8.9 2.9 8 4 8 L18 8 C18 8 19.5 8 20.5 10 L22 13 L44 13 C45.1 13 46 13.9 46 15 L46 36 C46 37.1 45.1 38 44 38 L4 38 C2.9 38 2 37.1 2 36 Z"
                fill="url(#folderBack)"
                filter="url(#folderShadow)"
            />

            {/* Tab (top of folder) */}
            <path
                d="M4 8 C4 6.9 4.9 6 6 6 L19 6 C20.1 6 21 6.9 21 8 L21 10 L2 10 L2 9 C2 8.4 2.9 8 4 8 Z"
                fill="#FFB300"
            />

            {/* Folder front face */}
            <path
                d="M2 15 L46 15 L46 36 C46 37.1 45.1 38 44 38 L4 38 C2.9 38 2 37.1 2 36 Z"
                fill="url(#folderFront)"
            />

            {/* Highlight shine on front */}
            <path
                d="M3 15 L47 15 L46 22 C46 22 35 19 24 19.5 C13 20 2 22 2 22 Z"
                fill="url(#folderHighlight)"
                opacity="0.6"
            />

            {/* Inner shadow at top of front face */}
            <line x1="2" y1="15.5" x2="46" y2="15.5" stroke="rgba(0,0,0,0.1)" strokeWidth="1" />
        </svg>
    )
}

export default FolderIcon