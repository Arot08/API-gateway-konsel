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
      update: {},
    });
  }

  // 3. Hubungkan seluruh permission ke SUPER_ADMIN
  const superAdminRole = await prisma.role.findUnique({
    where: { name: 'SUPER_ADMIN' },
  });
  const allPermissions = await prisma.permission.findMany();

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

