import React from "react";
import { Link } from "react-router-dom";
import "./forms.css";

export const FormSection = ({ id, title, children }) => (
  <div className="box">
    <div className="box-body">
      {title && (
        <h4 id={id || "section-details"}>
          <span className="label">{title}</span>
        </h4>
      )}
      <div className="row g-3">{children}</div>
    </div>
  </div>
);

const FormPageShell = ({
  title,
  subtitle,
  breadcrumbParent,
  breadcrumbParentTo,
  breadcrumbCurrent,
  backTo,
  backLabel = "← Back",
  loading = false,
  loadError = "",
  successMessage = "",
  errorMessage = "",
  onDismissSuccess,
  onDismissError,
  onSubmit,
  submitLabel = "Save",
  savingLabel = "Saving...",
  saving = false,
  children,
}) => {
  return (
    <div className="content-wrapper iso-form-workspace iso-entry-page">
      <section className="content-header">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h1>
              {title} {subtitle && <small>{subtitle}</small>}
            </h1>
            <ol className="breadcrumb">
              <li>
                <Link to="/dashboard">
                  <i className="fa fa-dashboard" /> Home
                </Link>
              </li>
              {breadcrumbParent && (
                <li>
                  <Link to={breadcrumbParentTo || "#"}>{breadcrumbParent}</Link>
                </li>
              )}
              {breadcrumbCurrent && <li className="active">{breadcrumbCurrent}</li>}
            </ol>
          </div>
          {backTo && (
            <Link to={backTo} className="btn btn-warning">
              {backLabel}
            </Link>
          )}
        </div>
      </section>

      <section className="content">
        {loading ? (
          <div className="box p-5 text-center">
            <div className="spinner-border text-primary mb-2" role="status" />
            <div className="text-muted">Loading details...</div>
          </div>
        ) : loadError ? (
          <div className="alert alert-danger d-flex justify-content-between align-items-center">
            <span>{loadError}</span>
            {backTo && (
              <Link to={backTo} className="btn btn-sm btn-outline-light">
                Go Back
              </Link>
            )}
          </div>
        ) : (
          <form onSubmit={onSubmit} encType="multipart/form-data">
            {successMessage && (
              <div className="alert alert-success alert-dismissible fade show" role="alert">
                {successMessage}
                {onDismissSuccess && (
                  <button type="button" className="btn-close" aria-label="Close" onClick={onDismissSuccess} />
                )}
              </div>
            )}
            {errorMessage && (
              <div className="alert alert-danger alert-dismissible fade show" role="alert">
                {errorMessage}
                {onDismissError && (
                  <button type="button" className="btn-close" aria-label="Close" onClick={onDismissError} />
                )}
              </div>
            )}

            {children}

            <div className="entry-footer-actions">
              {backTo && (
                <Link to={backTo} className="btn btn-warning">
                  Cancel
                </Link>
              )}
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? savingLabel : submitLabel}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};

export default FormPageShell;
