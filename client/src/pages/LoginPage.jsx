import { useState } from 'react';
import { Alert, Button, Card, Flex, Form, Input, Typography } from 'antd';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { useAuth } from '../auth/AuthContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  async function onFinish({ username, password }) {
    setLoading(true);
    setError(null);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <Flex align="center" justify="center" style={{ minHeight: '100vh', padding: 16 }}>
      <Card style={{ width: 360, maxWidth: '100%' }}>
        <Typography.Title level={4} style={{ marginBottom: 4 }}>
          Vendor Onboarding
        </Typography.Title>
        <Typography.Text type="secondary">Sign in as coordinator</Typography.Text>

        <Form layout="vertical" onFinish={onFinish} requiredMark={false} style={{ marginTop: 24 }}>
          <Form.Item label="Username" name="username" rules={[{ required: true, message: 'Please enter your username' }]}>
            <Input prefix={<UserOutlined />} autoFocus autoComplete="username" />
          </Form.Item>
          <Form.Item label="Password" name="password" rules={[{ required: true, message: 'Please enter your password' }]}>
            <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
          </Form.Item>
          {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />}
          <Button type="primary" htmlType="submit" block loading={loading}>
            Sign in
          </Button>
        </Form>

        <Typography.Text type="secondary" style={{ display: 'block', marginTop: 16, textAlign: 'center' }}>
          Demo: linh / huy / mai (password: name + 123)
        </Typography.Text>
      </Card>
    </Flex>
  );
}
