import React from 'react';
import {
  Bell,
  BookOpen,
  Bus,
  CalendarDays,
  FileText,
  Info,
} from 'lucide-react-native';
import type {TeacherBroadcastIconName} from '../types';

export interface BroadcastCategoryIconProps {
  name: TeacherBroadcastIconName;
  size?: number;
  color: string;
}

/** Renders the lucide icon for a teacher broadcast category. */
export function BroadcastCategoryIcon({
  name,
  size = 18,
  color,
}: BroadcastCategoryIconProps): React.JSX.Element {
  switch (name) {
    case 'book':
      return <BookOpen size={size} color={color} />;
    case 'calendar':
      return <CalendarDays size={size} color={color} />;
    case 'bus':
      return <Bus size={size} color={color} />;
    case 'info':
      return <Info size={size} color={color} />;
    case 'file':
      return <FileText size={size} color={color} />;
    case 'bell':
    default:
      return <Bell size={size} color={color} />;
  }
}
