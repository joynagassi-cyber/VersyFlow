import { Navigate } from 'react-router-dom';
/** Compatibility URL: all profile entry points open the actual Settings tab. */
export default function ProfileScreen() {
  return <Navigate to="/tabs/settings?tab=profile" replace />;
}
