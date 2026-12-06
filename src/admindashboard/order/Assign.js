/* eslint-disable jsx-a11y/no-redundant-roles */
import { useEffect, useState } from 'react';
import axios from 'axios';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { BASE_URL } from '../../config';

const Assignorder = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    mode: '',
    carriers: '',
    remarks: 'na',
    msg: 'na',
    rate: '',
    cur: 'USD',
    scaleticketno: '',
    pickupLocation: '',
    deliveryLocation: '',
    pickupDate: '',
    deliveryDate: '',
  });

  const [carriersList, setCarriersList] = useState([]);
  const [showCarriers, setShowCarriers] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Function to fetch carriers from API fallback
  const fetchCarriers = async () => {
    try {
      const response = await axios.get(`${BASE_URL}api/getOrderData`, { withCredentials: true });
      const carriersData = response.data;
      setCarriersList(Array.isArray(carriersData?.carriers) ? carriersData.carriers : []);
    } catch (error) {
      console.error('Error fetching carriers:', error);
    }
  };

  useEffect(() => {
    let active = true;
    const loadAssignOrder = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const response = await axios.get(`${BASE_URL}api/assign/${id}`, { withCredentials: true });
        if (!active) return;

        const carriers = Array.isArray(response.data?.carriers) ? response.data.carriers : [];
        if (carriers.length > 0) {
          setCarriersList(carriers);
        }

        const product = response.data?.product_data;
        if (!product) {
          setLoadError('Order details not found.');
          return;
        }

        const initialMode = product.mode === 'CARRIER' || product.mode === 'LOG' ? product.mode : '';
        const initialCarrier = product.carriers && String(product.carriers) !== '0' ? String(product.carriers) : '';

        setFormData({
          mode: initialMode,
          carriers: initialMode === 'CARRIER' ? initialCarrier : '',
          remarks: product.remarks || 'na',
          msg: product.msg || 'na',
          rate: product.rate ?? '',
          cur: product.currency || 'USD',
          scaleticketno: product.customer_orderno || product.loadno || '',
          pickupLocation: product.pickuplocation || product.pickup_address || '',
          deliveryLocation: product.deliverylocation || product.delivery_address || '',
          pickupDate: product.pickup_date || '',
          deliveryDate: product.deliver_date || '',
        });
        setShowCarriers(initialMode === 'CARRIER');

        if (initialMode === 'CARRIER' && carriers.length === 0) {
          fetchCarriers();
        }
      } catch (error) {
        if (!active) return;
        const msg = error.response?.data?.message || error.response?.data?.error || 'Failed to load order details.';
        setLoadError(msg);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadAssignOrder();
    return () => {
      active = false;
    };
  }, [id]);

  // Handle change function for form inputs
  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === 'mode') {
      const isCarrier = value === 'CARRIER';
      setFormData((prev) => ({
        ...prev,
        mode: value,
        carriers: isCarrier ? prev.carriers : '',
      }));
      setShowCarriers(isCarrier);
      if (isCarrier && carriersList.length === 0) {
        fetchCarriers();
      }
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!formData.mode) {
      toast.error('Please select a transport mode.');
      return;
    }
    if (formData.mode === 'CARRIER' && !formData.carriers) {
      toast.error('Please select a carrier.');
      return;
    }
    if (!String(formData.remarks || '').trim()) {
      toast.error('Please enter a description.');
      return;
    }

    setIsSubmitting(true);
    try {
      const dataToSend = new FormData();
      dataToSend.append('mode', formData.mode);
      dataToSend.append('carriers', formData.mode === 'CARRIER' ? formData.carriers : '');
      dataToSend.append('remarks', formData.remarks);
      dataToSend.append('msg', formData.msg);
      dataToSend.append('rate', formData.rate);
      dataToSend.append('cur', formData.cur);

      const response = await axios.post(`${BASE_URL}api/assign/${id}`, dataToSend, {
        withCredentials: true,
      });

      if (response.data?.success) {
        toast.success(response.data.message || 'Order assigned successfully.');
        if (formData.mode === 'CARRIER' && response.data.url) {
          const opened = window.open(response.data.url, '_blank', 'noopener,noreferrer');
          if (!opened) {
            window.location.href = response.data.url;
            return;
          }
          navigate('/orderlist');
        } else {
          navigate('/triplist');
        }
      } else {
        toast.error(response.data?.error || response.data?.message || 'Failed to assign order.');
      }
    } catch (error) {
      console.error('Error submitting the order:', error);
      toast.error(error.response?.data?.error || error.response?.data?.message || 'Error submitting the order.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="content-wrapper" style={{ minHeight: 440 }}>
      <section className="content-header">
        <h1>
          Assign <small>Carriers</small>
        </h1>
        <ol className="breadcrumb">
          <li>
            <Link to="#"><i className="fa fa-dashboard" /> Home</Link>
          </li>
          <li className="active">Carriers</li>
        </ol>
      </section>

      <section className="content">
        <div className="row">
          <div className="col-md-12 col-xs-12">
            {loadError && (
              <div className="alert alert-danger" role="alert">
                {loadError}
              </div>
            )}
            <div className="box">
              {loading ? (
                <div className="box-body text-center text-muted" style={{ padding: 24 }}>
                  <i className="fa fa-spinner fa-spin" /> Loading order details...
                </div>
              ) : (
              <form role="form" onSubmit={handleSubmit}>
                <div className="box-body">
                  <div className="col-md-6 col-xs-12 pull pull-left">
                    <div className="form-group">
                      <label htmlFor="mode">Select Transport Mode</label>
                      <select
                        className="form-control"
                        id="mode"
                        name="mode"
                        value={formData.mode}
                        onChange={handleChange}
                      >
                        <option value="" disabled>--Select Mode--</option>
                        <option value="CARRIER">Carrier</option>
                        <option value="LOG">Logistics</option>
                      </select>
                    </div>

                    {/* Conditionally render the carrier dropdown */}
                    {showCarriers && (
                      <div className="form-group">
                        <label htmlFor="carriers">Select Carrier</label>
                        <select
                          className="form-control"
                          id="carriers"
                          name="carriers"
                          value={formData.carriers}
                          onChange={handleChange}
                        >
                          <option value="" disabled>--Select Carrier--</option>
                          {carriersList && carriersList.map((carrier) => (
                            <option key={carrier.id} value={String(carrier.id)}>
                              {carrier.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="form-group">
                      <label htmlFor="remarks">Description</label>
                      <textarea
                        className="form-control"
                        id="remarks"
                        name="remarks"
                        value={formData.remarks}
                        onChange={handleChange}
                        placeholder="Enter description"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="msg">Message for Carrier</label>
                      <textarea
                        className="form-control"
                        id="msg"
                        name="msg"
                        value={formData.msg}
                        onChange={handleChange}
                        placeholder="Enter Message for Carrier"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="rate">Rate</label>
                      <input
                        type="number"
                        className="form-control"
                        id="rate"
                        name="rate"
                        value={formData.rate}
                        onChange={handleChange}
                        placeholder="Enter Rate"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="cur">Currency</label>
                      <select
                        className="form-control"
                        id="cur"
                        name="cur"
                        value={formData.cur}
                        onChange={handleChange}
                      >
                        <option value="USD">USD</option>
                        <option value="CAD">CAD</option>
                      </select>
                    </div>
                  </div>

                  <div className="col-md-6 col-xs-12 pull pull-left">
                    <div className="form-group">
                      <label htmlFor="scaleticketno">Order #</label>
                      <input
                        type="text"
                        className="form-control"
                        id="scaleticketno"
                        name="scaleticketno"
                        value={formData.scaleticketno}
                        disabled
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="pickupLocation">Pickup Location</label>
                      <input
                        type="text"
                        className="form-control"
                        id="pickupLocation"
                        name="pickupLocation"
                        value={formData.pickupLocation}
                        disabled
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="deliveryLocation">Delivery at</label>
                      <input
                        type="text"
                        className="form-control"
                        id="deliveryLocation"
                        name="deliveryLocation"
                        value={formData.deliveryLocation}
                        disabled
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="pickupDate">Pickup Date</label>
                      <input
                        type="text"
                        className="form-control"
                        id="pickupDate"
                        name="pickupDate"
                        value={formData.pickupDate}
                        disabled
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="deliveryDate">Delivery Date</label>
                      <input
                        type="text"
                        className="form-control"
                        id="deliveryDate"
                        name="deliveryDate"
                        value={formData.deliveryDate}
                        disabled
                      />
                    </div>
                  </div>
                </div>

                <div className="box-footer">
                  <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? 'Confirming...' : 'Confirm Order'}
                  </button>
                  <Link to="/orderlist" className="btn btn-warning" style={{ marginLeft: 8 }}>Cancel Order</Link>
                </div>
              </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Assignorder;
