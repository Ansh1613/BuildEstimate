export const API_BASE_URL = 'http://localhost:4000/api';

export const BOQ_CATEGORIES = [
  'Earthwork', 'Concrete', 'Reinforcement', 'Masonry', 'Plaster',
  'Flooring', 'Finishing', 'Doors & Windows', 'Plumbing', 'Electrical',
  'Labour', 'Other',
] as const;

export const BOQ_UNITS = [
  'm', 'm²', 'm³', 'kg', 'tonne', 'nos', 'bag', 'litre',
  'set', 'day', 'hour', 'sqft', 'rft',
] as const;

export const PROJECT_TYPES = [
  'Residential', 'Commercial', 'Industrial', 'Infrastructure', 'Renovation', 'Other',
] as const;

export const PROJECT_STATUSES = ['Draft', 'Active', 'Completed', 'Archived'] as const;
