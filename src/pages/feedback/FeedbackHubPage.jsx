import React from 'react';
import { MessageSquareText } from 'lucide-react';
import TransportFeedbackDashboard from './transport/TransportFeedbackDashboard';
import HostelFeedbackDashboard from './hostel/HostelFeedbackDashboard';
import FeedbackQrHubPage from './qr/FeedbackQrHubPage';

/**
 * Unified Feedback Hub container.
 * Add future department feedback dashboards (e.g. food_feedback, hostel_feedback)
 * here and register them inside Navbar.jsx feedbackModules.
 */
export default function FeedbackHubPage({
  selectedModule = 'transport_feedback',
  currentUser = null,
  onNavigateInternal = null
}) {
  if (selectedModule === 'qr_codes') {
    return <FeedbackQrHubPage />;
  }

  if (selectedModule === 'hostel_feedback') {
    return <HostelFeedbackDashboard currentUser={currentUser} />;
  }

  if (selectedModule === 'transport_feedback' || !selectedModule) {
    return (
      <TransportFeedbackDashboard
        currentUser={currentUser}
        onOpenFormMaster={() => onNavigateInternal?.('master_data/transport_feedback_master')}
      />
    );
  }

  return (
    <div style={{
      backgroundColor: '#ffffff',
      borderRadius: '18px',
      border: '1px solid #E1E6F2',
      padding: '48px 24px',
      textAlign: 'center',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '12px'
    }}>
      <div style={{
        width: '54px',
        height: '54px',
        borderRadius: '16px',
        backgroundColor: '#EAF0FF',
        color: '#14245C',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <MessageSquareText size={26} />
      </div>
      <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#14245C' }}>
        Feedback Module Coming Soon
      </h2>
      <p style={{ margin: 0, fontSize: '13px', color: '#64748B', maxWidth: '420px' }}>
        This feedback section is ready to be connected. Switch to Transport Feedback from the sidebar menu.
      </p>
    </div>
  );
}
