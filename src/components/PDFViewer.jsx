"use client";
import React, { useState, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function PDFViewer({ fileUrl }) {
  const [numPages, setNumPages] = useState(null);
  const [containerWidth, setContainerWidth] = useState(800);

  const containerRef = React.useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        // Subtract some padding/margins
        setContainerWidth(Math.min(entry.contentRect.width - 40, 1000));
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  function onDocumentLoadSuccess({ numPages }) {
    setNumPages(numPages);
  }

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', overflowY: 'auto', background: '#f8faff', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '20px 0' }}>
      <Document
        file={fileUrl}
        onLoadSuccess={onDocumentLoadSuccess}
        loading={<div style={{ padding: '20px', color: '#64748b' }}>Loading PDF Document...</div>}
        error={<div style={{ padding: '20px', color: '#ef4444' }}>Failed to load PDF. Please try downloading it instead.</div>}
      >
        {Array.from(new Array(numPages), (el, index) => (
          <Page
            key={`page_${index + 1}`}
            pageNumber={index + 1}
            renderTextLayer={false}
            renderAnnotationLayer={false}
            width={containerWidth}
            className="pdf-page"
          />
        ))}
      </Document>
      <style>{`
        .pdf-page {
          margin-bottom: 20px;
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
          background: #fff;
          border-radius: 4px;
          overflow: hidden;
        }
      `}</style>
    </div>
  );
}
