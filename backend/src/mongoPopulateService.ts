import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();
const STORE_PATH = path.join(__dirname, '..', 'data_store.json');
const SEED_PATH = path.join(__dirname, '..', 'data', 'salesforce_migration', 'salesforce_seed_data.json');

export async function populateMongoDatabase() {
  console.log('=== POPULATING MONGODB ATLAS DATABASE COLLECTIONS ===');

  let raw = '';
  if (fs.existsSync(STORE_PATH)) {
    raw = fs.readFileSync(STORE_PATH, 'utf-8');
  } else if (fs.existsSync(SEED_PATH)) {
    raw = fs.readFileSync(SEED_PATH, 'utf-8');
  } else {
    console.warn('[MongoDB Atlas] Neither data_store.json nor salesforce_seed_data.json found!');
    return;
  }

  const store = JSON.parse(raw);

  console.log(`Connecting to MongoDB Atlas at ${process.env.DATABASE_URL?.split('@')[1]}...`);

  // 1. Sync AppDataStore (Unified Store Document)
  console.log('Writing main_store document to AppDataStore collection...');
  await prisma.appDataStore.upsert({
    where: { key: 'main_store' },
    update: { payload: raw },
    create: { key: 'main_store', payload: raw },
  });
  console.log('✔ AppDataStore synced successfully.');

  // 2. Populate Licenses Collection
  console.log(`Populating License collection (${store.companyLicenses?.length || 0} records)...`);
  for (const lic of store.companyLicenses || []) {
    await prisma.license.upsert({
      where: { salesforceId: lic.salesforceId || lic.id },
      update: {
        name: lic.name,
        state: lic.state,
        licenseNumber: lic.licenseNumber,
        status: lic.status || 'Active',
        expirationDate: lic.expirationDate ? new Date(lic.expirationDate) : null,
      },
      create: {
        salesforceId: lic.salesforceId || lic.id,
        name: lic.name,
        state: lic.state,
        licenseNumber: lic.licenseNumber,
        status: lic.status || 'Active',
        expirationDate: lic.expirationDate ? new Date(lic.expirationDate) : null,
      },
    }).catch((err: any) => console.warn(`License ${lic.name} error:`, err.message));
  }
  console.log('✔ License collection populated.');

  // 3. Populate Certifications Collection
  console.log(`Populating Certification collection (${store.companyCertifications?.length || 0} records)...`);
  for (const cert of store.companyCertifications || []) {
    await prisma.certification.upsert({
      where: { salesforceId: cert.salesforceId || cert.id },
      update: {
        name: cert.name,
        type: cert.type || 'OMRI',
        status: cert.status || 'Allowed with Restrictions',
        expirationDate: cert.expirationDate ? new Date(cert.expirationDate) : null,
        productCode: cert.productCode,
      },
      create: {
        salesforceId: cert.salesforceId || cert.id,
        name: cert.name,
        type: cert.type || 'OMRI',
        status: cert.status || 'Allowed with Restrictions',
        expirationDate: cert.expirationDate ? new Date(cert.expirationDate) : null,
        productCode: cert.productCode,
      },
    }).catch((err: any) => console.warn(`Certification ${cert.name} error:`, err.message));
  }
  console.log('✔ Certification collection populated.');

  // 4. Populate Soil Analyses Collection
  console.log(`Populating SoilAnalysis collection (${store.samples?.length || 0} records)...`);
  for (const s of store.samples || []) {
    await prisma.soilAnalysis.upsert({
      where: { salesforceId: s.salesforceId || s.id },
      update: {
        name: s.name,
        farmId: s.ranchId,
        accountId: s.customerId,
        crop: s.crop,
        sampleId: s.sampleId,
        reportDate: s.sampleDate ? new Date(s.sampleDate) : null,
        nitrogenResult: s.values?.nitrogen ?? null,
        nitrogenOptimal: s.values?.nitrogenOptimal ?? null,
        phosphorusResult: s.values?.phosphorus ?? null,
        phosphorusOptimal: s.values?.phosphorusOptimal ?? null,
        potassiumResult: s.values?.potassium ?? null,
        potassiumOptimal: s.values?.potassiumOptimal ?? null,
        phResult: s.values?.ph ?? null,
        phOptimal: s.values?.phOptimal ?? null,
        ecResult: s.values?.ec ?? null,
        ecOptimal: s.values?.ecOptimal ?? null,
        yield: s.values?.yield ?? null,
      },
      create: {
        salesforceId: s.salesforceId || s.id,
        name: s.name,
        farmId: s.ranchId,
        accountId: s.customerId,
        crop: s.crop,
        sampleId: s.sampleId,
        reportDate: s.sampleDate ? new Date(s.sampleDate) : null,
        nitrogenResult: s.values?.nitrogen ?? null,
        nitrogenOptimal: s.values?.nitrogenOptimal ?? null,
        phosphorusResult: s.values?.phosphorus ?? null,
        phosphorusOptimal: s.values?.phosphorusOptimal ?? null,
        potassiumResult: s.values?.potassium ?? null,
        potassiumOptimal: s.values?.potassiumOptimal ?? null,
        phResult: s.values?.ph ?? null,
        phOptimal: s.values?.phOptimal ?? null,
        ecResult: s.values?.ec ?? null,
        ecOptimal: s.values?.ecOptimal ?? null,
        yield: s.values?.yield ?? null,
      },
    }).catch((err: any) => console.warn(`Soil ${s.name} error:`, err.message));
  }
  console.log('✔ SoilAnalysis collection populated.');

  // 5. Populate Trips Collection
  console.log(`Populating Trip collection (${store.orders?.length || 0} records)...`);
  for (const t of store.orders || []) {
    await prisma.trip.upsert({
      where: { salesforceId: t.salesforceId || t.id },
      update: {
        name: t.orderId || t.name,
        orderId: t.orderId,
        driver: t.driverName,
        location: t.deliveryAddress || t.ranchName,
        externalKey: t.externalKey,
        volumeGallons: t.gallons,
        weight: t.weight,
        tripDate: t.date ? new Date(t.date) : null,
      },
      create: {
        salesforceId: t.salesforceId || t.id,
        name: t.orderId || t.name,
        orderId: t.orderId,
        driver: t.driverName,
        location: t.deliveryAddress || t.ranchName,
        externalKey: t.externalKey,
        volumeGallons: t.gallons,
        weight: t.weight,
        tripDate: t.date ? new Date(t.date) : null,
      },
    }).catch((err: any) => console.warn(`Trip ${t.orderId} error:`, err.message));
  }
  console.log('✔ Trip collection populated.');

  // 6. Populate Recommendations Collection
  console.log(`Populating Recommendation collection (${store.recommendations?.length || 0} records)...`);
  for (const r of store.recommendations || []) {
    await prisma.recommendation.upsert({
      where: { salesforceId: r.salesforceId || r.id },
      update: {
        title: r.title || r.name,
        name: r.title || r.name,
        farmId: r.farmId,
        accountId: r.accountId,
        proposedDate: r.proposedDate ? new Date(r.proposedDate) : null,
        agronomist: r.agronomist,
        summary: r.summary,
        prescription: r.prescription,
      },
      create: {
        salesforceId: r.salesforceId || r.id,
        title: r.title || r.name,
        name: r.title || r.name,
        farmId: r.farmId,
        accountId: r.accountId,
        proposedDate: r.proposedDate ? new Date(r.proposedDate) : null,
        agronomist: r.agronomist,
        summary: r.summary,
        prescription: r.prescription,
      },
    }).catch((err: any) => console.warn(`Recommendation ${r.title} error:`, err.message));
  }
  console.log('✔ Recommendation collection populated.');

  // 7. Populate Users Collection
  console.log(`Populating User collection (${store.users?.length || 0} records)...`);
  for (const u of store.users || []) {
    if (!u.email) continue;
    await prisma.user.upsert({
      where: { email: u.email.toLowerCase() },
      update: {
        name: u.name || 'Grower',
        role: u.role || 'Grower',
        passwordHash: u.passwordHash || '$2b$10$4QTndKIp',
      },
      create: {
        email: u.email.toLowerCase(),
        name: u.name || 'Grower',
        role: u.role || 'Grower',
        passwordHash: u.passwordHash || '$2b$10$4QTndKIp',
      },
    }).catch((err: any) => console.warn(`User ${u.email} sync error:`, err.message));
  }
  console.log('✔ User collection populated.');

  console.log('=== ALL MONGODB ATLAS COLLECTIONS POPULATED SUCCESSFULLY ===');
}
