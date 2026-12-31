import { Navigate } from "react-router-dom";
import { getAuthToken } from "../utils/api";
import { evaluateProtectedRoute } from "../utils/residualContracts";

export default function ProtectedRoute({ children, role, actualRole }) {
  const token = getAuthToken();
  const result = evaluateProtectedRoute({
    token,
    requiredRole: role,
    actualRole,
  });

  if (!result.allowed) {
    return <Navigate to={result.redirectTo} replace />;
  }

  return children;
}
