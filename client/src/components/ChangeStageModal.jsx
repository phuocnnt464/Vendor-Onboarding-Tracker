import { useEffect, useState } from 'react';
import { Alert, Form, Input, Modal, Select, Space, Typography } from 'antd';
import { isBackward, stageLabel } from '../constants/labels.js';
import { StageTag } from './VendorTags.jsx';

export default function ChangeStageModal({ vendor, open, onCancel, onSubmit }) {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const toStage = Form.useWatch('toStage', form);

  useEffect(() => {
    if (open && vendor) {
      form.resetFields();
      // Chọn sẵn stage tiến lên nếu chỉ có một hướng đi tới.
      const forward = vendor.allowedStages.filter((s) => !isBackward(vendor.stage, s));
      form.setFieldsValue({ toStage: forward.length === 1 ? forward[0] : undefined, note: '' });
      setError(null);
      setSubmitting(false);
    }
    // Chỉ reset khi mở modal hoặc đổi vendor; tải lại nền không xoá dữ liệu đang nhập.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, vendor?.id, form]);

  if (!vendor) return null;
  const backward = toStage ? isBackward(vendor.stage, toStage) : false;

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
      await onSubmit({ toStage: values.toStage, note: values.note?.trim() || null });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={`Change stage — ${vendor.name}`}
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
        <Form.Item label="Current stage">
          <StageTag stage={vendor.stage} />
        </Form.Item>
        <Form.Item
          label="New stage"
          name="toStage"
          rules={[{ required: true, message: 'Please choose a stage' }]}
        >
          <Select
            placeholder="Select a stage"
            options={vendor.allowedStages.map((s) => ({
              value: s,
              label: isBackward(vendor.stage, s) ? `${stageLabel(s)} (move back)` : stageLabel(s),
            }))}
          />
        </Form.Item>
        {backward && (
          <Alert
            type="warning"
            showIcon
            message="Moving back to an earlier stage. Please explain why."
            style={{ marginBottom: 16 }}
          />
        )}
        <Form.Item
          label="Note"
          name="note"
          rules={[
            {
              required: backward,
              whitespace: true,
              message: 'A note is required when moving back',
            },
          ]}
          extra={backward ? null : 'Optional'}
        >
          <Input.TextArea
            rows={3}
            maxLength={500}
            showCount
            placeholder={backward ? 'Why is this vendor moving back?' : 'Add context (optional)'}
          />
        </Form.Item>
      </Form>
      <Space direction="vertical" style={{ width: '100%' }}>
        {error && <Alert type="error" showIcon message={error} />}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Changing stage resets the status to In progress and restarts the stuck timer.
        </Typography.Text>
      </Space>
    </Modal>
  );
}
