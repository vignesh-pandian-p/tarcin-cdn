const fs = require('fs');
const path = require('path');

// Configuration
const API_URL = 'http://localhost:5000/api';
const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY5ZDM5YTIxZDRjZTUyOTVjMTkwMWQ3YyIsInVzZXJJZCI6IjAyZDQ1MDdjLWRlNTAtNDU3YS04ZTRlLWM4YmQ2MGE0NzlhOSIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc3NTc1MDMxNiwiZXhwIjoxNzc1NzUzOTE2fQ.j0hIce5cJhKiVozUV94doAHrLuXqW10V1fLAzuripl8';

async function testUpload(fileName, type = 'image/png', workspaceId = null) {
    const filePath = path.join(__dirname, fileName);
    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, 'dummy content for ' + fileName);
    }
    
    // In Node 23, we can use global Fetch and FormData
    const formData = new FormData();
    const fileBuffer = fs.readFileSync(filePath);
    const blob = new Blob([fileBuffer], { type });
    formData.append('asset', blob, fileName);
    if (workspaceId) {
        formData.append('workspaceId', workspaceId);
    }

    try {
        const response = await fetch(`${API_URL}/images/upload`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${TOKEN}`
            },
            body: formData
        });

        const data = await response.json();
        if (response.ok) {
            console.log('Upload Success:', data.image.originalName);
            return data.image;
        } else {
            console.error('Upload Failed:', data);
        }
    } catch (error) {
        console.error('Fetch Error:', error.message);
    }
}

// Execute tests
(async () => {
    // Workspace ID for 'web'
    const WEB_WS_ID = '69d7c99aa0114b74577998e4';
    await testUpload('WorkspaceSync.png', 'image/png', WEB_WS_ID);
})();
