import dayjs from 'dayjs';
import { Avatar, Button, Grid, Space, Tooltip, Typography } from 'antd';
import { CalendarOutlined, LogoutOutlined } from '@ant-design/icons';
import { useAuth } from '../auth/AuthContext.jsx';

export default function AppHeader({ now }) {
  const { user, logout } = useAuth();
  const screens = Grid.useBreakpoint();

  return (
    <header className="app-header">
      <div className="app-logo">
        <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
          <rect width="32" height="32" rx="7" fill="#1f5eff" />
          <path d="M16 6l9 10-9 10-9-10z" fill="#fff" />
        </svg>
        {screens.sm && <span>Vendor Onboarding</span>}
      </div>
      <div style={{ flex: 1 }} />
      {now && (
        <Tooltip title="System date used for stuck calculation">
          <Typography.Text type="secondary">
            <CalendarOutlined /> {screens.sm ? 'Today: ' : ''}
            {dayjs(now).format('D MMM YYYY')}
          </Typography.Text>
        </Tooltip>
      )}
      <Space size={8}>
        <Avatar size="small" style={{ background: '#1f5eff' }}>
          {user?.name?.[0]}
        </Avatar>
        <Typography.Text strong>{user?.name}</Typography.Text>
      </Space>
      <Button type="text" icon={<LogoutOutlined />} onClick={logout}>
        {screens.sm ? 'Log out' : null}
      </Button>
    </header>
  );
}
