export type AssetCategory =
  | 'Classroom & AV'
  | 'Network & Wi-Fi'
  | 'Komputer & Laptop'
  | 'Printer & Scanner'
  | 'Server & UPS'
  | 'Periferal Lainnya';

export type AssetCondition =
  | 'Baik'
  | 'Perlu Perawatan'
  | 'Rusak'
  | 'Servis Vendor'
  | 'Retired';

export interface ITAsset {
  id: string;
  assetCode: string;
  serialNumber: string;
  deviceName: string;
  brandModel: string;
  category: AssetCategory;
  location: string;
  department: string;
  assignedTo: string;
  condition: AssetCondition;
  purchaseDate: string; // YYYY-MM-DD or YYYY or ''
  warrantyEnd: string; // YYYY-MM-DD or ''
  specsNotes: string;
  assetPhoto?: string;
  assetPhotoName?: string;
  photoId?: string;
  photoThumb?: string;
  createdByEmail: string;
  createdAt?: number;
  updatedAt?: number;
}

export type ITAssetInput = Omit<ITAsset, 'id' | 'createdAt' | 'updatedAt'>;
