import React from 'react';
import {
  AlertTriangle,
  Droplets,
  HeartPulse,
  Leaf,
  Package,
  Recycle,
  TrainFront,
  Users,
  Zap,
} from 'lucide-react';
import { SmeTargetId } from '../game/types';

interface SmeIconProps {
  target: SmeTargetId;
  size?: number;
}

export const SmeIcon: React.FC<SmeIconProps> = ({ target, size = 15 }) => {
  switch (target) {
    case 'dechets':
      return <Recycle size={size} strokeWidth={2.2} />;
    case 'energies':
      return <Zap size={size} strokeWidth={2.2} />;
    case 'eau':
      return <Droplets size={size} strokeWidth={2.2} />;
    case 'biodiversite':
      return <Leaf size={size} strokeWidth={2.2} />;
    case 'confort':
      return <HeartPulse size={size} strokeWidth={2.2} />;
    case 'transports':
      return <TrainFront size={size} strokeWidth={2.2} />;
    case 'pollution':
      return <AlertTriangle size={size} strokeWidth={2.2} />;
    case 'materiaux':
      return <Package size={size} strokeWidth={2.2} />;
    case 'management':
      return <Users size={size} strokeWidth={2.2} />;
  }
};
