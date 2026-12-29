import React, { useState } from 'react';
import { SlidersHorizontal, Calendar, CheckCircle2, AlertTriangle, Calculator, FileSpreadsheet, ListChecks } from 'lucide-react';
import CostHeadsManager from './CostHeadsManager';
import HostelMasterManager from './HostelMasterManager';
import TransportMasterManager from './TransportMasterManager';
import TransportFeedbackMasterManager from './TransportFeedbackMasterManager';
import CctvMasterManager from './CctvMasterManager';
import AuditMasterManager from './AuditMasterManager';
import PurchaseMasterManager from './PurchaseMasterManager';
import StoreMasterManager from './StoreMasterManager';
import AssetAuditMasterManager from './AssetAuditMasterManager';
import PeriodsManager from './PeriodsManager';
import CategoryFormulaManager from './CategoryFormulaManager';
import EditPeriodModal from './EditPeriodModal';
import AddMonthModal from '../data_entry/AddMonthModal';
import AddCategoryModal from './AddCategoryModal';
import ManageCategoriesModal from './ManageCategoriesModal';
import DevelopmentModulePage from '../development/DevelopmentModulePage';
import MasterSheetSection from '../../components/attachments/MasterSheetSection';

export default function MasterDataPage({
  masterFoodView,
  setMasterFoodView,
  costHeadsList,
  categoriesList,
  computedMatrix,
  masterMessage,
  // Cost heads drag & edit props
  draggedIdx,
  dragOverIdx,
  handleDragStart,
  handleDragOver,
  handleDragEnd,
  handleDrop,
  handleMoveStep,
  openAddCostHeadModal,
  openEditCostHeadModal,
  handleDeleteCostHead,
  handleBatchDeleteCostHeads,
  showCostHeadModal,
  setShowCostHeadModal,
  editingCostHead,
  costHeadForm,
  setCostHeadForm,
  handleSaveCostHead,
  // Category props
  showAddCategoryModal,
  setShowAddCategoryModal,
  openAddCategoryModal,
  handleAddCategory,
  showManageCategoriesModal,
  setShowManageCategoriesModal,
  openManageCategoriesModal,
  handleUpdateCategory,
  handleDeleteCategory,
  handleBatchDeleteCategories,
  handleReorderCategories,
  // Periods props
  openEditPeriodModal,
  handleDeletePeriod,
  handleBatchDeletePeriods,
  showEditPeriodModal,
  setShowEditPeriodModal,
  editingPeriodItem,
  editPeriodForm,
  setEditPeriodForm,
  handleSavePeriodEdit,
  // Add month modal props
  showAddMonthModal,
  setShowAddMonthModal,
  newMonthForm,
  setNewMonthForm,
  handleStartDateChange,
  handleAddNewMonth,
  currentUser = null,
  permissions = [],
  userPermissions = [],
  moduleName = 'Food'
}) {
  if (moduleName === 'Development') {
    return <DevelopmentModulePage view="master" />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* Master Data Section Switcher: Cost Heads vs Billing Periods vs Math Tools */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        borderBottom: '1px solid #edf0f8',
        paddingBottom: '14px',
        flexWrap: 'wrap'
      }}>
        <button
          type="button"
          onClick={() => setMasterFoodView('cost_heads')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 22px',
            borderRadius: '9999px',
            fontSize: '12.5px',
            fontWeight: masterFoodView === 'cost_heads' ? '800' : '600',
            backgroundColor: masterFoodView === 'cost_heads' ? '#6c56db' : '#ffffff',
            color: masterFoodView === 'cost_heads' ? '#ffffff' : '#6e768e',
            border: masterFoodView === 'cost_heads' ? '1px solid #6c56db' : '1px solid #edf0f8',
            cursor: 'pointer',
            boxShadow: masterFoodView === 'cost_heads' ? '0 4px 14px rgba(108,86,219,0.32)' : 'none',
            transition: 'all 0.15s ease'
          }}
        >
          <SlidersHorizontal size={14} color={masterFoodView === 'cost_heads' ? '#ff6088' : '#8f9bb3'} />
          <span>{moduleName === 'Hostel' ? 'Hostel Parameters & Template' : moduleName === 'Transport' ? 'Transport Fleet Parameters & Template' : `Categories & Cost Heads (${costHeadsList.length} Items)`}</span>
        </button>

        <button
          type="button"
          onClick={() => setMasterFoodView('periods')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 22px',
            borderRadius: '9999px',
            fontSize: '12.5px',
            fontWeight: masterFoodView === 'periods' ? '800' : '600',
            backgroundColor: masterFoodView === 'periods' ? '#6c56db' : '#ffffff',
            color: masterFoodView === 'periods' ? '#ffffff' : '#6e768e',
            border: masterFoodView === 'periods' ? '1px solid #6c56db' : '1px solid #edf0f8',
            cursor: 'pointer',
            boxShadow: masterFoodView === 'periods' ? '0 4px 14px rgba(108,86,219,0.32)' : 'none',
            transition: 'all 0.15s ease'
          }}
        >
          <Calendar size={14} color={masterFoodView === 'periods' ? '#ff6088' : '#8f9bb3'} />
          <span>Monthly Billing Cycles ({computedMatrix?.periods?.length || 0} Months)</span>
        </button>

        <button
          type="button"
          onClick={() => setMasterFoodView('formulas')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 22px',
            borderRadius: '9999px',
            fontSize: '12.5px',
            fontWeight: masterFoodView === 'formulas' ? '800' : '600',
            backgroundColor: masterFoodView === 'formulas' ? '#6c56db' : '#ffffff',
            color: masterFoodView === 'formulas' ? '#ffffff' : '#6e768e',
            border: masterFoodView === 'formulas' ? '1px solid #6c56db' : '1px solid #edf0f8',
            cursor: 'pointer',
            boxShadow: masterFoodView === 'formulas' ? '0 4px 14px rgba(108,86,219,0.32)' : 'none',
            transition: 'all 0.15s ease'
          }}
        >
          <Calculator size={14} color={masterFoodView === 'formulas' ? '#ff6088' : '#8f9bb3'} />
          <span>📐 Category Formulas & Functions</span>
        </button>

        <button
          type="button"
          onClick={() => setMasterFoodView('master_sheets')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 22px',
            borderRadius: '9999px',
            fontSize: '12.5px',
            fontWeight: masterFoodView === 'master_sheets' ? '800' : '600',
            backgroundColor: masterFoodView === 'master_sheets' ? '#6c56db' : '#ffffff',
            color: masterFoodView === 'master_sheets' ? '#ffffff' : '#6e768e',
            border: masterFoodView === 'master_sheets' ? '1px solid #6c56db' : '1px solid #edf0f8',
            cursor: 'pointer',
            boxShadow: masterFoodView === 'master_sheets' ? '0 4px 14px rgba(108,86,219,0.32)' : 'none',
            transition: 'all 0.15s ease'
          }}
        >
          <FileSpreadsheet size={14} color={masterFoodView === 'master_sheets' ? '#F5A524' : '#8f9bb3'} />
          <span>Master Sheet (Full Year & Next Year)</span>
        </button>

        {moduleName === 'Transport' && (
          <button
            type="button"
            onClick={() => setMasterFoodView('feedback_master')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 22px',
              borderRadius: '9999px',
              fontSize: '12.5px',
              fontWeight: masterFoodView === 'feedback_master' ? '800' : '600',
              backgroundColor: masterFoodView === 'feedback_master' ? '#14245C' : '#ffffff',
              color: masterFoodView === 'feedback_master' ? '#F5A524' : '#14245C',
              border: masterFoodView === 'feedback_master' ? '1.5px solid #14245C' : '1.5px solid #F5A524',
              cursor: 'pointer',
              boxShadow: masterFoodView === 'feedback_master' ? '0 4px 14px rgba(20,36,92,0.28)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <ListChecks size={14} />
            <span>Feedback Form Master</span>
          </button>
        )}
      </div>

      {masterMessage && (
        <div style={{
          padding: '12px 18px',
          borderRadius: '8px',
          fontSize: '13px',
          fontWeight: '600',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          backgroundColor: masterMessage.type === 'success' ? '#f0fdf4' : '#fef2f2',
          color: masterMessage.type === 'success' ? '#166534' : '#991b1b',
          border: `1px solid ${masterMessage.type === 'success' ? '#bbf7d0' : '#fecaca'}`
        }}>
          {masterMessage.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span>{masterMessage.text}</span>
        </div>
      )}

      {/* MAIN CONTAINER: SIDE-BY-SIDE WITH MATH TOOLS */}
      <div style={{
        display: 'flex',
        gap: '20px',
        alignItems: 'flex-start',
        width: '100%'
      }}>
        
        {/* LEFT / PRIMARY: MASTER DATA MANAGER */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {masterFoodView === 'cost_heads' && (
            moduleName === 'Hostel' ? (
              <HostelMasterManager />
            ) : moduleName === 'Transport' ? (
              <TransportMasterManager />
            ) : moduleName === 'CCTV' ? (
              <CctvMasterManager />
            ) : moduleName === 'Audit' ? (
              <AuditMasterManager />
            ) : moduleName === 'Purchase' ? (
              <PurchaseMasterManager
                setShowAddMonthModal={setShowAddMonthModal}
                currentUser={currentUser}
                permissions={permissions}
                userPermissions={userPermissions}
                periodsRefreshKey={computedMatrix?.periods?.length || 0}
              />
            ) : moduleName === 'Store' ? (
              <StoreMasterManager />
            ) : moduleName === 'Asset Audit' ? (
              <AssetAuditMasterManager setShowAddMonthModal={setShowAddMonthModal} />
            ) : (
              <CostHeadsManager
                costHeadsList={costHeadsList}
                categoriesList={categoriesList}
                draggedIdx={draggedIdx}
                dragOverIdx={dragOverIdx}
                handleDragStart={handleDragStart}
                handleDragOver={handleDragOver}
                handleDragEnd={handleDragEnd}
                handleDrop={handleDrop}
                handleMoveStep={handleMoveStep}
                openAddCostHeadModal={openAddCostHeadModal}
                openEditCostHeadModal={openEditCostHeadModal}
                handleDeleteCostHead={handleDeleteCostHead}
                handleBatchDeleteCostHeads={handleBatchDeleteCostHeads}
                showCostHeadModal={showCostHeadModal}
                setShowCostHeadModal={setShowCostHeadModal}
                editingCostHead={editingCostHead}
                costHeadForm={costHeadForm}
                setCostHeadForm={setCostHeadForm}
                handleSaveCostHead={handleSaveCostHead}
                openAddCategoryModal={openAddCategoryModal}
                openManageCategoriesModal={openManageCategoriesModal}
                handleUpdateCategory={handleUpdateCategory}
                handleDeleteCategory={handleDeleteCategory}
                moduleName={moduleName}
              />
            )
          )}

          {masterFoodView === 'periods' && (
            <PeriodsManager
              computedMatrix={computedMatrix}
              setShowAddMonthModal={setShowAddMonthModal}
              openEditPeriodModal={openEditPeriodModal}
              handleDeletePeriod={handleDeletePeriod}
              handleBatchDeletePeriods={handleBatchDeletePeriods}
            />
          )}

          {masterFoodView === 'formulas' && (
            <CategoryFormulaManager
              moduleName={moduleName}
              categoriesList={categoriesList}
              computedMatrix={computedMatrix}
              openAddCategoryModal={openAddCategoryModal}
            />
          )}

          {masterFoodView === 'master_sheets' && (
            <MasterSheetSection
              module={moduleName.toLowerCase().replace(/\s+/g, '_')}
              mode="master"
              currentUser={currentUser}
            />
          )}

          {masterFoodView === 'feedback_master' && moduleName === 'Transport' && (
            <TransportFeedbackMasterManager />
          )}
        </div>
      </div>

      {/* MODAL: ADD STANDALONE CATEGORY */}
      <AddCategoryModal
        isOpen={showAddCategoryModal}
        onClose={() => setShowAddCategoryModal(false)}
        onAddCategory={handleAddCategory}
        moduleName={moduleName}
        existingCategories={categoriesList}
        computedMatrix={computedMatrix}
      />

      {/* MODAL: MANAGE CATEGORIES */}
      <ManageCategoriesModal
        isOpen={showManageCategoriesModal}
        onClose={() => setShowManageCategoriesModal(false)}
        categoriesList={categoriesList}
        onUpdateCategory={handleUpdateCategory}
        onDeleteCategory={handleDeleteCategory}
        onBatchDeleteCategories={handleBatchDeleteCategories}
        onReorderCategories={handleReorderCategories}
        openAddCategoryModal={openAddCategoryModal}
      />

      {/* MODAL: EDIT BILLING MONTH */}
      <EditPeriodModal
        isOpen={showEditPeriodModal}
        onClose={() => setShowEditPeriodModal(false)}
        editingPeriodItem={editingPeriodItem}
        editPeriodForm={editPeriodForm}
        setEditPeriodForm={setEditPeriodForm}
        handleSavePeriodEdit={handleSavePeriodEdit}
      />

      {/* MODAL: ADD NEW MONTH */}
      <AddMonthModal
        isOpen={showAddMonthModal}
        onClose={() => setShowAddMonthModal(false)}
        newMonthForm={newMonthForm}
        setNewMonthForm={setNewMonthForm}
        handleStartDateChange={handleStartDateChange}
        handleAddNewMonth={handleAddNewMonth}
        moduleName={moduleName}
      />

    </div>
  );
}
