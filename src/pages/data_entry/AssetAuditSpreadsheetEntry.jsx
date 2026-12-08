import React from 'react';
import { ClipboardList } from 'lucide-react';
import MonthlyAttachmentsDashboardSection from '../../components/attachments/MonthlyAttachmentsDashboardSection';
import YearMonthFilter from '../../components/common/YearMonthFilter';

export default function AssetAuditSpreadsheetEntry({
  activePeriodObj,
  computedMatrix,
  editingPeriodId,
  setEditingPeriodId,
  fetchData
}) {
  const periods = computedMatrix?.periods || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div style={{
        backgroundColor: '#14245C',
        color: '#ffffff',
        borderRadius: '16px',
        padding: '18px 22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            backgroundColor: '#F5A524',
            color: '#14245C',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <ClipboardList size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '17px', fontWeight: '800', margin: 0 }}>
              Asset Audit — Monthly Data Entry
            </h2>
            <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '2px 0 0 0' }}>
              Active Period: {activePeriodObj?.period_label || 'Select Month'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <YearMonthFilter
            periods={periods}
            activePeriod={editingPeriodId}
            setActivePeriod={setEditingPeriodId}
            allowAll={false}
            valueAsNumber
            variant="dark"
            getPeriodBadge={(p) => (p.is_closed ? 'Locked' : '')}
          />
        </div>
      </div>

      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #E1E6F2',
        padding: '32px 24px',
        textAlign: 'center'
      }}>
        <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#14245C', margin: '0 0 6px 0' }}>
          Asset Audit Spreadsheet Entry Ready
        </h3>
        <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>
          Ready to connect your Asset Audit parameters, inputs, and live database save endpoints.
        </p>
      </div>

      {editingPeriodId && (
        <MonthlyAttachmentsDashboardSection
          module="asset_audit"
          periodId={editingPeriodId}
          periodLabel={activePeriodObj?.period_label || ''}
          periods={periods}
          onRefresh={fetchData}
        />
      )}
    </div>
  );
}
