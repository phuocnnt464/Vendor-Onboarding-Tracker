import { useEffect, useState } from 'react';
import { Alert, Form, Input, Modal, Select, Space, Typography } from 'antd';
import { statusLabel } from '../constants/labels.js';
import { StageTag, StatusTag } from './VendorTags.jsx';

export default function ChangeStatusModal({ vendor, open, onCancel, onSubmit }) {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const toStatus = Form.useWatch('toStatus', form);

  useEffect(() => {
    if (open && vendor) {
      form.resetFields();
      form.setFieldsValue({
        toStatus: vendor.allowedStatuses.length === 1 ? vendor.allowedStatuses[0] : undefined,
        note: '',
      });
      setError(null);
      setSubmitting(false);
    }
    // Chỉ reset khi mở modal hoặc đổi vendor; tải lại nền không xoá dữ liệu đang nhập.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, vendor?.id, form]);

  if (!vendor) return null;
  const noteRequired = toStatus === 'NEEDS_RESUBMISSION';

  async function handleOk() {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({ toStatus: values.toStatus, note: values.note?.trim() || null });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={`Change status — ${vendor.name}`}
      open={open}
      onCancel={onCancel}
      onOk={handleOk}
      okText="Confirm"
      confirmLoading={submitting}
      cancelButtonProps={{ disabled: submitting }}
      maskClosable={!submitting}
      forceRender
    >
      <Form form={form} layout="vertical" disabled={submitting} style={{ marginTop: 16 }}>
        <Form.Item label="Current">
          <Space size={8} wrap>
            <StageTag stage={vendor.stage} />
            {vendor.status === 'IN_PROGRESS' ? (
              <Typography.Text type="secondary">In progress</Typography.Text>
            ) : (
              <StatusTag status={vendor.status} />
            )}
          </Space>
        </Form.Item>
        <Form.Item
          label="New status"
          name="toStatus"
          rules={[{ required: true, message: 'Please choose a status' }]}
        >
          <Select
            placeholder="Select a status"
            options={vendor.allowedStatuses.map((s) => ({ value: s, label: statusLabel(s) }))}
          />
        </Form.Item>
        <Form.Item
          label="Note"
          name="note"
          rules={[
            {
              required: noteRequired,
              whitespace: true,
              message: 'Please describe what the vendor needs to resend',
            },
          ]}
          extra={noteRequired ? null : 'Optional'}
        >
          <Input.TextArea
            rows={3}
            maxLength={500}
            showCount
            placeholder={noteRequired ? 'What does the vendor need to resend?' : 'Add context (optional)'}
          />
        </Form.Item>
      </Form>
      <Space direction="vertical" style={{ width: '100%' }}>
        {error && <Alert type="error" showIcon message={error} />}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Changing status does not reset the stuck timer.
        </Typography.Text>
      </Space>
    </Modal>
  );
}
