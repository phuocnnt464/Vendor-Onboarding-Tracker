import { Flex, Spin } from 'antd';
import { useAuth } from './auth/AuthContext.jsx';
import LoginPage from './pages/LoginPage.jsx';
import VendorsPage from './pages/VendorsPage.jsx';

export default function App() {
  const { user, checking } = useAuth();

  if (checking) {
    return (
      <Flex align="center" justify="center" style={{ minHeight: '100vh' }}>
        <Spin size="large" />
      </Flex>
    );
  }

  return user ? <VendorsPage /> : <LoginPage />;
}
