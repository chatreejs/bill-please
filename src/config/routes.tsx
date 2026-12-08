import { Navigate, Route, Routes } from 'react-router-dom';

import {
  BillItemMapping,
  Home,
  Menu,
  Party,
  Privacy,
  Result,
  SettlementBill,
  SettlementBillMapping,
  SettlementResult,
  Tos,
} from '@views';

const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<Menu />} />
      <Route path="/bill" element={<Home />} />
      <Route path="/mapping" element={<BillItemMapping />} />
      <Route path="/result" element={<Result />} />
      <Route path="/settlement" element={<Party />} />
      <Route path="/settlement/bills/:billId" element={<SettlementBill />} />
      <Route
        path="/settlement/bills/:billId/assign"
        element={<SettlementBillMapping />}
      />
      <Route path="/settlement/result" element={<SettlementResult />} />
      <Route path="/tos" element={<Tos />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
};

export default AppRoutes;
