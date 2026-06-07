import { Toaster } from 'react-hot-toast'
import ConfirmModal from '../components/ConfirmModal'
import DisableRightClick from '../components/DisableRightClick'
import './globals.css'

export const metadata = {
  title: 'TarcinCDN',
  description: 'Powering Assets for the Future of Tech',
  icons: {
    icon: '/tarcin-cdn-logo.svg',
  }
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <head>
      {/* Local Fonts: Space Grotesk — optimized with font-display=swap to eliminate FOIT */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
          rel="stylesheet"
        />
      </head>
      <body style={{ fontFamily: "'Ubuntu', sans-serif" }}>
        {/* Global Notifications */}
        <Toaster 
          position="top-right" 
          reverseOrder={false}
          toastOptions={{
            duration: 3000,
            style: {
              background: '#fff',
              color: '#333',
              borderRadius: '8px',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            },
          }}
        />
        <DisableRightClick />
        
        {/* Global Warning/Confirm Modal */}
        <ConfirmModal />
        
        {/* Application Content */}
        <main>{children}</main>
      </body>
    </html>
  )
}
