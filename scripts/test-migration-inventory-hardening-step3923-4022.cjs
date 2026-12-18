#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  migrationFiles,
  loadMigrationInventory,
  readMigrationSql,
  stripTransactionWrappers,
} = require('./migration-utils.cjs');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-trading-migration-audit-'));
let passed = 0;
let failed = 0;
function check(label, fn) {
  try { fn(); passed++; }
  catch (error) { failed++; console.error(`FAIL ${label}: ${error.message}`); }
}
function dir(name) { const p = path.join(root, name); fs.mkdirSync(p, { recursive: true }); return p; }
function put(folder, name, data = 'SELECT 1;\n') { fs.writeFileSync(path.join(folder, name), data); }

try {
  // 1–10: Numeric ordering must be version-based, not lexicographic.
  const orderCases = [
    [['10_ten.sql','2_two.sql','1_one.sql'], ['1_one.sql','2_two.sql','10_ten.sql']],
    [['100_hundred.sql','9_nine.sql','20_twenty.sql'], ['9_nine.sql','20_twenty.sql','100_hundred.sql']],
    [['3_c.sql','11_k.sql','4_d.sql'], ['3_c.sql','4_d.sql','11_k.sql']],
    [['999_n.sql','1000_m.sql','99_o.sql'], ['99_o.sql','999_n.sql','1000_m.sql']],
    [['0002_b.sql','0001_a.sql'], ['0001_a.sql','0002_b.sql']],
    [['7_z.sql','7a_extra.sql'], null],
    [['42_last.sql','8_first.sql','12_mid.sql'], ['8_first.sql','12_mid.sql','42_last.sql']],
    [['2_b.sql','1_z.sql','2_a.sql'], null],
    [['12345678901234567890_big.sql','9_small.sql'], ['9_small.sql','12345678901234567890_big.sql']],
    [['5_a.SQL','4_b.sql'], ['4_b.sql','5_a.SQL']],
  ];
  orderCases.forEach(([names, expected], i) => check(`ORDER ${i+1}`, () => {
    const d = dir(`order-${i}`); names.forEach(n => put(d, n));
    if (expected) assert.deepEqual(migrationFiles(d), expected);
    else assert.throws(() => migrationFiles(d), /Invalid migration filename|Duplicate migration version/);
  }));

  // 11–20: Reject malformed names and non-SQL entries in the migration inventory.
  const badNames = ['migration.sql','1.sql','_1_name.sql','1_.sql','1 name.sql','1_name.SQL.bak.sql','1_name.sql.txt.sql','-1_name.sql','1_name space.sql','1_é.sql'];
  badNames.forEach((name, i) => check(`FILENAME ${i+1}`, () => {
    const d = dir(`bad-name-${i}`); put(d, name); assert.throws(() => migrationFiles(d), /Invalid migration filename/);
  }));

  // 21–30: Duplicate numeric versions are rejected, including leading-zero aliases.
  const duplicatePairs = [
    ['1_first.sql','1_second.sql'], ['01_first.sql','1_second.sql'], ['001_a.sql','0001_b.sql'],
    ['2_a.sql','02_b.sql'], ['10_a.sql','010_b.sql'], ['99_a.sql','099_b.sql'],
    ['100_a.sql','0100_b.sql'], ['7_alpha.sql','7_beta.sql'], ['42_a.sql','042_b.sql'], ['0_zero.sql','00_other.sql'],
  ];
  duplicatePairs.forEach(([a,b], i) => check(`DUPLICATE ${i+1}`, () => {
    const d = dir(`duplicate-${i}`); put(d,a); put(d,b); assert.throws(() => migrationFiles(d), /Duplicate migration version/);
  }));

  // 31–40: SQL-looking directories and links cannot enter the migration inventory.
  for (let i=0;i<10;i++) check(`ENTRY TYPE ${i+1}`, () => {
    const d = dir(`entry-type-${i}`);
    if (i === 9) {
      const target = path.join(root, `target-${i}.sql`); fs.writeFileSync(target, 'SELECT 1;');
      fs.symlinkSync(target, path.join(d, `${i+1}_linked.sql`));
    } else fs.mkdirSync(path.join(d, `${i+1}_folder.sql`));
    assert.throws(() => migrationFiles(d), /must be a regular file/);
  });

  // 41–50: Inventory root must be a real, non-empty directory.
  check('ROOT 1 empty inventory', () => assert.throws(() => loadMigrationInventory(dir('empty-inventory')), /No numbered migration files/));
  check('ROOT 2 file instead of directory', () => { const f=path.join(root,'not-a-dir'); fs.writeFileSync(f,'x'); assert.throws(()=>loadMigrationInventory(f)); });
  check('ROOT 3 symlinked directory', () => { const real=dir('real-migrations'); put(real,'1_ok.sql'); const link=path.join(root,'linked-migrations'); fs.symlinkSync(real,link,'dir'); assert.throws(()=>loadMigrationInventory(link),/symbolic link/); });
  for (let i=3;i<10;i++) check(`ROOT ${i+1} missing path`, () => assert.throws(() => loadMigrationInventory(path.join(root,`missing-${i}`))));

  // 51–60: readMigrationSql only accepts a plain, correctly named basename.
  const readDir = dir('read-basename'); put(readDir,'1_valid.sql','SELECT 1;\n');
  const invalidReads = ['../1_valid.sql','sub/1_valid.sql','/tmp/1_valid.sql','1_valid.sql/..','',null,42,'1_valid.txt','1_../secret.sql','C:\\temp\\1_valid.sql'];
  invalidReads.forEach((name,i) => check(`READ NAME ${i+1}`, () => assert.throws(() => readMigrationSql(readDir,name), /basename|Invalid migration filename/)));

  // 61–70: File bytes must be non-empty, UTF-8, and free of NUL bytes.
  const contentCases = [
    ['1_empty.sql',''], ['2_spaces.sql','   \n\t'], ['3_nul.sql',Buffer.from([0x53,0x45,0x4c,0x00,0x45,0x43,0x54])],
    ['4_invalid-utf8.sql',Buffer.from([0xff,0xfe,0xfd])], ['5_valid-bom.sql','\uFEFFSELECT 1;'],
    ['6_crlf.sql','SELECT 1;\r\n'], ['7_unicode.sql','-- café اردو\nSELECT 1;'],
    ['8_comment-only.sql','-- valid comment\n'], ['9_zero-width.sql','\u200B'], ['10_sql.sql','CREATE TABLE x(id integer);'],
  ];
  contentCases.forEach(([name,content],i) => check(`CONTENT ${i+1}`, () => {
    const d=dir(`content-${i}`); put(d,name,content);
    if (i<4) assert.throws(()=>readMigrationSql(d,name), /NUL byte|valid UTF-8|empty/);
    else { const sql=readMigrationSql(d,name); assert.equal(typeof sql,'string'); assert.ok(sql.length>0); if(i===4) assert.ok(!sql.startsWith('\uFEFF')); if(i===8) assert.equal(sql,'\u200B'); }
  }));

  // 71–80: Symbolic links and directories are refused by the file reader.
  for (let i=0;i<10;i++) check(`READ TYPE ${i+1}`, () => {
    const d=dir(`read-type-${i}`); const target=path.join(root,`read-target-${i}.sql`); fs.writeFileSync(target,'SELECT 1;');
    if(i===9) fs.symlinkSync(target,path.join(d,'1_entry.sql'));
    else fs.mkdirSync(path.join(d,'1_entry.sql'));
    assert.throws(()=>readMigrationSql(d,'1_entry.sql'), /regular file|symbolic link|EISDIR/);
  });

  // 81–90: Outer transaction wrappers are stripped without deleting SQL body.
  const wrapperCases = [
    ['BEGIN;\nSELECT 1;\nCOMMIT;','SELECT 1;'],
    ['  BEGIN;\nSELECT 2;\nCOMMIT;  ','SELECT 2;'],
    ['-- header\nBEGIN;\nSELECT 3;\nCOMMIT;','-- header\nSELECT 3;'],
    ['BEGIN;\nINSERT INTO t VALUES (4);\nCOMMIT;','INSERT INTO t VALUES (4);'],
    ['SELECT 5;','SELECT 5;'],
    ['BEGIN;\nSELECT 6;','SELECT 6;'],
    ['SELECT 7;\nCOMMIT;','SELECT 7;'],
    ['-- BEGIN; is a comment\nSELECT 8;','-- BEGIN; is a comment\nSELECT 8;'],
    ['BEGIN TRANSACTION;\nSELECT 9;\nCOMMIT;','BEGIN TRANSACTION;\nSELECT 9;'],
    ['BEGIN;\nDO $$ BEGIN RAISE NOTICE \'x\'; END $$;\nCOMMIT;','DO $$ BEGIN RAISE NOTICE \'x\'; END $$;'],
  ];
  wrapperCases.forEach(([input,expected],i)=>check(`TRANSACTION ${i+1}`,()=>assert.equal(stripTransactionWrappers(input).trim(),expected)));

  // 91–100: All shipped migrations can be inventoried and read consistently.
  const shipped = path.join(__dirname,'..','migrations');
  const shippedFiles = loadMigrationInventory(shipped);
  check('SHIPPED 1 expected migration count',()=>assert.equal(shippedFiles.length,24));
  check('SHIPPED 2 numeric ordering',()=>assert.deepEqual(shippedFiles,migrationFiles(shipped)));
  shippedFiles.slice(0,8).forEach((name,i)=>check(`SHIPPED ${i+3} ${name}`,()=>{
    const sql=readMigrationSql(shipped,name); assert.ok(sql.trim().length>0); assert.ok(!sql.includes('\0'));
  }));

  console.log(`STEP3923-4022 migration inventory hardening: ${passed}/100 PASS; ${failed} FAIL.`);
  if (passed !== 100 || failed !== 0) process.exitCode=1;
} finally {
  fs.rmSync(root,{recursive:true,force:true});
}
