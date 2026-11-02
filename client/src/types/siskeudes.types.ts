export interface KecamatanItem {
  kdKec: string;
  namaKecamatan: string;
  jumlahDesa: number;
}

export interface KecamatanDetail {
  kecamatan: KecamatanItem;
  daftarDesa: Array<{
    kdDesa: string;
    namaDesa: string;
  }>;
}

export interface DesaProfil {
  nmKades: string | null;
  nmSekdes: string | null;
  nmKaurKeu: string | null;
  nmBendahara: string | null;
  statusIdm: string | null;
  npwp: string | null;
  alamat: string | null;
  ibukota: string | null;
  noPerdes: string | null;
}

export interface DesaItem {
  kdDesa: string;
  namaDesa: string;
  kdKec: string;
  namaKecamatan: string;
  profil?: DesaProfil;
}

export interface DesaFilterParams {
  kd_kec?: string;
  search?: string;
  include_profil?: boolean;
}

export interface RefKabKota {
  Kd_Prov: number | string;
  Kd_Kab_Kota: number | string;
  Nm_Kab_Kota: string;
}

