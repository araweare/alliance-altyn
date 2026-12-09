export type DepartmentId =
  | 'mine'
  | 'plant'
  | 'energy'
  | 'assets'
  | 'geotech'
  | 'construction'
  | 'procurement'
  | 'finance'
  | 'hr'
  | 'safety'
  | 'ecology'
  | 'gr-pr'
  | 'security'
  | 'it'
  | 'analytics'
  | 'medical'
  | 'camp'
  | 'management';

export interface Department {
  id: DepartmentId;
  /** Полное название по справочнику кейса */
  name: string;
  /** Короткое название для чипов и подписей */
  short: string;
  /** Чем занимается */
  about: string;
}
