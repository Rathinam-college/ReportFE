import React, { useState, useEffect } from 'react';
import MonthlyAttachmentsModal from '../../components/attachments/MonthlyAttachmentsModal';
import MasterSheetSection from '../../components/attachments/MasterSheetSection';
import PresentationsDashboardSection from '../../components/presentations/PresentationsDashboardSection';
import { formatINR } from '../../utils/formatters';
import { Plus, Copy, Lock, Unlock, CheckCircle2, AlertTriangle, RefreshCw, Paperclip, FileSpreadsheet, Presentation, ClipboardList } from 'lucide-react';
import MatrixTable from './MatrixTable';
import AddMonthModal from './AddMonthModal';
import YearMonthFilter from '../../components/common/YearMonthFilter';
import DevelopmentModulePage from '../development/DevelopmentModulePage';

const MODULE_LABELS = {
  food: 'Food',
  hostel: 'Hostel',
  transport: 'Transport',
  cctv: 'CCTV',
  audit: 'Audit',
  purchase: 'Purchase',
  store: 'Store',
  asset_audit: 'Asset Audit',
  development: 'Development'
};

export default function DataEntryPage({
  selectedModule = 'food',
  selectedBranch,
  onBranchChange,
  computedMatrix,
  editingPeriodId,
  setEditingPeriodId,
  activePeriodObj,
  matrixDraft,
  remarksDraft = {},
  censusDraft = {},
  handleCensusChange,
  hostelCensusDraft = {},
  transportCensusDraft = {},
  handleHostelCensusChange,
  handleTransportCensusChange,
  openAddCostHeadModal,
  handleDeleteCostHead,
  openAddCategoryModal,
  categoriesList = [],
  isDirty,
  handleCellChange,
  handleRemarkChange,
  handleCloneFromPrev,
  handleToggleLock,
  handleSaveActiveMonth,
  savingBatch,
  currentUser,
  permissions = [],
  userPermissions = [],
  entryMessage,
  showAddMonthModal,
  setShowAddMonthModal,
  newMonthForm,
  setNewMonthForm,
  handleStartDateChange,
  handleAddNewMonth,
  fetchData,
  onNavigateInternal = null
}) {
  const [showAttachmentsModal, setShowAttachmentsModal] = useState(false);
  const [attachmentCount, setAttachmentCount] = useState(0);
  const [entryWorkspaceTab, setEntryWorkspaceTab] = useState('entry'); // 'entry' | 'master_sheets' | 'presentations'

  useEffect(() => {
    setEntryWorkspaceTab('entry');
  }, [selectedModule]);

  useEffect(() => {
    if (editingPeriodId && selectedModule && selectedModule !== 'development') {
      fetch(`/api/attachments/summary?module=${selectedModule}`)
        .then(res => res.json())
        .then(d => {
          const count = d?.summary?.[String(editingPeriodId)] || 0;
          setAttachmentCount(count);
        })
        .catch(err => console.warn('Attachment summary fetch notice:', err));
    }
  }, [editingPeriodId, selectedModule]);

  const displayMod = MODULE_LABELS[selectedModule] || 'Operations';
  const periods = computedMatrix?.periods || [];

  const departmentEntryTabBar = selectedModule !== 'food' ? (
    <div className="dept-entry-tabbar" style={{
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      flexWrap: 'wrap',
      backgroundColor: '#F3F5FA',
      padding: '6px',
      borderRadius: '14px',
      border: '1px solid #E1E6F2',
      width: 'fit-content',
      maxWidth: '100%',
      boxSizing: 'border-box'
    }}>
      {[
        { id: 'entry', label: `${displayMod} Data Entry`, Icon: ClipboardList },
        { id: 'master_sheets', label: 'Master Sheet (Upload & Link)', Icon: FileSpreadsheet },
        { id: 'presentations', label: 'Presentation Studio', Icon: Presentation }
      ].map(({ id, label, Icon }) => {
        const isActive = entryWorkspaceTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setEntryWorkspaceTab(id)}
            style={{
              padding: '8px 16px',
              borderRadius: '10px',
              border: 'none',
              fontSize: '12.5px',
              fontWeight: isActive ? '800' : '700',
              cursor: 'pointer',
              backgroundColor: isActive ? '#14245C' : 'transparent',
              color: isActive ? '#F5A524' : '#475569',
              boxShadow: isActive ? '0 3px 10px rgba(20, 36, 92, 0.2)' : 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              transition: 'all 0.15s ease'
            }}
          >
            <Icon size={14} />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  ) : null;

  if (selectedModule !== 'food' && entryWorkspaceTab === 'master_sheets') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {departmentEntryTabBar}
        <MasterSheetSection
          key={`ms-${selectedModule}`}
          module={selectedModule}
          mode="entry"
          currentUser={currentUser}
        />
      </div>
    );
  }

  if (selectedModule !== 'food' && entryWorkspaceTab === 'presentations') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {departmentEntryTabBar}
        <PresentationsDashboardSection
          key={`pres-${selectedModule}`}
          module={selectedModule}
          mode="entry"
          periodId={editingPeriodId}
          periods={periods}
          currentUser={currentUser}
          onNavigateInternal={onNavigateInternal}
        />
      </div>
    );
  }

  if (selectedModule === 'development') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {departmentEntryTabBar}
        <DevelopmentModulePage
          view="entry"
          periods={periods}
          activePeriod={editingPeriodId}
          activePeriodObj={activePeriodObj}
          setActivePeriod={setEditingPeriodId}
          currentUser={currentUser}
          onRefreshAttachments={fetchData}
        />
      </div>
    );
  }

  if (!computedMatrix) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '80px 20px',
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 2px 4px rgba(0,0,0,0.03)',
        minHeight: '380px'
      }}>
        <div style={{
          width: '42px',
          height: '42px',
          borderRadius: '50%',
          border: '3.5px solid #e0e7ff',
          borderTopColor: '#4f46e5',
          animation: 'spin 0.9s linear infinite'
        }} />
        <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        <h3 style={{ fontSize: '16.5px', fontWeight: '700', color: '#1e293b', marginTop: '18px', marginBottom: '6px' }}>
          Loading Operational Data Entry...
        </h3>
        <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 16px 0', textAlign: 'center' }}>
          Fetching monthly billing sheets and category balances for {MODULE_LABELS[selectedModule] || 'Operations'}
        </p>
        {fetchData && (
          <button
            type="button"
            onClick={() => fetchData(selectedModule)}
            style={{
              padding: '7px 16px',
              borderRadius: '8px',
              backgroundColor: '#4f46e5',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: '600',
              border: 'none',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>Reload Sheet</span>
          </button>
        )}
      </div>
    );
  }

  const moduleLabel = selectedModule === 'food' ? 'Food Operations' : selectedModule === 'hostel' ? 'Hostel Resident Operations' : selectedModule === 'transport' ? 'Transport & Fleet Operations' : `${displayMod} Operations`;
  const matrixTitle = selectedModule === 'food' ? 'Food Expense Matrix' : selectedModule === 'hostel' ? 'Hostel Operations & Expense Matrix' : selectedModule === 'transport' ? 'Transport Fleet Operations & Expense Matrix' : `${displayMod} Operations Matrix`;

  const currentIdx = periods.findIndex(p => p.id === editingPeriodId);
  const prevPeriod = currentIdx > 0 ? periods[currentIdx - 1] : null;
  const currentPeriod = periods.find(p => p.id === editingPeriodId) || activePeriodObj;
  const isClosed = !!currentPeriod?.is_closed;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {departmentEntryTabBar}
      
      {/* Sticky Unified Toolbar: Month Filter + Attachments + Clone + Lock in One Place */}
      {selectedModule !== 'hostel' && selectedModule !== 'cctv' && (
      <div className="data-entry-sticky-bar" style={{
        position: 'sticky',
        top: 0,
        zIndex: 70,
        backgroundColor: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #E1E6F2',
        padding: '10px 16px',
        boxShadow: '0 4px 18px rgba(20, 36, 92, 0.06)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '10px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <YearMonthFilter
            periods={periods}
            activePeriod={editingPeriodId}
            setActivePeriod={setEditingPeriodId}
            allowAll={false}
            valueAsNumber
            getPeriodBadge={(p) => (p.is_closed ? 'Locked' : '')}
          />
          {entryMessage?.type === 'success' && (
            <span style={{
              fontSize: '11.5px',
              fontWeight: '800',
              padding: '3px 10px',
              borderRadius: '9999px',
              backgroundColor: '#E4F6EC',
              color: '#0F6B3A',
              marginLeft: '4px'
            }}>
              Saved
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setShowAttachmentsModal(true)}
          style={{
            minHeight: '36px',
            padding: '6px 14px',
            borderRadius: '10px',
            backgroundColor: '#ffffff',
            border: '1.5px solid #2F4BB8',
            color: '#2F4BB8',
            fontSize: '12.5px',
            fontWeight: '700',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            transition: 'all 0.15s ease'
          }}
          title="Upload or view bills, images, PDFs, spreadsheets, presentations, and links for this month"
        >
          <Paperclip size={14} color="#2F4BB8" />
          <span>Attachments and bills{attachmentCount > 0 ? ` (${attachmentCount})` : ''}</span>
        </button>
        <button
          type="button"
          onClick={handleCloneFromPrev}
          style={{
            minHeight: '36px',
            padding: '6px 14px',
            borderRadius: '10px',
            backgroundColor: '#ffffff',
            border: '1px solid #D5DCEE',
            color: '#14245C',
            fontSize: '12.5px',
            fontWeight: '700',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            transition: 'all 0.15s ease'
          }}
        >
          <Copy size={14} color="#64748b" />
          <span>Clone from prev</span>
        </button>

        <button
          type="button"
          onClick={() => handleToggleLock && handleToggleLock(editingPeriodId)}
          style={{
            minHeight: '36px',
            padding: '6px 14px',
            borderRadius: '10px',
            backgroundColor: isClosed ? '#FBE3E3' : '#ffffff',
            border: `1px solid ${isClosed ? '#FECACA' : '#D5DCEE'}`,
            color: isClosed ? '#A32626' : '#14245C',
            fontSize: '12.5px',
            fontWeight: '700',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            transition: 'all 0.15s ease'
          }}
        >
          {isClosed ? <Unlock size={14} color="#A32626" /> : <Lock size={14} color="#64748b" />}
          <span>{isClosed ? 'Unlock month' : 'Lock month'}</span>
        </button>
        </div>
      </div>
      )}

      {entryMessage && selectedModule !== 'hostel' && (
        <div style={{
          padding: '12px 18px',
          borderRadius: '14px',
          fontSize: '13px',
          fontWeight: '600',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          backgroundColor: entryMessage.type === 'success' ? '#f0fdf4' : '#fef2f2',
          color: entryMessage.type === 'success' ? '#166534' : '#991b1b',
          border: `1px solid ${entryMessage.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
          boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
        }}>
          {entryMessage.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{entryMessage.text}</span>
        </div>
      )}

      {/* 3. MASTER DATA SPREADSHEET (FULL WIDTH FIT TO SCREEN) */}
      <div style={{ width: '100%', minWidth: 0 }}>
        <MatrixTable
          selectedModule={selectedModule}
          selectedBranch={selectedBranch}
          onBranchChange={onBranchChange}
          computedMatrix={computedMatrix}
          editingPeriodId={editingPeriodId}
          setEditingPeriodId={setEditingPeriodId}
          activePeriodObj={activePeriodObj}
          matrixDraft={matrixDraft}
          remarksDraft={remarksDraft}
          censusDraft={censusDraft}
          handleCensusChange={handleCensusChange}
          hostelCensusDraft={hostelCensusDraft}
          transportCensusDraft={transportCensusDraft}
          handleHostelCensusChange={handleHostelCensusChange}
          handleTransportCensusChange={handleTransportCensusChange}
          openAddCostHeadModal={openAddCostHeadModal}
          handleDeleteCostHead={handleDeleteCostHead}
          openAddCategoryModal={openAddCategoryModal}
          categoriesList={categoriesList}
          handleCellChange={handleCellChange}
          handleRemarkChange={handleRemarkChange}
          handleSaveActiveMonth={handleSaveActiveMonth}
          savingBatch={savingBatch}
          isDirty={isDirty}
          fetchData={fetchData}
          handleCloneFromPrev={handleCloneFromPrev}
          handleToggleLock={handleToggleLock}
          attachmentCount={attachmentCount}
          onOpenAttachments={() => setShowAttachmentsModal(true)}
          setShowAddMonthModal={setShowAddMonthModal}
          currentUser={currentUser}
          permissions={permissions}
          userPermissions={userPermissions}
          entryMessage={entryMessage}
          onNavigateInternal={onNavigateInternal}
        />
      </div>

      {/* MODAL: ADD NEW MONTH */}
      <AddMonthModal
        isOpen={showAddMonthModal}
        onClose={() => setShowAddMonthModal(false)}
        newMonthForm={newMonthForm}
        setNewMonthForm={setNewMonthForm}
        handleStartDateChange={handleStartDateChange}
        handleAddNewMonth={handleAddNewMonth}
        moduleName={MODULE_LABELS[selectedModule] || 'Food'}
      />

      {/* MODAL: MONTHLY ATTACHMENTS & BILLS (MULTI-FILE & PPT PREVIEW) */}
      {showAttachmentsModal && (
        <MonthlyAttachmentsModal
          isOpen={showAttachmentsModal}
          onClose={() => setShowAttachmentsModal(false)}
          module={selectedModule}
          periodId={editingPeriodId}
          periodLabel={currentPeriod?.period_label || 'Current Period'}
          periods={periods}
          currentUser={currentUser}
          onAttachmentCountChange={(count) => setAttachmentCount(count)}
        />
      )}

    </div>
  );
}
