export const Colors = {
  primary: '#3D6B23',
  primaryLight: '#5A8F3A',
  primaryDark: '#2D5016',
  primaryBg: '#EAF2E3',
  accent: '#4CAF50',
  background: '#F5F6F5',
  card: '#FFFFFF',
  text: '#1A1A1A',
  textSecondary: '#666666',
  textLight: '#999999',
  border: '#E8EAE8',
  success: '#4CAF50',
  successBg: '#E8F5E9',
  warning: '#FF9800',
  warningBg: '#FFF3E0',
  error: '#E53935',
  errorBg: '#FFEBEE',
  info: '#1E88E5',
  infoBg: '#E3F2FD',
  notificationDot: '#2563EB',
  tabBarBg: '#FFFFFF',
  tabBarActive: '#3D6B23',
  tabBarInactive: '#A0A0A0',
  headerBg: '#FFFFFF',
  headerText: '#3D6B23',
  pinColor: '#FF5722',
  pinActiveColor: '#FF5722',
  shadow: 'rgba(0,0,0,0.08)',
  overlay: 'rgba(0,0,0,0.4)',
  timelineComplete: '#3D6B23',
  timelinePending: '#C8D4C0',
  timelineConnector: '#C8D4C0',
};

export const StatusColors: Record<string, { bg: string; text: string }> = {
  received: { bg: '#E8F5E9', text: '#2E7D32' },
  validated: { bg: '#E8F5E9', text: '#2E7D32' },
  'under validation': { bg: '#E8F5E9', text: '#2E7D32' },
  approved: { bg: '#E8F5E9', text: '#2E7D32' },
  granted: { bg: '#E8F5E9', text: '#2E7D32' },
  pending: { bg: '#FFF3E0', text: '#E65100' },
  'decision pending': { bg: '#FFF3E0', text: '#E65100' },
  refused: { bg: '#FFEBEE', text: '#C62828' },
  rejected: { bg: '#FFEBEE', text: '#C62828' },
  withdrawn: { bg: '#F5F5F5', text: '#616161' },
  default: { bg: '#E8F5E9', text: '#2E7D32' },
};

export function getStatusColor(status: string): { bg: string; text: string } {
  const key = status.toLowerCase();
  return StatusColors[key] || StatusColors['default'];
}
