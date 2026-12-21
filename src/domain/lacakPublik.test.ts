import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPublicTrackingUrl,
  findPermohonanByNomor,
  maskNamaPemohon,
  sanitizePermohonanForPublicTracking,
} from './lacakPublik';
import { SEED_PERMOHONAN, SEED_STATUS_LOGS } from '../services/seedData';
import type { Permohonan } from './types';

test('maskNamaPemohon menyamarkan identitas namun mempertahankan gelar dan inisial', () => {
  assert.equal(maskNamaPemohon('H. Darmawan Putra'), 'H. D*** P***');
  assert.equal(maskNamaPemohon('Drs. Agus Setiawan'), 'Drs. A*** S***');
  assert.equal(maskNamaPemohon('Siti'), 'S***');
  assert.equal(maskNamaPemohon('   '), '-');
});

test('buildPublicTrackingUrl meng-encode nomor berkas untuk QR code tanda terima', () => {
  assert.equal(
    buildPublicTrackingUrl('2026/BPN-3273/001', 'https://bpn.example'),
    'https://bpn.example/#/lacak-publik?nomor=2026%2FBPN-3273%2F001'
  );
});

test('findPermohonanByNomor mencari tanpa sensitif huruf besar/kecil atau spasi', () => {
  const found = findPermohonanByNomor(
    SEED_PERMOHONAN,
    ' 2026/bpn-3273/001 '
  );
  assert.ok(found);
  assert.equal(found.nomor, '2026/BPN-3273/001');
  assert.equal(findPermohonanByNomor(SEED_PERMOHONAN, 'TIDAK-ADA'), null);
});

test('sanitizePermohonanForPublicTracking menyembunyikan NIK, WA, email, alamat lengkap, dan catatan internal', () => {
  const sample: Permohonan = {
    ...SEED_PERMOHONAN[0],
    nik: '3273011234567890',
    kontakWa: '081234567899',
    kontakEmail: 'rahasia@example.com',
    alamatLokasi: 'Jl. Rahasia No. 99 RT 04, Kel. Pasteur, Kec. Sukajadi',
  };

  const logs = SEED_STATUS_LOGS.filter((l) => l.permohonanId === sample.id);
  const res = sanitizePermohonanForPublicTracking(sample, logs);
  const serialized = JSON.stringify(res);

  assert.equal(res.nomor, sample.nomor);
  assert.equal(res.lokasiSingkat, 'Kel. Pasteur, Kec. Sukajadi');
  assert.ok(!serialized.includes('3273011234567890'));
  assert.ok(!serialized.includes('081234567899'));
  assert.ok(!serialized.includes('rahasia@example.com'));
  assert.ok(!serialized.includes('Jl. Rahasia No. 99'));
  assert.ok(res.riwayat.length >= 1);
  assert.equal(res.steps.length, 7);
});
