export const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);

export const slugify = (value: string) =>
  value.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();

// Long cuid-like id: the server keeps ids of this shape, so BOQ rows stay stable across autosaves.
export const createId = () => {
  let id = 'c';
  while (id.length < 25) id += Math.random().toString(36).slice(2);
  return id.slice(0, 25);
};
