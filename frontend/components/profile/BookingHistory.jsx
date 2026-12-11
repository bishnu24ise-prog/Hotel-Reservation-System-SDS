/**
 * @name Hotel Room Booking System
 * @author Md. Samiur Rahman (Mukul)
 * @description Hotel Room Booking and Management System Software ~ Developed By Md. Samiur Rahman (Mukul)
 * @copyright ©2023 ― Md. Samiur Rahman (Mukul). All rights reserved.
 * @version v0.0.1
 *
 */

import { ExclamationCircleFilled, SortAscendingOutlined, SortDescendingOutlined } from '@ant-design/icons';
import {
  Button, Empty, Modal, Rate, Result, Space, Table, Tag, Tooltip
} from 'antd';
import dayjs from 'dayjs';
import Link from 'next/link';
import React, { useState } from 'react';
import { Calendar } from 'react-multi-date-picker';
import DatePanel from 'react-multi-date-picker/plugins/date_panel';
import useFetchData from '../../hooks/useFetchData';
import ApiService from '../../utils/apiService';
import arrayToCommaSeparatedText from '../../utils/arrayToCommaSeparatedText';
import notificationWithIcon from '../../utils/notification';
import { bookingStatusAsResponse } from '../../utils/responseAsStatus';
import ReviewAddModal from '../utilities/ReviewAddModal';

const { confirm } = Modal;

function BookingHistory() {
  const [fetchAgain, setFetchAgain] = useState(false);
  const [filter, setFilter] = useState({
    page: 1, limit: 10, sort: 'desc'
  });
  const [addReviewModal, setAddReviewModal] = useState({
    open: false, bookingId: null
  });
  const [modifyModal, setModifyModal] = useState({
    open: false, bookingId: null, dates: []
  });
  const [modifyLoading, setModifyLoading] = useState(false);

  // fetch user booking history API data
  const [loading, error, response] = useFetchData(`/api/v1/get-user-booking-orders?limit=${filter.limit}&page=${filter.page}&sort=${filter.sort}`, fetchAgain);
  const isNoBookings = error === 'No bookings found for the specified user';

  // function to handle modify booking dates
  const handleModifyBookingDates = () => {
    if (!modifyModal.dates || modifyModal.dates.length === 0) {
      notificationWithIcon('error', 'ERROR', 'Please select at least 1 new date.');
      return;
    }
    setModifyLoading(true);
    ApiService.put(`/api/v1/modify-booking-order/${modifyModal.bookingId}`, {
      booking_dates: modifyModal.dates
    })
      .then((res) => {
        setModifyLoading(false);
        if (res?.result_code === 0) {
          notificationWithIcon('success', 'SUCCESS', res?.result?.message || 'Booking dates modified successful');
          setModifyModal({ open: false, bookingId: null, dates: [] });
          setFetchAgain((prev) => !prev);
        } else {
          notificationWithIcon('error', 'ERROR', 'Sorry! Something went wrong. App server error');
        }
      })
      .catch((err) => {
        setModifyLoading(false);
        notificationWithIcon('error', 'ERROR', err?.response?.data?.result?.error?.message || err?.response?.data?.result?.error || 'Failed to modify booking dates');
      });
  };

  // function handle cancel room booking order
  const handleCancelBookingOrder = (id) => {
    confirm({
      // title: 'SEND EMAIL VERIFICATION LINK',
      icon: <ExclamationCircleFilled />,
      content: 'Are you sure cancel your room booking order?',
      onOk() {
        return new Promise((resolve, reject) => {
          ApiService.put(`/api/v1/cancel-booking-order/${id}`)
            .then((res) => {
              if (res?.result_code === 0) {
                notificationWithIcon('success', 'SUCCESS', res?.result?.message || 'Booking order cancel successful');
                setFetchAgain(!fetchAgain);
                resolve();
              } else {
                notificationWithIcon('error', 'ERROR', 'Sorry! Something went wrong. App server error');
                reject();
              }
            })
            .catch((err) => {
              notificationWithIcon('error', 'ERROR', err?.response?.data?.result?.error?.message || err?.response?.data?.result?.error || 'Sorry! Something went wrong. App server error');
              reject();
            });
        }).catch(() => notificationWithIcon('error', 'ERROR', 'Oops errors!'));
      }
    });
  };

  return (
    <>
      {isNoBookings ? (
        <Empty
          className='my-10'
          description={<span>You have not placed any bookings yet.</span>}
        />
      ) : error ? (
        <Result
          title='Failed to fetch'
          subTitle={error}
          status='500'
          extra={(
            <Button
              className='gradient-primary-btn'
              onClick={() => setFetchAgain(!fetchAgain)}
              type='primary'
              size='large'
              loading={loading}
              disabled={loading}
            >
              Try to Again
            </Button>
          )}
        />
      ) : (
        <Table
          className='h-[74vh] overflow-y-scroll'
          columns={[
            {
              key: 1,
              title: (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  Booking Dates
                  {filter.sort === 'asc'
                    ? (<SortAscendingOutlined />)
                    : (<SortDescendingOutlined />)}
                </div>
              ),
              dataIndex: 'booking_dates',
              render: (data) => (
                arrayToCommaSeparatedText(data?.map(
                  (date) => (date.split('T')[0])
                ))
              ),
              sorter: true,
              sortOrder: filter.sort === 'asc' ? 'ascend' : 'descend',
              align: 'left'
            },
            {
              key: 2,
              title: 'Booking Room',
              dataIndex: 'room',
              render: (data) => (
                <Link href={`/rooms/${data?.room_slug}`} target='_blank'>
                  <Button
                    className='btn-primary'
                    size='large'
                    type='link'
                  >
                    {data?.room_name || 'N/A'}
                  </Button>
                </Link>
              ),
              align: 'center'
            },
            {
              key: 3,
              title: 'Booking Status',
              dataIndex: 'booking_status',
              render: (data) => (
                <Tag color={bookingStatusAsResponse(data).color}>
                  {bookingStatusAsResponse(data).level}
                </Tag>
              ),
              align: 'center'
            },
            {
              key: 4,
              title: 'Review & Ratting',
              dataIndex: 'reviews',
              render: (data) => (
                <Tooltip
                  title={data?.message}
                  placement='top'
                  trigger='hover'
                >
                  <span>
                    {data ? (
                      <Rate value={data?.rating} disabled />
                    ) : 'N/A'}
                  </span>
                </Tooltip>
              ),
              align: 'center'
            },
            {
              key: 5,
              title: 'Actions',
              dataIndex: 'actions',
              render: (_, record) => (
                <Space size='middle'>
                  {(record?.booking_status === 'pending' || record?.booking_status === 'approved') && (
                    <Button
                      type='default'
                      size='middle'
                      onClick={() => setModifyModal({
                        open: true,
                        bookingId: record?.id,
                        dates: (record?.booking_dates || []).map((d) => String(d).split('T')[0])
                      })}
                    >
                      Modify Dates
                    </Button>
                  )}

                  {record?.booking_status === 'pending' && (
                    <Button
                      className='w-[85px]'
                      type='default'
                      size='middle'
                      danger
                      onClick={() => handleCancelBookingOrder(record?.id)}
                    >
                      Cancel Booking
                    </Button>
                  )}

                  {record?.booking_status === 'in-reviews' && (
                    <Button
                      className='w-[85px]'
                      type='primary'
                      size='middle'
                      onClick={() => setAddReviewModal(
                        (prevState) => ({ ...prevState, open: true, bookingId: record?.id })
                      )}
                    >
                      To Reviews
                    </Button>
                  )}

                  {(record?.booking_status === 'cancel' || record?.booking_status === 'rejected' || record?.booking_status === 'checked-in' || record?.booking_status === 'checked-out' || record?.booking_status === 'completed') && 'Action Not Possible!'}
                </Space>
              ),
              align: 'center'
            }
          ]}
          dataSource={response?.data?.rows}
          pagination={{
            // pagination
            total: response?.data?.total_rows || 0,
            current: response?.data?.current_page || filter.page,
            hideOnSinglePage: false,
            onChange: (data) => setFilter((prevSate) => ({ ...prevSate, page: data })),
            // limit
            defaultPageSize: filter?.limit,
            pageSize: filter?.limit,
            pageSizeOptions: [5, 10, 20, 30, 40, 50, 100],
            showSizeChanger: true,
            onShowSizeChange: (_, num) => setFilter((prevSate) => ({ ...prevSate, limit: num })),
            // settings
            position: ['bottomCenter']
          }}
          // sort
          sortDirections={['ascend', 'descend']}
          onChange={(_, __, sorter) => setFilter(
            (prevSate) => ({ ...prevSate, sort: sorter?.order === 'ascend' ? 'asc' : 'desc' })
          )}
          showSorterTooltip={false}
          loading={loading}
          rowKey='id'
          bordered
        />
      )}

      {/* to review add modal component */}
      {addReviewModal?.open && (
        <ReviewAddModal
          addReviewModal={addReviewModal}
          setAddReviewModal={setAddReviewModal}
          setFetchAgain={setFetchAgain}
        />
      )}

      {/* modify booking dates modal */}
      <Modal
        title='Modify Booking Stay Dates:'
        open={modifyModal.open}
        onOk={handleModifyBookingDates}
        confirmLoading={modifyLoading}
        onCancel={() => setModifyModal({ open: false, bookingId: null, dates: [] })}
        okText='Save Dates'
        centered
      >
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Calendar
            plugins={[<DatePanel key='modify-date-panel' position='right' sort='date' />]}
            minDate={new Date(new Date()).setDate(new Date().getDate() + 1)}
            maxDate={new Date(new Date()).setDate(new Date().getDate() + 60)}
            value={modifyModal.dates}
            onChange={(dates) => {
              const formatted = (dates || []).map((d) => {
                const nativeDate = d && typeof d.toDate === 'function' ? d.toDate() : d;
                return dayjs(nativeDate).format('YYYY-MM-DD');
              });
              setModifyModal((prev) => ({ ...prev, dates: formatted }));
            }}
            format='YYYY-MM-DD'
            multiple
          />
        </div>
      </Modal>
    </>
  );
}

export default BookingHistory;
