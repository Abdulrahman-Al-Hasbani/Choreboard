const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

// Permissions the host tablet needs to hold a listening socket while mounted on a
// wall. The foreground service itself is not declared here: that needs a native
// Service class, which is the open half of S0-1.
const HOST_PERMISSIONS = [
  "android.permission.INTERNET",
  "android.permission.ACCESS_NETWORK_STATE",
  "android.permission.ACCESS_WIFI_STATE",
  "android.permission.WAKE_LOCK",
  "android.permission.POST_NOTIFICATIONS",
  "android.permission.FOREGROUND_SERVICE",
  "android.permission.FOREGROUND_SERVICE_DATA_SYNC",
];

const withLanHostPermissions = (config) =>
  withAndroidManifest(config, (modConfig) => {
    AndroidConfig.Permissions.ensurePermissions(modConfig.modResults, HOST_PERMISSIONS);

    // Android 9 and up block cleartext traffic by default, and the whole product
    // is unencrypted JSON over a LAN socket.
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults);
    application.$["android:usesCleartextTraffic"] = "true";

    return modConfig;
  });

module.exports = withLanHostPermissions;
