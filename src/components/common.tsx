import type { ReactNode } from 'react';
import type { ProjectStatus } from '../types';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function Empty({ text }: { text: string }) {
  return <div className="empty">{text}</div>;
}

export function Status({ status }: { status: ProjectStatus }) {
  return <span className={`status ${status.toLowerCase()}`}>{status}</span>;
}

export function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return <div className="stat"><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>;
}

export function Row({ label, value }: { label: string; value: number }) {
  return <div className="cost-row"><span>{label}</span><b className={value < 0 ? 'negative' : ''}>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)}</b></div>;
}
