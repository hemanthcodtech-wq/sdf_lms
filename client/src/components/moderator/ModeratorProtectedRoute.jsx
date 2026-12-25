import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

const ModeratorProtectedRoute = () => {
  const moderatorToken = localStorage.getItem('moderatorToken');
  const location = useLocation();

  if (!moderatorToken) {
    return <Navigate to="/moderator/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
};

export default ModeratorProtectedRoute;
