import React from 'react';

export default function Footer() {
  return (
    <footer className="bento-footer" style={{
      backgroundColor: '#ffffff',
      borderTop: '1px solid #e2e8f0',
      padding: '12px 28px',
      fontSize: '11.5px',
      color: '#64748b',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '6px'
    }}>
      <span>Rathinam Group of Institutions</span>
      <span>Modular Campus Management Architecture</span>
    </footer>
  );
}
