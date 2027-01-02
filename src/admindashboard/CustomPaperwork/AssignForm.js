import React from 'react';
import { Link } from 'react-router-dom';
import './AssignForm.css';

export default function AssignForm({ onClose, selectedTripId, selectedDoc, accountId }) {
  const query = new URLSearchParams();
  if (accountId) query.set('account_id', accountId);
  if (selectedTripId) query.set('trip_id', selectedTripId);
  if (selectedDoc?.order_id) query.set('order_id', selectedDoc.order_id);
  return <div className="modal d-block" role="dialog" aria-modal="true" aria-labelledby="customs-cover-dialog-title" style={{ background: 'rgba(0,0,0,.45)' }}>
    <div className="modal-dialog"><div className="modal-content">
      <div className="modal-header"><h2 id="customs-cover-dialog-title">Prepare customs cover sheet</h2><button type="button" className="btn-close" aria-label="Close cover sheet dialog" onClick={onClose} /></div>
      <div className="modal-body"><p>Use the shared Cover Sheet workspace to load the linked order and trip, verify broker information, save a revision and preview its PDF.</p><p>Email preparation creates a draft for review. It does not send an email or submit a customs manifest.</p>{selectedDoc && <p>Selected document: {selectedDoc.original_name || selectedDoc.type || `#${selectedDoc.id}`}</p>}</div>
      <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><Link className="btn btn-primary" to={`/listcoversheet?${query}`}>Open Cover Sheet workspace</Link></div>
    </div></div>
  </div>;
}
