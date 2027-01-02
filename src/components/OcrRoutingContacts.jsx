import React from 'react';
import { Badge, Card } from '../design-system/components';

function Facts({ values }) {
  return <dl className="ocr-review__fields">{values.filter(([, value]) => value && (!Array.isArray(value) || value.length)).map(([label, value]) => <div className="ocr-review__field" key={label}><dt>{label}</dt><dd>{Array.isArray(value) ? value.join(', ') : value}</dd></div>)}</dl>;
}

export default function OcrRoutingContacts({ normalized }) {
  if (!normalized) return null;
  const billing = normalized.billing || {};
  const customs = Array.isArray(normalized.customs_brokers) ? normalized.customs_brokers : [];
  const inventory = normalized.document_contacts || {};
  const otherDetails = Array.isArray(normalized.other_details) ? normalized.other_details : [];
  return <>
    <Card as="article" className="ocr-review__card" aria-label="Invoice billing contacts">
      <div className="ocr-review__card-heading"><h3>Invoice billing contacts</h3><Badge tone="warning">Review recipients</Badge></div>
      <Facts values={[
        ['Bill-to company', billing.name], ['Billing contact', billing.contact], ['Billing address', billing.address],
        ['Invoice email recipients', billing.emails], ['Invoice CC recipients', billing.cc_emails], ['Billing phone', billing.phone],
        ['Invoice reference', billing.invoice_reference], ['Invoice instructions', billing.invoice_instructions],
        ['Payment terms', billing.payment_terms], ['Required invoice documents', billing.required_documents], ['Submission portal', billing.portal_url],
        ['Broker legal name', normalized.broker?.legal_name], ['Broker MC', normalized.broker?.mc_number], ['Broker USDOT', normalized.broker?.usdot_number],
        ['Carrier legal name', normalized.carrier?.legal_name], ['Carrier MC', normalized.carrier?.mc_number], ['Carrier USDOT', normalized.carrier?.usdot_number],
      ]} />
      {!billing.emails?.length && <p className="ocr-review__missing">Invoice submission email was not identified. Check the original confirmation.</p>}
    </Card>
    <Card as="article" className="ocr-review__card" aria-label="Customs broker contacts">
      <div className="ocr-review__card-heading"><h3>Customs broker contacts</h3><Badge tone="warning">Review routing</Badge></div>
      {!customs.length && <p className="ocr-review__missing">Customs broker contacts were not identified. Check the original confirmation.</p>}
      {customs.map((broker, index) => <section key={index}><h4>{broker.name || 'Customs broker'}</h4><Facts values={[
        ['Contact', broker.contact], ['Address', broker.address], ['Phone', broker.phone], ['Customs paperwork email', broker.emails],
        ['Canada / PARS email', broker.pars_emails], ['US / PAPS email', broker.paps_emails], ['Country', broker.country],
        ['Direction', broker.direction], ['Broker code', broker.broker_code], ['Port of entry', broker.port_of_entry],
        ['PARS / PAPS reference', broker.pars_paps_number], ['Instructions', broker.instructions],
      ]} /></section>)}
    </Card>
    <Card as="article" className="ocr-review__card" aria-label="All document contact details">
      <h3>All printed contact details</h3><p>Includes addresses and identifiers whose business role still needs review.</p>
      <Facts values={[["Every email on the document", inventory.emails], ["Printed MC numbers", inventory.mc_numbers], ["Printed USDOT numbers", inventory.usdot_numbers]]} />
    </Card>
    {!!otherDetails.length && <Card as="article" className="ocr-review__card" aria-label="All remaining document details">
      <h3>All remaining printed details</h3><p>References, cargo, equipment, paperwork, detention, cancellation, border and other instructions retained for review.</p>
      <dl className="ocr-review__fields">{otherDetails.map((detail, index) => <div className="ocr-review__field" key={`${detail.label}-${index}`}><dt>{detail.label}{detail.page ? ` · page ${detail.page}` : ''}</dt><dd>{detail.value}{detail.evidence && detail.evidence !== detail.value ? ` — ${detail.evidence}` : ''}</dd></div>)}</dl>
    </Card>}
  </>;
}
