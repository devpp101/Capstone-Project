// Central tokens so every screen has the same look.
export const palette = {
  brand: '#232D4B',
  brandAccent: '#D67820',
  bg: '#F4F6FA',
  card: '#FFFFFF',
  border: '#E5E7EB',
  text: '#0F172A',
  muted: '#6B7280',
  successBg: '#ECFDF5',
  successBorder: '#A7F3D0',
  infoBg: '#EFF6FF',
  infoBorder: '#BFDBFE',
  warningBg: '#FFF7ED',
  warningBorder: '#FED7AA',
  focus: '#3B82F6',
};

export const radius = {
  xs: 8,
  sm: 12,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const shadow = {
  card: {
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  popover: {
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
};

export const spacing = (n = 1) => 4 * n;

export const typography = {
  title: { fontSize: 20, fontWeight: '900' },
  h1: { fontSize: 18, fontWeight: '800' },
  h2: { fontSize: 16, fontWeight: '800' },
  body: { fontSize: 16, fontWeight: '400' },
  label: { fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
};