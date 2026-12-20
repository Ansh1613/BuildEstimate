export type ProjectStatus = 'Draft' | 'Active' | 'Completed' | 'Archived';
export type ProjectType = 'Residential' | 'Commercial' | 'Industrial' | 'Infrastructure' | 'Renovation' | 'Other';
export type RateCategory = 'Material' | 'Labour';

export interface BOQItem { id: string; category: string; description: string; unit: string; quantity: number; rate: number; }
export interface Project { id: string; name: string; client: string; clientId?: string; location: string; area: number; type: ProjectType; status: ProjectStatus; overhead: number; profit: number; discount: number; tax: number; boq: BOQItem[]; createdAt: string; }
export interface SnapshotData { boq: BOQItem[]; overhead: number; profit: number; discount: number; tax: number; }
export interface Snapshot { id: string; label: string; total: number; createdAt: string; data: SnapshotData; }

export type Severity = 'high' | 'medium' | 'low';
export interface Finding {
  id: string;
  itemId?: string;            // undefined = project-level finding
  severity: Severity;
  title: string;
  detail: string;
  source: 'rule' | 'ai';
  fix?: { label: string; patch: Partial<BOQItem> };
}
export interface Rate { id: string; name: string; category: RateCategory; unit: string; rate: number; }

export interface Client { id: string; name: string; phone: string; email: string; address: string; notes: string; createdAt: string; }
export interface Company { id: string; userId: string; name: string; logoUrl: string; address: string; phone: string; email: string; website: string; gstin: string; taxRate: number; profit: number; overhead: number; }
