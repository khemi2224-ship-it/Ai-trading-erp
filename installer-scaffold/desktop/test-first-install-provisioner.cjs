'use strict';
const assert = require('node:assert/strict');
const { provisionFirstInstall } = require('./first-install-provisioner.cjs');

function makeClientFactory({ occupied = false } = {}) {
  const instances = [];
  class Client {
    constructor(config) { this.config=config; this.calls=[]; this.connected=false; instances.push(this); }
    async connect() { this.connected=true; }
    async end() { this.connected=false; }
    async query(sql) {
      this.calls.push(sql);
      if (sql.includes('current_database()')) return { rows:[{database_name:this.config.connectionString.includes('testdb')?'testdb':'businessdb',server_address:'127.0.0.1',server_port:'5432'}] };
      if (sql.includes('pg_catalog.pg_class')) return { rows: occupied ? [{relname:'existing_table'}] : [] };
      if (sql.includes("SELECT id FROM roles")) return { rows:[{id:1}] };
      return { rows:[], rowCount:1 };
    }
  }
  return { Client, instances };
}
const common = {
  connectionString:'postgresql://user:pass@127.0.0.1:5432/businessdb',
  testConnectionString:'postgresql://user:pass@127.0.0.1:5432/testdb',
  confirmedDatabaseName:'businessdb', schemaSql:'CREATE TABLE roles (id int);',
  username:'owner.admin', fullName:'Owner Admin', password:'a-secure-password-123',
  hashPassword:async value=>'$2b$12$'+'x'.repeat(53),
};
(async()=>{
  {
    const {Client,instances}=makeClientFactory();
    const result=await provisionFirstInstall({...common,Client});
    assert.equal(result.provisioned,true);
    assert.equal(result.database,'businessdb');
    assert.equal(result.username,'owner.admin');
    assert.equal(result.authSecret.length,96);
    const writes=instances.at(-1).calls.filter(sql=>/^(BEGIN|CREATE|INSERT|COMMIT)/i.test(sql.trim()));
    assert.ok(writes.some(sql=>sql==='INSERT INTO users (full_name, username, password_hash, role_id, can_give_discount, is_active) VALUES ($1,$2,$3,$4,TRUE,TRUE)'));
    assert.ok(instances.every(client=>!client.connected));
  }
  {
    const {Client,instances}=makeClientFactory({occupied:true});
    await assert.rejects(()=>provisionFirstInstall({...common,Client}),/not empty/);
    assert.equal(instances.some(client=>client.calls.some(sql=>/^BEGIN|^CREATE|^INSERT/i.test(sql.trim()))),false);
  }
  {
    const {Client}=makeClientFactory();
    await assert.rejects(()=>provisionFirstInstall({...common,testConnectionString:common.connectionString,Client}),/must be different/);
  }
  console.log('PASS: guarded first-install provisioning tests');
})().catch(error=>{console.error(error);process.exitCode=1});
