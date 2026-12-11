/**
 * @name Hotel Room Booking System
 * @author Md. Samiur Rahman (Mukul)
 * @description Hotel Room Booking and Management System Software ~ Developed By Md. Samiur Rahman (Mukul)
 * @copyright ©2023 ― Md. Samiur Rahman (Mukul). All rights reserved.
 * @version v0.0.1
 *
 */

import { ExclamationCircleOutlined } from '@ant-design/icons';
import {
  Alert, Button, Checkbox, Modal, Spin, message
} from 'antd';
import dayjs from 'dayjs';
import { useRouter } from 'next/router';
import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import { Calendar } from 'react-multi-date-picker';
import DatePanel from 'react-multi-date-picker/plugins/date_panel';
import DatePickerHeader from 'react-multi-date-picker/plugins/date_picker_header';
import Toolbar from 'react-multi-date-picker/plugins/toolbar';
import ApiService from '../../utils/apiService';
import notificationWithIcon from '../../utils/notification';

const { confirm } = Modal;

function OrderPlaceModal({ bookingModal, setBookingModal }) {
  const [selectedDates, setSelectedDates] = useState([]);
  const [payNow, setPayNow] = useState(false);
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const router = useRouter();

  // fetch live PricingService quote & AvailabilityService check when dates change
  useEffect(() => {
    if (!bookingModal?.open || !bookingModal?.roomId || selectedDates.length === 0) {
      setQuote(null);
      return undefined;
    }

    let cancelled = false;
    setQuoteLoading(true);
    ApiService.post(`/api/v1/pricing-quote/${bookingModal.roomId}`, {
      booking_dates: selectedDates
    })
      .then((res) => {
        if (!cancelled && res?.result_code === 0) {
          setQuote(res?.result?.data || null);
        }
      })
      .catch(() => {
        if (!cancelled) setQuote(null);
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [bookingModal?.open, bookingModal?.roomId, selectedDates]);

  // handle date change on date picker
  const handleDateChange = (dates) => {
    const formattedDates = (dates || []).map((date) => {
      const nativeDate = date && typeof date.toDate === 'function' ? date.toDate() : date;
      return dayjs(nativeDate).format('YYYY-MM-DD');
    });
    setSelectedDates(formattedDates);
  };

  // function to handle placed room booking order
  const handlePlacedOrder = () => {
    if (selectedDates.length === 0) {
      notificationWithIcon('error', 'ERROR', 'Minimum 1 date selection is required to placed an room booking order.');
    } else if (selectedDates.length > 5) {
      notificationWithIcon('error', 'ERROR', 'Maximum 5 days selection possible to placed an room booking order.');
    } else {
      confirm({
        title: payNow ? 'Confirm booking and pay via MockPaymentGateway?' : 'Are your selected dates booked this Room?',
        icon: <ExclamationCircleOutlined />,
        okText: 'Ok',
        cancelText: 'Cancel',
        onOk() {
          return new Promise((resolve, reject) => {
            ApiService.post(`/api/v1/placed-booking-order/${bookingModal?.roomId}`, {
              booking_dates: selectedDates,
              pay_now: payNow
            })
              .then((res) => {
                resolve();
                if (res?.result_code === 0) {
                  notificationWithIcon('success', 'SUCCESS', (res?.result?.message || 'Your room booking order placed successful'));
                  setBookingModal((prevState) => ({ ...prevState, open: false, roomId: null }));
                  router.push('/profile?tab=booking-history');
                  setSelectedDates([]);
                  setPayNow(false);
                } else {
                  notificationWithIcon('error', 'ERROR', 'Sorry! Something went wrong. App server error');
                }
              })
              .catch((err) => {
                notificationWithIcon('error', 'ERROR', (err?.response?.data?.result?.error?.message || err?.response?.data?.result?.error || err?.message || 'Sorry! Something went wrong. App server error'));
                reject();
              });
          }).catch((err) => message.error(err?.message || 'Oops errors!'));
        }
      });
    }
  };

  return (
    <Modal
      title='Select data which dates are you Booked Room:'
      open={bookingModal.open}
      onOk={() => setBookingModal((prevState) => (
        { ...prevState, open: false, roomId: null }
      ))}
      onCancel={() => setBookingModal((prevState) => (
        { ...prevState, open: false, roomId: null }
      ))}
      closable={false}
      centered
      footer={[
        <div key='custom-footer'>
          {/* button closed/hide modal */}
          <Button
            onClick={() => setBookingModal((prevState) => (
              { ...prevState, open: false, roomId: null }
            ))}
            type='default'
            size='middle'
          >
            Cancel
          </Button>

          {/* button to handle placed order */}
          <Button
            onClick={handlePlacedOrder}
            type='primary'
            size='middle'
          >
            Placed Order
          </Button>
        </div>
      ]}
    >
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <Calendar
          style={{ width: '100%' }}
          plugins={[
            <DatePickerHeader
              key='date-picker-header'
              position='top'
              size='medium'
            />,
            <DatePanel
              style={{ width: '100%' }}
              key='date-panel'
              position='right'
              sort='date'
            />,
            <Toolbar
              key='toolbar'
              position='bottom'
            />
          ]}
          minDate={new Date(new Date()).setDate(new Date().getDate() + 1)}
          maxDate={new Date(new Date()).setDate(new Date().getDate() + 30)}
          onChange={handleDateChange}
          value={selectedDates}
          format='YYYY/MM/DD'
          highlightToday
          multiple
        />
      </div>

      {selectedDates.length > 0 && (
        <div style={{ marginTop: '14px' }}>
          {quoteLoading ? (
            <div style={{ textAlign: 'center', padding: '8px' }}>
              <Spin size='small' />
            </div>
          ) : quote && (
            <div
              style={{
                padding: '10px 12px',
                background: '#f7f9fc',
                borderRadius: '6px',
                border: '1px solid #e6edf5'
              }}
            >
              {!quote.available && (
                <Alert
                  type='error'
                  showIcon
                  style={{ marginBottom: '8px' }}
                  message='Selected dates overlap with an active booking.'
                />
              )}
              <div><strong>{`PricingPolicy Quote (${quote.nights} night${quote.nights > 1 ? 's' : ''}):`}</strong></div>
              <div>{`Subtotal: ${quote.currency} ${quote.subtotal.toFixed(2)} | Tax (${Math.round(quote.tax_rate * 100)}%): ${quote.currency} ${quote.tax.toFixed(2)}`}</div>
              <div><strong>{`Total: ${quote.currency} ${quote.total.toFixed(2)}`}</strong></div>
              <div style={{ fontSize: '12px', color: '#555', marginTop: '4px' }}>
                {`Check-in: ${quote.check_in_time} | Check-out: ${quote.check_out_time} | Free cancel window: ${quote.cancellation_window_hours}h prior`}
              </div>
              <div style={{ marginTop: '8px' }}>
                <Checkbox checked={payNow} onChange={(e) => setPayNow(e.target.checked)}>
                  Pay &amp; Confirm Now via BillingService (MockPaymentGateway)
                </Checkbox>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

OrderPlaceModal.defaultProps = {
  bookingModal: { open: false, roomId: null }
};

OrderPlaceModal.propTypes = {
  bookingModal: PropTypes.object
};

export default OrderPlaceModal;
