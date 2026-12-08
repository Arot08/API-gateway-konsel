import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { applyPagination } from '../referensi/dto/pagination.dto.js';
import { normalizeVillageCode } from '../common/utils/village.util.js';
import {
  AkunAnggaranEnum,
  PaguApbdesQueryDto,
  PaguApbdesResponseDto,
  PaguBidangBelanjaDto,
  PaguRingkasanDto,
  PaguSumberDanaItemDto,
  PaguWilayahItemDto,
  TingkatWilayahEnum,
} from './dto/pagu-apbdes.dto.js';
import {
  KegiatanApbdesItemDto,
  KegiatanApbdesQueryDto,
  KegiatanApbdesResponseDto,
} from './dto/kegiatan-apbdes.dto.js';

export const SUMBER_DANA_NAMES: Record<string, string> = {
  DDS: 'Dana Desa (Dropping APBN)',
  ADD: 'Alokasi Dana Desa',
  PBH: 'Penerimaan Bagi Hasil Pajak Retribusi Daerah',
  DLL: 'Pendapatan Lain Lain',
  PAD: 'Pendapatan Asli Desa',
  PBK: 'Penerimaan Bantuan Keuangan Kab/Kota',
  PBP: 'Penerimaan Bantuan Keuangan Provinsi',
  SWD: 'Swadaya Masyarakat',
};

export const BIDANG_NAMES: Record<string, string> = {
  '01': 'Penyelenggaraan Pemerintahan Desa',
  '02': 'Pelaksanaan Pembangunan Desa',
  '03': 'Pembinaan Kemasyarakatan Desa',
  '04': 'Pemberdayaan Masyarakat Desa',
  '05': 'Penanggulangan Bencana, Keadaan Darurat dan Mendesak Desa',
  '1': 'Penyelenggaraan Pemerintahan Desa',
  '2': 'Pelaksanaan Pembangunan Desa',
  '3': 'Pembinaan Kemasyarakatan Desa',
  '4': 'Pemberdayaan Masyarakat Desa',
  '5': 'Penanggulangan Bencana, Keadaan Darurat dan Mendesak Desa',
};

function hitungPersen(realisasi: number, pagu: number): number {
  if (!pagu || pagu <= 0) return 0;
  return Number(((realisasi / pagu) * 100).toFixed(2));
}

@Injectable()
export class AnggaranService {
  private readonly logger = new Logger(AnggaranService.name);

  constructor(private readonly dbService: DatabaseService) {}

  /**
   * Menghitung dan mengambil data agregasi Pagu & Realisasi APBDes SISKEUDES
   * Mendukung level Kabupaten, Kecamatan, maupun Desa, serta filter Akun (4/5) dan Sumber Dana.
   * Mendukung pemilihan multi-tahun anggaran via cross-database query T-SQL ([nama_db].[dbo].[tabel]).
   */
  async getPaguAgregasi(
    query: PaguApbdesQueryDto,
    allowedVillages?: string[],
  ): Promise<PaguApbdesResponseDto> {
    // Selesaikan nama database dan prefix T-SQL berdasarkan tahun yang diminta
    const { dbName, prefix: dbPrefix } = await this.dbService.getTablePrefix(
      query.tahun,
    );
    const tahun = query.tahun?.trim() || dbName;

    // Normalisasi Sumber Dana (DD -> DDS untuk kecocokan kode SISKEUDES)
    const rawSumber = query.sumber_dana?.trim().toUpperCase() || 'DDS';
    const sumberDana = rawSumber === 'DD' ? 'DDS' : rawSumber;
    const isAllSumber = sumberDana === 'ALL' || sumberDana === '*';

    // Tentukan tingkat wilayah
    let level = query.level || TingkatWilayahEnum.KABUPATEN;

    // Jika aplikasi desa eksternal dibatasi wewenangnya, otomatis level DESA
    const isRestrictedVillage =
      Array.isArray(allowedVillages) && !allowedVillages.includes('*');
    if (isRestrictedVillage || query.kd_desa) {
      level = TingkatWilayahEnum.DESA;
    } else if (query.kd_kec && !query.level) {
      level = TingkatWilayahEnum.KECAMATAN;
    }

    const akunFilter = query.akun?.trim().toUpperCase() || AkunAnggaranEnum.ALL;
    const includePendapatan =
      akunFilter === AkunAnggaranEnum.ALL ||
      akunFilter === AkunAnggaranEnum.PENDAPATAN;
    const includeBelanja =
      akunFilter === AkunAnggaranEnum.ALL ||
      akunFilter === AkunAnggaranEnum.BELANJA;

    this.logger.log(
      `Menarik data Pagu & Realisasi APBDes: DB=${dbName}, Tahun=${tahun}, Level=${level}, SumberDana=${sumberDana}, Akun=${akunFilter}`,
    );

    const params: Record<string, any> = { tahun };
    let sumberDanaFilterAngg = '';
    let sumberDanaFilterSpp = '';
    let sumberDanaFilterTbp = '';

    if (!isAllSumber) {
      sumberDanaFilterAngg = 'AND a.SumberDana = @sumberDana';
      sumberDanaFilterSpp = 'AND spp.Sumberdana = @sumberDana';
      sumberDanaFilterTbp = 'AND tbp.SumberDana = @sumberDana';
      params.sumberDana = sumberDana;
    }

    // Bangun query agregasi berdasarkan level wilayah
    let items: PaguWilayahItemDto[] = [];

    // Fail-closed: jika aplikasi eksternal dibatasi namun tidak punya desa yang diotorisasi
    if (isRestrictedVillage && allowedVillages.length === 0) {
      items = [];
    } else if (level === TingkatWilayahEnum.DESA) {
      items = await this.queryLevelDesa({
        dbPrefix,
        tahun,
        sumberDanaFilterAngg,
        sumberDanaFilterSpp,
        sumberDanaFilterTbp,
        params,
        query,
        includePendapatan,
        includeBelanja,
        allowedVillages: isRestrictedVillage ? allowedVillages : undefined,
      });
    } else if (level === TingkatWilayahEnum.KECAMATAN) {
      items = await this.queryLevelKecamatan({
        dbPrefix,
        tahun,
        sumberDanaFilterAngg,
        sumberDanaFilterSpp,
        sumberDanaFilterTbp,
        params,
        query,
        includePendapatan,
        includeBelanja,
      });
    } else {
      // Level KABUPATEN: rekap per kecamatan
      items = await this.queryLevelKabupaten({
        dbPrefix,
        tahun,
        sumberDanaFilterAngg,
        sumberDanaFilterSpp,
        sumberDanaFilterTbp,
        params,
        query,
        includePendapatan,
        includeBelanja,
      });
    }

    // Hitung ringkasan KPI agregat dari seluruh item (termasuk grand total per sumber dana)
    const ringkasan = this.hitungRingkasan(items);

    // Terapkan pagination offset & limit
    const paginated = applyPagination(items, query);

    return {
      statusCode: 200,
      message: 'Data pagu & realisasi APBDes berhasil diambil',
      level,
      tahun,
      sumberDana,
      ringkasan,
      total: paginated.total,
      offset: paginated.offset,
      limit: paginated.limit,
      data: paginated.data,
    };
  }

  /**
   * Menampilkan daftar rincian Kegiatan APBDes (Pagu vs Realisasi Belanja)
   * Dilengkapi filter tahun (multi-database), kd_desa, kd_kec, kd_bidang, sumber_dana, search, dan pagination offset/limit.
   */
  async getDaftarKegiatan(
    query: KegiatanApbdesQueryDto,
    allowedVillages?: string[],
  ): Promise<KegiatanApbdesResponseDto> {
    const { dbName, prefix: dbPrefix } = await this.dbService.getTablePrefix(
      query.tahun,
    );
    const tahun = query.tahun?.trim() || dbName;

    // Normalisasi Sumber Dana
    const rawSumber = query.sumber_dana?.trim().toUpperCase() || 'ALL';
    const sumberDana = rawSumber === 'DD' ? 'DDS' : rawSumber;
    const isAllSumber = sumberDana === 'ALL' || sumberDana === '*';

    const params: Record<string, any> = { tahun };
    let sumberDanaFilterAngg = '';
    let sumberDanaFilterSpp = '';

    if (!isAllSumber) {
      sumberDanaFilterAngg = 'AND a.SumberDana = @sumberDana';
      sumberDanaFilterSpp = 'AND spp.Sumberdana = @sumberDana';
      params.sumberDana = sumberDana;
    }

    const isRestrictedVillage =
      Array.isArray(allowedVillages) && !allowedVillages.includes('*');

    let items: KegiatanApbdesItemDto[] = [];
    if (isRestrictedVillage && allowedVillages.length === 0) {
      items = [];
    } else {
      items = await this.queryKegiatanRaw({
        dbPrefix,
        tahun,
        sumberDanaFilterAngg,
        sumberDanaFilterSpp,
        params,
        query,
      });

      // Filter hak akses desa (fail-closed)
      if (isRestrictedVillage) {
        const allowedSet = new Set(allowedVillages.map(normalizeVillageCode));
        items = items.filter((item) =>
          allowedSet.has(normalizeVillageCode(item.kdDesa || '')),
        );
      }
    }

    // Hitung ringkasan total
    let totalPagu = 0;
    let totalRealisasi = 0;
    for (const item of items) {
      totalPagu += item.paguAnggaran;
      totalRealisasi += item.realisasiBelanja;
    }

    const ringkasan = {
      totalKegiatan: items.length,
      totalPagu,
      totalRealisasi,
      persenRealisasi: hitungPersen(totalRealisasi, totalPagu),
      sisaAnggaran: totalPagu - totalRealisasi,
    };

    const paginated = applyPagination(items, query);

    return {
      statusCode: 200,
      message: 'Daftar rincian kegiatan APBDes berhasil diambil',
      tahun,
      ringkasan,
      total: paginated.total,
      offset: paginated.offset,
      limit: paginated.limit,
      data: paginated.data,
    };
  }

  /**
   * Mengambil rincian data kegiatan APBDes mentah dari database SQL Server dengan cross-database prefix
   */
  private async queryKegiatanRaw(opts: {
    dbPrefix: string;
    tahun: string;
    sumberDanaFilterAngg: string;
    sumberDanaFilterSpp: string;
    params: Record<string, any>;
    query: KegiatanApbdesQueryDto;
  }): Promise<KegiatanApbdesItemDto[]> {
    const {
      dbPrefix,
      sumberDanaFilterAngg,
      sumberDanaFilterSpp,
      params,
      query,
    } = opts;

    const conditions: string[] = [];

    if (query.kd_kec && query.kd_kec.trim()) {
      conditions.push('k.Kd_Kec = @kdKec');
      params.kdKec = query.kd_kec.trim();
    }

    if (query.kd_desa && query.kd_desa.trim()) {
      const cleanKode = query.kd_desa.trim();
      const withDot = cleanKode.endsWith('.') ? cleanKode : `${cleanKode}.`;
      const withoutDot = cleanKode.endsWith('.')
        ? cleanKode.slice(0, -1)
        : cleanKode;
      conditions.push(
        '(d.Kd_Desa = @kdDesa OR d.Kd_Desa = @withDot OR d.Kd_Desa = @withoutDot)',
      );
      params.kdDesa = cleanKode;
      params.withDot = withDot;
      params.withoutDot = withoutDot;
    }

    if (query.kd_bidang && query.kd_bidang.trim()) {
      const cleanBidang = query.kd_bidang.trim().padStart(2, '0');
      conditions.push('SUBSTRING(kc.Kd_Keg, LEN(d.Kd_Desa) + 1, 2) = @kdBidang');
      params.kdBidang = cleanBidang;
    }

    if (query.search && query.search.trim()) {
      conditions.push('(tk.Nama_Kegiatan LIKE @search OR tk.Lokasi LIKE @search)');
      params.search = `%${query.search.trim()}%`;
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = `
      WITH LatestPosting AS (
        SELECT Kd_Desa, MAX(KdPosting) as MaxPosting
        FROM ${dbPrefix}.[Ta_Anggaran]
        WHERE Tahun = @tahun
        GROUP BY Kd_Desa
      ),
      PaguPerKeg AS (
        SELECT 
          a.Kd_Desa,
          a.Kd_Keg,
          a.SumberDana,
          COALESCE(SUM(a.AnggaranStlhPAK), 0) AS paguAnggaran
        FROM ${dbPrefix}.[Ta_Anggaran] a
        INNER JOIN LatestPosting lp 
          ON a.Kd_Desa = lp.Kd_Desa AND a.KdPosting = lp.MaxPosting
        WHERE a.Tahun = @tahun AND LEFT(a.Kd_Rincian, 1) = '5' ${sumberDanaFilterAngg}
        GROUP BY a.Kd_Desa, a.Kd_Keg, a.SumberDana
      ),
      RealPerKeg AS (
        SELECT 
          spp.Kd_Desa,
          spp.Kd_Keg,
          spp.Sumberdana AS SumberDana,
          COALESCE(SUM(spp.Nilai), 0) AS realisasiBelanja
        FROM ${dbPrefix}.[Ta_SPPRinci] spp
        INNER JOIN (
          SELECT DISTINCT Tahun, Kd_Desa, No_SPP FROM ${dbPrefix}.[Ta_Pencairan]
        ) p ON spp.Tahun = p.Tahun AND spp.Kd_Desa = p.Kd_Desa AND spp.No_SPP = p.No_SPP
        WHERE spp.Tahun = @tahun ${sumberDanaFilterSpp}
        GROUP BY spp.Kd_Desa, spp.Kd_Keg, spp.Sumberdana
      ),
      KegiatanComb AS (
        SELECT Kd_Desa, Kd_Keg, SumberDana FROM PaguPerKeg
        UNION
        SELECT Kd_Desa, Kd_Keg, SumberDana FROM RealPerKeg
      )
      SELECT 
        d.Kd_Desa AS kdDesa,
        d.Nama_Desa AS namaDesa,
        k.Kd_Kec AS kdKec,
        k.Nama_Kecamatan AS namaKecamatan,
        kc.Kd_Keg AS kdKeg,
        COALESCE(tk.Nama_Kegiatan, 'Kegiatan ' + kc.Kd_Keg) AS namaKegiatan,
        SUBSTRING(kc.Kd_Keg, LEN(d.Kd_Desa) + 1, 2) AS kdBidang,
        kc.SumberDana AS sumberDana,
        tk.Keluaran AS keluaran,
        tk.Satuan AS satuan,
        tk.Lokasi AS lokasi,
        COALESCE(pk.paguAnggaran, 0) AS paguAnggaran,
        COALESCE(rk.realisasiBelanja, 0) AS realisasiBelanja
      FROM KegiatanComb kc
      INNER JOIN ${dbPrefix}.[Ref_Desa] d ON kc.Kd_Desa = d.Kd_Desa
      INNER JOIN ${dbPrefix}.[Ref_Kecamatan] k ON d.Kd_Kec = k.Kd_Kec
      LEFT JOIN (
        SELECT Tahun, Kd_Desa, Kd_Keg, 
               MAX(Nama_Kegiatan) as Nama_Kegiatan, 
               MAX(Keluaran) as Keluaran, 
               MAX(Satuan) as Satuan, 
               MAX(Lokasi) as Lokasi
        FROM ${dbPrefix}.[Ta_Kegiatan]
        WHERE Tahun = @tahun
        GROUP BY Tahun, Kd_Desa, Kd_Keg
      ) tk ON tk.Tahun = @tahun AND tk.Kd_Desa = kc.Kd_Desa AND tk.Kd_Keg = kc.Kd_Keg
      LEFT JOIN PaguPerKeg pk ON kc.Kd_Desa = pk.Kd_Desa AND kc.Kd_Keg = pk.Kd_Keg AND kc.SumberDana = pk.SumberDana
      LEFT JOIN RealPerKeg rk ON kc.Kd_Desa = rk.Kd_Desa AND kc.Kd_Keg = rk.Kd_Keg AND kc.SumberDana = rk.SumberDana
      ${whereClause}
      ORDER BY k.Kd_Kec ASC, d.Kd_Desa ASC, kc.Kd_Keg ASC;
    `;

    const rows = await this.dbService.query<any>(sql, params);

    return rows.map((r) => {
      const pagu = Number(r.paguAnggaran || 0);
      const real = Number(r.realisasiBelanja || 0);
      const kdBidang = r.kdBidang?.trim() ?? '';
      const namaBidang = BIDANG_NAMES[kdBidang] || `Bidang ${kdBidang}`;

      return {
        kdDesa: r.kdDesa?.trim() ?? '',
        namaDesa: r.namaDesa?.trim() ?? '',
        kdKec: r.kdKec?.trim() ?? '',
        namaKecamatan: r.namaKecamatan?.trim() ?? '',
        kdBidang,
        namaBidang,
        kdKeg: r.kdKeg?.trim() ?? '',
        namaKegiatan: r.namaKegiatan?.trim() ?? '',
        sumberDana: r.sumberDana?.trim() ?? '',
        keluaran: r.keluaran?.trim() || undefined,
        satuan: r.satuan?.trim() || undefined,
        lokasi: r.lokasi?.trim() || undefined,
        paguAnggaran: pagu,
        realisasiBelanja: real,
        persenRealisasi: hitungPersen(real, pagu),
        sisaAnggaran: pagu - real,
      };
    });
  }

  /**
   * Agregasi Level Desa: Rincian Pagu & Realisasi per Desa
   */
  private async queryLevelDesa(opts: {
    dbPrefix: string;
    tahun: string;
    sumberDanaFilterAngg: string;
    sumberDanaFilterSpp: string;
    sumberDanaFilterTbp: string;
    params: Record<string, any>;
    query: PaguApbdesQueryDto;
    includePendapatan: boolean;
    includeBelanja: boolean;
    allowedVillages?: string[];
  }): Promise<PaguWilayahItemDto[]> {
    const {
      dbPrefix,
      tahun,
      sumberDanaFilterAngg,
      sumberDanaFilterSpp,
      sumberDanaFilterTbp,
      params,
      query,
      includePendapatan,
      includeBelanja,
      allowedVillages,
    } = opts;

    const conditions: string[] = [];

    if (query.kd_kec && query.kd_kec.trim()) {
      conditions.push('d.Kd_Kec = @kdKec');
      params.kdKec = query.kd_kec.trim();
    }

    if (query.kd_desa && query.kd_desa.trim()) {
      const cleanKode = query.kd_desa.trim();
      const withDot = cleanKode.endsWith('.') ? cleanKode : `${cleanKode}.`;
      const withoutDot = cleanKode.endsWith('.')
        ? cleanKode.slice(0, -1)
        : cleanKode;
      conditions.push(
        '(d.Kd_Desa = @kdDesa OR d.Kd_Desa = @withDot OR d.Kd_Desa = @withoutDot)',
      );
      params.kdDesa = cleanKode;
      params.withDot = withDot;
      params.withoutDot = withoutDot;
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = `
      WITH LatestPosting AS (
        SELECT Kd_Desa, MAX(KdPosting) as MaxPosting
        FROM ${dbPrefix}.[Ta_Anggaran]
        WHERE Tahun = @tahun
        GROUP BY Kd_Desa
      ),
      AnggAktif AS (
        SELECT 
          a.Kd_Desa,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '4' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS paguPendapatan,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS paguBelanja,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' AND SUBSTRING(a.Kd_Keg, LEN(a.Kd_Desa) + 1, 2) = '01' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS b1,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' AND SUBSTRING(a.Kd_Keg, LEN(a.Kd_Desa) + 1, 2) = '02' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS b2,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' AND SUBSTRING(a.Kd_Keg, LEN(a.Kd_Desa) + 1, 2) = '03' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS b3,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' AND SUBSTRING(a.Kd_Keg, LEN(a.Kd_Desa) + 1, 2) = '04' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS b4,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' AND SUBSTRING(a.Kd_Keg, LEN(a.Kd_Desa) + 1, 2) = '05' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS b5
        FROM ${dbPrefix}.[Ta_Anggaran] a
        INNER JOIN LatestPosting lp 
          ON a.Kd_Desa = lp.Kd_Desa AND a.KdPosting = lp.MaxPosting
        WHERE a.Tahun = @tahun ${sumberDanaFilterAngg}
        GROUP BY a.Kd_Desa
      ),
      RealBelanjaDesa AS (
        SELECT 
          spp.Kd_Desa,
          COALESCE(SUM(spp.Nilai), 0) AS realBelanja,
          COALESCE(SUM(CASE WHEN SUBSTRING(spp.Kd_Keg, LEN(spp.Kd_Desa) + 1, 2) = '01' THEN spp.Nilai ELSE 0 END), 0) AS rb1,
          COALESCE(SUM(CASE WHEN SUBSTRING(spp.Kd_Keg, LEN(spp.Kd_Desa) + 1, 2) = '02' THEN spp.Nilai ELSE 0 END), 0) AS rb2,
          COALESCE(SUM(CASE WHEN SUBSTRING(spp.Kd_Keg, LEN(spp.Kd_Desa) + 1, 2) = '03' THEN spp.Nilai ELSE 0 END), 0) AS rb3,
          COALESCE(SUM(CASE WHEN SUBSTRING(spp.Kd_Keg, LEN(spp.Kd_Desa) + 1, 2) = '04' THEN spp.Nilai ELSE 0 END), 0) AS rb4,
          COALESCE(SUM(CASE WHEN SUBSTRING(spp.Kd_Keg, LEN(spp.Kd_Desa) + 1, 2) = '05' THEN spp.Nilai ELSE 0 END), 0) AS rb5
        FROM ${dbPrefix}.[Ta_SPPRinci] spp
        INNER JOIN (
          SELECT DISTINCT Tahun, Kd_Desa, No_SPP FROM ${dbPrefix}.[Ta_Pencairan]
        ) p ON spp.Tahun = p.Tahun AND spp.Kd_Desa = p.Kd_Desa AND spp.No_SPP = p.No_SPP
        WHERE spp.Tahun = @tahun ${sumberDanaFilterSpp}
        GROUP BY spp.Kd_Desa
      ),
      RealPendapatanDesa AS (
        SELECT 
          tbp.Kd_Desa,
          COALESCE(SUM(tbp.Nilai), 0) AS realPendapatan
        FROM ${dbPrefix}.[Ta_TBPRinci] tbp
        WHERE tbp.Tahun = @tahun ${sumberDanaFilterTbp}
        GROUP BY tbp.Kd_Desa
      )
      SELECT 
        d.Kd_Desa AS kdDesa,
        d.Nama_Desa AS namaDesa,
        k.Kd_Kec AS kdKec,
        k.Nama_Kecamatan AS namaKecamatan,
        COALESCE(aa.paguPendapatan, 0) AS paguPendapatan,
        COALESCE(rpd.realPendapatan, 0) AS realPendapatan,
        COALESCE(aa.paguBelanja, 0) AS paguBelanja,
        COALESCE(rbd.realBelanja, 0) AS realBelanja,
        COALESCE(aa.b1, 0) AS b1,
        COALESCE(aa.b2, 0) AS b2,
        COALESCE(aa.b3, 0) AS b3,
        COALESCE(aa.b4, 0) AS b4,
        COALESCE(aa.b5, 0) AS b5,
        COALESCE(rbd.rb1, 0) AS rb1,
        COALESCE(rbd.rb2, 0) AS rb2,
        COALESCE(rbd.rb3, 0) AS rb3,
        COALESCE(rbd.rb4, 0) AS rb4,
        COALESCE(rbd.rb5, 0) AS rb5
      FROM ${dbPrefix}.[Ref_Desa] d
      INNER JOIN ${dbPrefix}.[Ref_Kecamatan] k ON d.Kd_Kec = k.Kd_Kec
      LEFT JOIN AnggAktif aa ON d.Kd_Desa = aa.Kd_Desa
      LEFT JOIN RealBelanjaDesa rbd ON d.Kd_Desa = rbd.Kd_Desa
      LEFT JOIN RealPendapatanDesa rpd ON d.Kd_Desa = rpd.Kd_Desa
      ${whereClause}
      ORDER BY k.Kd_Kec ASC, d.Kd_Desa ASC;
    `;

    const sqlSumber = `
      WITH LatestPosting AS (
        SELECT Kd_Desa, MAX(KdPosting) as MaxPosting
        FROM ${dbPrefix}.[Ta_Anggaran]
        WHERE Tahun = @tahun
        GROUP BY Kd_Desa
      ),
      PaguSumber AS (
        SELECT 
          a.Kd_Desa,
          a.SumberDana,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '4' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS paguPend,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS paguBel
        FROM ${dbPrefix}.[Ta_Anggaran] a
        INNER JOIN LatestPosting lp 
          ON a.Kd_Desa = lp.Kd_Desa AND a.KdPosting = lp.MaxPosting
        WHERE a.Tahun = @tahun ${sumberDanaFilterAngg}
        GROUP BY a.Kd_Desa, a.SumberDana
      ),
      RealBelanjaSumber AS (
        SELECT 
          spp.Kd_Desa,
          spp.Sumberdana AS SumberDana,
          COALESCE(SUM(spp.Nilai), 0) AS realBel
        FROM ${dbPrefix}.[Ta_SPPRinci] spp
        INNER JOIN (
          SELECT DISTINCT Tahun, Kd_Desa, No_SPP FROM ${dbPrefix}.[Ta_Pencairan]
        ) p ON spp.Tahun = p.Tahun AND spp.Kd_Desa = p.Kd_Desa AND spp.No_SPP = p.No_SPP
        WHERE spp.Tahun = @tahun ${sumberDanaFilterSpp}
        GROUP BY spp.Kd_Desa, spp.Sumberdana
      ),
      RealPendapatanSumber AS (
        SELECT 
          tbp.Kd_Desa,
          tbp.SumberDana,
          COALESCE(SUM(tbp.Nilai), 0) AS realPend
        FROM ${dbPrefix}.[Ta_TBPRinci] tbp
        WHERE tbp.Tahun = @tahun ${sumberDanaFilterTbp}
        GROUP BY tbp.Kd_Desa, tbp.SumberDana
      ),
      SumberComb AS (
        SELECT Kd_Desa, SumberDana FROM PaguSumber
        UNION
        SELECT Kd_Desa, SumberDana FROM RealBelanjaSumber
        UNION
        SELECT Kd_Desa, SumberDana FROM RealPendapatanSumber
      )
      SELECT 
        d.Kd_Desa AS kdDesa,
        sc.SumberDana AS kode,
        COALESCE(rs.Nama_Sumber, sc.SumberDana) AS nama,
        COALESCE(ps.paguPend, 0) AS paguPend,
        COALESCE(rp.realPend, 0) AS realPend,
        COALESCE(ps.paguBel, 0) AS paguBel,
        COALESCE(rb.realBel, 0) AS realBel
      FROM ${dbPrefix}.[Ref_Desa] d
      INNER JOIN ${dbPrefix}.[Ref_Kecamatan] k ON d.Kd_Kec = k.Kd_Kec
      INNER JOIN SumberComb sc ON d.Kd_Desa = sc.Kd_Desa
      LEFT JOIN PaguSumber ps ON sc.Kd_Desa = ps.Kd_Desa AND sc.SumberDana = ps.SumberDana
      LEFT JOIN RealPendapatanSumber rp ON sc.Kd_Desa = rp.Kd_Desa AND sc.SumberDana = rp.SumberDana
      LEFT JOIN RealBelanjaSumber rb ON sc.Kd_Desa = rb.Kd_Desa AND sc.SumberDana = rb.SumberDana
      LEFT JOIN ${dbPrefix}.[Ref_Sumber] rs ON sc.SumberDana = rs.Kode
      ${whereClause}
      ORDER BY d.Kd_Desa ASC, COALESCE(rs.Urut, 99) ASC;
    `;

    // Jalankan query secara sekuensial untuk menghormati connection pool max 1
    const rows = await this.dbService.query<any>(sql, params);
    const rowsSumber = await this.dbService.query<any>(sqlSumber, params);

    // Petakan breakdown sumber dana per desa
    const sumberByDesa: Record<string, PaguSumberDanaItemDto[]> = {};
    for (const r of rowsSumber) {
      const kd = r.kdDesa?.trim() ?? '';
      if (!sumberByDesa[kd]) {
        sumberByDesa[kd] = [];
      }
      const kode = r.kode?.trim() ?? '';
      const paguPend = includePendapatan ? Number(r.paguPend || 0) : 0;
      const realPend = includePendapatan ? Number(r.realPend || 0) : 0;
      const paguBel = includeBelanja ? Number(r.paguBel || 0) : 0;
      const realBel = includeBelanja ? Number(r.realBel || 0) : 0;

      sumberByDesa[kd].push({
        kode,
        nama: r.nama?.trim() || SUMBER_DANA_NAMES[kode] || kode,
        paguPendapatan: paguPend,
        realisasiPendapatan: realPend,
        persenPendapatan: hitungPersen(realPend, paguPend),
        paguBelanja: paguBel,
        realisasiBelanja: realBel,
        persenBelanja: hitungPersen(realBel, paguBel),
        sisaAnggaran: paguBel - realBel,
        surplusDefisit: paguPend - paguBel,
        surplusDefisitRealisasi: realPend - realBel,
        totalPendapatan: paguPend,
        totalBelanja: paguBel,
      });
    }

    let mapped: PaguWilayahItemDto[] = rows.map((r) => {
      const kdDesa = r.kdDesa?.trim() ?? '';
      const paguPend = includePendapatan ? Number(r.paguPendapatan || 0) : 0;
      const realPend = includePendapatan ? Number(r.realPendapatan || 0) : 0;
      const paguBel = includeBelanja ? Number(r.paguBelanja || 0) : 0;
      const realBel = includeBelanja ? Number(r.realBelanja || 0) : 0;

      const b1 = includeBelanja ? Number(r.b1 || 0) : 0;
      const b2 = includeBelanja ? Number(r.b2 || 0) : 0;
      const b3 = includeBelanja ? Number(r.b3 || 0) : 0;
      const b4 = includeBelanja ? Number(r.b4 || 0) : 0;
      const b5 = includeBelanja ? Number(r.b5 || 0) : 0;

      const rb1 = includeBelanja ? Number(r.rb1 || 0) : 0;
      const rb2 = includeBelanja ? Number(r.rb2 || 0) : 0;
      const rb3 = includeBelanja ? Number(r.rb3 || 0) : 0;
      const rb4 = includeBelanja ? Number(r.rb4 || 0) : 0;
      const rb5 = includeBelanja ? Number(r.rb5 || 0) : 0;

      return {
        kdDesa,
        namaDesa: r.namaDesa?.trim() ?? '',
        kdKec: r.kdKec?.trim() ?? '',
        namaKecamatan: r.namaKecamatan?.trim() ?? '',
        paguPendapatan: paguPend,
        realisasiPendapatan: realPend,
        persenPendapatan: hitungPersen(realPend, paguPend),
        paguBelanja: paguBel,
        realisasiBelanja: realBel,
        persenBelanja: hitungPersen(realBel, paguBel),
        sisaAnggaran: paguBel - realBel,
        surplusDefisit: paguPend - paguBel,
        surplusDefisitRealisasi: realPend - realBel,
        totalPendapatan: paguPend,
        totalBelanja: paguBel,
        belanjaPerBidang: {
          bidang1_pemerintahan: b1,
          bidang2_pembangunan: b2,
          bidang3_pembinaan: b3,
          bidang4_pemberdayaan: b4,
          bidang5_penanggulanganBencana: b5,
        },
        realisasiPerBidang: {
          bidang1_pemerintahan: rb1,
          bidang2_pembangunan: rb2,
          bidang3_pembinaan: rb3,
          bidang4_pemberdayaan: rb4,
          bidang5_penanggulanganBencana: rb5,
        },
        sumberDana: sumberByDesa[kdDesa] || [],
      };
    });

    if (Array.isArray(allowedVillages) && !allowedVillages.includes('*')) {
      const allowedSet = new Set(allowedVillages.map(normalizeVillageCode));
      mapped = mapped.filter((item) =>
        allowedSet.has(normalizeVillageCode(item.kdDesa || '')),
      );
    }

    // Jika parameter include_kegiatan = true, sertakan daftar kegiatan per desa
    if (query.include_kegiatan) {
      const kegQuery: KegiatanApbdesQueryDto = {
        tahun,
        kd_desa: query.kd_desa,
        kd_kec: query.kd_kec,
        sumber_dana: query.sumber_dana,
      };
      const rawKegs = await this.queryKegiatanRaw({
        dbPrefix,
        tahun,
        sumberDanaFilterAngg,
        sumberDanaFilterSpp,
        params: { ...params },
        query: kegQuery,
      });

      const kegMap: Record<string, KegiatanApbdesItemDto[]> = {};
      for (const k of rawKegs) {
        const kd = k.kdDesa;
        if (!kegMap[kd]) kegMap[kd] = [];
        kegMap[kd].push(k);
      }

      for (const item of mapped) {
        item.daftarKegiatan = kegMap[item.kdDesa || ''] || [];
      }
    }

    return mapped;
  }

  /**
   * Agregasi Level Kecamatan: Rekap Pagu & Realisasi per Kecamatan
   */
  private async queryLevelKecamatan(opts: {
    dbPrefix: string;
    tahun: string;
    sumberDanaFilterAngg: string;
    sumberDanaFilterSpp: string;
    sumberDanaFilterTbp: string;
    params: Record<string, any>;
    query: PaguApbdesQueryDto;
    includePendapatan: boolean;
    includeBelanja: boolean;
  }): Promise<PaguWilayahItemDto[]> {
    const {
      dbPrefix,
      sumberDanaFilterAngg,
      sumberDanaFilterSpp,
      sumberDanaFilterTbp,
      params,
      query,
      includePendapatan,
      includeBelanja,
    } = opts;

    let whereClause = '';
    if (query.kd_kec && query.kd_kec.trim()) {
      whereClause = 'WHERE k.Kd_Kec = @kdKec';
      params.kdKec = query.kd_kec.trim();
    }

    const sql = `
      WITH LatestPosting AS (
        SELECT Kd_Desa, MAX(KdPosting) as MaxPosting
        FROM ${dbPrefix}.[Ta_Anggaran]
        WHERE Tahun = @tahun
        GROUP BY Kd_Desa
      ),
      PaguKec AS (
        SELECT 
          d.Kd_Kec,
          COUNT(DISTINCT a.Kd_Desa) AS jumlahDesa,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '4' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS paguPendapatan,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS paguBelanja,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' AND SUBSTRING(a.Kd_Keg, LEN(a.Kd_Desa) + 1, 2) = '01' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS b1,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' AND SUBSTRING(a.Kd_Keg, LEN(a.Kd_Desa) + 1, 2) = '02' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS b2,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' AND SUBSTRING(a.Kd_Keg, LEN(a.Kd_Desa) + 1, 2) = '03' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS b3,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' AND SUBSTRING(a.Kd_Keg, LEN(a.Kd_Desa) + 1, 2) = '04' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS b4,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' AND SUBSTRING(a.Kd_Keg, LEN(a.Kd_Desa) + 1, 2) = '05' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS b5
        FROM ${dbPrefix}.[Ta_Anggaran] a
        INNER JOIN LatestPosting lp 
          ON a.Kd_Desa = lp.Kd_Desa AND a.KdPosting = lp.MaxPosting
        INNER JOIN ${dbPrefix}.[Ref_Desa] d ON a.Kd_Desa = d.Kd_Desa
        WHERE a.Tahun = @tahun ${sumberDanaFilterAngg}
        GROUP BY d.Kd_Kec
      ),
      RealBelanjaKec AS (
        SELECT 
          d.Kd_Kec,
          COALESCE(SUM(spp.Nilai), 0) AS realBelanja,
          COALESCE(SUM(CASE WHEN SUBSTRING(spp.Kd_Keg, LEN(spp.Kd_Desa) + 1, 2) = '01' THEN spp.Nilai ELSE 0 END), 0) AS rb1,
          COALESCE(SUM(CASE WHEN SUBSTRING(spp.Kd_Keg, LEN(spp.Kd_Desa) + 1, 2) = '02' THEN spp.Nilai ELSE 0 END), 0) AS rb2,
          COALESCE(SUM(CASE WHEN SUBSTRING(spp.Kd_Keg, LEN(spp.Kd_Desa) + 1, 2) = '03' THEN spp.Nilai ELSE 0 END), 0) AS rb3,
          COALESCE(SUM(CASE WHEN SUBSTRING(spp.Kd_Keg, LEN(spp.Kd_Desa) + 1, 2) = '04' THEN spp.Nilai ELSE 0 END), 0) AS rb4,
          COALESCE(SUM(CASE WHEN SUBSTRING(spp.Kd_Keg, LEN(spp.Kd_Desa) + 1, 2) = '05' THEN spp.Nilai ELSE 0 END), 0) AS rb5
        FROM ${dbPrefix}.[Ta_SPPRinci] spp
        INNER JOIN (
          SELECT DISTINCT Tahun, Kd_Desa, No_SPP FROM ${dbPrefix}.[Ta_Pencairan]
        ) p ON spp.Tahun = p.Tahun AND spp.Kd_Desa = p.Kd_Desa AND spp.No_SPP = p.No_SPP
        INNER JOIN ${dbPrefix}.[Ref_Desa] d ON spp.Kd_Desa = d.Kd_Desa
        WHERE spp.Tahun = @tahun ${sumberDanaFilterSpp}
        GROUP BY d.Kd_Kec
      ),
      RealPendapatanKec AS (
        SELECT 
          d.Kd_Kec,
          COALESCE(SUM(tbp.Nilai), 0) AS realPendapatan
        FROM ${dbPrefix}.[Ta_TBPRinci] tbp
        INNER JOIN ${dbPrefix}.[Ref_Desa] d ON tbp.Kd_Desa = d.Kd_Desa
        WHERE tbp.Tahun = @tahun ${sumberDanaFilterTbp}
        GROUP BY d.Kd_Kec
      )
      SELECT 
        k.Kd_Kec AS kdKec,
        k.Nama_Kecamatan AS namaKecamatan,
        COALESCE(pk.jumlahDesa, 0) AS jumlahDesa,
        COALESCE(pk.paguPendapatan, 0) AS paguPendapatan,
        COALESCE(rp.realPendapatan, 0) AS realPendapatan,
        COALESCE(pk.paguBelanja, 0) AS paguBelanja,
        COALESCE(rb.realBelanja, 0) AS realBelanja,
        COALESCE(pk.b1, 0) AS b1,
        COALESCE(pk.b2, 0) AS b2,
        COALESCE(pk.b3, 0) AS b3,
        COALESCE(pk.b4, 0) AS b4,
        COALESCE(pk.b5, 0) AS b5,
        COALESCE(rb.rb1, 0) AS rb1,
        COALESCE(rb.rb2, 0) AS rb2,
        COALESCE(rb.rb3, 0) AS rb3,
        COALESCE(rb.rb4, 0) AS rb4,
        COALESCE(rb.rb5, 0) AS rb5
      FROM ${dbPrefix}.[Ref_Kecamatan] k
      LEFT JOIN PaguKec pk ON k.Kd_Kec = pk.Kd_Kec
      LEFT JOIN RealBelanjaKec rb ON k.Kd_Kec = rb.Kd_Kec
      LEFT JOIN RealPendapatanKec rp ON k.Kd_Kec = rp.Kd_Kec
      ${whereClause}
      ORDER BY k.Kd_Kec ASC;
    `;

    const sqlSumber = `
      WITH LatestPosting AS (
        SELECT Kd_Desa, MAX(KdPosting) as MaxPosting
        FROM ${dbPrefix}.[Ta_Anggaran]
        WHERE Tahun = @tahun
        GROUP BY Kd_Desa
      ),
      PaguSumberKec AS (
        SELECT 
          d.Kd_Kec,
          a.SumberDana,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '4' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS paguPend,
          COALESCE(SUM(CASE WHEN LEFT(a.Kd_Rincian, 1) = '5' THEN a.AnggaranStlhPAK ELSE 0 END), 0) AS paguBel
        FROM ${dbPrefix}.[Ta_Anggaran] a
        INNER JOIN LatestPosting lp 
          ON a.Kd_Desa = lp.Kd_Desa AND a.KdPosting = lp.MaxPosting
        INNER JOIN ${dbPrefix}.[Ref_Desa] d ON a.Kd_Desa = d.Kd_Desa
        WHERE a.Tahun = @tahun ${sumberDanaFilterAngg}
        GROUP BY d.Kd_Kec, a.SumberDana
      ),
      RealBelanjaSumberKec AS (
        SELECT 
          d.Kd_Kec,
          spp.Sumberdana AS SumberDana,
          COALESCE(SUM(spp.Nilai), 0) AS realBel
        FROM ${dbPrefix}.[Ta_SPPRinci] spp
        INNER JOIN (
          SELECT DISTINCT Tahun, Kd_Desa, No_SPP FROM ${dbPrefix}.[Ta_Pencairan]
        ) p ON spp.Tahun = p.Tahun AND spp.Kd_Desa = p.Kd_Desa AND spp.No_SPP = p.No_SPP
        INNER JOIN ${dbPrefix}.[Ref_Desa] d ON spp.Kd_Desa = d.Kd_Desa
        WHERE spp.Tahun = @tahun ${sumberDanaFilterSpp}
        GROUP BY d.Kd_Kec, spp.Sumberdana
      ),
      RealPendapatanSumberKec AS (
        SELECT 
          d.Kd_Kec,
          tbp.SumberDana,
          COALESCE(SUM(tbp.Nilai), 0) AS realPend
        FROM ${dbPrefix}.[Ta_TBPRinci] tbp
        INNER JOIN ${dbPrefix}.[Ref_Desa] d ON tbp.Kd_Desa = d.Kd_Desa
        WHERE tbp.Tahun = @tahun ${sumberDanaFilterTbp}
        GROUP BY d.Kd_Kec, tbp.SumberDana
      ),
      SumberCombKec AS (
        SELECT Kd_Kec, SumberDana FROM PaguSumberKec
        UNION
        SELECT Kd_Kec, SumberDana FROM RealBelanjaSumberKec
        UNION
        SELECT Kd_Kec, SumberDana FROM RealPendapatanSumberKec
      )
      SELECT 
        k.Kd_Kec AS kdKec,
        sc.SumberDana AS kode,
        COALESCE(rs.Nama_Sumber, sc.SumberDana) AS nama,
        COALESCE(ps.paguPend, 0) AS paguPend,
        COALESCE(rp.realPend, 0) AS realPend,
        COALESCE(ps.paguBel, 0) AS paguBel,
        COALESCE(rb.realBel, 0) AS realBel
      FROM ${dbPrefix}.[Ref_Kecamatan] k
      INNER JOIN SumberCombKec sc ON k.Kd_Kec = sc.Kd_Kec
      LEFT JOIN PaguSumberKec ps ON sc.Kd_Kec = ps.Kd_Kec AND sc.SumberDana = ps.SumberDana
      LEFT JOIN RealPendapatanSumberKec rp ON sc.Kd_Kec = rp.Kd_Kec AND sc.SumberDana = rp.SumberDana
      LEFT JOIN RealBelanjaSumberKec rb ON sc.Kd_Kec = rb.Kd_Kec AND sc.SumberDana = rb.SumberDana
      LEFT JOIN ${dbPrefix}.[Ref_Sumber] rs ON sc.SumberDana = rs.Kode
      ${whereClause}
      ORDER BY k.Kd_Kec ASC, COALESCE(rs.Urut, 99) ASC;
    `;

    // Eksekusi sekuensial
    const rows = await this.dbService.query<any>(sql, params);
    const rowsSumber = await this.dbService.query<any>(sqlSumber, params);

    // Petakan breakdown sumber dana per kecamatan
    const sumberByKec: Record<string, PaguSumberDanaItemDto[]> = {};
    for (const r of rowsSumber) {
      const kd = r.kdKec?.trim() ?? '';
      if (!sumberByKec[kd]) {
        sumberByKec[kd] = [];
      }
      const kode = r.kode?.trim() ?? '';
      const paguPend = includePendapatan ? Number(r.paguPend || 0) : 0;
      const realPend = includePendapatan ? Number(r.realPend || 0) : 0;
      const paguBel = includeBelanja ? Number(r.paguBel || 0) : 0;
      const realBel = includeBelanja ? Number(r.realBel || 0) : 0;

      sumberByKec[kd].push({
        kode,
        nama: r.nama?.trim() || SUMBER_DANA_NAMES[kode] || kode,
        paguPendapatan: paguPend,
        realisasiPendapatan: realPend,
        persenPendapatan: hitungPersen(realPend, paguPend),
        paguBelanja: paguBel,
        realisasiBelanja: realBel,
        persenBelanja: hitungPersen(realBel, paguBel),
        sisaAnggaran: paguBel - realBel,
        surplusDefisit: paguPend - paguBel,
        surplusDefisitRealisasi: realPend - realBel,
        totalPendapatan: paguPend,
        totalBelanja: paguBel,
      });
    }

    return rows.map((r) => {
      const kdKec = r.kdKec?.trim() ?? '';
      const paguPend = includePendapatan ? Number(r.paguPendapatan || 0) : 0;
      const realPend = includePendapatan ? Number(r.realPendapatan || 0) : 0;
      const paguBel = includeBelanja ? Number(r.paguBelanja || 0) : 0;
      const realBel = includeBelanja ? Number(r.realBelanja || 0) : 0;

      const b1 = includeBelanja ? Number(r.b1 || 0) : 0;
      const b2 = includeBelanja ? Number(r.b2 || 0) : 0;
      const b3 = includeBelanja ? Number(r.b3 || 0) : 0;
      const b4 = includeBelanja ? Number(r.b4 || 0) : 0;
      const b5 = includeBelanja ? Number(r.b5 || 0) : 0;

      const rb1 = includeBelanja ? Number(r.rb1 || 0) : 0;
      const rb2 = includeBelanja ? Number(r.rb2 || 0) : 0;
      const rb3 = includeBelanja ? Number(r.rb3 || 0) : 0;
      const rb4 = includeBelanja ? Number(r.rb4 || 0) : 0;
      const rb5 = includeBelanja ? Number(r.rb5 || 0) : 0;

      return {
        kdKec,
        namaKecamatan: r.namaKecamatan?.trim() ?? '',
        jumlahDesa: Number(r.jumlahDesa || 0),
        paguPendapatan: paguPend,
        realisasiPendapatan: realPend,
        persenPendapatan: hitungPersen(realPend, paguPend),
        paguBelanja: paguBel,
        realisasiBelanja: realBel,
        persenBelanja: hitungPersen(realBel, paguBel),
        sisaAnggaran: paguBel - realBel,
        surplusDefisit: paguPend - paguBel,
        surplusDefisitRealisasi: realPend - realBel,
        totalPendapatan: paguPend,
        totalBelanja: paguBel,
        belanjaPerBidang: {
          bidang1_pemerintahan: b1,
          bidang2_pembangunan: b2,
          bidang3_pembinaan: b3,
          bidang4_pemberdayaan: b4,
          bidang5_penanggulanganBencana: b5,
        },
        realisasiPerBidang: {
          bidang1_pemerintahan: rb1,
          bidang2_pembangunan: rb2,
          bidang3_pembinaan: rb3,
          bidang4_pemberdayaan: rb4,
          bidang5_penanggulanganBencana: rb5,
        },
        sumberDana: sumberByKec[kdKec] || [],
      };
    });
  }

  /**
   * Agregasi Level Kabupaten: Menampilkan rekap seluruh kecamatan di Kabupaten
   */
  private async queryLevelKabupaten(opts: {
    dbPrefix: string;
    tahun: string;
    sumberDanaFilterAngg: string;
    sumberDanaFilterSpp: string;
    sumberDanaFilterTbp: string;
    params: Record<string, any>;
    query: PaguApbdesQueryDto;
    includePendapatan: boolean;
    includeBelanja: boolean;
  }): Promise<PaguWilayahItemDto[]> {
    return this.queryLevelKecamatan(opts);
  }

  /**
   * Menghitung total ringkasan KPI dari daftar item, termasuk grand total per sumber dana
   */
  private hitungRingkasan(items: PaguWilayahItemDto[]): PaguRingkasanDto {
    let paguPendapatan = 0;
    let realisasiPendapatan = 0;
    let paguBelanja = 0;
    let realisasiBelanja = 0;

    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;

    let rb1 = 0;
    let rb2 = 0;
    let rb3 = 0;
    let rb4 = 0;
    let rb5 = 0;

    const sumberMap: Record<
      string,
      {
        kode: string;
        nama: string;
        paguPend: number;
        realPend: number;
        paguBel: number;
        realBel: number;
      }
    > = {};

    for (const item of items) {
      paguPendapatan += item.paguPendapatan;
      realisasiPendapatan += item.realisasiPendapatan;
      paguBelanja += item.paguBelanja;
      realisasiBelanja += item.realisasiBelanja;

      if (item.belanjaPerBidang) {
        b1 += item.belanjaPerBidang.bidang1_pemerintahan;
        b2 += item.belanjaPerBidang.bidang2_pembangunan;
        b3 += item.belanjaPerBidang.bidang3_pembinaan;
        b4 += item.belanjaPerBidang.bidang4_pemberdayaan;
        b5 += item.belanjaPerBidang.bidang5_penanggulanganBencana;
      }

      if (item.realisasiPerBidang) {
        rb1 += item.realisasiPerBidang.bidang1_pemerintahan;
        rb2 += item.realisasiPerBidang.bidang2_pembangunan;
        rb3 += item.realisasiPerBidang.bidang3_pembinaan;
        rb4 += item.realisasiPerBidang.bidang4_pemberdayaan;
        rb5 += item.realisasiPerBidang.bidang5_penanggulanganBencana;
      }

      if (item.sumberDana && item.sumberDana.length > 0) {
        for (const s of item.sumberDana) {
          if (!sumberMap[s.kode]) {
            sumberMap[s.kode] = {
              kode: s.kode,
              nama: s.nama || SUMBER_DANA_NAMES[s.kode] || s.kode,
              paguPend: 0,
              realPend: 0,
              paguBel: 0,
              realBel: 0,
            };
          }
          sumberMap[s.kode].paguPend += s.paguPendapatan;
          sumberMap[s.kode].realPend += s.realisasiPendapatan;
          sumberMap[s.kode].paguBel += s.paguBelanja;
          sumberMap[s.kode].realBel += s.realisasiBelanja;
        }
      }
    }

    const ringkasanSumber: PaguSumberDanaItemDto[] = Object.values(sumberMap)
      .map((s) => ({
        kode: s.kode,
        nama: s.nama,
        paguPendapatan: s.paguPend,
        realisasiPendapatan: s.realPend,
        persenPendapatan: hitungPersen(s.realPend, s.paguPend),
        paguBelanja: s.paguBel,
        realisasiBelanja: s.realBel,
        persenBelanja: hitungPersen(s.realBel, s.paguBel),
        sisaAnggaran: s.paguBel - s.realBel,
        surplusDefisit: s.paguPend - s.paguBel,
        surplusDefisitRealisasi: s.realPend - s.realBel,
        totalPendapatan: s.paguPend,
        totalBelanja: s.paguBel,
      }))
      .sort((a, b) => b.paguBelanja - a.paguBelanja);

    return {
      paguPendapatan,
      realisasiPendapatan,
      persenPendapatan: hitungPersen(realisasiPendapatan, paguPendapatan),
      paguBelanja,
      realisasiBelanja,
      persenBelanja: hitungPersen(realisasiBelanja, paguBelanja),
      sisaAnggaran: paguBelanja - realisasiBelanja,
      surplusDefisit: paguPendapatan - paguBelanja,
      surplusDefisitRealisasi: realisasiPendapatan - realisasiBelanja,
      totalPendapatan: paguPendapatan,
      totalBelanja: paguBelanja,
      belanjaPerBidang: {
        bidang1_pemerintahan: b1,
        bidang2_pembangunan: b2,
        bidang3_pembinaan: b3,
        bidang4_pemberdayaan: b4,
        bidang5_penanggulanganBencana: b5,
      },
      realisasiPerBidang: {
        bidang1_pemerintahan: rb1,
        bidang2_pembangunan: rb2,
        bidang3_pembinaan: rb3,
        bidang4_pemberdayaan: rb4,
        bidang5_penanggulanganBencana: rb5,
      },
      sumberDana: ringkasanSumber.length > 0 ? ringkasanSumber : undefined,
    };
  }
}
