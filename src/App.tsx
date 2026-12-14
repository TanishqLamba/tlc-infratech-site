import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider } from './lib/StoreProvider';
import { UiProvider } from './components/UiProvider';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { QuickView } from './components/QuickView';
import { AccountModal } from './components/AccountModal';
import { SearchOverlay } from './components/SearchOverlay';
import { Home } from './pages/Home';
import { Shop } from './pages/Shop';
import { Checkout } from './pages/Checkout';
import { Track } from './pages/Track';
import { MyOrders } from './pages/MyOrders';
import { Owner } from './pages/Owner';
import { Staff } from './pages/Staff';
import { ResetPassword } from './pages/ResetPassword';
import { Privacy } from './pages/Privacy';
import { Progress } from './components/Progress';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function RoutedPages() {
  const { pathname, search } = useLocation();
  return (
    <div key={`${pathname}${search}`} className="page-fade">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/track" element={<Track />} />
        <Route path="/orders" element={<MyOrders />} />
        <Route path="/owner" element={<Owner />} />
        <Route path="/staff" element={<Staff />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}

function NotFound() {
  return (
    <div className="container-page flex min-h-[80svh] flex-col items-center justify-center pb-24 pt-32 text-center">
      <p className="label-xs">404</p>
      <h1 className="display mt-4 text-[clamp(2.4rem,7vw,5rem)]">This page is not on site</h1>
      <p className="mt-4 text-[13px] text-white/40">The material or page you asked for is not at this address.</p>
      <a href="/" className="btn btn-primary mt-8">Return to storefront</a>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoreProvider>
        <UiProvider>
          <ScrollToTop />
          <Progress />
          <Header />
          <main>
            <RoutedPages />
          </main>
          <Footer />
          <CartDrawer />
          <QuickView />
          <AccountModal />
          <SearchOverlay />
        </UiProvider>
      </StoreProvider>
    </BrowserRouter>
  );
}
