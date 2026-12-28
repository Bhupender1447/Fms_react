import React from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../design-system/components';

export default function CustomsSubmissionNotice() {
  return <Alert tone="warning" title="Manual customs entry enabled">
    You can enter and revise customs details manually without OCR. Values are local to this form until saved. Unsaved changes remain local to this form. Use Save manifest draft to persist company-owned details and original document links, then open the saved review.
    {' '}Live sending remains unavailable until the BorderConnect filing/status contract and company credentials are verified. A saved draft or human approval does not send a manifest.
    {' '}<Link to="/customs/review">Open Customs Manifest Review</Link>.
    Manifest acceptance is not customs release.
  </Alert>;
}
