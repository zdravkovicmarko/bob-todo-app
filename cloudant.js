require('dotenv').config();

const { CloudantV1, IamAuthenticator } = require('@ibm-cloud/cloudant');

const { CLOUDANT_URL, CLOUDANT_APIKEY, CLOUDANT_DB_NAME } = process.env;

const cloudant = new CloudantV1({
  authenticator: new IamAuthenticator({ apikey: CLOUDANT_APIKEY }),
  serviceUrl: CLOUDANT_URL,
});

module.exports = { cloudant, DB_NAME: CLOUDANT_DB_NAME };
