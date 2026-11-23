import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import {
  DesaFilterQueryDto,
  DesaItemDto,
} from './dto/desa.dto.js';
import { KecamatanItemDto } from './dto/kecamatan.dto.js';

export interface RefKabKota {
  Kd_Prov: number | string;
  Kd_Kab_Kota: number | string;
  Nm_Kab_Kota: string;
}

@Injectable()
export class ReferensiService {
  private readonly logger = new Logger(ReferensiService.name);

  constructor(private readonly dbService: DatabaseService) { }

  /**
   * Mengambil daftar master kecamatan dengan kalkulasi total desa
   */
  async getKecamatan(search?: string): Promise<KecamatanItemDto[]> {
    this.logger.log('Mengambil daftar master kecamatan...');
    const params: Record<string, any> = {};
    let whereClause = '';

    if (search && search.trim()) {
      whereClause = 'WHERE k.Nama_Kecamatan LIKE @search';
      params.search = `%${search.trim()}%`;
    }

    const query = `
      SELECT 
        k.Kd_Kec AS kdKec, 
        k.Nama_Kecamatan AS namaKecamatan,
        COUNT(d.Kd_Desa) AS jumlahDesa
      FROM Ref_Kecamatan k
      LEFT JOIN Ref_Desa d ON k.Kd_Kec = d.Kd_Kec
      ${whereClause}
      GROUP BY k.Kd_Kec, k.Nama_Kecamatan
      ORDER BY k.Kd_Kec ASC;
    `;

    const results = await this.dbService.query<{
      kdKec: string;
      namaKecamatan: string;
      jumlahDesa: number;
    }>(query, params);

    return results.map((r) => ({
      kdKec: r.kdKec?.trim() ?? '',
      namaKecamatan: r.namaKecamatan?.trim() ?? '',
      jumlahDesa: Number(r.jumlahDesa || 0),
    }));
  }

  /**
   * Mengambil detail satu kecamatan berdasarkan kode (misal '01') beserta daftar desa di dalamnya
   */
  async getKecamatanByKode(kdKec: string): Promise<{
    kecamatan: KecamatanItemDto;
    daftarDesa: Array<{ kdDesa: string; namaDesa: string }>;
  } | null> {
    const cleanKode = kdKec.trim();
    this.logger.log(`Mengambil detail kecamatan dengan kode: ${cleanKode}`);

    const qKecamatan = `
      SELECT 
        k.Kd_Kec AS kdKec, 
        k.Nama_Kecamatan AS namaKecamatan,
        COUNT(d.Kd_Desa) AS jumlahDesa
      FROM Ref_Kecamatan k
      LEFT JOIN Ref_Desa d ON k.Kd_Kec = d.Kd_Kec
      WHERE k.Kd_Kec = @kdKec
      GROUP BY k.Kd_Kec, k.Nama_Kecamatan;
    `;

    const kecResults = await this.dbService.query<{
      kdKec: string;
      namaKecamatan: string;
      jumlahDesa: number;
    }>(qKecamatan, { kdKec: cleanKode });

    if (!kecResults || kecResults.length === 0) {
      return null;
    }

    const qDesa = `
      SELECT 
        d.Kd_Desa AS kdDesa,
        d.Nama_Desa AS namaDesa
      FROM Ref_Desa d
      WHERE d.Kd_Kec = @kdKec
      ORDER BY d.Kd_Desa ASC;
    `;

    const desaResults = await this.dbService.query<{
      kdDesa: string;
      namaDesa: string;
    }>(qDesa, { kdKec: cleanKode });

    const kec = kecResults[0];

    return {
      kecamatan: {
        kdKec: kec.kdKec?.trim() ?? '',
        namaKecamatan: kec.namaKecamatan?.trim() ?? '',
        jumlahDesa: Number(kec.jumlahDesa || 0),
      },
      daftarDesa: desaResults.map((d) => ({
        kdDesa: d.kdDesa?.trim() ?? '',
        namaDesa: d.namaDesa?.trim() ?? '',
      })),
    };
  }

  /**
   * Mengambil daftar master desa dengan opsi filter kecamatan, search, dan profil aparatur desa
   */
  async getDesa(filter: DesaFilterQueryDto): Promise<DesaItemDto[]> {
    this.logger.log('Mengambil daftar desa...');
    const params: Record<string, any> = {};
    const conditions: string[] = [];

    if (filter.kd_kec && filter.kd_kec.trim()) {
      conditions.push('d.Kd_Kec = @kdKec');
      params.kdKec = filter.kd_kec.trim();
    }

    if (filter.search && filter.search.trim()) {
      conditions.push('(d.Nama_Desa LIKE @search OR k.Nama_Kecamatan LIKE @search)');
      params.search = `%${filter.search.trim()}%`;
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const includeProfil =
      filter.include_profil === true ||
      String(filter.include_profil).toLowerCase() === 'true';

    let selectColumns = `
      d.Kd_Desa AS kdDesa,
      d.Nama_Desa AS namaDesa,
      d.Kd_Kec AS kdKec,
      k.Nama_Kecamatan AS namaKecamatan
    `;

    let joinTaDesa = '';

    if (includeProfil) {
      selectColumns += `,
        t.Nm_Kades AS nmKades,
        t.Nm_Sekdes AS nmSekdes,
        t.Nm_Kaur_Keu AS nmKaurKeu,
        t.Nm_Bendahara AS nmBendahara,
        t.Status_IDM AS statusIdm,
        t.NPWP AS npwp,
        t.Alamat AS alamat,
        t.Ibukota AS ibukota,
        t.No_Perdes AS noPerdes
      `;
      joinTaDesa = "LEFT JOIN Ta_Desa t ON d.Kd_Desa = t.Kd_Desa AND t.Tahun = '2025'";
    }

    const query = `
      SELECT 
        ${selectColumns}
      FROM Ref_Desa d
      INNER JOIN Ref_Kecamatan k ON d.Kd_Kec = k.Kd_Kec
      ${joinTaDesa}
      ${whereClause}
      ORDER BY d.Kd_Kec ASC, d.Kd_Desa ASC;
    `;

    const results = await this.dbService.query<any>(query, params);

    return results.map((r) => {
      const item: DesaItemDto = {
        kdDesa: r.kdDesa?.trim() ?? '',
        namaDesa: r.namaDesa?.trim() ?? '',
        kdKec: r.kdKec?.trim() ?? '',
        namaKecamatan: r.namaKecamatan?.trim() ?? '',
      };

      if (includeProfil) {
        item.profil = {
          nmKades: r.nmKades?.trim() || null,
          nmSekdes: r.nmSekdes?.trim() || null,
          nmKaurKeu: r.nmKaurKeu?.trim() || null,
          nmBendahara: r.nmBendahara?.trim() || null,
          statusIdm: r.statusIdm?.trim() || null,
          npwp: r.npwp?.trim() || null,
          alamat: r.alamat?.trim() || null,
          ibukota: r.ibukota?.trim() || null,
          noPerdes: r.noPerdes?.trim() || null,
        };
      }

      return item;
    });
  }

  /**
   * Mengambil detail lengkap satu desa beserta profil aparatur pemerintahan desa
   */
  async getDesaByKode(kdDesa: string): Promise<DesaItemDto | null> {
    const cleanKode = kdDesa.trim();
    const withDot = cleanKode.endsWith('.') ? cleanKode : `${cleanKode}.`;
    const withoutDot = cleanKode.endsWith('.') ? cleanKode.slice(0, -1) : cleanKode;

    this.logger.log(`Mengambil detail desa dengan kode: ${cleanKode}`);

    const query = `
      SELECT 
        d.Kd_Desa AS kdDesa,
        d.Nama_Desa AS namaDesa,
        d.Kd_Kec AS kdKec,
        k.Nama_Kecamatan AS namaKecamatan,
        t.Nm_Kades AS nmKades,
        t.Nm_Sekdes AS nmSekdes,
        t.Nm_Kaur_Keu AS nmKaurKeu,
        t.Nm_Bendahara AS nmBendahara,
        t.Status_IDM AS statusIdm,
        t.NPWP AS npwp,
        t.Alamat AS alamat,
        t.Ibukota AS ibukota,
        t.No_Perdes AS noPerdes
      FROM Ref_Desa d
      INNER JOIN Ref_Kecamatan k ON d.Kd_Kec = k.Kd_Kec
      LEFT JOIN Ta_Desa t ON d.Kd_Desa = t.Kd_Desa AND t.Tahun = '2025'
      WHERE d.Kd_Desa = @kdDesa OR d.Kd_Desa = @withDot OR d.Kd_Desa = @withoutDot;
    `;

    const results = await this.dbService.query<any>(query, {
      kdDesa: cleanKode,
      withDot,
      withoutDot,
    });

    if (!results || results.length === 0) {
      return null;
    }

    const r = results[0];

    return {
      kdDesa: r.kdDesa?.trim() ?? '',
      namaDesa: r.namaDesa?.trim() ?? '',
      kdKec: r.kdKec?.trim() ?? '',
      namaKecamatan: r.namaKecamatan?.trim() ?? '',
      profil: {
        nmKades: r.nmKades?.trim() || null,
        nmSekdes: r.nmSekdes?.trim() || null,
        nmKaurKeu: r.nmKaurKeu?.trim() || null,
        nmBendahara: r.nmBendahara?.trim() || null,
        statusIdm: r.statusIdm?.trim() || null,
        npwp: r.npwp?.trim() || null,
        alamat: r.alamat?.trim() || null,
        ibukota: r.ibukota?.trim() || null,
        noPerdes: r.noPerdes?.trim() || null,
      },
    };
  }

  /**
   * Mengambil data referensi kabupaten/kota dari database (legacy)
   */
  async getRefKabKota(): Promise<RefKabKota[]> {
    const query = `
      SELECT 
        [Kd_Prov],
        [Kd_Kab_Kota],
        [Nm_Kab_Kota]
      FROM [dbo].[Ref_Kab_Kota]
      ORDER BY [Kd_Prov] ASC, [Kd_Kab_Kota] ASC;
    `;

    this.logger.log('Menjalankan query pengambilan data Ref_Kab_Kota...');
    const result = await this.dbService.query<RefKabKota>(query);
    return result;
  }
}

