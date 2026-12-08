import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App as AntApp, ConfigProvider, FloatButton } from 'antd';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Provider } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { PersistGate } from 'redux-persist/integration/react';
import styled from 'styled-components';

import {
  BackButton,
  CheckForUpdate,
  Footer,
  LanguageSwitcher,
  Logo,
  ShareBill,
  SplashSpinner,
  ThemeSky,
} from '@components';
import {
  APP_THEME_COLORS,
  AppRoutes,
  getAppTheme,
  persistor,
  store,
} from '@config';
import { trackError, trackEvent, trackPageView } from '@utils';
import packageJson from '../package.json';

const MainWrapper = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  margin: 0 auto;
  width: 100%;
  max-width: 420px;
`;

const ProductLogoWrapper = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 1.5rem;
  padding-left: 1.75rem;
  padding-right: 1.75rem;
`;

const LanguageSwitcherWrapper = styled.div`
  display: flex;
  justify-content: flex-end;
  align-items: center;
  padding: 0.5rem 1.75rem;
`;

const BillRefStyled = styled.div`
  padding: 0.5rem;
  background-color: var(--app-background);
`;

const App: React.FC = () => {
  const [isShowBackButton, setIsShowBackButton] = useState<boolean>(false);
  const [isShowShareButton, setIsShowShareButton] = useState<boolean>(false);
  const [isShowBackTop, setIsShowBackTop] = useState<boolean>(false);
  const location = useLocation();
  const billRef = useRef<HTMLDivElement>(null);
  const queryClient = new QueryClient();

  useEffect(() => {
    setIsShowBackButton(location.pathname !== '/');
    setIsShowShareButton(
      ['/result', '/settlement/result'].includes(location.pathname),
    );
    setIsShowBackTop(['/tos', '/privacy'].includes(location.pathname));
  }, [location]);

  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    trackEvent('app_launched', {
      display_mode: window.matchMedia('(display-mode: standalone)').matches
        ? 'standalone'
        : 'browser',
      app_version: packageJson.version,
    });

    const onAppInstalled = () => trackEvent('app_installed_pwa');
    const onError = (event: ErrorEvent) =>
      trackError('window', event.error ?? event.message, true);
    const onUnhandledRejection = (event: PromiseRejectionEvent) =>
      trackError('promise', event.reason);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);
    return () => {
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider
        theme={{
          token: {
            colorPrimary: APP_THEME_COLORS[getAppTheme()].primary,
            fontFamily: 'Outfit, Kanit',
            fontSize: 14,
            fontWeightStrong: 700,
          },
        }}
      >
        <Suspense fallback={<SplashSpinner />}>
          <Provider store={store}>
            <PersistGate loading={null} persistor={persistor}>
              <AntApp>
                <ThemeSky />
                <MainWrapper>
                  <CheckForUpdate />
                  <ProductLogoWrapper>
                    <BackButton show={isShowBackButton} />
                    <Logo systemName="Bill Please" showEnvBadge={true} />
                  </ProductLogoWrapper>
                  <LanguageSwitcherWrapper>
                    <LanguageSwitcher />
                  </LanguageSwitcherWrapper>
                  <BillRefStyled id="bill-ref-element" ref={billRef}>
                    <AppRoutes />
                  </BillRefStyled>
                  <ShareBill show={isShowShareButton} elementRef={billRef} />
                  {isShowBackTop && (
                    <FloatButton.BackTop visibilityHeight={200} />
                  )}
                  <Footer />
                </MainWrapper>
              </AntApp>
            </PersistGate>
          </Provider>
        </Suspense>
      </ConfigProvider>
    </QueryClientProvider>
  );
};

export default App;
