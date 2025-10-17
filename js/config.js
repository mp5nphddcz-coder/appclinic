
// config.js — Sync settings
window.SYNC_CONFIG = {
  // Set this to your CouchDB/Cloudant URL when available, e.g.:
  // remote: 'http://192.168.1.50:5984/clinic_app',
  // or a Cloudant URL like: 'https://ACCOUNT.cloudantnosqldb.appdomain.cloud/clinic_app'
  remote: '',
  live: true,   // live replication
  retry: true   // retry on disconnect
};
