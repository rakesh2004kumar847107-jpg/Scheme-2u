import React from 'react';
import { useApp } from '../context/AppContext';

interface AdminAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminAuthModal: React.FC<AdminAuthModalProps> = ({ isOpen, onClose }) => {
  const { setActiveView } = useApp();

  React.useEffect(() => {
    if (isOpen) {
      onClose();
      setActiveView({ type: 'admin-login' });
    }
  }, [isOpen, onClose, setActiveView]);

  return null;
};
