import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { createPool } from 'mariadb';

async function main() {
  const dbUrl =
    process.env.DATABASE_URL || 'mysql://root:root@localhost:3306/api_siskeudes';
  const parsed = new URL(dbUrl);

  const pool = createPool({
    host: parsed.hostname || 'localhost',
    port: parsed.port ? parseInt(parsed.port, 10) : 3306,
    user: decodeURIComponent(parsed.username || 'root'),
    password: decodeURIComponent(parsed.password || ''),
    database: parsed.pathname.replace(/^\//, '') || 'api_siskeudes',
  });

  const adapter = new PrismaMariaDb(pool);
  const prisma = new PrismaClient({ adapter });

  console.log('🌱 Menjalankan Seeding Database Operasional MySQL...');

  // 1. Roles
  const roles = [
    { name: 'SUPER_ADMIN', description: 'Administrator Tertinggi Sistem' },
    { name: 'ADMIN_OPD', description: 'Administrator Organisasi Perangkat Daerah' },
    { name: 'AUDITOR', description: 'Inspektorat / Auditor Pengawas Keuangan' },
  ];

  for (const r of roles) {
    await prisma.role.upsert({
      where: { name: r.name },
      create: r,
      update: {},
    });
  }

  // 2. Permissions
  const permissions = [
    // Menu Access Permissions (Client Portal)
    {
      code: 'menu:dashboard',
      groupName: 'MENU_ACCESS',
      description: 'Akses Menu Dashboard Utama',
    },
    {
      code: 'menu:applications',
      groupName: 'MENU_ACCESS',
      description: 'Akses Menu Manajemen Aplikasi Terdaftar',
    },
    {
      code: 'menu:whitelist',
      groupName: 'MENU_ACCESS',
      description: 'Akses Menu Whitelist IP & Batasan Akses Desa',
    },
    {
      code: 'menu:credentials',
      groupName: 'MENU_ACCESS',
      description: 'Akses Menu Kredensial & Manajemen OAuth 2.0',
    },
    {
      code: 'menu:siskeudes',
      groupName: 'MENU_ACCESS',
      description: 'Akses Menu Eksplorasi Data SISKEUDES 2025',
    },
    {
      code: 'menu:monitoring',
      groupName: 'MENU_ACCESS',
      description: 'Akses Menu Monitoring API & Performa Sistem',
    },
    {
      code: 'menu:users',
      groupName: 'MENU_ACCESS',
      description: 'Akses Menu Manajemen Pengguna',
    },
    {
      code: 'menu:roles',
      groupName: 'MENU_ACCESS',
      description: 'Akses Menu Peran & Hak Akses Menu',
    },
    {
      code: 'menu:audit',
      groupName: 'MENU_ACCESS',
      description: 'Akses Menu Audit Trail Aktivitas',
    },
    {
      code: 'menu:settings',
      groupName: 'MENU_ACCESS',
      description: 'Akses Menu Pengaturan & Informasi Gateway',
    },
    // API & Gateway Operational Permissions
    {
      code: 'siskeudes:wilayah:read',
      groupName: 'SISKEUDES_MASTER',
      description: 'Membaca data master kecamatan dan desa',
    },
    {
      code: 'siskeudes:apbdes:read',
      groupName: 'SISKEUDES_KEUANGAN',
      description: 'Membaca data anggaran dan realisasi APBDes',
    },
    {
      code: 'siskeudes:spp:read',
      groupName: 'SISKEUDES_PENATAUSAHAAN',
      description: 'Membaca data SPP dan bukti pencairan dana desa',
    },
    {
      code: 'gateway:apps:manage',
      groupName: 'GATEWAY_MANAGEMENT',
      description: 'Mengelola registrasi aplikasi eksternal, IP dan otorisasi desa',
    },
  ];

  for (const p of permissions) {
    await prisma.permission.upsert({
      where: { code: p.code },
      create: p,
      update: { description: p.description, groupName: p.groupName },
    });
  }

  // 3. Hubungkan permission ke peran dasar
  const allPermissions = await prisma.permission.findMany();
  const superAdminRole = await prisma.role.findUnique({
    where: { name: 'SUPER_ADMIN' },
  });
  const adminOpdRole = await prisma.role.findUnique({
    where: { name: 'ADMIN_OPD' },
  });
  const auditorRole = await prisma.role.findUnique({
    where: { name: 'AUDITOR' },
  });

  // Hubungkan seluruh permission ke SUPER_ADMIN
  if (superAdminRole) {
    for (const perm of allPermissions) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: superAdminRole.id,
            permissionId: perm.id,
          },
        },
        create: {
          roleId: superAdminRole.id,
          permissionId: perm.id,
        },
        update: {},
      });
    }
  }

  // Hubungkan permission default untuk ADMIN_OPD
  if (adminOpdRole) {
    const adminOpdCodes = [
      'menu:dashboard',
      'menu:applications',
      'menu:whitelist',
      'menu:credentials',
      'menu:siskeudes',
      'menu:monitoring',
      'siskeudes:wilayah:read',
      'siskeudes:apbdes:read',
      'siskeudes:spp:read',
      'gateway:apps:manage',
    ];
    for (const perm of allPermissions.filter((p) => adminOpdCodes.includes(p.code))) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: adminOpdRole.id,
            permissionId: perm.id,
          },
        },
        create: {
          roleId: adminOpdRole.id,
          permissionId: perm.id,
        },
        update: {},
      });
    }
  }

  // Hubungkan permission default untuk AUDITOR
  if (auditorRole) {
    const auditorCodes = [
      'menu:dashboard',
      'menu:siskeudes',
      'menu:monitoring',
      'menu:audit',
      'siskeudes:wilayah:read',
      'siskeudes:apbdes:read',
      'siskeudes:spp:read',
    ];
    for (const perm of allPermissions.filter((p) => auditorCodes.includes(p.code))) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: auditorRole.id,
            permissionId: perm.id,
          },
        },
        create: {
          roleId: auditorRole.id,
          permissionId: perm.id,
        },
        update: {},
      });
    }
  }

  // 4. Buat Akun Super Admin Awal
  const defaultPassword = 'AdminKonsel2026!';
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  const adminEmail = 'admin@konselkab.go.id';
  let adminUser = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!adminUser) {
    adminUser = await prisma.user.create({
      data: {
        username: 'admin',
        email: adminEmail,
        fullName: 'Administrator Utama Kabupaten Konawe Selatan',
        passwordHash,
        isActive: true,
      },
    });

    if (superAdminRole) {
      await prisma.userRole.create({
        data: {
          userId: adminUser.id,
          roleId: superAdminRole.id,
        },
      });
    }
    console.log('✅ Akun Super Admin berhasil dibuat:');
    console.log(`   Email    : ${adminEmail}`);
    console.log(`   Username : admin`);
    console.log(`   Password : ${defaultPassword}`);
  }

  // 5. Buat Demo Client App Eksternal (Desa Lapoa - APPROVED)
  const demoClientId = 'demo_desa_lapoa';
  const demoClientSecret = 'secret_desa_lapoa_2026';
  const demoSecretHash = await bcrypt.hash(demoClientSecret, 10);

  let demoApp = await prisma.clientApp.findUnique({
    where: { clientId: demoClientId },
  });

  if (!demoApp) {
    demoApp = await prisma.clientApp.create({
      data: {
        appName: 'Aplikasi Desa Lapoa',
        organization: 'Pemerintah Desa Lapoa / Kec. Tinanggea',
        clientId: demoClientId,
        clientSecretHash: demoSecretHash,
        secretPrefix: 'secret_',
        status: 'APPROVED',
        rateLimitPerMinute: 60,
        villageAccess: {
          create: [{ kdDesa: '01.2003' }], // Desa Lapoa (normalized)
        },
        ipWhitelists: {
          create: [
            { ipAddress: '127.0.0.1', description: 'Localhost IPv4' },
            { ipAddress: '::1', description: 'Localhost IPv6' },
          ],
        },
      },
    });

    const wilayahPerm = await prisma.permission.findUnique({
      where: { code: 'siskeudes:wilayah:read' },
    });
    if (wilayahPerm) {
      await prisma.clientAppScope.create({
        data: {
          clientAppId: demoApp.id,
          permissionId: wilayahPerm.id,
        },
      });
    }

    console.log('✅ Demo Client App OAuth 2.0 berhasil dibuat:');
    console.log(`   App Name      : ${demoApp.appName}`);
    console.log(`   Client ID     : ${demoClientId}`);
    console.log(`   Client Secret : ${demoClientSecret}`);
    console.log(`   Status        : APPROVED`);
    console.log(`   Scope         : siskeudes:wilayah:read`);
    console.log(`   Village Code  : 01.2003 (Desa Lapoa)`);
  }

  await prisma.$disconnect();
  await pool.end();
  console.log('🌱 Seeding selesai dengan sukses!');
}

main().catch((e) => {
  console.error('Error saat seeding:', e);
  process.exit(1);
});

