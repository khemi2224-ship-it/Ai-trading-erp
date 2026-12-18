'use strict';

const { validateProductionFirstRunInput } = require('./first-run-validation.cjs');
const { inspectProductionDatabase } = require('./production-db-inspection.cjs');
const { provisionFirstInstall } = require('./first-install-provisioner.cjs');

function createSetupService({ Client, hashPassword, schemaSql, configStore } = {}) {
  if (typeof Client !== 'function' || typeof hashPassword !== 'function' || typeof schemaSql !== 'string' || !configStore) {
    throw new Error('First-run setup dependencies are incomplete.');
  }
  function validate(input) {
    return validateProductionFirstRunInput(input);
  }
  async function inspect(input) {
    const data = validate(input);
    const business = await inspectProductionDatabase({ Client, connectionString: data.businessDatabaseUrl });
    const test = await inspectProductionDatabase({ Client, connectionString: data.testDatabaseUrl });
    if (business.database === test.database && business.serverAddress === test.serverAddress && business.serverPort === test.serverPort) {
      throw new Error('Business and TEST URLs resolve to the same server-side database identity.');
    }
    return { ready: true, businessDatabase: business.database, testDatabase: test.database, bothEmpty: true };
  }
  async function provision(input) {
    if (configStore.exists()) throw new Error('ERP is already configured. First-run provisioning is disabled.');
    const data = validate(input);
    const result = await provisionFirstInstall({
      Client,
      connectionString: data.businessDatabaseUrl,
      testConnectionString: data.testDatabaseUrl,
      confirmedDatabaseName: data.confirmDatabaseName,
      schemaSql,
      username: data.adminUsername,
      fullName: data.adminName,
      password: data.adminPassword,
      hashPassword,
    });
    try {
      configStore.save({
        databaseUrl: data.businessDatabaseUrl,
        testDatabaseUrl: data.testDatabaseUrl,
        authSecret: result.authSecret,
      });
    } catch (error) {
      // Do not attempt a destructive database rollback after commit. Surface the
      // explicit recovery state; a later safe recovery flow can save config.
      throw new Error('Database was initialized, but encrypted local configuration could not be saved. Do not rerun setup or delete data. ' + error.message);
    }
    return { configured: true, businessDatabase: result.database, adminUsername: result.username };
  }
  return { inspect, provision, isConfigured: () => configStore.exists() };
}

module.exports = { createSetupService };
