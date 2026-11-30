import { Navigate, Outlet, useLocation } from "react-router-dom";
import { lerUsuarioSessao } from "../utils/auth";

function RequireAuth() {
  const location = useLocation();

  // A proteção do servidor continua necessária; isto impede a navegação direta na interface.
  if (!lerUsuarioSessao()) {
    return <Navigate to="/" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export default RequireAuth;
