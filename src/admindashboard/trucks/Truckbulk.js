import React, { useEffect, useState } from "react";
import axios from "axios";
import { Link } from 'react-router-dom';
import { BASE_URL } from "../../config";

const Truckbulk = () => {
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [account, setAccount] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${BASE_URL}api/account-contexts`, { withCredentials: true, signal: controller.signal })
      .then(({ data }) => {
        if (data?.status !== true || !Array.isArray(data.accounts)) throw new Error('Authorized companies are unavailable.');
        setAccounts(data.accounts);
        if (data.accounts.length === 1) setAccount(String(data.accounts[0].account_id));
      })
      .catch(error => setMessage(error.response?.data?.message || error.message));
    return () => controller.abort();
  }, []);

  const handleFileChange = (e) => {
    const selected = e.target.files[0];

    if (
      selected &&
      (selected.name.endsWith(".csv") || selected.name.endsWith(".xlsx"))
    ) {
      setFile(selected);
      setMessage("");
    } else {
      setMessage("❌ Please upload only .csv or .xlsx files");
      setFile(null);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setMessage("⚠️ Please select a file first");
      return;
    }
    if (!account) {
      setMessage("⚠️ Select the company that owns these truck records");
      return;
    }

    setLoading(true);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("account_id", account);

    try {
      const response = await axios.post(
        `${BASE_URL}truck-bulk/upload`,
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
          withCredentials: true,
        }
      );

      setMessage(
        `✅ Upload Successful: ${response.data.message || "File imported successfully!"}`
      );
    } catch (error) {
      console.error(error);
      setMessage(`❌ ${error.response?.data?.message || "Upload failed. Please check the file and company selection."}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="d-flex justify-content-center align-items-center vh-100"
      style={{
        background: "linear-gradient(135deg, #1F4037 0%, #99F2C8 100%)",
        padding: "20px",
      }}
    >
      <div
        className="p-4 shadow-lg"
        style={{
          width: "420px",
          borderRadius: "20px",
          background: "rgba(255, 255, 255, 0.18)",
          backdropFilter: "blur(15px)",
          WebkitBackdropFilter: "blur(15px)",
          border: "1px solid rgba(255, 255, 255, 0.3)",
          color: "#fff",
          transition: "transform 0.3s ease, box-shadow 0.3s ease",
        }}
        onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.03)")}
        onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
      >
        <div className="text-center mb-3">
          <i
            className="bi bi-cloud-upload-fill"
            style={{ fontSize: "3rem", color: "#fff" }}
          ></i>
          <h3 className="fw-bold mt-2">Bulk Upload Trucks</h3>
          <p className="text-light small mb-0">
            Upload truck records easily using CSV or Excel file
          </p>
        </div>

        {/* Example Templates */}
        <div
          className="p-3 mb-4"
          style={{
            borderRadius: "10px",
            backgroundColor: "rgba(255,255,255,0.15)",
          }}
        >
          <p className="fw-semibold mb-2 text-center">📂 Example Templates</p>

          <div className="d-flex justify-content-center gap-2">
            <Link
              to="/trucks-Csv.csv"
              download
              className="btn btn-sm btn-outline-light"
              style={{ borderRadius: "8px" }}
            >
              <i className="bi bi-filetype-csv me-1"></i>CSV
            </Link>

            <Link
              to="/trucks-xlsx.xlsx"
              download
              className="btn btn-sm btn-outline-light"
              style={{ borderRadius: "8px" }}
            >
              <i className="bi bi-filetype-xlsx me-1"></i>XLSX
            </Link>
          </div>
        </div>

        {/* File Upload */}
        <div className="mb-3">
          <label className="form-label text-light fw-semibold">
            Company account
          </label>
          <select className="form-select" value={account} onChange={event => setAccount(event.target.value)} required>
            <option value="">Choose authorized company</option>
            {accounts.map(row => <option key={row.account_id} value={row.account_id}>{row.account_name || row.name || row.account_id}</option>)}
          </select>
        </div>

        <div className="mb-3">
          <label className="form-label text-light fw-semibold">
            Select File
          </label>
          <input
            type="file"
            accept=".csv,.xlsx"
            className="form-control bg-transparent text-light border-light"
            onChange={handleFileChange}
            style={{ borderRadius: "10px" }}
          />
        </div>

        {file && (
          <div
            className="alert alert-info py-2 text-dark mt-3"
            style={{ borderRadius: "10px" }}
          >
            <i className="bi bi-paperclip me-2"></i>
            <strong>Selected:</strong> {file.name}
          </div>
        )}

        {/* Upload Button */}
        <button
          className="btn btn-light w-100 fw-semibold mt-3"
          style={{
            borderRadius: "10px",
            color: "#1F4037",
            transition: "all 0.3s",
          }}
          onClick={handleUpload}
          disabled={loading}
          onMouseEnter={(e) =>
            (e.currentTarget.style.backgroundColor = "#fff")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.backgroundColor = "#f8f9fa")
          }
        >
          {loading ? (
            <>
              <span className="spinner-border spinner-border-sm me-2"></span>
              Uploading...
            </>
          ) : (
            <>
              <i className="bi bi-upload me-2"></i>
              Upload File
            </>
          )}
        </button>

        {/* Message Box */}
        {message && (
          <div
            className={`mt-3 alert ${message.includes("✅")
                ? "alert-success"
                : message.includes("❌")
                  ? "alert-danger"
                  : "alert-warning"
              } py-2`}
            style={{ borderRadius: "10px" }}
          >
            {message}
          </div>
        )}
      </div>
    </div>
  );
};

export default Truckbulk;
