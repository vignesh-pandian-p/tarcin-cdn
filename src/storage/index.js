module.exports = {
    gridfsProvider: require('./GridFSProvider'),
    s3Provider: require('./S3Provider'),
    gdriveProvider: require('./GDriveProvider'),
    ...require('./StoragePolicyResolver'),
};
