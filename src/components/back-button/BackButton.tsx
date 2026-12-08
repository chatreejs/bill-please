import { ArrowLeftOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';

import { trackEvent } from '@utils';

/** The page one step back in a flow, or undefined outside the flows */
const getParentRoute = (path: string): string | undefined => {
  const settlementBill = /^\/settlement\/bills\/([^/]+)(\/assign)?$/.exec(path);
  if (settlementBill) {
    return settlementBill[2]
      ? `/settlement/bills/${settlementBill[1]}`
      : '/settlement';
  }
  return {
    '/bill': '/',
    '/mapping': '/bill',
    '/result': '/mapping',
    '/settlement': '/',
    '/settlement/result': '/settlement',
  }[path];
};

interface BackButtonProps {
  show: boolean;
}

const BackButton: React.FC<BackButtonProps> = ({ show }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const onBack = () => {
    const currentRoute = location.pathname;
    const parentRoute = getParentRoute(currentRoute);
    trackEvent('navigate_back', { from_page: currentRoute });
    if (parentRoute) {
      void navigate(parentRoute, { replace: true });
    } else {
      // Other routes, such as /tos, go back in history
      void navigate(-1);
    }
  };

  return (
    <div>
      {show && (
        <Button
          type="text"
          size="large"
          style={{ fontSize: '1.5rem', color: '#fafafad1' }}
          aria-label={t('common.button.back')}
          onClick={() => onBack()}
        >
          <ArrowLeftOutlined />
        </Button>
      )}
    </div>
  );
};

export default BackButton;
